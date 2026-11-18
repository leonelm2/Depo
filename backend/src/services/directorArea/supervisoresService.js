const { all, get, run } = require("../../db.pg");
const {
  getInstitucionNivelColumn,
  getDirectorAreaLevel,
  ensureTables
} = require("./helpers");

async function getCatalogo(user, directorAreaActingId) {
  await ensureTables();
  const nivelColumn = await getInstitucionNivelColumn();
  const directorNivel = await getDirectorAreaLevel(user, directorAreaActingId);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }

  if (!directorNivel) {
    return {
      supervisores: [],
      escuelas: [],
      nivel_educativo: null
    };
  }

  const supervisores = await all(
    `SELECT id_usuario AS id, nombre, apellido, email, nivel_educativo, director_area_id
     FROM usuario
     WHERE role = 'supervisor'
       AND activo = TRUE
       AND LOWER(COALESCE(nivel_educativo, '')) = LOWER($2)
       AND director_area_id = $1
     ORDER BY nombre, apellido`,
    [directorAreaActingId, directorNivel]
  );

  const escuelas = await all(
    `SELECT id_institucion AS id, nombre, cue, ${nivelColumn} AS nivel
     FROM institucion
     WHERE activo = TRUE
       AND LOWER(COALESCE(${nivelColumn}, '')) = LOWER($1)
     ORDER BY nombre`,
    [directorNivel]
  );

  return { supervisores, escuelas, nivel_educativo: directorNivel };
}

async function getAsignaciones(directorAreaActingId) {
  await ensureTables();

  const asignaciones = await all(
    `SELECT a.id,
            a.created_at,
            u.id_usuario AS supervisor_id,
            u.nombre AS supervisor_nombre,
            u.apellido AS supervisor_apellido,
            i.id_institucion AS institucion_id,
            i.nombre AS institucion_nombre,
            i.cue
     FROM supervisor_escuela_asignacion a
     JOIN usuario u ON u.id_usuario = a.supervisor_id
     JOIN institucion i ON i.id_institucion = a.institucion_id
     WHERE a.director_area_id = $1
     ORDER BY a.created_at DESC`,
    [directorAreaActingId]
  );

  return { asignaciones };
}

async function deleteAsignacion(id, directorAreaActingId) {
  await ensureTables();
  await run("DELETE FROM supervisor_escuela_asignacion WHERE id = $1 AND director_area_id = $2", [id, directorAreaActingId]);
  return { ok: true };
}

