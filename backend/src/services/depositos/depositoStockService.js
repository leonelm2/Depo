const { all, get, pool } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { ensureDepositosSchema } = require("./depositoHelpers");

async function listDepositos(user = {}) {
  await ensureDepositosSchema();
  const isEscolar = user?.role === "operador_escolar";
  let query = `
    SELECT 
      d.id_deposito as id,
      d.nombre,
      d.descripcion,
      d.ubicacion,
      d.tipo as tipo,
      d.activo,
      d.deposito_padre_id,
      dp.nombre as nombre_padre
    FROM deposito d
    LEFT JOIN deposito dp ON dp.id_deposito = d.deposito_padre_id
    WHERE d.activo = TRUE
  `;

  if (isEscolar) {
    query += " AND d.id_deposito IN (1, 2)";
  }

  const hasTipoDeposito = await columnExists("deposito", "tipo_deposito");
  const orderExpr = hasTipoDeposito ? "COALESCE(d.tipo, d.tipo_deposito)" : "d.tipo";
  query += ` ORDER BY ${orderExpr}, d.id_deposito`;

  return await all(query);
}

async function getProductosByDeposito(id) {
  return await all(
    `SELECT p.id_producto as id, p.nombre, p.unidad_medida, COALESCE(sd.cantidad, 0) as cantidad
     FROM producto p
     LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = ?`,
    [id]
  );
}

async function getStockPorProducto(user) {
  const isEscolar = user.role === "operador_escolar";
  return await all(`
      SELECT 
        p.id_producto as id,
        p.nombre, p.unidad_medida,
        p.stock_actual,
        COALESCE(SUM(CASE WHEN d.tipo = 'central' THEN sd.cantidad ELSE 0 END), 0) as stock_central,
        COALESCE(SUM(CASE WHEN d.tipo = 'centro_civico' THEN sd.cantidad ELSE 0 END), 0) as stock_centro_civico,
        COALESCE(SUM(CASE WHEN d.tipo = 'capsula' THEN sd.cantidad ELSE 0 END), 0) as stock_capsula
      FROM producto p
      LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto
      LEFT JOIN deposito d ON d.id_deposito = sd.id_deposito
      WHERE 1=1 ${isEscolar ? "AND (p.requiere_autorizacion = FALSE OR p.requiere_autorizacion IS NULL)" : ""}
      GROUP BY p.id_producto, p.nombre, p.unidad_medida, p.stock_actual
      ORDER BY p.nombre
    `);
}

async function getStockByDeposito(id, user) {
  const isEscolar = user.role === "operador_escolar";
  const hasTipoDeposito = await columnExists("deposito", "tipo_deposito");
  const tipoExpr = hasTipoDeposito ? "COALESCE(tipo, tipo_deposito)" : "tipo";
  const deposito = await get(
    `SELECT id_deposito, nombre, descripcion, ubicacion, ${tipoExpr} as tipo, activo, deposito_padre_id 
     FROM deposito WHERE id_deposito = $1`,
    [id]
  );
  if (!deposito) {
    throw { status: 404, message: "Depósito no encontrado" };
  }

  if (isEscolar && deposito.tipo === "capsula") {
    throw { status: 403, message: "No tenés acceso a la cápsula de seguridad" };
  }

  const isPadre = deposito.tipo === "central";
  let stockQuery = `
    SELECT 
      p.id_producto as id,
      p.nombre, p.unidad_medida,
      COALESCE(sd.cantidad, 0) as cantidad
    FROM producto p
    LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto 
      AND sd.id_deposito = $1
    WHERE p.id_producto > 0
  `;

  if (isPadre) {
    stockQuery = `
      SELECT 
        p.id_producto as id,
        p.nombre, p.unidad_medida,
        COALESCE(SUM(sd.cantidad), 0) as cantidad,
        CASE WHEN sd_caps.id_deposito IS NOT NULL THEN 'capsula' ELSE NULL END as en_capsula
      FROM producto p
      LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
      LEFT JOIN stock_deposito sd_caps ON sd_caps.id_producto = p.id_producto 
        AND sd_caps.id_deposito = (SELECT id_deposito FROM deposito WHERE tipo = 'capsula')
      GROUP BY p.id_producto, p.nombre, p.unidad_medida, sd_caps.id_deposito
    `;
  }

  const stock = await all(stockQuery, [id]);
  return { deposito, stock };
}

