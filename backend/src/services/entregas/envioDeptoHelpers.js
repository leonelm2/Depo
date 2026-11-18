const { badRequest, parsePositiveInt } = require("./entregaHelpers");

function parseEnvioMultiplePayload(body) {
  const {
    departamento,
    anio,
    id_deposito,
    observaciones,
    entregas,
    tipo_envio,
    id_institucion_sede,
  } = body || {};

  const departamentoValue = String(departamento || "").trim();
  const anioValue = Number(anio || new Date().getFullYear());
  const depositoId = parsePositiveInt(id_deposito);
  const entregasPayload = Array.isArray(entregas) ? entregas : [];

  if (!departamentoValue || !depositoId || entregasPayload.length === 0) {
    throw { status: 400, message: "Faltan datos obligatorios para registrar el egreso por departamento" };
  }

  const porSolicitud = new Map();
  const totalPorProducto = new Map();

  for (const row of entregasPayload) {
    const solicitudId = parsePositiveInt(row?.id_solicitud);
    const items = Array.isArray(row?.items) ? row.items : [];
    if (!solicitudId || items.length === 0) continue;

    if (!porSolicitud.has(solicitudId)) porSolicitud.set(solicitudId, []);

    for (const item of items) {
      const productoId = parsePositiveInt(item?.id_producto);
      const cantidad = parsePositiveInt(item?.cantidad);
      if (!productoId || !cantidad) continue;

      porSolicitud.get(solicitudId).push({ id_producto: productoId, cantidad });
      totalPorProducto.set(productoId, (totalPorProducto.get(productoId) || 0) + cantidad);
    }
  }

  const solicitudIds = [...porSolicitud.keys()];
  if (solicitudIds.length === 0 || totalPorProducto.size === 0) {
    throw { status: 400, message: "No hay entregas válidas para procesar" };
  }

  const isEscuelaSede = tipo_envio === "escuela_sede";
  if (isEscuelaSede && !parsePositiveInt(id_institucion_sede)) {
    throw { status: 400, message: "Debe especificar la institución sede" };
  }

  return {
    departamentoValue,
    anioValue,
    depositoId,
    observaciones,
    porSolicitud,
    totalPorProducto,
    solicitudIds,
    isEscuelaSede,
    id_institucion_sede
  };
}

async function resolveOrCreateSedeDeposito(client, idInstitucionSede) {
  const sedeRes = await client.query(
    `SELECT id_deposito FROM deposito WHERE id_institucion = $1 AND tipo_deposito = 'ESCUELA_SEDE'`,
    [idInstitucionSede]
  );
  if (sedeRes.rows.length > 0) {
    return sedeRes.rows[0].id_deposito;
  }
  const instRes = await client.query(`SELECT nombre FROM institucion WHERE id_institucion = $1`, [idInstitucionSede]);
  const nombreInst = instRes.rows[0]?.nombre || "Desconocida";
  const newDepRes = await client.query(
    `INSERT INTO deposito (nombre, descripcion, tipo, activo, tipo_deposito, id_institucion) 
     VALUES ($1, $2, 'virtual', true, 'ESCUELA_SEDE', $3) RETURNING id_deposito`,
    [`Sede - ${nombreInst}`, "Sub-depósito temporal de Sede cabecera", idInstitucionSede]
  );
  return newDepRes.rows[0].id_deposito;
}

