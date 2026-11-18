const { all, run, pool } = require("../../db.pg");
const { ensureEntregasSchema, parsePositiveInt } = require("./entregaHelpers");
const { getSolicitudRetiro } = require("./retiroCommonService");

async function aceptarSolicitudRetiro(solicitudIdQuery, userId) {
  await ensureEntregasSchema();

  const solicitudId = parsePositiveInt(solicitudIdQuery);
  if (!solicitudId) throw { status: 400, message: "Solicitud inválida" };

  const solicitud = await getSolicitudRetiro(solicitudId);
  if (!solicitud) throw { status: 404, message: "Solicitud de retiro no encontrada" };

  if (solicitud.estado !== "pendiente") {
    throw { status: 400, message: "Solo se pueden aceptar solicitudes pendientes" };
  }

  await run(`UPDATE solicitud_retiro SET estado = 'aceptada', id_usuario_acepta = ?, fecha_aceptacion = NOW() WHERE id = ?`, [userId, solicitudId]);

  return await getSolicitudRetiro(solicitudId);
}

async function getSolicitudesPendientes() {
  await ensureEntregasSchema();

  const rows = await all(`
    SELECT id
    FROM solicitud_retiro
    WHERE estado IN ('pendiente', 'aceptada')
    ORDER BY fecha_retiro ASC, created_at ASC
  `);

  const solicitudes = [];
  for (const row of rows) {
    const solicitud = await getSolicitudRetiro(row.id);
    if (solicitud) solicitudes.push(solicitud);
  }

  return solicitudes;
}

async function getSolicitudesEntregadas(user) {
  await ensureEntregasSchema();

  let rows;
  if (user.role === "directivo") {
    rows = await all(
      "SELECT id FROM solicitud_retiro WHERE id_usuario_solicitante = ? AND estado = 'entregado' ORDER BY fecha_entrega DESC NULLS LAST, created_at DESC",
      [user.sub]
    );
  } else {
    rows = await all(
      "SELECT id FROM solicitud_retiro WHERE estado = 'entregado' ORDER BY fecha_entrega DESC NULLS LAST, created_at DESC LIMIT 200",
      []
    );
  }

  const solicitudes = [];
  for (const row of rows) {
    const sol = await getSolicitudRetiro(row.id);
    if (sol) solicitudes.push(sol);
  }

  return solicitudes;
}

async function getComprobanteRetiro(id, user) {
  await ensureEntregasSchema();

  const solicitud = await getSolicitudRetiro(id);
  if (!solicitud) {
    throw { status: 404, message: "Solicitud de retiro no encontrada" };
  }

  if (user.role === "directivo" && solicitud.id_usuario_solicitante !== Number(user.sub)) {
    throw { status: 403, message: "No tenés acceso a este comprobante" };
  }

  return solicitud;
}

