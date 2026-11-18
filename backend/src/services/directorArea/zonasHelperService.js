const { all, run } = require("../../db.pg");
const {
  getInstitucionNivelColumn,
  getDepartamentoSql,
  normalizeText,
  normalizeLevel,
  toPositiveIntArray,
  getDirectorAreaLevel
} = require("./helpers");

async function getZoneInstituciones(zonaId, nivelColumn) {
  const departamentoSql = await getDepartamentoSql();

  return all(
    `SELECT i.id_institucion AS id,
            i.nombre,
            i.cue,
            i.${nivelColumn} AS nivel_educativo,
            ${departamentoSql.expression} AS departamento
     FROM zona_institucion zi
     JOIN institucion i ON i.id_institucion = zi.institucion_id
     JOIN edificio e ON i.id_edificio = e.id_edificio
     ${departamentoSql.joins}
     WHERE zi.zona_id = $1
     ORDER BY i.nombre ASC`,
    [zonaId]
  );
}

async function getZoneSupervisores(zonaId) {
  return all(
    `SELECT u.id_usuario AS id,
            u.nombre,
            u.apellido,
            u.email,
            u.nivel_educativo
     FROM zona_supervisor zs
     JOIN usuario u ON u.id_usuario = zs.supervisor_id
     WHERE zs.zona_id = $1
       AND u.activo = TRUE
     ORDER BY u.nombre, u.apellido`,
    [zonaId]
  );
}

async function getDirectorAreaZones(directorAreaId, nivelColumn) {
  const rows = await all(
    `SELECT z.id,
            z.name,
            z.departamento,
            z.nivel_educativo,
            z.created_at
     FROM zona z
     WHERE z.director_area_id = $1
       AND z.activo = TRUE
     ORDER BY z.created_at DESC, z.id DESC`,
    [directorAreaId]
  );

  const zones = [];
  for (const row of rows) {
    const instituciones = await getZoneInstituciones(row.id, nivelColumn);
    const supervisores = await getZoneSupervisores(row.id);

    zones.push({
      id: row.id,
      name: row.name,
      departamento: row.departamento,
      nivel_educativo: row.nivel_educativo,
      created_at: row.created_at,
      instituciones,
      instituciones_count: instituciones.length,
      supervisores,
      supervisor: supervisores[0] || null
    });
  }

  return zones;
}

async function getDirectorAreaZoneById(directorAreaId, zonaId, nivelColumn) {
  const zones = await getDirectorAreaZones(directorAreaId, nivelColumn);
  return zones.find((zone) => Number(zone.id) === Number(zonaId)) || null;
}

async function validateZonePayload({ user, directorAreaActingId, name, departamento, nivel_educativo, institucionIds, currentZoneId = null }) {
  const nivelColumn = await getInstitucionNivelColumn();
  const directorNivel = await getDirectorAreaLevel(user, directorAreaActingId);
  const zoneName = normalizeText(name);
  const departamentoFinal = normalizeText(departamento);
  const requestedLevel = normalizeText(nivel_educativo);
  const institutionIds = toPositiveIntArray(institucionIds);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }
  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene nivel educativo configurado" };
  }
  if (!zoneName || !requestedLevel) {
    throw { status: 400, message: "Faltan datos requeridos" };
  }
  if (normalizeLevel(requestedLevel) !== normalizeLevel(directorNivel)) {
    throw { status: 400, message: "El nivel no coincide con el suyo" };
  }
  if (institutionIds.length === 0) {
    throw { status: 400, message: "Debe seleccionar al menos una institucion" };
  }

  const instituciones = await all(
    `SELECT i.id_institucion AS id,
            i.nombre,
            i.${nivelColumn} AS nivel_educativo
     FROM institucion i
     WHERE i.id_institucion = ANY($1::int[])
       AND i.activo = TRUE`,
    [institutionIds]
  );

  if (instituciones.length !== institutionIds.length) {
    throw { status: 400, message: "Una o mas instituciones seleccionadas no son validas" };
  }

  const conflictingAssignments = await all(
    `SELECT zi.institucion_id AS id,
            z.id AS zona_id,
            z.name AS zona_name
     FROM zona_institucion zi
     JOIN zona z ON z.id = zi.zona_id
     WHERE zi.institucion_id = ANY($1::int[])
       AND z.activo = TRUE
       AND z.director_area_id = $2
       AND ($3::int IS NULL OR z.id <> $3)`,
    [institutionIds, directorAreaActingId, currentZoneId]
  );

  if (conflictingAssignments.length > 0) {
    const conflictingZoneNames = [...new Set(conflictingAssignments.map((row) => row.zona_name || `Zona ${row.zona_id}`))];
    throw {
      status: 400,
      message: `Hay instituciones que ya pertenecen a otra zona: ${conflictingZoneNames.join(", ")}`
    };
  }

  for (const institucion of instituciones) {
    if (normalizeLevel(institucion.nivel_educativo) !== normalizeLevel(directorNivel)) {
      throw { status: 400, message: `La institucion ${institucion.id} debe ser del mismo nivel educativo` };
    }
  }

  return {
    nivelColumn,
    directorNivel,
    zoneName,
    departamentoFinal,
    requestedLevel,
    institutionIds
  };
}

