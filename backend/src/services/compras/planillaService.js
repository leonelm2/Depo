const { all, get, run, pool } = require("../../db.pg");
const { isAdminLikeRole } = require("../../middleware/auth");
const { getInstitucionNivelColumn } = require("../../utils/schemaCache");
const {
  getDirectorAreaNivel,
  resolvePlanillaDirectorUserId,
  getPlanillaCoverage,
  buildPlanillasQuery
} = require("./planillaHelpers");

async function listarPlanillas(user, query) {
  const directorAreaId = Number(query.director_area_id || 0) || null;
  const { estado = "", nivel = "" } = query;

  const { sql, params } = await buildPlanillasQuery({
    role: user.role,
    userId: user.sub,
    directorAreaId,
    estado,
    nivel
  });

  const rows = await all(sql, params);
  const planillas = [];

  for (const row of rows) {
    const coverage = await getPlanillaCoverage(row.id, row.director_area_id);
    planillas.push({
      ...row,
      director_area_id: Number(row.director_area_id),
      escuelas_esperadas: Number(row.escuelas_esperadas || 0),
      escuelas_cargadas: Number(row.escuelas_cargadas || 0),
      validacion_cobertura: coverage
    });
  }
  return planillas;
}

async function getPlanillaById(id, user) {
  const nivelColumn = await getInstitucionNivelColumn();
  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }
  const planilla = await get(
    `SELECT p.id, p.anio, p.estado, p.observaciones, p.created_at, p.enviada_at, p.aceptada_at, p.director_area_id, u.nombre AS director_nombre, u.apellido AS director_apellido
     FROM planilla_pedido_anual p
     JOIN usuario u ON u.id_usuario = p.director_area_id
     WHERE p.id = $1`,
    [id]
  );

  if (!planilla) throw { status: 404, message: "Planilla no encontrada" };

  if (user.role === "area_compras" && !["enviada", "aceptada", "adjudicada", "cerrada"].includes(planilla.estado)) {
    throw { status: 403, message: "No tenés acceso a esta planilla" };
  }

  if (!isAdminLikeRole(user.role) && user.role !== "area_compras" && Number(planilla.director_area_id) !== Number(user.sub)) {
    throw { status: 403, message: "No tenés acceso a esta planilla" };
  }

  const detalles = await all(
    `SELECT dp.id_producto AS producto_id, pr.nombre AS producto, COALESCE(pr.unidad_medida, 'unidad') AS unidad_medida, SUM(dp.cantidad_solicitada)::numeric AS cantidad, i.nombre AS institucion, COALESCE(i.cue, '') AS cue, u.nivel_educativo AS nivel
    FROM pedido p
    JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    JOIN producto pr ON pr.id_producto = dp.id_producto
    JOIN institucion i ON i.id_institucion = p.id_institucion
    JOIN supervisor_escuela_asignacion sea ON sea.institucion_id = p.id_institucion
    JOIN usuario u ON u.id_usuario = sea.director_area_id
    WHERE sea.director_area_id = $1 AND COALESCE(p.tipo, 'anual') = 'anual' AND p.estado = 'aprobado' AND p.aprobado_director_area IS TRUE AND EXTRACT(YEAR FROM p.fecha_creacion) = $2
    GROUP BY dp.id_producto, pr.nombre, pr.unidad_medida, i.nombre, i.cue, u.nivel_educativo
    ORDER BY i.nombre, pr.nombre`,
    [planilla.director_area_id, planilla.anio]
  );

  const validacion_cobertura = await getPlanillaCoverage(id, planilla.director_area_id);
  return { planilla, detalles, validacion_cobertura };
}