async function entregarSolicitudRetiro(solicitudIdQuery, userId) {
  await ensureEntregasSchema();

  const solicitudId = parsePositiveInt(solicitudIdQuery);
  if (!solicitudId) {
    throw { status: 400, message: "Solicitud inválida" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const solicitud = await getSolicitudRetiro(solicitudId, client);
    if (!solicitud) {
      throw { status: 404, message: "Solicitud de retiro no encontrada" };
    }

    if (!(solicitud.estado === "pendiente" || solicitud.estado === "aceptada")) {
      throw { status: 400, message: "La solicitud ya fue procesada" };
    }

    const pedidoRes = await client.query(`
      SELECT id_pedido, id_institucion, COALESCE(tipo, 'anual') AS tipo
      FROM pedido
      WHERE id_pedido = $1
        AND estado = 'aprobado'
        AND (
          (COALESCE(tipo, 'anual') = 'anual' AND aprobado_director_area = TRUE)
          OR COALESCE(tipo, 'anual') = 'refuerzo'
        )
    `, [solicitud.id_pedido]);

    if (!pedidoRes.rowCount) {
      throw { status: 400, message: "El pedido anual ya no está disponible para entregar" };
    }

    const movimientosIds = [];
    const cargoRetira = solicitud.retira_tipo === "otro"
      ? `Otro: ${solicitud.retira_nombre} - DNI ${solicitud.retira_dni}`
      : "Directivo";

    for (const item of solicitud.items) {
      const productoRes = await client.query(
        "SELECT id_producto, nombre, COALESCE(stock_actual, 0) AS stock_actual FROM producto WHERE id_producto = $1 FOR UPDATE",
        [item.producto_id]
      );
      const producto = productoRes.rows[0];

      if (!producto) {
        throw { status: 404, message: `Producto ${item.producto_id} no encontrado` };
      }

      const stockDepRes = await client.query(
        "SELECT cantidad FROM stock_deposito WHERE id_deposito = 1 AND id_producto = $1 FOR UPDATE",
        [item.producto_id]
      );
      const stockDep = stockDepRes.rows[0]?.cantidad || 0;

      const detalleRes = await client.query(`
        SELECT cantidad_solicitada
        FROM detalle_pedido
        WHERE id_pedido = $1 AND id_producto = $2
      `, [solicitud.id_pedido, item.producto_id]);

      if (!detalleRes.rowCount) {
        throw { status: 400, message: `${producto.nombre} no pertenece al pedido anual` };
      }

      const entregadoRes = await client.query(`
        SELECT COALESCE(SUM(cantidad_entregada), 0) AS total
        FROM pedido_entrega
        WHERE id_pedido = $1 AND id_producto = $2
      `, [solicitud.id_pedido, item.producto_id]);

      const cantidadPedido = Number(detalleRes.rows[0].cantidad_solicitada || 0);
      const entregadoTotal = Number(entregadoRes.rows[0]?.total || 0);
      const cantidad = Number(item.cantidad_solicitada || 0);

      if (entregadoTotal + cantidad > cantidadPedido) {
        throw {
          status: 400,
          message: `La entrega de ${producto.nombre} supera el saldo pendiente del pedido`
        };
      }

      if (Number(stockDep) < cantidad) {
        throw {
          status: 400,
          message: `Stock insuficiente en Depósito Central para ${producto.nombre}. Disponible: ${stockDep}, solicitado: ${cantidad}`
        };
      }

      await client.query(
        "UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = 1 AND id_producto = $2",
        [cantidad, item.producto_id]
      );

      const movResult = await client.query(`
        INSERT INTO movimiento_stock
          (id_producto, tipo, cantidad, estado_producto, cargo_retira, id_institucion, id_usuario, motivo, fecha_movimiento, id_deposito)
        VALUES ($1, 'egreso', $2, 'nuevo', $3, $4, $5, $6, NOW(), 1)
        RETURNING id_movimiento
      `, [
        item.producto_id,
        cantidad,
        cargoRetira,
        solicitud.id_institucion,
        userId,
        `Entrega de solicitud de retiro #${solicitud.id} - pedido ${pedidoRes.rows[0].tipo} #${solicitud.id_pedido}`
      ]);

      const idMovimiento = movResult.rows[0].id_movimiento;
      movimientosIds.push(idMovimiento);

      await client.query(`
        INSERT INTO pedido_entrega
          (id_pedido, id_movimiento, id_producto, cantidad_entregada, id_usuario, observaciones, id_solicitud_retiro)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        solicitud.id_pedido,
        idMovimiento,
        item.producto_id,
        cantidad,
        userId,
        solicitud.observaciones || null,
        solicitud.id
      ]);

      await client.query(`
        UPDATE solicitud_retiro_detalle
        SET cantidad_entregada = $1,
            id_movimiento = $2
        WHERE id_solicitud_retiro = $3 AND id_producto = $4
      `, [cantidad, idMovimiento, solicitud.id, item.producto_id]);
    }

    const itemsTotalesRes = await client.query(`
      SELECT dp.id_producto, dp.cantidad_solicitada
      FROM detalle_pedido dp
      WHERE dp.id_pedido = $1
    `, [solicitud.id_pedido]);

    let pedidoCompleto = true;
    for (const itemTotal of itemsTotalesRes.rows) {
      const entregadoRes = await client.query(`
        SELECT COALESCE(SUM(cantidad_entregada), 0) AS total
        FROM pedido_entrega
        WHERE id_pedido = $1 AND id_producto = $2
      `, [solicitud.id_pedido, itemTotal.id_producto]);

      if (Number(entregadoRes.rows[0]?.total || 0) < Number(itemTotal.cantidad_solicitada)) {
        pedidoCompleto = false;
        break;
      }
    }

    if (pedidoCompleto) {
      await client.query("UPDATE pedido SET estado = 'finalizado' WHERE id_pedido = $1", [solicitud.id_pedido]);
    }

    await client.query(`
      UPDATE solicitud_retiro
      SET estado = 'entregado',
          id_usuario_entrega = $1,
          fecha_entrega = NOW()
      WHERE id = $2
    `, [userId, solicitud.id]);

    await client.query("COMMIT");

    const comprobante = await getSolicitudRetiro(solicitud.id);
    return {
      movimientos: movimientosIds,
      pedido_completo: pedidoCompleto,
      solicitud: comprobante
    };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  aceptarSolicitudRetiro,
  getSolicitudesPendientes,
  getSolicitudesEntregadas,
  getComprobanteRetiro,
  entregarSolicitudRetiro
};
