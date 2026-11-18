const { pool } = require("../../db.pg");
const { badRequest, ensureEntregasSchema } = require("./entregaHelpers");
const {
  parseEnvioMultiplePayload,
  resolveOrCreateSedeDeposito,
  validateSolicitudesAndSaldos
} = require("./envioDeptoHelpers");

async function registrarEgresoMultipleEnvio(userId, body) {
  await ensureEntregasSchema();

  const {
    departamentoValue,
    anioValue,
    depositoId,
    observaciones,
    porSolicitud,
    totalPorProducto,
    solicitudIds,
    isEscuelaSede,
    id_institucion_sede
  } = parseEnvioMultiplePayload(body);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const depositoSedeId = isEscuelaSede
      ? await resolveOrCreateSedeDeposito(client, id_institucion_sede)
      : null;

    const solicitudesMap = await validateSolicitudesAndSaldos(client, {
      solicitudIds,
      departamentoValue,
      porSolicitud
    });

    const stockRes = await client.query(
      `SELECT id_producto, cantidad
       FROM stock_deposito
       WHERE id_deposito = $1
         AND id_producto = ANY($2::int[])
       FOR UPDATE`,
      [depositoId, [...totalPorProducto.keys()]]
    );
    const stockMap = new Map(stockRes.rows.map((row) => [Number(row.id_producto), Number(row.cantidad || 0)]));

    for (const [productoId, total] of totalPorProducto.entries()) {
      const disponible = Number(stockMap.get(productoId) || 0);
      if (disponible < total) {
        throw badRequest(`Stock insuficiente para producto ${productoId}. Disponible: ${disponible}`);
      }
    }

    const solicitudesEntregadas = new Set();
    const solicitudesAceptadas = new Set();
    let movimientosCreados = 0;

    const loteResult = await client.query(
      `INSERT INTO distribucion_lote
        (anio, zona_id, id_deposito, estado, observaciones, usuario_id, origen, departamento)
       VALUES ($1, NULL, $2, 'en_transito', $3, $4, 'solicitud_envio', $5)
       RETURNING id`,
      [
        anioValue,
        isEscuelaSede ? depositoSedeId : depositoId,
        observaciones || `Envío por departamento ${departamentoValue}`,
        userId,
        departamentoValue,
      ]
    );
    const loteId = Number(loteResult.rows[0].id);
    const loteItemsMap = new Map();

    for (const [solicitudId, items] of porSolicitud.entries()) {
      const solicitudData = solicitudesMap.get(solicitudId);

      if (solicitudData.estado === "pendiente") {
        await client.query(
          `UPDATE solicitud_retiro
           SET estado = 'aceptada', id_usuario_acepta = $1, fecha_aceptacion = NOW()
           WHERE id = $2`,
          [userId, solicitudId]
        );
        solicitudesAceptadas.add(solicitudId);
      }

      for (const item of items) {
        const movimiento = await client.query(
          `INSERT INTO movimiento_stock
             (id_producto, tipo, cantidad, estado_producto, cargo_retira, id_institucion, id_usuario, motivo, fecha_movimiento, id_deposito)
           VALUES ($1, 'egreso', $2, 'nuevo', $3, $4, $5, $6, NOW(), $7)
           RETURNING id_movimiento`,
          [
            item.id_producto,
            item.cantidad,
            isEscuelaSede ? `Traslado a Sede ${departamentoValue}` : `Envio por departamento ${departamentoValue}`,
            solicitudData.id_institucion,
            userId,
            observaciones || (isEscuelaSede ? `Traslado a Escuela Sede - Solicitud #${solicitudId}` : `Entrega por envío - Solicitud #${solicitudId} (${departamentoValue})`),
            depositoId,
          ]
        );
        const movimientoId = Number(movimiento.rows[0].id_movimiento);
        movimientosCreados += 1;

        await client.query(
          `INSERT INTO pedido_entrega
             (id_pedido, id_movimiento, id_producto, cantidad_entregada, id_usuario, observaciones, id_solicitud_retiro)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            solicitudData.id_pedido,
            movimientoId,
            item.id_producto,
            item.cantidad,
            userId,
            observaciones || null,
            solicitudId,
          ]
        );

        const updateRes = await client.query(
          `UPDATE solicitud_retiro_detalle
           SET cantidad_entregada = COALESCE(cantidad_entregada, 0) + $1,
               id_movimiento = $2
           WHERE id_solicitud_retiro = $3 AND id_producto = $4`,
          [item.cantidad, movimientoId, solicitudId, item.id_producto]
        );

        if (updateRes.rowCount === 0) {
          await client.query(
            `INSERT INTO solicitud_retiro_detalle
               (id_solicitud_retiro, id_producto, cantidad_solicitada, cantidad_entregada, id_movimiento)
             VALUES ($1, $2, 0, $3, $4)`,
            [solicitudId, item.id_producto, item.cantidad, movimientoId]
          );
        }

        const loteKey = `${solicitudData.id_institucion}:${item.id_producto}`;
        loteItemsMap.set(loteKey, {
          id_institucion: solicitudData.id_institucion,
          id_producto: item.id_producto,
          amount: Number((loteItemsMap.get(loteKey)?.amount || 0) + Number(item.cantidad || 0)),
        });
      }

      const pendientesRes = await client.query(
        `SELECT COUNT(*)::int AS pendientes
         FROM solicitud_retiro_detalle
         WHERE id_solicitud_retiro = $1
           AND COALESCE(cantidad_entregada, 0) < cantidad_solicitada`,
        [solicitudId]
      );

      if (Number(pendientesRes.rows[0]?.pendientes || 0) === 0) {
        await client.query(
          `UPDATE solicitud_retiro
           SET estado = $1,
               id_usuario_entrega = $2,
               fecha_entrega = NOW(),
               id_usuario_acepta = COALESCE(id_usuario_acepta, $2),
               fecha_aceptacion = COALESCE(fecha_aceptacion, NOW())
           WHERE id = $3`,
          [isEscuelaSede ? "en_sede" : "entregado", userId, solicitudId]
        );
        solicitudesEntregadas.add(solicitudId);
      }
    }

    for (const [productoId, total] of totalPorProducto.entries()) {
      await client.query(
        `UPDATE stock_deposito
         SET cantidad = cantidad - $1
         WHERE id_deposito = $2 AND id_producto = $3`,
        [total, depositoId, productoId]
      );

      if (isEscuelaSede && depositoSedeId) {
        await client.query(
          `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
           VALUES ($1, $2, $3)
           ON CONFLICT (id_deposito, id_producto) DO UPDATE SET cantidad = stock_deposito.cantidad + $3`,
          [depositoSedeId, productoId, total]
        );
      }
    }

    for (const loteItem of loteItemsMap.values()) {
      await client.query(
        `INSERT INTO distribucion_lote_item
           (lote_id, id_institucion, id_producto, cantidad_planificada, cantidad_recibida, estado_recepcion)
         VALUES ($1, $2, $3, $4, 0, 'pendiente')`,
        [
          loteId,
          Number(loteItem.id_institucion),
          Number(loteItem.id_producto),
          Number(loteItem.amount || 0),
        ]
      );
    }

    await client.query("COMMIT");

    return {
      lote_id: loteId,
      departamento: departamentoValue,
      movimientos_creados: movimientosCreados,
      solicitudes_aceptadas: [...solicitudesAceptadas],
      solicitudes_entregadas: [...solicitudesEntregadas],
      total_productos: totalPorProducto.size,
      total_cantidad: [...totalPorProducto.values()].reduce((acc, value) => acc + value, 0),
    };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  registrarEgresoMultipleEnvio
};