async function moverStock({ id_producto, cantidad, origen_id, destino_id, motivo, user }) {
  if (!id_producto || !cantidad || !origen_id || !destino_id) {
    throw { status: 400, message: "Faltan campos obligatorios" };
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const src = await client.query(
      `SELECT cantidad FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2 FOR UPDATE`,
      [origen_id, id_producto]
    );
    const available = src.rows[0]?.cantidad || 0;
    if (available < cantidad) {
      await client.query("ROLLBACK");
      throw { status: 400, message: "Stock insuficiente en origen" };
    }
    await client.query(
      `UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3`,
      [cantidad, origen_id, id_producto]
    );
    await client.query(
      `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad) VALUES ($1, $2, $3)
       ON CONFLICT (id_deposito, id_producto) DO UPDATE SET cantidad = stock_deposito.cantidad + EXCLUDED.cantidad`,
      [destino_id, id_producto, cantidad]
    );
    const mot = motivo || `Traslado ${id_producto} ${origen_id}→${destino_id}`;
    await client.query(
      `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, motivo, id_usuario, id_deposito, id_deposito_destino)
       VALUES ($1, 'traslado', $2, $3, $4, $5, $6)`,
      [id_producto, cantidad, mot, user.sub, origen_id, destino_id]
    );
    await client.query("COMMIT");
    return { ok: true, moved: true };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getTraslados() {
  return await all(`
    SELECT
      m.id_movimiento,
      m.id_producto,
      p.nombre as producto_nombre,
      m.cantidad,
      m.motivo,
      m.fecha_movimiento AS created_at,
      m.id_deposito AS origen_id,
      d1.nombre AS origen_nombre,
      m.id_deposito_destino AS destino_id,
      d2.nombre AS destino_nombre,
      u.nombre AS usuario_nombre
    FROM movimiento_stock m
    JOIN producto p ON p.id_producto = m.id_producto
    JOIN deposito d1 ON d1.id_deposito = m.id_deposito
    JOIN deposito d2 ON d2.id_deposito = m.id_deposito_destino
    LEFT JOIN usuario u ON u.id_usuario = m.id_usuario
    WHERE m.tipo = 'traslado'
    ORDER BY m.fecha_movimiento DESC
  `);
}

async function getVencimientosProximos(dias = 60) {
  await ensureDepositosSchema();

  const columnCheck = await get(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_name = 'movimiento_stock' AND column_name = 'fecha_vencimiento'
  `);

  if (!columnCheck) {
    return [];
  }

  return await all(`
    SELECT
      p.id_producto,
      p.nombre as producto,
      p.unidad_medida,
      d.nombre as deposito,
      ms.fecha_vencimiento,
      sd.cantidad as stock_actual_deposito,
      (ms.fecha_vencimiento - CURRENT_DATE) as dias_para_vencer
    FROM movimiento_stock ms
    JOIN producto p ON p.id_producto = ms.id_producto
    JOIN deposito d ON d.id_deposito = ms.id_deposito
    JOIN stock_deposito sd ON sd.id_producto = ms.id_producto AND sd.id_deposito = ms.id_deposito
    WHERE ms.tipo = 'ingreso'
      AND ms.fecha_vencimiento IS NOT NULL
      AND ms.fecha_vencimiento <= (CURRENT_DATE + ? * INTERVAL '1 day')
      AND ms.fecha_vencimiento >= CURRENT_DATE
      AND sd.cantidad > 0
    ORDER BY ms.fecha_vencimiento ASC
  `, [dias]);
}

async function diagnosticoStock() {
  const rows = await all(`
    SELECT 
      p.id_producto AS id,
      p.nombre,
      p.unidad_medida,
      COALESCE(p.stock_actual, 0) AS stock_global,
      COALESCE(sd_sum.total_depositos, 0) AS stock_depositos,
      COALESCE(p.stock_actual, 0) - COALESCE(sd_sum.total_depositos, 0) AS diferencia
    FROM producto p
    LEFT JOIN (
      SELECT id_producto, SUM(cantidad) AS total_depositos
      FROM stock_deposito
      GROUP BY id_producto
    ) sd_sum ON sd_sum.id_producto = p.id_producto
    ORDER BY ABS(COALESCE(p.stock_actual, 0) - COALESCE(sd_sum.total_depositos, 0)) DESC, p.nombre
  `);

  const inconsistentes = rows.filter((r) => Number(r.diferencia) !== 0);
  const consistentes = rows.filter((r) => Number(r.diferencia) === 0);

  return {
    total_productos: rows.length,
    productos_consistentes: consistentes.length,
    productos_inconsistentes: inconsistentes.length,
    inconsistencias: inconsistentes,
    resumen: inconsistentes.length === 0
      ? "Stock consistente: producto.stock_actual coincide con la suma de stock_deposito para todos los productos."
      : `Se encontraron ${inconsistentes.length} producto(s) con diferencias entre stock global y stock por depósito.`
  };
}

async function reconciliarStock(userId) {
  const inconsistentes = await all(`
    SELECT 
      p.id_producto AS id,
      p.nombre,
      COALESCE(p.stock_actual, 0) AS stock_anterior,
      COALESCE(sd_sum.total_depositos, 0) AS stock_correcto
    FROM producto p
    LEFT JOIN (
      SELECT id_producto, SUM(cantidad) AS total_depositos
      FROM stock_deposito
      GROUP BY id_producto
    ) sd_sum ON sd_sum.id_producto = p.id_producto
    WHERE COALESCE(p.stock_actual, 0) <> COALESCE(sd_sum.total_depositos, 0)
  `);

  if (inconsistentes.length === 0) {
    return { ok: true, corregidos: 0, message: "No hay inconsistencias. Stock ya está sincronizado." };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const item of inconsistentes) {
      await client.query(
        "UPDATE producto SET stock_actual = $1, updated_at = CURRENT_TIMESTAMP WHERE id_producto = $2",
        [item.stock_correcto, item.id]
      );

      await client.query(
        `INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios)
         VALUES ($1, 'producto', 'RECONCILIACION_STOCK', $2, $3)`,
        [
          userId,
          item.id,
          JSON.stringify({
            producto: item.nombre,
            stock_anterior: Number(item.stock_anterior),
            stock_correcto: Number(item.stock_correcto),
            diferencia: Number(item.stock_anterior) - Number(item.stock_correcto),
            motivo: "Reconciliación automática: stock_actual ajustado a la suma de stock_deposito"
          })
        ]
      );
    }

    await client.query("COMMIT");

    return {
      ok: true,
      corregidos: inconsistentes.length,
      detalles: inconsistentes.map((i) => ({
        id: i.id,
        nombre: i.nombre,
        stock_anterior: Number(i.stock_anterior),
        stock_correcto: Number(i.stock_correcto)
      })),
      message: `Se corrigieron ${inconsistentes.length} producto(s).`
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  listDepositos,
  getProductosByDeposito,
  getStockPorProducto,
  getStockByDeposito,
  moverStock,
  getTraslados,
  getVencimientosProximos,
  diagnosticoStock,
  reconciliarStock
};
