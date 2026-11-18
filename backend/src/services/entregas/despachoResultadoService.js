const { all, get, run, pool } = require("../../db.pg");
const { badRequest, ensureEntregasSchema, parsePositiveInt } = require("./entregaHelpers");

async function despacharEnvioLote(loteIdQuery, userId, body) {
  await ensureEntregasSchema();
  const loteId = parsePositiveInt(loteIdQuery);
  if (!loteId) throw badRequest("ID de lote inválido");

  const lote = await get(`SELECT * FROM distribucion_lote WHERE id = $1`, [loteId]);
  if (!lote) throw { status: 404, message: "Lote de envío no encontrado" };

  if (String(lote.estado) !== "armado") {
    throw badRequest(`El lote #${loteId} no se encuentra en estado 'armado' (Estado actual: ${lote.estado})`);
  }

  const fechaDespacho = body?.fecha_despacho_real ? String(body.fecha_despacho_real).trim() : new Date().toISOString().split("T")[0];
  const obsAdicional = body?.observaciones ? ` | ${String(body.observaciones).trim()}` : "";

  await run(
    `UPDATE distribucion_lote
     SET estado = 'despachado',
         fecha_despacho_real = $2,
         observaciones = COALESCE(observaciones, '') || $3
     WHERE id = $1`,
    [loteId, fechaDespacho, `\n[Despachado camión - Fecha real de salida: ${fechaDespacho}]${obsAdicional}`]
  );

  return { ok: true, lote_id: loteId, estado: "despachado", fecha_despacho_real: fechaDespacho, message: "Lote despachado exitosamente (En tránsito)" };
}

