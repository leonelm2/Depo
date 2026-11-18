const { all, get, run } = require("../../db.pg");
const {
  getInstitucionNivelColumn,
  getDepartamentoSql,
  getDirectorAreaNivel,
  normalizeLevel,
  toPositiveIntArray,
  getDirectorAreaLevel,
  ensureTables
} = require("./helpers");
const {
  getDirectorAreaZones,
  getDirectorAreaZoneById,
  validateZonePayload,
  replaceZoneInstitutions,
  replaceZoneSupervisors,
  syncSupervisorAssignmentsForDirector
} = require("./zonasHelperService");

async function getEdificios(directorAreaActingId) {
  await ensureTables();

  const nivelColumn = await getInstitucionNivelColumn();
  const directorNivel = await getDirectorAreaNivel(directorAreaActingId);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }
  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene un nivel educativo configurado" };
  }

  const departamentoSql = await getDepartamentoSql();
  if (!departamentoSql.hasDepartamento) {
    return { edificios: [], nivel_educativo: directorNivel };
  }

  const edificios = await all(
    `SELECT DISTINCT
            e.id_edificio,
            ${departamentoSql.expression} AS departamento,
            e.direccion,
            e.calle,
            e.numero_puerta
     FROM institucion i
     JOIN edificio e ON i.id_edificio = e.id_edificio
     ${departamentoSql.joins}
     WHERE i.activo = TRUE
       AND LOWER(COALESCE(i.${nivelColumn}, '')) = LOWER($1)
       AND ${departamentoSql.expression} IS NOT NULL
     ORDER BY departamento, e.direccion`,
    [directorNivel]
  );

  return { edificios, nivel_educativo: directorNivel };
}

async function getInstitucionesDelEdificio(directorAreaActingId, edificioId) {
  await ensureTables();

  const nivelColumn = await getInstitucionNivelColumn();
  const directorNivel = await getDirectorAreaNivel(directorAreaActingId);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo" };
  }
  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene un nivel educativo configurado" };
  }

  const instituciones = await all(
    `SELECT i.id_institucion AS id, i.nombre, i.cue
     FROM institucion i
     WHERE i.id_edificio = $1
       AND i.activo = TRUE
       AND LOWER(COALESCE(i.${nivelColumn}, '')) = LOWER($2)
     ORDER BY i.nombre`,
    [parseInt(edificioId, 10), directorNivel]
  );

  return { instituciones };
}

async function getZonasEdificio(user, directorAreaActingId) {
  await ensureTables();
  const nivelColumn = await getInstitucionNivelColumn();
  const directorNivel = await getDirectorAreaLevel(user, directorAreaActingId);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }

  if (!directorNivel) {
    return {
      departamentos: [],
      nivel_educativo: null,
      instituciones: [],
      zonas: [],
      warning: "El Director de Area no tiene nivel educativo configurado"
    };
  }
  const departamentoSql = await getDepartamentoSql();
  if (!departamentoSql.hasDepartamento) {
    const zonas = await getDirectorAreaZones(directorAreaActingId, nivelColumn);
    return {
      departamentos: [],
      nivel_educativo: directorNivel,
      instituciones: [],
      zonas
    };
  }

  const institucionesResult = await all(`
    SELECT
      i.id_institucion AS id,
      i.nombre,
      i.cue,
      ${departamentoSql.expression} AS departamento,
      i.${nivelColumn} AS nivel_educativo
    FROM institucion i
    JOIN edificio e ON i.id_edificio = e.id_edificio
    ${departamentoSql.joins}
    WHERE i.activo = TRUE
      AND LOWER(COALESCE(i.${nivelColumn}, '')) = LOWER($1)
      AND ${departamentoSql.expression} IS NOT NULL
    ORDER BY departamento, i.nombre
  `, [directorNivel]);

  const zonas = await getDirectorAreaZones(directorAreaActingId, nivelColumn);

  const deptos = Array.from(
    new Set(
      institucionesResult
        .map((row) => String(row.departamento || '').trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, 'es'));

  return {
    departamentos: deptos,
    nivel_educativo: directorNivel,
    instituciones: institucionesResult.map((i) => ({
      id: i.id,
      nombre: i.nombre,
      cue: i.cue,
      departamento: i.departamento,
      nivel_educativo: i.nivel_educativo
    })),
    zonas
  };
}