async function replaceZoneInstitutions(zonaId, institutionIds) {
  await run("DELETE FROM zona_institucion WHERE zona_id = ?", [zonaId]);

  const uniqueInstitutionIds = toPositiveIntArray(institutionIds);
  if (uniqueInstitutionIds.length === 0) return;

  const valuesSql = uniqueInstitutionIds.map((_, index) => `($1, $${index + 2})`).join(", ");
  await run(
    `INSERT INTO zona_institucion (zona_id, institucion_id)
     VALUES ${valuesSql}
     ON CONFLICT DO NOTHING
     RETURNING zona_id AS id`,
    [zonaId, ...uniqueInstitutionIds]
  );
}

async function replaceZoneSupervisors(zonaId, supervisorIds) {
  await run("DELETE FROM zona_supervisor WHERE zona_id = ?", [zonaId]);

  const uniqueSupervisorIds = toPositiveIntArray(supervisorIds);
  if (uniqueSupervisorIds.length === 0) return;

  const valuesSql = uniqueSupervisorIds.map((_, index) => `($1, $${index + 2}, NOW())`).join(", ");
  await run(
    `INSERT INTO zona_supervisor (zona_id, supervisor_id, created_at)
     VALUES ${valuesSql}
     ON CONFLICT DO NOTHING
     RETURNING zona_id AS id`,
    [zonaId, ...uniqueSupervisorIds]
  );
}

async function syncSupervisorAssignmentsForDirector(directorAreaId) {
  await run("DELETE FROM supervisor_escuela_asignacion WHERE director_area_id = ?", [directorAreaId]);

  await run(
    `INSERT INTO supervisor_escuela_asignacion (supervisor_id, institucion_id, director_area_id, created_at)
     SELECT DISTINCT
            zs.supervisor_id,
            zi.institucion_id,
            z.director_area_id,
            NOW()
     FROM zona z
     JOIN zona_supervisor zs ON zs.zona_id = z.id
     JOIN zona_institucion zi ON zi.zona_id = z.id
     WHERE z.director_area_id = ?
       AND z.activo = TRUE`,
    [directorAreaId]
  );

  const supervisors = await all(
    `SELECT id_usuario AS id
     FROM usuario
     WHERE role = 'supervisor'
       AND director_area_id = ?`,
    [directorAreaId]
  );

  if (supervisors.length === 0) return;

  const departamentoSql = await getDepartamentoSql();
  const zoneAssignments = await all(
    `SELECT zs.supervisor_id,
            ${departamentoSql.expression} AS departamento
     FROM zona z
     JOIN zona_supervisor zs ON zs.zona_id = z.id
     JOIN zona_institucion zi ON zi.zona_id = z.id
     JOIN institucion i ON i.id_institucion = zi.institucion_id
     JOIN edificio e ON i.id_edificio = e.id_edificio
     ${departamentoSql.joins}
     WHERE z.director_area_id = ?
       AND z.activo = TRUE`,
    [directorAreaId]
  );

  const jurisdictionBySupervisor = new Map();
  for (const assignment of zoneAssignments) {
    const supervisorId = Number(assignment.supervisor_id);
    const departamento = normalizeText(assignment.departamento);
    if (!supervisorId || !departamento) continue;

    if (!jurisdictionBySupervisor.has(supervisorId)) {
      jurisdictionBySupervisor.set(supervisorId, new Set());
    }
    jurisdictionBySupervisor.get(supervisorId).add(departamento);
  }
}

module.exports = {
  getZoneInstituciones,
  getZoneSupervisores,
  getDirectorAreaZones,
  getDirectorAreaZoneById,
  validateZonePayload,
  replaceZoneInstitutions,
  replaceZoneSupervisors,
  syncSupervisorAssignmentsForDirector
};
