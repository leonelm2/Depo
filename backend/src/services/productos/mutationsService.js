const { get, pool } = require("../../db.pg");
const { tableExists: hasTable } = require("../../utils/schemaCache");

async function createProducto(user, body) {
  const client = await pool.connect();
  try {
    const {
      nombre,
      unidad_medida,
      stock_minimo,
      id_categoria,
      codigo_sku,
      marca,
      precio_unitario,
      ubicacion_estante,
      descripcion,
      es_perecedero,
      requiere_autorizacion
    } = body;

    if (!nombre) {
      throw { status: 400, message: "El nombre es obligatorio" };
    }

    if (nombre.length > 255) {
      throw { status: 400, message: "El nombre es demasiado largo (máximo 255 caracteres)" };
    }

    const stock_actual_val = parseInt(body.stock_actual) || 0;

    await client.query("BEGIN");

    const insertResult = await client.query(
      `INSERT INTO producto (
        nombre, unidad_medida, stock_actual, stock_minimo, id_categoria,
        codigo_sku, marca, precio_unitario, ubicacion_estante, descripcion, es_perecedero, requiere_autorizacion
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id_producto`,
      [
        nombre.trim(),
        unidad_medida ? unidad_medida.trim() : 'unidad',
        stock_actual_val,
        parseInt(stock_minimo) || 0,
        id_categoria || null,
        codigo_sku ? codigo_sku.trim() : null,
        marca ? marca.trim() : null,
        parseFloat(precio_unitario) || 0,
        ubicacion_estante ? ubicacion_estante.trim() : null,
        descripcion ? descripcion.trim() : null,
        Boolean(es_perecedero),
        Boolean(requiere_autorizacion)
      ]
    );

    const newId = insertResult.rows[0].id_producto;

    if (stock_actual_val > 0) {
      const centralResult = await client.query(
        "SELECT id_deposito FROM deposito WHERE COALESCE(tipo, tipo_deposito) = 'central' LIMIT 1"
      );
      const central = centralResult.rows[0];

      if (central) {
        const hasStockDeposito = await hasTable('stock_deposito');
        if (hasStockDeposito) {
          await client.query(
            `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
             VALUES ($1, $2, $3)
             ON CONFLICT (id_deposito, id_producto)
             DO UPDATE SET cantidad = EXCLUDED.cantidad`,
            [central.id_deposito, newId, stock_actual_val]
          );
        }

        const hasMovimientoStock = await hasTable('movimiento_stock');
        if (hasMovimientoStock) {
          const userId = user.id_usuario || user.sub || user.id || null;
          await client.query(
            `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, motivo, id_usuario, id_deposito)
             VALUES ($1, 'ingreso', $2, 'Stock inicial catálogo', $3, $4)`,
            [newId, stock_actual_val, userId, central.id_deposito]
          );
        }
      }
    }

    await client.query("COMMIT");
    return newId;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function updateProducto(id, body) {
  const client = await pool.connect();
  try {
    const {
      nombre,
      unidad_medida,
      stock_minimo,
      id_categoria,
      codigo_sku,
      marca,
      precio_unitario,
      ubicacion_estante,
      descripcion,
      es_perecedero
    } = body;

    const productoResult = await client.query(
      "SELECT * FROM producto WHERE id_producto = $1",
      [id]
    );
    if (productoResult.rows.length === 0) {
      throw { status: 404, message: "Producto no encontrado" };
    }

    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (nombre !== undefined) {
      if (nombre && nombre.length > 255) {
        throw { status: 400, message: "El nombre es demasiado largo (máximo 255 caracteres)" };
      }
      updates.push(`nombre = $${paramIndex++}`);
      params.push(nombre.trim());
    }
    if (unidad_medida !== undefined) {
      updates.push(`unidad_medida = $${paramIndex++}`);
      params.push(unidad_medida ? unidad_medida.trim() : 'unidad');
    }
    if (stock_minimo !== undefined) {
      updates.push(`stock_minimo = $${paramIndex++}`);
      params.push(parseInt(stock_minimo) || 0);
    }
    if (id_categoria !== undefined) {
      updates.push(`id_categoria = $${paramIndex++}`);
      params.push(id_categoria || null);
    }
    if (codigo_sku !== undefined) {
      updates.push(`codigo_sku = $${paramIndex++}`);
      params.push(codigo_sku ? codigo_sku.trim() : null);
    }
    if (marca !== undefined) {
      updates.push(`marca = $${paramIndex++}`);
      params.push(marca ? marca.trim() : null);
    }
    if (precio_unitario !== undefined) {
      updates.push(`precio_unitario = $${paramIndex++}`);
      params.push(parseFloat(precio_unitario) || 0);
    }
    if (ubicacion_estante !== undefined) {
      updates.push(`ubicacion_estante = $${paramIndex++}`);
      params.push(ubicacion_estante ? ubicacion_estante.trim() : null);
    }
    if (descripcion !== undefined) {
      updates.push(`descripcion = $${paramIndex++}`);
      params.push(descripcion ? descripcion.trim() : null);
    }
    if (es_perecedero !== undefined) {
      updates.push(`es_perecedero = $${paramIndex++}`);
      params.push(Boolean(es_perecedero));
    }
    if (body.requiere_autorizacion !== undefined) {
      updates.push(`requiere_autorizacion = $${paramIndex++}`);
      params.push(Boolean(body.requiere_autorizacion));
    }
    if (body.stock_actual !== undefined) {
      updates.push(`stock_actual = $${paramIndex++}`);
      params.push(parseInt(body.stock_actual) || 0);
    }

    if (updates.length === 0) {
      throw { status: 400, message: "No hay campos para actualizar" };
    }

    params.push(id);

    await client.query(
      `UPDATE producto SET ${updates.join(", ")} WHERE id_producto = $${paramIndex}`,
      params
    );

    if (body.stock_actual !== undefined) {
      const stock_val = parseInt(body.stock_actual) || 0;
      const centralResult = await client.query(
        "SELECT id_deposito FROM deposito WHERE COALESCE(tipo, tipo_deposito) = 'central' LIMIT 1"
      );
      const central = centralResult.rows[0];

      if (central) {
        const hasStockDeposito = await hasTable('stock_deposito');
        if (hasStockDeposito) {
          await client.query(
            `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
             VALUES ($1, $2, $3)
             ON CONFLICT (id_deposito, id_producto)
             DO UPDATE SET cantidad = EXCLUDED.cantidad`,
            [central.id_deposito, id, stock_val]
          );
        }
      }
    }

    return { ok: true };
  } finally {
    client.release();
  }
}

async function deleteProducto(id) {
  const idNum = parseInt(id, 10);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    throw { status: 400, message: "ID de producto inválido" };
  }

  const producto = await get("SELECT * FROM producto WHERE id_producto = ?", [idNum]);
  if (!producto) {
    throw { status: 404, message: "Producto no encontrado" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const relatedDeletes = [
      ["movimiento_stock", "id_producto"],
      ["movimientos", "producto_id"],
      ["ajustes", "producto_id"],
      ["asignaciones_stock", "producto_id"],
      ["limite_stock", "id_producto"],
      ["detalle_orden", "id_producto"],
      ["detalle_ingreso", "id_producto"],
      ["detalle_pedido", "id_producto"],
      ["pedidos", "producto_id"],
      ["stock_deposito", "id_producto"],
    ];

    const existingTablesRes = await client.query(
      `SELECT tablename
       FROM pg_tables
       WHERE schemaname = 'public'`
    );
    const existingTables = new Set(existingTablesRes.rows.map((row) => row.tablename));

    for (const [table, column] of relatedDeletes) {
      if (!existingTables.has(table)) {
        continue;
      }

      await client.query(`DELETE FROM ${table} WHERE ${column} = $1`, [idNum]);
    }

    await client.query("DELETE FROM producto WHERE id_producto = $1", [idNum]);
    await client.query("COMMIT");

    return { ok: true };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  createProducto,
  updateProducto,
  deleteProducto
};
