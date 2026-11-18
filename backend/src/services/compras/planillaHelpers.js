const { all, get } = require("../../db.pg");
const { isAdminLikeRole } = require("../../middleware/auth");
const { getInstitucionNivelColumn } = require("../../utils/schemaCache");

async function getDirectorAreaNivel(userId) {
  const row = await get(
    `SELECT NULLIF(BTRIM(nivel_educativo), '') AS nivel_educativo
     FROM usuario
     WHERE id_usuario = ?`,
    [userId]
  );
  return row?.nivel_educativo || null;
}

async function resolvePlanillaDirectorUserId(user, body, query) {
  const role = String(user?.role || "").toLowerCase();
  if (role === "director_area") {
    return Number(user.sub);
  }
  if (isAdminLikeRole(role)) {
    const pick = Number(body?.director_area_id || query?.director_area_id || 0);
    if (Number.isInteger(pick) && pick > 0) {
      const row = await get(
        `SELECT id_usuario FROM usuario WHERE id_usuario = ? AND role = 'director_area' AND (activo IS NULL OR activo = TRUE)`,
        [pick]
      );
      if (row?.id_usuario) return Number(row.id_usuario);
    }
    const first = await get(
      `SELECT id_usuario FROM usuario WHERE role = 'director_area' AND (activo IS NULL OR activo = TRUE) ORDER BY id_usuario ASC LIMIT 1`
    );
    return first?.id_usuario ? Number(first.id_usuario) : null;
  }
  return Number(user.sub);
}

function normalizeEstadoPlanilla(estado) {
  const value = String(estado || "").trim().toLowerCase();
  if (!value) return null;
  if (value === "procesada") return "aceptada";
  return value;
}

async function getPlanillaCoverage(planillaId, directorAreaId) {
  const expectedSchools = await all(
    `SELECT DISTINCT i.id_institucion AS id, i.nombre, COALESCE(i.cue, '') AS cue
     FROM supervisor_escuela_asignacion sea
     JOIN institucion i ON i.id_institucion = sea.institucion_id
     WHERE sea.director_area_id = $1
     ORDER BY i.nombre ASC`,
    [directorAreaId]
  );

  const loadedSchools = await all(
    `SELECT DISTINCT i.id_institucion AS id, i.nombre, COALESCE(i.cue, '') AS cue
     FROM planilla_pedido_anual_detalle d
     JOIN institucion i ON i.id_institucion = d.id_institucion
     WHERE d.planilla_id = $1
     ORDER BY i.nombre ASC`,
    [planillaId]
  );

  const loadedSet = new Set(loadedSchools.map((school) => Number(school.id)));
  const missingSchools = expectedSchools.filter((school) => !loadedSet.has(Number(school.id)));

  return {
    ok: missingSchools.length === 0 && expectedSchools.length > 0,
    escuelas_esperadas: expectedSchools.length,
    escuelas_cargadas: loadedSchools.length,
    escuelas_faltantes: missingSchools.length,
    faltantes: missingSchools
  };
}

async function buildPlanillasQuery({ role, userId, directorAreaId, estado, nivel }) {
  const nivelColumn = await getInstitucionNivelColumn();
  const params = [];
  const where = [];

  if (role === "area_compras" || isAdminLikeRole(role)) {
    where.push("p.estado IN ('enviada', 'aceptada', 'adjudicada', 'cerrada')");
  } else {
    params.push(userId);
    where.push(`p.director_area_id = $${params.length}`);
  }

  if (directorAreaId) {
    params.push(directorAreaId);
    where.push(`p.director_area_id = $${params.length}`);
  }

  const normalizedEstado = normalizeEstadoPlanilla(estado);
  if (normalizedEstado) {
    params.push(normalizedEstado);
    where.push(`LOWER(p.estado) = $${params.length}`);
  }

  if (nivel) {
    if (!nivelColumn) {
      throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
    }
    params.push(String(nivel).trim().toLowerCase());
    where.push(`
      EXISTS (
        SELECT 1
        FROM planilla_pedido_anual_detalle d
        JOIN institucion i ON i.id_institucion = d.id_institucion
        WHERE d.planilla_id = p.id
          AND LOWER(COALESCE(i.${nivelColumn}, 'sin nivel')) = $${params.length}
      )
    `);
  }

  const sql = `
    SELECT p.id,
           p.anio,
           p.estado,
           p.observaciones,
           p.created_at,
           p.enviada_at,
           p.aceptada_at,
           u.id_usuario AS director_area_id,
           u.nombre AS director_nombre,
           u.apellido AS director_apellido,
           u.nivel_educativo,
           (
             SELECT COUNT(DISTINCT sea.institucion_id)
             FROM supervisor_escuela_asignacion sea
             WHERE sea.director_area_id = p.director_area_id
           ) AS escuelas_esperadas,
           (
             SELECT COUNT(DISTINCT d.id_institucion)
             FROM planilla_pedido_anual_detalle d
             WHERE d.planilla_id = p.id
           ) AS escuelas_cargadas
    FROM planilla_pedido_anual p
    JOIN usuario u ON u.id_usuario = p.director_area_id
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY p.created_at DESC
  `;

  return { sql, params };
}

module.exports = {
  getDirectorAreaNivel,
  resolvePlanillaDirectorUserId,
  normalizeEstadoPlanilla,
  getPlanillaCoverage,
  buildPlanillasQuery
};