async function createPlanilla(user, body, query) {
  const { observaciones } = body;
  const anio = new Date().getFullYear();
  const nivelColumn = await getInstitucionNivelColumn();
  const directorUserId = await resolvePlanillaDirectorUserId(user, body, query);
  if (!directorUserId) {
    throw { status: 400, message: "No hay un Director de Area activo en el sistema. Creá uno o pasá director_area_id para generar la planilla." };
  }
  const directorNivel = await getDirectorAreaNivel(directorUserId);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }
  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene un nivel educativo configurado" };
  }

  const existente = await get(
    `SELECT id FROM planilla_pedido_anual WHERE director_area_id = $1 AND anio = $2 AND estado != 'cerrada'`,
    [directorUserId, anio]
  );

  if (existente) {
    throw { status: 409, message: `Ya existe una planilla para ${anio}. Primero terminá o eliminá la actual.` };
  }

  const solicitudes = await all(
    `SELECT MIN(p.id_pedido) AS id_pedido, p.id_institucion, dp.id_producto, SUM(dp.cantidad_solicitada) AS cantidad, NULLIF(STRING_AGG(DISTINCT NULLIF(BTRIM(p.observaciones_generales), ''), ' | '), '') AS notas
     FROM supervisor_escuela_asignacion sea
     JOIN pedido p ON p.id_institucion = sea.institucion_id
     JOIN institucion i ON i.id_institucion = p.id_institucion
     JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
     WHERE LOWER(COALESCE(i.${nivelColumn}, '')) = LOWER($1) AND COALESCE(p.tipo, 'anual') = 'anual' AND p.estado = 'aprobado' AND p.aprobado_director_area IS TRUE AND EXTRACT(YEAR FROM p.fecha_creacion) = $2 AND sea.director_area_id = $3
     GROUP BY p.id_institucion, dp.id_producto`,
    [directorNivel, anio, directorUserId]
  );

  if (solicitudes.length === 0) {
    throw { status: 400, message: "No hay solicitudes anuales aceptadas por Dirección de Área para incluir en la planilla." };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const planillaRes = await client.query(
      `INSERT INTO planilla_pedido_anual (director_area_id, anio, estado, observaciones) VALUES ($1, $2, 'borrador', $3) RETURNING id`,
      [directorUserId, anio, observaciones || null]
    );
    const planillaId = Number(planillaRes.rows[0].id);

    for (const item of solicitudes) {
      await client.query(
        `INSERT INTO planilla_pedido_anual_detalle (planilla_id, id_pedido, id_institucion, id_producto, cantidad, notas) VALUES ($1, $2, $3, $4, $5, $6)`,
        [planillaId, item.id_pedido, item.id_institucion, item.id_producto, item.cantidad, item.notas]
      );
    }
    await client.query("COMMIT");
    return { id: planillaId, estado: "borrador", items: solicitudes.length };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function enviarPlanilla(id, user) {
  const planilla = await get("SELECT id, estado, director_area_id FROM planilla_pedido_anual WHERE id = $1", [id]);
  if (!planilla) throw { status: 404, message: "Planilla no encontrada" };
  if (!isAdminLikeRole(user.role) && Number(planilla.director_area_id) !== Number(user.sub)) {
    throw { status: 403, message: "No tenés acceso a esta planilla" };
  }
  if (planilla.estado !== "borrador") {
    throw { status: 400, message: "Solo se pueden enviar planillas en estado borrador" };
  }
  await run(`UPDATE planilla_pedido_anual SET estado = 'enviada', enviada_at = NOW() WHERE id = $1`, [id]);
  return { ok: true, estado: "enviada" };
}

async function aceptarPlanilla(id, user) {
  if (user.role !== "area_compras" && !isAdminLikeRole(user.role)) {
    throw { status: 403, message: "Solo el Área de Compras puede aceptar planillas" };
  }
  const planilla = await get("SELECT id, estado, director_area_id FROM planilla_pedido_anual WHERE id = $1", [id]);
  if (!planilla) throw { status: 404, message: "Planilla no encontrada" };
  if (planilla.estado !== "enviada") {
    throw { status: 400, message: "Solo se pueden aceptar planillas en estado enviada" };
  }
  const coverage = await getPlanillaCoverage(id, planilla.director_area_id);
  await run(`UPDATE planilla_pedido_anual SET estado = 'aceptada', aceptada_at = NOW(), aceptada_por = $2 WHERE id = $1`, [id, user.sub]);
  return { ok: true, estado: "aceptada", validacion_cobertura: coverage };
}

async function devolverPlanilla(id, motivo) {
  const planilla = await get(`SELECT id, estado FROM planilla_pedido_anual WHERE id = $1`, [id]);
  if (!planilla) throw { status: 404, message: "Planilla no encontrada" };
  const estadoActual = String(planilla.estado || "").toLowerCase();
  if (!["enviada", "aceptada"].includes(estadoActual)) {
    throw { status: 400, message: `No se puede devolver una planilla en estado "${estadoActual}"` };
  }
  await run(`UPDATE planilla_pedido_anual SET estado = 'devuelta', motivo_devolucion = $1 WHERE id = $2`, [motivo || null, id]);
  return { ok: true, message: "Planilla devuelta al director de área" };
}

async function deletePlanilla(id, user) {
  const planilla = await get("SELECT id, estado, director_area_id FROM planilla_pedido_anual WHERE id = $1", [id]);
  if (!planilla) throw { status: 404, message: "Planilla no encontrada" };
  if (!isAdminLikeRole(user.role) && Number(planilla.director_area_id) !== Number(user.sub)) {
    throw { status: 403, message: "No tenés acceso a esta planilla" };
  }
  if (planilla.estado !== "borrador") {
    throw { status: 400, message: "Solo se pueden eliminar planillas en estado borrador" };
  }
  await run("DELETE FROM planilla_pedido_anual WHERE id = $1", [id]);
  return { ok: true };
}

module.exports = {
  listarPlanillas,
  getPlanillaById,
  createPlanilla,
  enviarPlanilla,
  aceptarPlanilla,
  devolverPlanilla,
  deletePlanilla
};
