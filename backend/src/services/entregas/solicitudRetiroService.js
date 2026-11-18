const { all, get, pool } = require("../../db.pg");
const {
  resolveInstitucionDepartamento,
  parseBoolean,
  ensureEntregasSchema,
  parsePositiveInt,
  normalizeRetiraTipo
} = require("./entregaHelpers");
const {
  getRetiroAvailabilityRows,
  groupRetiroAvailability,
  getSolicitudRetiro
} = require("./retiroCommonService");

async function getProductosDisponiblesRetiro(userId, userRole = "directivo") {
  if (userRole && userRole !== "directivo") {
    throw { status: 403, message: "Solo el rol directivo puede crear solicitudes de retiro" };
  }
  await ensureEntregasSchema();

  const usuario = await get(
    "SELECT id_institucion FROM usuario WHERE id_usuario = ?",
    [userId]
  );

  if (!usuario?.id_institucion) {
    throw { status: 400, message: "Tu usuario no tiene institución asignada" };
  }

  const rows = await getRetiroAvailabilityRows(usuario.id_institucion);
  return groupRetiroAvailability(rows);
}

async function getMisSolicitudesRetiro(userId, userRole = "directivo") {
  if (userRole && userRole !== "directivo") {
    throw { status: 403, message: "Solo el rol directivo puede consultar sus solicitudes de retiro" };
  }
  await ensureEntregasSchema();

  const rows = await all(`
    SELECT id
    FROM solicitud_retiro
    WHERE id_usuario_solicitante = ?
    ORDER BY created_at DESC
  `, [userId]);

  const solicitudes = [];
  for (const row of rows) {
    const solicitud = await getSolicitudRetiro(row.id);
    if (solicitud) solicitudes.push(solicitud);
  }

  return solicitudes;
}

async function createSolicitudRetiro(userId, userRole, data) {
  await ensureEntregasSchema();

  if (userRole !== "directivo") {
    throw { status: 403, message: "Solo el rol directivo puede crear solicitudes de retiro" };
  }

  const { id_pedido, fecha_retiro, retira_tipo, retira_nombre, retira_dni, observaciones, items, solicitar_envio } = data;
  const pedidoId = parsePositiveInt(id_pedido);
  const tipoRetira = normalizeRetiraTipo(retira_tipo);
  const solicitarEnvio = parseBoolean(solicitar_envio);
  const fechaRetiro = String(fecha_retiro || "").trim();

  if (!pedidoId || !fechaRetiro || !Array.isArray(items) || items.length === 0) {
    throw { status: 400, message: "Faltan campos obligatorios: pedido, fecha de retiro e items" };
  }

  if (Number.isNaN(new Date(`${fechaRetiro}T00:00:00`).getTime())) {
    throw { status: 400, message: "La fecha de retiro no es válida" };
  }

  const nombreRetira = tipoRetira === "otro" ? String(retira_nombre || "").trim() : null;
  const dniRetira = tipoRetira === "otro" ? String(retira_dni || "").trim() : null;
  if (tipoRetira === "otro" && (!nombreRetira || !dniRetira)) {
    throw { status: 400, message: "Debés indicar nombre y DNI de quien retira" };
  }

  const usuario = await get(
    "SELECT id_institucion, nombre FROM usuario WHERE id_usuario = ?",
    [userId]
  );

  if (!usuario?.id_institucion) {
    throw { status: 400, message: "Tu usuario no tiene institución asignada" };
  }

  const pedido = await get(`
    SELECT id_pedido, id_institucion, COALESCE(tipo, 'anual') AS tipo
    FROM pedido
    WHERE id_pedido = ?
      AND id_institucion = ?
      AND estado = 'aprobado'
      AND (
        (COALESCE(tipo, 'anual') = 'anual' AND COALESCE(aprobado_director_area, TRUE) = TRUE)
        OR COALESCE(tipo, 'anual') = 'refuerzo'
      )
  `, [pedidoId, usuario.id_institucion]);

  if (!pedido) {
    throw { status: 404, message: "El pedido anual no está disponible para solicitar retiro" };
  }

  const parsedItems = items.map((item) => ({
    producto_id: parsePositiveInt(item?.producto_id),
    cantidad: parsePositiveInt(item?.cantidad)
  }));

  if (parsedItems.some((item) => !item.producto_id || !item.cantidad)) {
    throw { status: 400, message: "Todos los productos deben tener cantidad mayor a cero" };
  }

  const uniqueProductIds = new Set(parsedItems.map((item) => item.producto_id));
  if (uniqueProductIds.size !== parsedItems.length) {
    throw { status: 400, message: "No podés repetir productos en la misma solicitud" };
  }

  const availableRows = await getRetiroAvailabilityRows(usuario.id_institucion);
  const pedidoDisponible = groupRetiroAvailability(availableRows).find((p) => p.id === pedidoId);
  if (!pedidoDisponible) {
    throw { status: 400, message: "El pedido no tiene productos pendientes para retirar" };
  }

  const availableByProduct = new Map(pedidoDisponible.items.map((item) => [item.producto_id, item]));
  for (const item of parsedItems) {
    const disponible = availableByProduct.get(item.producto_id);
    if (!disponible) {
      throw { status: 400, message: `El producto ${item.producto_id} no pertenece al saldo pendiente de este pedido` };
    }
    if (item.cantidad > disponible.cantidad_disponible_kit) {
      throw {
        status: 400,
        message: `La cantidad solicitada para ${disponible.producto_nombre} supera el saldo pendiente del pedido`
      };
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const departamentoEnvio = solicitarEnvio
      ? (await resolveInstitucionDepartamento(usuario.id_institucion, client)) || "SIN_DEPARTAMENTO"
      : null;

    const solicitudResult = await client.query(`
      INSERT INTO solicitud_retiro
        (id_pedido, id_institucion, id_usuario_solicitante, fecha_retiro, retira_tipo, retira_nombre, retira_dni, observaciones, solicitar_envio, departamento_envio)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id
    `, [
      pedidoId,
      usuario.id_institucion,
      userId,
      fechaRetiro,
      tipoRetira,
      nombreRetira,
      dniRetira,
      String(observaciones || "").trim() || null,
      solicitarEnvio,
      departamentoEnvio
    ]);

    const solicitudId = solicitudResult.rows[0].id;
    for (const item of parsedItems) {
      await client.query(`
        INSERT INTO solicitud_retiro_detalle (id_solicitud_retiro, id_producto, cantidad_solicitada)
        VALUES ($1, $2, $3)
      `, [solicitudId, item.producto_id, item.cantidad]);
    }

    await client.query("COMMIT");

    return await getSolicitudRetiro(solicitudId);
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getProductosDisponiblesRetiro,
  getMisSolicitudesRetiro,
  createSolicitudRetiro
};