async function validateSolicitudesAndSaldos(client, { solicitudIds, departamentoValue, porSolicitud }) {
  const solicitudesRes = await client.query(
    `SELECT
       sr.id,
       sr.id_pedido,
       sr.id_institucion,
       sr.estado,
       COALESCE(sr.solicitar_envio, FALSE) AS solicitar_envio,
       COALESCE(NULLIF(TRIM(sr.departamento_envio), ''), 'SIN_DEPARTAMENTO') AS departamento
     FROM solicitud_retiro sr
     WHERE sr.id = ANY($1::int[])
     FOR UPDATE`,
    [solicitudIds]
  );

  if (solicitudesRes.rows.length !== solicitudIds.length) {
    throw badRequest("Hay solicitudes que no existen");
  }

  const solicitudesMap = new Map();
  for (const row of solicitudesRes.rows) {
    const solicitudId = Number(row.id);
    const depRow = String(row.departamento || "SIN_DEPARTAMENTO").trim();
    if (!Boolean(row.solicitar_envio)) {
      throw badRequest(`La solicitud #${solicitudId} no está marcada para envío`);
    }
    if (!["pendiente", "aceptada"].includes(String(row.estado || ""))) {
      throw badRequest(`La solicitud #${solicitudId} no se puede procesar en estado ${row.estado}`);
    }
    if (depRow.toLowerCase() !== departamentoValue.toLowerCase()) {
      throw badRequest(`La solicitud #${solicitudId} no pertenece al departamento ${departamentoValue}`);
    }
    solicitudesMap.set(solicitudId, {
      id_pedido: Number(row.id_pedido),
      id_institucion: Number(row.id_institucion),
      estado: String(row.estado),
    });
  }

  const detallesRes = await client.query(
    `SELECT
       srd.id_solicitud_retiro,
       srd.id_producto,
       srd.cantidad_solicitada,
       COALESCE(srd.cantidad_entregada, 0) AS cantidad_entregada,
       p.nombre AS producto_nombre
     FROM solicitud_retiro_detalle srd
     JOIN producto p ON p.id_producto = srd.id_producto
     WHERE srd.id_solicitud_retiro = ANY($1::int[])
     FOR UPDATE`,
    [solicitudIds]
  );

  const detalleMap = new Map();
  for (const row of detallesRes.rows) {
    const key = `${Number(row.id_solicitud_retiro)}:${Number(row.id_producto)}`;
    detalleMap.set(key, {
      cantidad_solicitada: Number(row.cantidad_solicitada || 0),
      cantidad_entregada: Number(row.cantidad_entregada || 0),
      producto_nombre: row.producto_nombre,
    });
  }

  for (const [solicitudId, items] of porSolicitud.entries()) {
    const solicitudData = solicitudesMap.get(solicitudId);
    const idPedido = solicitudData.id_pedido;

    const pedidoItemsRes = await client.query(`
      SELECT dp.id_producto, dp.cantidad_solicitada AS cantidad_anual, p.nombre AS producto_nombre
      FROM detalle_pedido dp
      JOIN producto p ON p.id_producto = dp.id_producto
      WHERE dp.id_pedido = $1
    `, [idPedido]);
    const pedidoItemsMap = new Map(pedidoItemsRes.rows.map((r) => [Number(r.id_producto), r]));

    const entregasRes = await client.query(`
      SELECT id_producto, SUM(cantidad_entregada) AS total_entregado
      FROM pedido_entrega WHERE id_pedido = $1 GROUP BY id_producto
    `, [idPedido]);
    const entregasMap = new Map(entregasRes.rows.map((r) => [Number(r.id_producto), Number(r.total_entregado || 0)]));

    const reservadoRes = await client.query(`
      SELECT srd.id_producto, SUM(srd.cantidad_solicitada) AS total_reservado
      FROM solicitud_retiro sr
      JOIN solicitud_retiro_detalle srd ON srd.id_solicitud_retiro = sr.id
      WHERE sr.id_pedido = $1 AND sr.estado IN ('pendiente', 'aceptada')
      GROUP BY srd.id_producto
    `, [idPedido]);
    const reservadoMap = new Map(reservadoRes.rows.map((r) => [Number(r.id_producto), Number(r.total_reservado || 0)]));

    for (const item of items) {
      const pedItem = pedidoItemsMap.get(item.id_producto);
      if (!pedItem) {
        throw badRequest(`El producto ${item.id_producto} no pertenece al pedido anual aprobado de la escuela.`);
      }

      const cantAnual = Number(pedItem.cantidad_anual || 0);
      const cantEntregadaAnual = Number(entregasMap.get(item.id_producto) || 0);
      const cantReservadaAnual = Number(reservadoMap.get(item.id_producto) || 0);

      const detalle = detalleMap.get(`${solicitudId}:${item.id_producto}`);
      const cantSolSolicitud = detalle ? Number(detalle.cantidad_solicitada || 0) : 0;
      const cantEntregadaSolicitud = detalle ? Number(detalle.cantidad_entregada || 0) : 0;

      const maxPermitido = cantAnual - cantEntregadaAnual - cantReservadaAnual + cantSolSolicitud - cantEntregadaSolicitud;

      if (item.cantidad > maxPermitido) {
        throw badRequest(`La cantidad (${item.cantidad}) para ${pedItem.producto_nombre} supera el saldo disponible del pedido anual (${maxPermitido})`);
      }
    }
  }

  return solicitudesMap;
}

module.exports = {
  parseEnvioMultiplePayload,
  resolveOrCreateSedeDeposito,
  validateSolicitudesAndSaldos
};
