const { all, get } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const {
  ensureDepositosSchema,
  isCentroCivicoDep,
  isCentralDep
} = require("./depositoHelpers");

async function listDepositos(user = {}) {
  await ensureDepositosSchema();
  const role = String(user?.role || "").toLowerCase();
  const isEscolar = role === "operador_escolar";
  const isCivico = role === "operador_civico";
  const isOperador = role === "operador";

  const hasTipoDeposito = await columnExists("deposito", "tipo_deposito");
  const tipoExpr = hasTipoDeposito ? "COALESCE(d.tipo, d.tipo_deposito)" : "d.tipo";

  let query = `
    SELECT 
      d.id_deposito as id,
      d.id_deposito,
      d.nombre,
      d.descripcion,
      d.ubicacion,
      ${tipoExpr} as tipo,
      ${tipoExpr} as tipo_deposito,
      d.activo,
      d.deposito_padre_id,
      dp.nombre as nombre_padre
    FROM deposito d
    LEFT JOIN deposito dp ON dp.id_deposito = d.deposito_padre_id
    WHERE d.activo = TRUE
  `;

  if (isEscolar) {
    query += " AND d.id_deposito IN (1, 2)";
  } else if (isCivico) {
    query += " AND (d.tipo = 'centro_civico' OR d.tipo_deposito = 'centro_civico' OR d.nombre ILIKE '%civico%' OR d.id_deposito = 2 OR d.tipo = 'central' OR d.tipo_deposito = 'central' OR d.nombre ILIKE '%central%' OR d.id_deposito = 1)";
  } else if (isOperador) {
    query += " AND NOT (d.tipo = 'centro_civico' OR d.tipo_deposito = 'centro_civico' OR d.nombre ILIKE '%civico%' OR d.id_deposito = 2)";
  }

  const orderExpr = hasTipoDeposito ? "COALESCE(d.tipo, d.tipo_deposito)" : "d.tipo";
  query += ` ORDER BY ${orderExpr}, d.id_deposito`;

  return await all(query);
}

async function getProductosByDeposito(id) {
  const dep = await get("SELECT * FROM deposito WHERE id_deposito = $1", [id]);
  const isCivico = isCentroCivicoDep(dep);

  if (isCivico) {
    return await all(
      `SELECT p.id_producto as id, p.nombre, p.unidad_medida, COALESCE(sd.cantidad, 0) as cantidad
       FROM producto p
       JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
       WHERE sd.cantidad > 0 
          OR EXISTS (SELECT 1 FROM movimiento_stock ms WHERE ms.id_producto = p.id_producto AND ms.id_deposito = $1)
       ORDER BY p.nombre`,
      [id]
    );
  }

  return await all(
    `SELECT p.id_producto as id, p.nombre, p.unidad_medida, COALESCE(sd.cantidad, 0) as cantidad
     FROM producto p
     LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
     ORDER BY p.nombre`,
    [id]
  );
}

async function getStockPorProducto(user) {
  const isEscolar = user?.role === "operador_escolar";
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
  const isEscolar = user?.role === "operador_escolar";
  const hasTipoDeposito = await columnExists("deposito", "tipo_deposito");
  const tipoExpr = hasTipoDeposito ? "COALESCE(tipo, tipo_deposito)" : "tipo";
  const deposito = await get(
    `SELECT id_deposito, id_deposito as id, nombre, descripcion, ubicacion, ${tipoExpr} as tipo, ${tipoExpr} as tipo_deposito, activo, deposito_padre_id 
     FROM deposito WHERE id_deposito = $1`,
    [id]
  );
  if (!deposito) {
    throw { status: 404, message: "Depósito no encontrado" };
  }

  if (isEscolar && deposito.tipo === "capsula") {
    throw { status: 403, message: "No tenés acceso a la cápsula de seguridad" };
  }

  const role = String(user?.role || "").toLowerCase();
  const isCivicoRole = role === "operador_civico";
  const isOperadorRole = role === "operador";

  if (isCivicoRole && !isCentroCivicoDep(deposito) && !isCentralDep(deposito)) {
    throw { status: 403, message: "No tenés acceso a este depósito" };
  }
  if (isOperadorRole && isCentroCivicoDep(deposito)) {
    throw { status: 403, message: "No tenés acceso al Centro Cívico" };
  }

  const isPadre = isCentralDep(deposito) || deposito.tipo === "central";
  const isCivico = isCentroCivicoDep(deposito);

  let stockQuery;

  if (isCivico) {
    stockQuery = `
      SELECT 
        p.id_producto as id,
        p.nombre, p.unidad_medida,
        COALESCE(sd.cantidad, 0) as cantidad,
        p.requiere_autorizacion,
        true as en_civico
      FROM producto p
      LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
      WHERE sd.id_deposito = $1 
         OR EXISTS (
           SELECT 1 FROM movimiento_stock ms 
           WHERE ms.id_producto = p.id_producto AND ms.id_deposito = $1
         )
      ORDER BY p.nombre
    `;
  } else if (isPadre) {
    stockQuery = `
      SELECT 
        p.id_producto as id,
        p.nombre, p.unidad_medida,
        COALESCE(SUM(sd.cantidad), 0) as cantidad,
        CASE WHEN sd_caps.id_deposito IS NOT NULL THEN 'capsula' ELSE NULL END as en_capsula
      FROM producto p
      LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
      LEFT JOIN stock_deposito sd_caps ON sd_caps.id_producto = p.id_producto 
        AND sd_caps.id_deposito = (SELECT id_deposito FROM deposito WHERE tipo = 'capsula' LIMIT 1)
      GROUP BY p.id_producto, p.nombre, p.unidad_medida, sd_caps.id_deposito
      ORDER BY p.nombre
    `;
  } else {
    stockQuery = `
      SELECT 
        p.id_producto as id,
        p.nombre, p.unidad_medida,
        COALESCE(sd.cantidad, 0) as cantidad,
        p.requiere_autorizacion
      FROM producto p
      JOIN stock_deposito sd ON sd.id_producto = p.id_producto AND sd.id_deposito = $1
      WHERE sd.cantidad > 0
      ORDER BY p.nombre
    `;
  }

  const stock = await all(stockQuery, [id]);
  return { deposito, stock };
}

async function getVencimientosProximos(dias = 60, user = null) {
  await ensureDepositosSchema();

  const columnCheck = await get(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_name = 'movimiento_stock' AND column_name = 'fecha_vencimiento'
  `);

  if (!columnCheck) {
    return [];
  }

  const isCivico = user && String(user.role).toLowerCase() === "operador_civico";

  let query = `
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
      AND ms.fecha_vencimiento <= (CURRENT_DATE + $1 * INTERVAL '1 day')
      AND ms.fecha_vencimiento >= CURRENT_DATE
      AND sd.cantidad > 0
  `;

  if (isCivico) {
    query += ` AND (d.tipo = 'centro_civico' OR d.tipo_deposito = 'centro_civico' OR d.nombre ILIKE '%civico%' OR ms.id_deposito = 2)`;
  }

  query += ` ORDER BY ms.fecha_vencimiento ASC`;

  return await all(query, [dias]);
}

module.exports = {
  listDepositos,
  getProductosByDeposito,
  getStockPorProducto,
  getStockByDeposito,
  getVencimientosProximos
};