async function registrarResultadoEntrega(loteIdQuery, userId, body) {
  await ensureEntregasSchema();
  const loteId = parsePositiveInt(loteIdQuery);
  if (!loteId) throw badRequest("ID de lote inválido");

  const { resultado, observaciones, items } = body || {};
  const resType = String(resultado || "").trim().toLowerCase();

  if (!["exitosa", "rotura", "retorno_deposito"].includes(resType)) {
    throw badRequest("El resultado de la entrega debe ser 'exitosa', 'rotura' o 'retorno_deposito'");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const loteRes = await client.query(`SELECT * FROM distribucion_lote WHERE id = $1 FOR UPDATE`, [loteId]);
    if (loteRes.rows.length === 0) throw { status: 404, message: "Lote no encontrado" };
    const lote = loteRes.rows[0];

    const itemsRes = await client.query(
      `SELECT dli.*, p.nombre AS producto_nombre
       FROM distribucion_lote_item dli
       JOIN producto p ON p.id_producto = dli.id_producto
       WHERE dli.lote_id = $1`,
      [loteId]
    );
    const loteItems = itemsRes.rows;

    let valeCodigo = null;
    let valeId = null;

    if (resType === "exitosa") {
      await client.query(
        `UPDATE distribucion_lote
         SET estado = 'entregado',
             observaciones = COALESCE(observaciones, '') || E'\n[Resultado: Entrega exitosa] ' || $2
         WHERE id = $1`,
        [loteId, observaciones || ""]
      );

      for (const item of loteItems) {
        await client.query(
          `UPDATE distribucion_lote_item
           SET cantidad_recibida = cantidad_planificada,
               estado_recepcion = 'recibido',
               recibido_at = NOW()
           WHERE id = $1`,
          [item.id]
        );

        const pedRes = await client.query(
          `SELECT id_pedido FROM pedido WHERE id_institucion = $1 AND COALESCE(tipo, 'anual') = 'anual' AND estado = 'aprobado' LIMIT 1`,
          [item.id_institucion]
        );
        if (pedRes.rows.length > 0) {
          const idPedido = Number(pedRes.rows[0].id_pedido);
          await client.query(
            `INSERT INTO pedido_entrega
               (id_pedido, id_producto, cantidad_entregada, id_usuario, observaciones)
             VALUES ($1, $2, $3, $4, $5)`,
            [idPedido, item.id_producto, item.cantidad_planificada, userId, `Entrega directa confirmada Lote #${loteId}`]
          );
        }
      }
    } else if (resType === "rotura") {
      await client.query(
        `UPDATE distribucion_lote
         SET estado = 'con_rotura',
             observaciones = COALESCE(observaciones, '') || E'\n[Resultado: Con roturas] ' || $2
         WHERE id = $1`,
        [loteId, observaciones || ""]
      );

      valeCodigo = `VALE-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const instId = loteItems[0]?.id_institucion || null;
      const valeRes = await client.query(
        `INSERT INTO vale_reposicion (codigo_vale, lote_id, id_institucion, usuario_id, motivo)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [valeCodigo, loteId, instId, userId, observaciones || "Reposición por daños/rotura durante el transporte"]
      );
      valeId = Number(valeRes.rows[0].id);

      const itemsInputMap = new Map();
      if (Array.isArray(items)) {
        for (const it of items) {
          itemsInputMap.set(`${it.id_institucion}:${it.id_producto}`, it);
        }
      }

      for (const item of loteItems) {
        const inputData = itemsInputMap.get(`${item.id_institucion}:${item.id_producto}`) || {};
        const rec = Number(inputData.cantidad_recibida ?? item.cantidad_planificada);
        const dan = Number(inputData.cantidad_danada ?? 0);
        const motDan = String(inputData.motivo_danio || "Daño en tránsito");

        await client.query(
          `UPDATE distribucion_lote_item
           SET cantidad_recibida = $1,
               cantidad_danada = $2,
               estado_recepcion = $3,
               detalle_danio = $4,
               recibido_at = NOW()
           WHERE id = $5`,
          [rec, dan, dan > 0 ? "reclamo" : "recibido", motDan, item.id]
        );

        if (dan > 0) {
          await client.query(
            `INSERT INTO vale_reposicion_item (vale_id, id_producto, cantidad_danada)
             VALUES ($1, $2, $3)`,
            [valeId, item.id_producto, dan]
          );

          await client.query(
            `INSERT INTO baja_movimientos
               (id_producto, cantidad, motivo, id_usuario, id_deposito, estado)
             VALUES ($1, $2, $3, $4, $5, 'aprobado')`,
            [
              item.id_producto,
              dan,
              `Rotura en tránsito (Lote #${loteId}, Vale #${valeCodigo}): ${motDan}`,
              userId,
              lote.id_deposito,
            ]
          );
        }

        if (rec > 0) {
          const pedRes = await client.query(
            `SELECT id_pedido FROM pedido WHERE id_institucion = $1 AND COALESCE(tipo, 'anual') = 'anual' AND estado = 'aprobado' LIMIT 1`,
            [item.id_institucion]
          );
          if (pedRes.rows.length > 0) {
            const idPedido = Number(pedRes.rows[0].id_pedido);
            await client.query(
              `INSERT INTO pedido_entrega
                 (id_pedido, id_producto, cantidad_entregada, id_usuario, observaciones)
               VALUES ($1, $2, $3, $4, $5)`,
              [idPedido, item.id_producto, rec, userId, `Entrega parcial confirmada por Lote #${loteId} (${dan} dañados)`]
            );
          }
        }
      }
    } else if (resType === "retorno_deposito") {
      await client.query(
        `UPDATE distribucion_lote
         SET estado = 'retorno_deposito',
             observaciones = COALESCE(observaciones, '') || E'\n[Resultado: Retorno al depósito (Sin recepción)] ' || $2
         WHERE id = $1`,
        [loteId, observaciones || ""]
      );

      for (const item of loteItems) {
        const qtyToReturn = Number(item.cantidad_planificada || 0);

        await client.query(
          `UPDATE distribucion_lote_item
           SET cantidad_recibida = 0,
               estado_recepcion = 'devuelto',
               recibido_at = NOW()
           WHERE id = $1`,
          [item.id]
        );

        if (qtyToReturn > 0) {
          await client.query(
            `UPDATE stock_deposito
             SET cantidad = cantidad + $1
             WHERE id_deposito = $2 AND id_producto = $3`,
            [qtyToReturn, lote.id_deposito, item.id_producto]
          );

          await client.query(
            `INSERT INTO movimiento_stock
               (id_producto, tipo, cantidad, estado_producto, id_institucion, id_usuario, motivo, fecha_movimiento, id_deposito)
             VALUES ($1, 'ingreso', $2, 'nuevo', $3, $4, $5, NOW(), $6)`,
            [
              item.id_producto,
              qtyToReturn,
              item.id_institucion,
              userId,
              `Reintegración por retorno al depósito sin recepción (Lote #${loteId})`,
              lote.id_deposito,
            ]
          );
        }
      }
    }

    await client.query("COMMIT");
    return {
      ok: true,
      lote_id: loteId,
      resultado: resType,
      vale_id: valeId,
      vale_codigo: valeCodigo,
      message: resType === "retorno_deposito"
        ? "Stock reintegrado al depósito y cuota de la escuela preservada."
        : resType === "rotura"
        ? `Entrega procesada con roturas. Vale de Reposición emitido (#${valeCodigo}).`
        : "Entrega exitosa confirmada.",
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getValeReposicion(valeIdOrCodigo) {
  await ensureEntregasSchema();

  const isNumeric = /^\d+$/.test(String(valeIdOrCodigo).trim());
  const whereClause = isNumeric ? "WHERE vr.id = $1" : "WHERE vr.codigo_vale = $1";
  const querySql = `
    SELECT vr.*, i.nombre AS institucion_nombre, i.cue, u.nombre AS usuario_nombre, u.apellido AS usuario_apellido, dl.departamento, dl.id_deposito, dep.nombre AS deposito_nombre
    FROM vale_reposicion vr
    LEFT JOIN institucion i ON i.id_institucion = vr.id_institucion
    LEFT JOIN usuario u ON u.id_usuario = vr.usuario_id
    LEFT JOIN distribucion_lote dl ON dl.id = vr.lote_id
    LEFT JOIN deposito dep ON dep.id_deposito = dl.id_deposito
    ${whereClause}
  `;

  const vale = await get(querySql, [valeIdOrCodigo]);
  if (!vale) throw { status: 404, message: "Vale de reposición no encontrado" };

  const items = await all(
    `SELECT vri.*, p.nombre AS producto_nombre, p.unidad_medida
     FROM vale_reposicion_item vri
     JOIN producto p ON p.id_producto = vri.id_producto
     WHERE vri.vale_id = $1`,
    [vale.id]
  );

  return { vale, items };
}

module.exports = {
  despacharEnvioLote,
  registrarResultadoEntrega,
  getValeReposicion
};
