const { all, get, run } = require("../../db.pg");
const { columnExists, tableExists: hasTable } = require("../../utils/schemaCache");

let orphanHealingDone = false;
async function healOrphanProducts() {
  if (orphanHealingDone) return;
  try {
    const hasSd = await hasTable('stock_deposito');
    if (!hasSd) return;

    const [hasTipo, hasTipoDeposito] = await Promise.all([
      columnExists('deposito', 'tipo'),
      columnExists('deposito', 'tipo_deposito')
    ]);
    let tipoCond = "FALSE";
    let centralCond = "FALSE";
    if (hasTipo && hasTipoDeposito) {
      tipoCond = "tipo = 'centro_civico' OR tipo_deposito = 'centro_civico'";
      centralCond = "tipo = 'central' OR tipo_deposito = 'central'";
    } else if (hasTipo) {
      tipoCond = "tipo = 'centro_civico'";
      centralCond = "tipo = 'central'";
    } else if (hasTipoDeposito) {
      tipoCond = "tipo_deposito = 'centro_civico'";
      centralCond = "tipo_deposito = 'central'";
    }

    // 1. Asignar cualquier producto huérfano sin stock_deposito al Depósito Centro Cívico
    await run(`
      INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
      SELECT 
        (SELECT id_deposito FROM deposito WHERE ${tipoCond} OR nombre ILIKE '%civico%' OR id_deposito = 2 ORDER BY id_deposito ASC LIMIT 1),
        p.id_producto,
        COALESCE(p.stock_actual, 0)
      FROM producto p
      LEFT JOIN stock_deposito sd ON sd.id_producto = p.id_producto
      WHERE sd.id_producto IS NULL
      ON CONFLICT (id_deposito, id_producto) DO NOTHING
      RETURNING id_deposito as id
    `);

    // 2. Corregir cualquier producto con stock inicial creado por operador_civico que fue asignado a central
    await run(`
      UPDATE stock_deposito sd
      SET id_deposito = (SELECT id_deposito FROM deposito WHERE ${tipoCond} OR nombre ILIKE '%civico%' OR id_deposito = 2 ORDER BY id_deposito ASC LIMIT 1)
      FROM movimiento_stock ms
      JOIN usuario u ON ms.id_usuario = u.id_usuario
      WHERE sd.id_producto = ms.id_producto
        AND sd.id_deposito = (SELECT id_deposito FROM deposito WHERE ${centralCond} OR id_deposito = 1 ORDER BY id_deposito ASC LIMIT 1)
        AND u.role = 'operador_civico'
        AND ms.motivo = 'Stock inicial catálogo'
    `);

    await run(`
      UPDATE movimiento_stock ms
      SET id_deposito = (SELECT id_deposito FROM deposito WHERE ${tipoCond} OR nombre ILIKE '%civico%' OR id_deposito = 2 ORDER BY id_deposito ASC LIMIT 1)
      FROM usuario u
      WHERE ms.id_usuario = u.id_usuario
        AND u.role = 'operador_civico'
        AND ms.motivo = 'Stock inicial catálogo'
    `);

    orphanHealingDone = true;
  } catch (err) {
    console.warn('[healOrphanProducts error]', err.message);
  }
}

async function getProductos(user) {
  await healOrphanProducts();
  const isEscolar = user.role === "operador_escolar";
  const [hasStockDeposito, hasDeposito, hasTipo, hasTipoDeposito, hasCreatedAt, hasUpdatedAt] = await Promise.all([
    hasTable('stock_deposito'),
    hasTable('deposito'),
    columnExists('deposito', 'tipo'),
    columnExists('deposito', 'tipo_deposito'),
    columnExists('producto', 'created_at'),
    columnExists('producto', 'updated_at')
  ]);

  const createdAtSelect = hasCreatedAt ? 'p.created_at' : 'NULL::timestamp as created_at';
  const updatedAtSelect = hasUpdatedAt ? 'p.updated_at' : 'NULL::timestamp as updated_at';
  const timestampGroupBy = [
    hasCreatedAt ? 'p.created_at' : null,
    hasUpdatedAt ? 'p.updated_at' : null
  ].filter(Boolean).join(', ');
  const timestampGroupByClause = timestampGroupBy ? `, ${timestampGroupBy}` : '';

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
        ${createdAtSelect},
        ${updatedAtSelect},
        c.nombre as categoria_nombre,
        COALESCE(SUM(sd.cantidad), 0) as stock_total,
        COALESCE(SUM(CASE WHEN ${tipoExpr} = 'central' OR d.id_deposito = 1 THEN sd.cantidad ELSE 0 END), 0) as stock_central,
        COALESCE(SUM(CASE WHEN ${tipoExpr} = 'centro_civico' OR d.id_deposito = 2 OR d.nombre ILIKE '%civico%' THEN sd.cantidad ELSE 0 END), 0) as stock_centro_civico,
        COALESCE(SUM(CASE WHEN ${tipoExpr} = 'capsula' THEN sd.cantidad ELSE 0 END), 0) as stock_capsula,
        CASE
          WHEN COALESCE(SUM(CASE WHEN ${tipoExpr} = 'centro_civico' OR d.id_deposito = 2 OR d.nombre ILIKE '%civico%' THEN sd.cantidad ELSE 0 END), 0) > 0 THEN 'Centro Cívico'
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

    const isCivico = user?.role === "operador_civico";
    query += `
      GROUP BY p.id_producto, p.nombre, p.unidad_medida, p.stock_actual, p.stock_minimo, p.id_categoria, p.codigo_sku, p.marca, p.precio_unitario, p.ubicacion_estante, p.descripcion, p.es_perecedero, p.requiere_autorizacion, c.nombre${timestampGroupByClause}
    `;

    if (isCivico) {
      query += ` HAVING COUNT(CASE WHEN ${tipoExpr} = 'centro_civico' OR d.id_deposito = 2 OR d.nombre ILIKE '%civico%' THEN 1 ELSE NULL END) > 0
                    OR EXISTS (
                      SELECT 1 FROM movimiento_stock ms 
                      JOIN deposito d_ms ON d_ms.id_deposito = ms.id_deposito 
                      WHERE ms.id_producto = p.id_producto 
                        AND (${tipoExpr.replace(/d\./g, 'd_ms.')} = 'centro_civico' OR ms.id_deposito = 2 OR d_ms.nombre ILIKE '%civico%')
                    )`;
    }

    query += ` ORDER BY p.id_producto DESC`;

    productos = await all(query, params);

    if (isCivico) {
      productos = productos.map(p => ({
        ...p,
        stock_total: p.stock_centro_civico,
        deposito: 'Centro Cívico'
      }));
    }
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
        ${createdAtSelect},
        ${updatedAtSelect},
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
    if (user?.role === "operador_civico") {
      query += " AND 1=0";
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
