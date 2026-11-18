const { all, get, run, pool } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const {
  evaluateRefuerzoRouting,
  ensurePedidosSchema,
  getEstadoEntregadoDb,
  supervisorHasAssignedInstitution
} = require("./helpers");

async function updateEstadoPedido(id, data, user) {
  await ensurePedidosSchema();

  const { estado, motivo } = data;
  const estadosValidos = ["pendiente", "aprobado", "rechazado", "cancelado", "entregado", "aclaracion"];
  if (!estadosValidos.includes(estado)) throw { status: 400, message: "Estado inválido" };

  const pedido = await get(
    "SELECT id_pedido as id, estado::text as estado_db, id_institucion, COALESCE(tipo, 'anual') as tipo FROM pedido WHERE id_pedido = ?",
    [id]
  );

  if (!pedido) throw { status: 404, message: "Pedido no encontrado" };

  const estadoEntregadoDb = await getEstadoEntregadoDb();
  const estadoObjetivoDb = estado === "entregado" ? estadoEntregadoDb : estado;
  const pedidoYaEntregado = pedido.estado_db === "entregado" || pedido.estado_db === "finalizado";
  const solicitaAclaracion = estado === "aclaracion";

  const transicionSupervisor = solicitaAclaracion || estadoObjetivoDb === "aprobado" || estadoObjetivoDb === "rechazado";

  if (transicionSupervisor) {
    const isSupervisorFlow = user.role === "supervisor" || user.role === "master";
    if (!isSupervisorFlow) throw { status: 403, message: "Solo un supervisor puede aprobar o rechazar pedidos" };

    if (user.role === "supervisor" && !(await supervisorHasAssignedInstitution(user.sub, pedido.id_institucion))) {
      throw { status: 403, message: "El pedido no pertenece a una escuela asignada a este supervisor" };
    }

    if (pedido.estado_db !== "pendiente") throw { status: 400, message: "Solo se pueden aprobar o rechazar pedidos pendientes" };

    const motivoSupervisor = String(motivo || "").trim() || null;
    const esPedidoAnual = (pedido.tipo || "anual") === "anual";

    if (!esPedidoAnual && estadoObjetivoDb === "aprobado") {
      const detalleRefuerzo = await all("SELECT id_producto, cantidad_solicitada AS cantidad FROM detalle_pedido WHERE id_pedido = ?", [id]);
      const routingRefuerzo = await evaluateRefuerzoRouting(
        detalleRefuerzo.map((item) => ({
          producto_id: Number(item.id_producto),
          cantidad: Number(item.cantidad || 0)
        }))
      );

      for (const item of routingRefuerzo.detalleEvaluado) {
        await run(
          "UPDATE detalle_pedido SET requiere_licitacion = ?, stock_disponible_relevado = ? WHERE id_pedido = ? AND id_producto = ?",
          [item.requiere_licitacion, item.stock_disponible_relevado, id, item.producto_id]
        );
      }
      const hasEstadoAbastecimiento = await columnExists('pedido', 'estado_abastecimiento');
      if (hasEstadoAbastecimiento) {
        await run(
          "UPDATE pedido SET requiere_licitacion = ?, estado_abastecimiento = ? WHERE id_pedido = ?",
          [routingRefuerzo.requiereLicitacion, routingRefuerzo.estadoAbastecimiento, id]
        );
      } else {
        await run(
          "UPDATE pedido SET requiere_licitacion = ? WHERE id_pedido = ?",
          [routingRefuerzo.requiereLicitacion, id]
        );
      }
    }

    if (solicitaAclaracion) {
      if (!motivoSupervisor) throw { status: 400, message: "Debés ingresar una aclaración para enviar la réplica." };

      await run(
        "UPDATE pedido SET aprobado_por_supervisor_id = ?, fecha_aprobacion_supervisor = NOW(), motivo_supervisor = ?, respuesta_supervisor_tipo = 'aclaracion' WHERE id_pedido = ?",
        [user.sub, motivoSupervisor, id]
      );

      return { ok: true, estado: "pendiente", respuesta_supervisor_tipo: "aclaracion" };
    }

    const isDirectApprovalRole = user.role === "admin" || user.role === "master" || user.role === "director_area";
    const nuevoEstado = (estadoObjetivoDb === "aprobado" && esPedidoAnual && !isDirectApprovalRole) ? "pendiente_director" : estadoObjetivoDb;

    if (nuevoEstado === "aprobado") {
      const hasHabilitadoRetiro = await columnExists('pedido', 'habilitado_retiro');
      const updateSql = hasHabilitadoRetiro
        ? "UPDATE pedido SET estado = 'aprobado', aprobado_director_area = TRUE, aprobado_por_supervisor_id = COALESCE(aprobado_por_supervisor_id, ?), fecha_aprobacion_supervisor = COALESCE(fecha_aprobacion_supervisor, NOW()), aprobado_por_director_id = ?, fecha_aprobacion_director = NOW(), motivo_supervisor = NULL, respuesta_supervisor_tipo = 'aprobacion', habilitado_retiro = TRUE WHERE id_pedido = ?"
        : "UPDATE pedido SET estado = 'aprobado', aprobado_director_area = TRUE, aprobado_por_supervisor_id = COALESCE(aprobado_por_supervisor_id, ?), fecha_aprobacion_supervisor = COALESCE(fecha_aprobacion_supervisor, NOW()), aprobado_por_director_id = ?, fecha_aprobacion_director = NOW(), motivo_supervisor = NULL, respuesta_supervisor_tipo = 'aprobacion' WHERE id_pedido = ?";

      await run(updateSql, [user.sub, user.sub, id]);
    } else {
      await run(
        "UPDATE pedido SET estado = ?, aprobado_por_supervisor_id = ?, fecha_aprobacion_supervisor = NOW(), motivo_supervisor = ?, respuesta_supervisor_tipo = ? WHERE id_pedido = ?",
        [nuevoEstado, user.sub, estadoObjetivoDb === "rechazado" ? motivoSupervisor : null, estadoObjetivoDb === "rechazado" ? "rechazo" : "aprobacion", id]
      );
    }

    const hasRequiereLicitacionSelect = await columnExists('pedido', 'requiere_licitacion');
    const requiereLicitacionExpr = hasRequiereLicitacionSelect
      ? "COALESCE(requiere_licitacion, FALSE)"
      : "FALSE";

    const hasEstadoAbastecimientoSelect = await columnExists('pedido', 'estado_abastecimiento');
    const estadoAbastecimientoExpr = hasEstadoAbastecimientoSelect
      ? "COALESCE(estado_abastecimiento, 'stock_disponible')"
      : "'stock_disponible'";

    const pedidoActualizado = await get(
      `SELECT ${requiereLicitacionExpr} AS requiere_licitacion, ${estadoAbastecimientoExpr} AS estado_abastecimiento FROM pedido WHERE id_pedido = ?`,
      [id]
    );

    return { ok: true, estado: nuevoEstado, requiere_licitacion: Boolean(pedidoActualizado?.requiere_licitacion), estado_abastecimiento: pedidoActualizado?.estado_abastecimiento || 'stock_disponible' };
  }

  if (pedido.estado_db === estadoObjetivoDb) return { ok: true, unchanged: true };

  if (pedidoYaEntregado && estadoObjetivoDb !== estadoEntregadoDb) throw { status: 400, message: "El pedido ya fue entregado y su estado no puede revertirse" };
  if (estadoObjetivoDb === estadoEntregadoDb && pedido.estado_db !== "aprobado") throw { status: 400, message: "Solo se pueden entregar pedidos aprobados por supervisor" };

  if (estadoObjetivoDb === estadoEntregadoDb) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const detalleRes = await client.query("SELECT id_producto, cantidad_solicitada as cantidad FROM detalle_pedido WHERE id_pedido = $1", [id]);

      if (!detalleRes.rows.length) {
        await client.query("ROLLBACK");
        throw { status: 400, message: "El pedido no tiene productos para entregar" };
      }

      for (const item of detalleRes.rows) {
        const cantidad = Number(item.cantidad || 0);
        const updateStock = await client.query(
          "UPDATE producto SET stock_actual = stock_actual - $1 WHERE id_producto = $2 AND stock_actual >= $1 RETURNING id_producto, stock_actual",
          [cantidad, item.id_producto]
        );

        if (!updateStock.rowCount) {
          const stockRow = await client.query("SELECT stock_actual FROM producto WHERE id_producto = $1", [item.id_producto]);
          const disponible = Number(stockRow.rows[0]?.stock_actual || 0);
          await client.query("ROLLBACK");
          throw { status: 400, message: `Stock insuficiente para entregar pedido. Producto ${item.id_producto}: solicitado ${cantidad}, disponible ${disponible}` };
        }

        await client.query(
          `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
           VALUES (1, $2, 0)
           ON CONFLICT (id_deposito, id_producto)
           DO UPDATE SET cantidad = GREATEST(0, stock_deposito.cantidad - $1)`,
          [cantidad, item.id_producto]
        );

        await client.query(
          "INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_institucion, id_usuario, motivo) VALUES ($1, $2, 'egreso', $3, $4, $5)",
          [item.id_producto, cantidad, pedido.id_institucion, user.sub, `Entrega de pedido #${id}`]
        );
      }

      await client.query("UPDATE pedido SET estado = $1 WHERE id_pedido = $2", [estadoObjetivoDb, id]);
      await client.query("COMMIT");
      return { ok: true };
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }
  }

  await run("UPDATE pedido SET estado = ? WHERE id_pedido = ?", [estadoObjetivoDb, id]);
  return { ok: true };
}