async function createZona(user, directorAreaActingId, body) {
  await ensureTables();

  const validation = await validateZonePayload({ user, directorAreaActingId, ...body });
  const { nivelColumn, zoneName, departamentoFinal, requestedLevel, institutionIds } = validation;

  const result = await run(
    `INSERT INTO zona (name, nivel_educativo, departamento, director_area_id, activo, created_at)
     VALUES (?, ?, ?, ?, TRUE, NOW())
     RETURNING id`,
    [zoneName, requestedLevel, departamentoFinal, directorAreaActingId]
  );

  const zonaId = result.lastID || result.rows?.[0]?.id || null;
  if (!zonaId) {
    throw { status: 500, message: "No se pudo obtener el id de la zona creada" };
  }

  await replaceZoneInstitutions(zonaId, institutionIds);
  const zone = await getDirectorAreaZoneById(directorAreaActingId, zonaId, nivelColumn);

  return { id: zonaId, zone };
}

async function updateZona(user, directorAreaActingId, zonaId, body) {
  await ensureTables();

  const parsedZoneId = Number.parseInt(zonaId, 10);
  const zona = await get(
    `SELECT id
     FROM zona
     WHERE id = ? AND director_area_id = ?`,
    [parsedZoneId, directorAreaActingId]
  );

  if (!zona) {
    throw { status: 404, message: "Zona no encontrada o no autorizada" };
  }

  const validation = await validateZonePayload({ user, directorAreaActingId, ...body, currentZoneId: parsedZoneId });
  const { nivelColumn, zoneName, departamentoFinal, requestedLevel, institutionIds } = validation;

  await run(
    `UPDATE zona
     SET name = ?, departamento = ?, nivel_educativo = ?
     WHERE id = ? AND director_area_id = ?`,
    [zoneName, departamentoFinal, requestedLevel, parsedZoneId, directorAreaActingId]
  );

  await replaceZoneInstitutions(parsedZoneId, institutionIds);
  await syncSupervisorAssignmentsForDirector(directorAreaActingId);
  const zone = await getDirectorAreaZoneById(directorAreaActingId, parsedZoneId, nivelColumn);

  return { ok: true, zone };
}

async function deleteZona(directorAreaActingId, zonaId) {
  await ensureTables();

  const parsedZoneId = Number.parseInt(zonaId, 10);
  const zona = await get(
    `SELECT id
     FROM zona
     WHERE id = ? AND director_area_id = ?`,
    [parsedZoneId, directorAreaActingId]
  );

  if (!zona) {
    throw { status: 404, message: "Zona no encontrada o no autorizada" };
  }

  await run("DELETE FROM zona WHERE id = ? AND director_area_id = ?", [parsedZoneId, directorAreaActingId]);
  await syncSupervisorAssignmentsForDirector(directorAreaActingId);
  return { ok: true, id: parsedZoneId };
}

async function assignSupervisoresZona(directorAreaActingId, zonaId, body) {
  await ensureTables();

  const { supervisorId, supervisorIds } = body;
  const parsedZoneId = Number.parseInt(zonaId, 10);
  const uniqueSupervisorIds = toPositiveIntArray(supervisorId ? [supervisorId] : supervisorIds);

  const zona = await get(
    `SELECT id, director_area_id, nivel_educativo
     FROM zona
     WHERE id = ? AND director_area_id = ?`,
    [parsedZoneId, directorAreaActingId]
  );

  if (!zona) {
    throw { status: 404, message: "Zona no encontrada o no autorizada" };
  }

  if (uniqueSupervisorIds.length === 0) {
    throw { status: 400, message: "Faltan supervisorIds" };
  }

  const supervisores = await all(
    `SELECT id_usuario AS id, role, activo, nivel_educativo, director_area_id
     FROM usuario
     WHERE id_usuario = ANY($1::int[])`,
    [uniqueSupervisorIds]
  );

  if (supervisores.length !== uniqueSupervisorIds.length) {
    throw { status: 400, message: "Uno o mas supervisores no son validos" };
  }

  for (const supervisor of supervisores) {
    if (
      supervisor.role !== "supervisor" ||
      supervisor.activo !== true ||
      supervisor.director_area_id !== directorAreaActingId ||
      normalizeLevel(supervisor.nivel_educativo) !== normalizeLevel(zona.nivel_educativo)
    ) {
      throw { status: 400, message: "Solo puedes asignar supervisores activos de tu nivel y direccion de area" };
    }
  }

  await replaceZoneSupervisors(parsedZoneId, uniqueSupervisorIds);
  await syncSupervisorAssignmentsForDirector(directorAreaActingId);
  const zone = await getDirectorAreaZoneById(directorAreaActingId, parsedZoneId, await getInstitucionNivelColumn());

  return { ok: true, zone };
}

module.exports = {
  getEdificios,
  getInstitucionesDelEdificio,
  getZonasEdificio,
  createZona,
  updateZona,
  deleteZona,
  assignSupervisoresZona
};
