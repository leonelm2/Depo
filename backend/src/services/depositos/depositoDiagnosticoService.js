const { all, get, pool } = require("../../db.pg");

async function diagnosticoStock(user = null) {
  const isCivico = user && String(user.role).toLowerCase() === "operador_civico";

  if (isCivico) {
    const civDepRes = await get(`
      SELECT id_deposito, nombre FROM deposito 
      WHERE tipo = 'centro_civico' OR tipo_deposito = 'centro_civico' OR nombre ILIKE '%civico%' 
      LIMIT 1
    `);
    const civDepId = civDepRes?.id_deposito || 2;
    const depNombre = civDepRes?.nombre || "Centro Cívico";

    const rows = await all(`
      WITH mov_calc AS (
        SELECT 
          id_producto,
          SUM(
            CASE 
              WHEN tipo = 'ingreso' THEN cantidad
              WHEN tipo = 'egreso' THEN -cantidad
              WHEN tipo = 'devolucion' THEN cantidad
              WHEN tipo = 'ajuste' THEN cantidad
              ELSE 0
            END
          ) AS balance_movimientos
        FROM movimiento_stock
        WHERE id_deposito = $1
        GROUP BY id_producto
      )
      SELECT 
        p.id_producto AS id,
        p.nombre,
        p.unidad_medida,
        COALESCE(sd.cantidad, 0) AS stock_global,
        COALESCE(sd.cantidad, 0) AS stock_depositos,
        COALESCE(mc.balance_movimientos, 0) AS balance_movimientos,
        COALESCE(sd.cantidad, 0) - COALESCE(mc.balance_movimientos, 0) AS diferencia,
        p.stock_minimo
      FROM producto p
      JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
      LEFT JOIN mov_calc mc ON mc.id_producto = p.id_producto
      ORDER BY ABS(COALESCE(sd.cantidad, 0) - COALESCE(mc.balance_movimientos, 0)) DESC, p.nombre
    `, [civDepId]);

    const inconsistentes = rows.filter((r) => Number(r.diferencia) !== 0);
    const consistentes = rows.filter((r) => Number(r.diferencia) === 0);

    return {
      deposito: depNombre,
      deposito_id: civDepId,
      es_civico: true,
      total_productos: rows.length,
      productos_consistentes: consistentes.length,
      productos_inconsistentes: inconsistentes.length,
      inconsistencias: inconsistentes,
      resumen: inconsistentes.length === 0
        ? `Stock consistente en ${depNombre}: las existencias coinciden con el balance de movimientos registrados.`
        : `Se encontraron ${inconsistentes.length} producto(s) con discrepancias en el depósito ${depNombre}.`
    };
  }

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

async function reconciliarCivico(userId) {
  const civDepRes = await get(`
    SELECT id_deposito, nombre FROM deposito 
    WHERE tipo = 'centro_civico' OR tipo_deposito = 'centro_civico' OR nombre ILIKE '%civico%' 
    LIMIT 1
  `);
  const civDepId = civDepRes?.id_deposito || 2;
  const depNombre = civDepRes?.nombre || "Centro Cívico";

  const inconsistentes = await all(`
    WITH mov_calc AS (
      SELECT 
        id_producto,
        SUM(
          CASE 
            WHEN tipo = 'ingreso' THEN cantidad
            WHEN tipo = 'egreso' THEN -cantidad
            WHEN tipo = 'devolucion' THEN cantidad
            WHEN tipo = 'ajuste' THEN cantidad
            ELSE 0
          END
        ) AS balance_movimientos
      FROM movimiento_stock
      WHERE id_deposito = $1
      GROUP BY id_producto
    )
    SELECT 
      p.id_producto AS id,
      p.nombre,
      COALESCE(sd.cantidad, 0) AS stock_anterior,
      COALESCE(mc.balance_movimientos, 0) AS stock_correcto
    FROM producto p
    JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
    LEFT JOIN mov_calc mc ON mc.id_producto = p.id_producto
    WHERE COALESCE(sd.cantidad, 0) <> COALESCE(mc.balance_movimientos, 0)
  `, [civDepId]);

  if (inconsistentes.length === 0) {
    return { ok: true, corregidos: 0, message: `No hay inconsistencias en ${depNombre}. El stock ya está sincronizado.` };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const item of inconsistentes) {
      await client.query(
        "UPDATE stock_deposito SET cantidad = $1 WHERE id_deposito = $2 AND id_producto = $3",
        [item.stock_correcto, civDepId, item.id]
      );

      await client.query(
        `UPDATE producto 
         SET stock_actual = COALESCE((SELECT SUM(cantidad) FROM stock_deposito WHERE id_producto = $1), 0),
             updated_at = CURRENT_TIMESTAMP 
         WHERE id_producto = $1`,
        [item.id]
      );

      await client.query(
        `INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios)
         VALUES ($1, 'stock_deposito', 'RECONCILIACION_CENTRO_CIVICO', $2, $3)`,
        [
          userId,
          item.id,
          JSON.stringify({
            deposito: depNombre,
            producto: item.nombre,
            stock_anterior: Number(item.stock_anterior),
            stock_correcto: Number(item.stock_correcto),
            diferencia: Number(item.stock_anterior) - Number(item.stock_correcto),
            motivo: `Reconciliación en ${depNombre}: stock del depósito ajustado a balance de movimientos`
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
      message: `Se reconciliaron ${inconsistentes.length} producto(s) en ${depNombre}.`
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function reconciliarStock(userId, user = null) {
  const isCivico = user && String(user.role).toLowerCase() === "operador_civico";
  if (isCivico) {
    return reconciliarCivico(userId);
  }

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
      message: `Se reconciliaron ${inconsistentes.length} producto(s).`
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  diagnosticoStock,
  reconciliarStock
};