async function cancelarPedido(id, user) {
  const pedido = await get("SELECT id_usuario_solicitante as usuario_id, estado FROM pedido WHERE id_pedido = ?", [id]);
  if (!pedido) throw { status: 404, message: "Pedido no encontrado" };
  if (user.role === "directivo" && pedido.usuario_id !== user.sub) throw { status: 403, message: "No podés cancelar este pedido" };
  if (pedido.estado !== "pendiente") throw { status: 400, message: "Solo se pueden cancelar pedidos pendientes" };

  await run("UPDATE pedido SET estado = 'cancelado' WHERE id_pedido = ?", [id]);
  return { ok: true };
}

async function aprobarDirector(id, data, user) {
  const { decision } = data;
  const pedido = await get("SELECT id_pedido, estado::text, id_institucion FROM pedido WHERE id_pedido = ?", [id]);
  if (!pedido) throw { status: 404, message: "Pedido no encontrado" };
  if (pedido.estado !== "pendiente_director") throw { status: 400, message: "Solo se pueden aprobar pedidos pendientes de aprobación del Director." };

  if (decision === 'rechazar') {
    await run(
      "UPDATE pedido SET estado = 'rechazado', aprobado_director_area = FALSE, aprobado_por_director_id = ?, fecha_aprobacion_director = NOW() WHERE id_pedido = ?",
      [user.sub, id]
    );
    return { ok: true, estado: 'rechazado' };
  }

  const hasHabilitadoRetiro = await columnExists('pedido', 'habilitado_retiro');
  const updateSql = hasHabilitadoRetiro
    ? "UPDATE pedido SET estado = 'aprobado', aprobado_director_area = TRUE, aprobado_por_director_id = ?, fecha_aprobacion_director = NOW(), habilitado_retiro = TRUE WHERE id_pedido = ?"
    : "UPDATE pedido SET estado = 'aprobado', aprobado_director_area = TRUE, aprobado_por_director_id = ?, fecha_aprobacion_director = NOW() WHERE id_pedido = ?";

  await run(updateSql, [user.sub, id]);
  return { ok: true, estado: 'aprobado', habilitado_retiro: true };
}

module.exports = {
  updateEstadoPedido,
  cancelarPedido,
  aprobarDirector
};
