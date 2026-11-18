const { all, pool } = require("../../db.pg");

async function ensureBajaMovimientosSchema(client = pool) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS baja_movimientos (
      id SERIAL PRIMARY KEY,
      id_producto INTEGER NOT NULL,
      cantidad INTEGER NOT NULL DEFAULT 1,
      motivo TEXT,
      foto_path TEXT,
      id_usuario INTEGER,
      id_deposito INTEGER,
      estado VARCHAR(50) DEFAULT 'pendiente',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS baja_status_history (
      id SERIAL PRIMARY KEY,
      baja_id INTEGER NOT NULL,
      estado_anterior VARCHAR(50),
      estado_nuevo VARCHAR(50),
      usuario_id INTEGER,
      comentarios TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  const columnsRes = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'baja_movimientos'
  `);

  const columns = new Set(columnsRes.rows.map((row) => row.column_name));

  if (!columns.has("id_deposito")) {
    await client.query(`
      ALTER TABLE public.baja_movimientos
      ADD COLUMN IF NOT EXISTS id_deposito INTEGER
    `);
    columns.add("id_deposito");
  }

  return {
    createdColumn: columns.has("createdAt") ? '"createdAt"' : "created_at",
  };
}

async function registrarBaja(user, body, file) {
  const client = await pool.connect();
  try {
    await ensureBajaMovimientosSchema(client);

    const { producto_id, cantidad = 1, motivo, id_deposito } = body;
    const cantidadNum = parseInt(cantidad, 10) || 1;
    const depositoId = parseInt(id_deposito, 10);

    if (!producto_id) {
      throw { status: 400, message: "Falta producto_id" };
    }
    if (isNaN(depositoId)) {
      throw { status: 400, message: "Falta id_deposito o es inválido" };
    }

    if (!file) {
      throw { status: 400, message: "La fotografía es obligatoria para justificar la baja (rotura, vencimiento, etc.)" };
    }

    const prodRes = await client.query(
      "SELECT id_producto, nombre FROM producto WHERE id_producto = $1",
      [producto_id]
    );
    if (prodRes.rowCount === 0) {
      throw { status: 404, message: "Producto no encontrado" };
    }

    const stockDepRes = await client.query(
      "SELECT cantidad FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2",
      [depositoId, producto_id]
    );
    const stockDisponible = stockDepRes.rows[0]?.cantidad || 0;

    if (stockDisponible < cantidadNum) {
      throw { status: 400, message: `Stock insuficiente en el depósito origen. Disponible: ${stockDisponible}, solicitado para baja: ${cantidadNum}` };
    }

    await client.query("BEGIN");

    const fotoPath = `/uploads/${file.filename}`;

    const bajaRes = await client.query(
      "INSERT INTO baja_movimientos (id_producto, cantidad, motivo, foto_path, id_usuario, id_deposito, estado) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
      [producto_id, cantidadNum, motivo || null, fotoPath, user.sub, depositoId, "pendiente"]
    );

    await client.query(
      "INSERT INTO baja_status_history (baja_id, estado_anterior, estado_nuevo, usuario_id, comentarios) VALUES ($1, $2, $3, $4, $5)",
      [bajaRes.rows[0].id, null, "pendiente", user.sub, "Solicitud de baja creada"]
    );

    await client.query("COMMIT");

    return { baja_id: bajaRes.rows[0].id, estado: "pendiente" };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function autorizarBaja(id_baja, user, accion) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const bajaRes = await client.query("SELECT * FROM baja_movimientos WHERE id = $1 FOR UPDATE", [id_baja]);
    if (bajaRes.rowCount === 0) {
      throw { status: 404, message: "Solicitud de baja no encontrada" };
    }
    const baja = bajaRes.rows[0];

    if (baja.estado !== "pendiente") {
      throw { status: 400, message: `La solicitud no está pendiente (estado actual: ${baja.estado})` };
    }

    if (accion === "rechazar") {
      await client.query("UPDATE baja_movimientos SET estado = 'rechazada' WHERE id = $1", [id_baja]);
      await client.query(
        "INSERT INTO baja_status_history (baja_id, estado_anterior, estado_nuevo, usuario_id, comentarios) VALUES ($1, $2, $3, $4, $5)",
        [id_baja, "pendiente", "rechazada", user.sub, "Solicitud rechazada"]
      );
      await client.query("COMMIT");
      return { message: "Baja rechazada" };
    }

    if (accion !== "aprobar") {
      throw { status: 400, message: "Acción inválida" };
    }

    let depRes = await client.query("SELECT id_deposito FROM deposito WHERE nombre ILIKE '%desguace%' LIMIT 1");
    if (depRes.rowCount === 0) {
      depRes = await client.query("SELECT id_deposito FROM deposito WHERE id_deposito > 0 ORDER BY id_deposito LIMIT 1");
    }
    if (depRes.rowCount === 0) {
      throw { status: 500, message: "No existe un depósito de desguace configurado en el sistema" };
    }
    const idDesguace = depRes.rows[0].id_deposito;

    const stockDepRes = await client.query(
      "SELECT cantidad FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2",
      [baja.id_deposito, baja.id_producto]
    );
    const stockDisponible = stockDepRes.rows[0]?.cantidad || 0;
    if (stockDisponible < baja.cantidad) {
      throw { status: 400, message: `Stock insuficiente en el depósito origen. Disponible: ${stockDisponible}, solicitado: ${baja.cantidad}` };
    }

    await client.query("UPDATE baja_movimientos SET estado = 'aprobada' WHERE id = $1", [id_baja]);

    const movSalida = await client.query(
      `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, estado_producto, id_usuario, motivo, id_deposito, id_deposito_destino, fecha_movimiento)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) RETURNING id_movimiento`,
      [baja.id_producto, "egreso", baja.cantidad, "dañado", user.sub, `Aprobación Baja #${id_baja} (traslado a desguace): ${baja.motivo || ""}`, baja.id_deposito, idDesguace]
    );

    const movEntrada = await client.query(
      `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, estado_producto, id_usuario, motivo, id_deposito, fecha_movimiento)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW()) RETURNING id_movimiento`,
      [baja.id_producto, "ingreso", baja.cantidad, "dañado", user.sub, `Ingreso por Baja #${id_baja}: ${baja.motivo || ""}`, idDesguace]
    );

    await client.query(
      "UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3",
      [baja.cantidad, baja.id_deposito, baja.id_producto]
    );

    await client.query(
      `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad) 
       VALUES ($1, $2, $3) 
       ON CONFLICT (id_deposito, id_producto) 
       DO UPDATE SET cantidad = stock_deposito.cantidad + $3`,
      [idDesguace, baja.id_producto, baja.cantidad]
    );

    await client.query(
      "INSERT INTO baja_status_history (baja_id, estado_anterior, estado_nuevo, usuario_id, comentarios) VALUES ($1, $2, $3, $4, $5)",
      [id_baja, "pendiente", "aprobada", user.sub, "Solicitud aprobada y enviada a desguace"]
    );

    await client.query("COMMIT");
    return { baja_id: id_baja, movimiento_salida: movSalida.rows[0].id_movimiento, movimiento_entrada: movEntrada.rows[0].id_movimiento };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function listarBajas(queryParams) {
  const { id_deposito, producto_id, desde, hasta, limit = 50, offset = 0 } = queryParams;
  const bajaSchema = await ensureBajaMovimientosSchema();
  const createdExpr = bajaSchema.createdColumn ? `b.${bajaSchema.createdColumn}` : "NOW()";

  let query = `
    SELECT 
      b.id,
      b.id_producto,
      p.nombre as producto_nombre,
      p.unidad_medida,
      b.cantidad,
      b.motivo,
      b.foto_path,
      b.id_usuario,
      u.nombre as usuario_nombre,
      b.id_deposito,
      d.nombre as deposito_nombre,
      b.estado,
      ${createdExpr} as created_at
    FROM baja_movimientos b
    LEFT JOIN producto p ON b.id_producto = p.id_producto
    LEFT JOIN usuario u ON b.id_usuario = u.id_usuario
    LEFT JOIN deposito d ON b.id_deposito = d.id_deposito
    WHERE 1 = 1
  `;
  const params = [];
  let paramIndex = 1;

  if (id_deposito) {
    query += ` AND b.id_deposito = $${paramIndex++}`;
    params.push(parseInt(id_deposito, 10));
  }

  if (producto_id) {
    query += ` AND b.id_producto = $${paramIndex++}`;
    params.push(parseInt(producto_id, 10));
  }

  if (desde) {
    query += ` AND ${createdExpr} >= $${paramIndex++}`;
    params.push(desde);
  }

  if (hasta) {
    query += ` AND ${createdExpr} <= $${paramIndex++}`;
    params.push(hasta);
  }

  query += ` ORDER BY ${createdExpr} DESC, b.id DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
  params.push(parseInt(limit, 10), parseInt(offset, 10));

  return await all(query, params);
}

async function obtenerHistorialBaja(id_baja) {
  return await all(`
    SELECT h.*, u.nombre as usuario_nombre
    FROM baja_status_history h
    LEFT JOIN usuario u ON h.usuario_id = u.id_usuario
    WHERE h.baja_id = $1
    ORDER BY h.created_at ASC
  `, [id_baja]);
}

module.exports = {
  ensureBajaMovimientosSchema,
  registrarBaja,
  autorizarBaja,
  listarBajas,
  obtenerHistorialBaja
};