async function asignar(user, directorAreaActingId, supervisorId, institucionId) {
  await ensureTables();

  if (!supervisorId || !institucionId) {
    throw { status: 400, message: "Faltan datos requeridos" };
  }

  const nivelColumn = await getInstitucionNivelColumn();
  const directorNivel = await getDirectorAreaLevel(user, directorAreaActingId);

  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }

  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene un nivel educativo configurado" };
  }

  const supervisor = await get(
    `SELECT id_usuario, nivel_educativo
     FROM usuario
     WHERE id_usuario = $1 AND role = 'supervisor' AND activo = TRUE`,
    [supervisorId]
  );
  if (!supervisor) {
    throw { status: 400, message: "Supervisor no valido" };
  }
  if ((supervisor.nivel_educativo || "").toLowerCase() !== directorNivel.toLowerCase()) {
    throw { status: 400, message: "El supervisor debe ser del mismo nivel educativo" };
  }

  const institucion = await get(
    `SELECT id_institucion, ${nivelColumn} AS nivel
     FROM institucion
     WHERE id_institucion = $1 AND activo = TRUE`,
    [institucionId]
  );
  if (!institucion) {
    throw { status: 400, message: "Institucion no valida" };
  }
  if ((institucion.nivel || "").toLowerCase() !== directorNivel.toLowerCase()) {
    throw { status: 400, message: "La institucion debe ser del mismo nivel educativo" };
  }

  await run(
    `INSERT INTO supervisor_escuela_asignacion (supervisor_id, institucion_id, director_area_id)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [supervisorId, institucionId, directorAreaActingId]
  );

  return { ok: true };
}

async function desasignar(supervisorId, institucionId, directorAreaActingId) {
  await ensureTables();

  if (!supervisorId || !institucionId) {
    throw { status: 400, message: "Faltan datos requeridos" };
  }

  await run(
    "DELETE FROM supervisor_escuela_asignacion WHERE supervisor_id = $1 AND institucion_id = $2 AND director_area_id = $3",
    [supervisorId, institucionId, directorAreaActingId]
  );

  return { ok: true };
}

async function getSupervisores(user, directorAreaActingId) {
  const directorNivel = await getDirectorAreaLevel(user, directorAreaActingId);

  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene un nivel educativo configurado" };
  }

  const supervisores = await all(
    `SELECT id_usuario AS id, nombre, apellido, email, nivel_educativo
     FROM usuario
     WHERE role = 'supervisor'
       AND activo = TRUE
       AND LOWER(COALESCE(nivel_educativo, '')) = LOWER($1)
       AND director_area_id = $2
     ORDER BY nombre, apellido`,
    [directorNivel, directorAreaActingId]
  );

  return { supervisores };
}

async function createSupervisor({ user, directorAreaActingId }, { nombre, apellido, email, dni, password }) {
  const directorNivel = await getDirectorAreaLevel(user, directorAreaActingId);

  if (!nombre || !apellido || !email || !dni || !password) {
    throw { status: 400, message: "Faltan datos requeridos" };
  }
  if (!directorNivel) {
    throw { status: 400, message: "El Director de Area no tiene un nivel educativo configurado" };
  }

  const bcrypt = require("bcryptjs");
  const hash = await bcrypt.hash(password, 10);

  try {
    const result = await run(
      `INSERT INTO usuario (nombre, apellido, email, dni, password, role, activo, nivel_educativo, director_area_id)
       VALUES ($1, $2, $3, $4, $5, 'supervisor', TRUE, $6, $7)
       RETURNING id_usuario`,
      [nombre, apellido, email, dni, hash, directorNivel, directorAreaActingId]
    );

    return { id: result.lastID, nombre, apellido, email, role: "supervisor" };
  } catch (err) {
    console.error("Error al crear supervisor en el servicio:", err);
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('unique') || msg.includes('duplicate')) {
      throw { status: 400, message: "Ya existe un supervisor con esos datos" };
    }
    throw err;
  }
}

async function getInformes() {
  await ensureTables();
  return { informes: [] };
}

async function getSolicitudes(directorAreaActingId) {
  await ensureTables();
  const solicitudes = await all(`
    SELECT p.id_pedido AS id,
           p.fecha_creacion AS fecha,
           p.estado,
           p.observaciones_generales AS notas,
           i.nombre AS institucion,
           i.id_institucion AS institucion_id,
           u.nombre AS solicitante,
           COALESCE(
             p.kit_nombre,
             STRING_AGG(pr.nombre || ' x' || dp.cantidad_solicitada::text, ', ' ORDER BY pr.nombre)
           ) AS producto,
           COALESCE(
             JSON_AGG(
               JSON_BUILD_OBJECT('producto', pr.nombre, 'cantidad', dp.cantidad_solicitada)
               ORDER BY pr.nombre
             ) FILTER (WHERE pr.id_producto IS NOT NULL),
             '[]'::json
           ) AS items
    FROM pedido p
    JOIN institucion i ON i.id_institucion = p.id_institucion
    JOIN zona_institucion zi ON zi.institucion_id = i.id_institucion
    JOIN zona z ON z.id = zi.zona_id
    LEFT JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    LEFT JOIN producto pr ON pr.id_producto = dp.id_producto
    LEFT JOIN usuario u ON u.id_usuario = p.id_usuario_solicitante
    WHERE z.director_area_id = ? AND z.activo = TRUE
    GROUP BY p.id_pedido, i.nombre, i.id_institucion, u.nombre
    ORDER BY p.fecha_creacion DESC
  `, [directorAreaActingId]);

  return { solicitudes };
}

module.exports = {
  getCatalogo,
  getAsignaciones,
  deleteAsignacion,
  asignar,
  desasignar,
  getSupervisores,
  createSupervisor,
  getInformes,
  getSolicitudes
};
