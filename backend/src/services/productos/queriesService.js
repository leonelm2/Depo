const { all, get } = require("../../db.pg");
const { columnExists, tableExists: hasTable } = require("../../utils/schemaCache");

async function getProductos(user) {
  const isEscolar = user.role === "operador_escolar";
  const [hasStockDeposito, hasDeposito, hasTipo, hasTipoDeposito] = await Promise.all([
    hasTable('stock_deposito'),
    hasTable('deposito'),
    columnExists('deposito', 'tipo'),
    columnExists('deposito', 'tipo_deposito')
  ]);

  let tipoExpr = "'central'";
  if (hasTipo && hasTipoDeposito) {
    tipoExpr = "COALESCE(d.tipo, d.tipo_deposito)";
  } else if (hasTipo) {
    tipoExpr = "d.tipo";
  } else if (hasTipoDeposito) {
    tipoExpr = "d.tipo_deposito";
  }

  let productos;
  if (hasStockDeposito && hasDeposito) {
    let query = `
      SELECT
        p.id_producto as id,
        p.nombre,
        p.unidad_medida,
        p.stock_actual,
        p.stock_minimo,
        p.id_categoria,
        p.codigo_sku,
        p.marca,
        p.precio_unitario,
        p.ubicacion_estante,
        p.descripcion,
        p.es_perecedero,
        p.requiere_autorizacion,
        c.nombre as categoria_nombre,
        COALESCE(SUM(sd.cantidad), 0) as stock_total,
        COALESCE(SUM(CASE WHEN ${tipoExpr} = 'central' OR d.id_deposito = 1 THEN sd.cantidad ELSE 0 END), 0) as stock_central,
        COALESCE(SUM(CASE WHEN ${tipoExpr} = 'centro_civico' THEN sd.cantidad ELSE 0 END), 0) as stock_centro_civico,
        COALESCE(SUM(CASE WHEN ${tipoExpr} = 'capsula' THEN sd.cantidad ELSE 0 END), 0) as stock_capsula,
        CASE
          WHEN COALESCE(SUM(CASE WHEN ${tipoExpr} = 'central' OR d.id_deposito = 1 THEN sd.cantidad ELSE 0 END), 0) > 0 THEN 'Depósito Central'
          WHEN COALESCE(SUM(CASE WHEN ${tipoExpr} = 'centro_civico' THEN sd.cantidad ELSE 0 END), 0) > 0 THEN 'Centro Cívico'
          WHEN COALESCE(SUM(CASE WHEN ${tipoExpr} = 'capsula' THEN sd.cantidad ELSE 0 END), 0) > 0 THEN 'Cápsula'
          ELSE 'Depósito Central'
        END as deposito
      FROM producto p
      LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto
      LEFT JOIN deposito d ON d.id_deposito = sd.id_deposito
      LEFT JOIN categoria c ON p.id_categoria = c.id_categoria
      WHERE 1=1
    `;

    const params = [];
    if (isEscolar) {
      query += " AND (p.requiere_autorizacion = FALSE OR p.requiere_autorizacion IS NULL)";
    }

    query += `
      GROUP BY p.id_producto, p.nombre, p.unidad_medida, p.stock_actual, p.stock_minimo, p.id_categoria, p.codigo_sku, p.marca, p.precio_unitario, p.ubicacion_estante, p.descripcion, p.es_perecedero, p.requiere_autorizacion, c.nombre
      ORDER BY p.id_producto DESC
    `;

    productos = await all(query, params);
  } else {
    let query = `
      SELECT
        p.id_producto as id,
        p.nombre,
        p.unidad_medida,
        p.stock_actual,
        p.stock_minimo,
        p.id_categoria,
        p.codigo_sku,
        p.marca,
        p.precio_unitario,
        p.ubicacion_estante,
        p.descripcion,
        p.es_perecedero,
        p.requiere_autorizacion,
        c.nombre as categoria_nombre,
        p.stock_actual as stock_central,
        0 as stock_centro_civico,
        0 as stock_capsula,
        'Depósito Central' as deposito
      FROM producto p
      LEFT JOIN categoria c ON p.id_categoria = c.id_categoria
      WHERE 1=1
    `;

    if (isEscolar) {
      query += " AND (p.requiere_autorizacion = FALSE OR p.requiere_autorizacion IS NULL)";
    }

    query += " ORDER BY p.id_producto DESC";

    productos = await all(query);
  }

  return productos;
}

async function getCategorias() {
  return await all("SELECT id_categoria as id, nombre, tipo_bien FROM categoria ORDER BY nombre");
}

async function getProductoById(id, user) {
  const idNum = parseInt(id, 10);
  if (!Number.isInteger(idNum)) {
    throw { status: 400, message: "ID de producto inválido" };
  }

  const isEscolar = user.role === "operador_escolar";

  const producto = await get(`
    SELECT 
      p.id_producto as id,
      p.nombre,
      p.unidad_medida,
      p.stock_actual,
      p.stock_minimo,
      p.id_categoria,
      p.codigo_sku,
      p.marca,
      p.precio_unitario,
      p.ubicacion_estante,
      p.descripcion,
      p.es_perecedero,
      p.requiere_autorizacion,
      c.nombre as categoria_nombre
    FROM producto p
    LEFT JOIN categoria c ON p.id_categoria = c.id_categoria
    WHERE p.id_producto = ?
  `, [idNum]);

  if (!producto) {
    throw { status: 404, message: "Producto no encontrado" };
  }

  if (isEscolar && producto.requiere_autorizacion) {
    throw { status: 403, message: "No tenés acceso to productos de la cápsula de seguridad" };
  }

  return producto;
}

async function getProductoStockDetalle(id, user) {
  const isEscolar = user.role === "operador_escolar";

  const producto = await get("SELECT requiere_autorizacion FROM producto WHERE id_producto = ?", [id]);
  if (!producto) throw { status: 404, message: "Producto no encontrado" };

  if (isEscolar && producto.requiere_autorizacion) {
    throw { status: 403, message: "No tenés acceso a este producto" };
  }

  const depositos = await all(`
    SELECT d.nombre as deposito, sd.cantidad
    FROM stock_deposito sd
    JOIN deposito d ON d.id_deposito = sd.id_deposito
    WHERE sd.id_producto = $1 AND sd.cantidad > 0
  `, [id]);

  const vencimientos = await all(`
    SELECT d.nombre as deposito, ms.fecha_vencimiento, ms.cantidad
    FROM movimiento_stock ms
    JOIN deposito d ON d.id_deposito = ms.id_deposito
    WHERE ms.id_producto = $1 AND ms.tipo = 'ingreso' AND ms.fecha_vencimiento IS NOT NULL
    ORDER BY ms.fecha_vencimiento ASC
  `, [id]);

  return { depositos, vencimientos };
}

module.exports = {
  getProductos,
  getCategorias,
  getProductoById,
  getProductoStockDetalle
};
