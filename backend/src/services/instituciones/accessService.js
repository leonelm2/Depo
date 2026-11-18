const { get } = require("../../db.pg");
const { getInstitucionNivelColumn } = require("../../utils/schemaCache");

const NIVELES = ["inicial", "primario", "secundario", "superior", "especial", "adultos", "otro"];
const TIPOS = ["publica", "privada", "municipal"];

function mapNivelToArea(nivel) {
  if (!nivel) return null;
  const n = nivel.toUpperCase();
  if (['CENS', 'PROPAA', 'UEPA'].includes(n)) return 'Adultos';
  if (['EDUCACION ESPECIAL', 'EDUCACION HOSPITALARIA'].includes(n)) return 'Especial';
  if (['INICIAL'].includes(n)) return 'Inicial';
  if (['NO FORMAL', 'SECUNDARIO', 'AGROTECNICA', 'FOR. PROF. EDUC. NO FORMAL', 'MONOTECNICA', 'TECNICA', 'TECNICO', 'TEC. CAP. LABORAL'].includes(n)) return 'Secundario';
  if (['SUPERIOR'].includes(n)) return 'Superior';
  if (['PRIMARIO', 'ALBERGUE'].includes(n)) return 'Primario';
  return null;
}

function calcularFactorAsignacion(matriculados) {
  if (matriculados <= 100) return 1.0;
  if (matriculados <= 300) return 1.5;
  if (matriculados <= 500) return 2.0;
  if (matriculados <= 800) return 2.5;
  if (matriculados <= 1000) return 3.0;
  if (matriculados <= 1500) return 3.5;
  return 4.0;
}

function calcularCantidadAsignada(matriculados, cantidadBase = 10) {
  const factor = calcularFactorAsignacion(matriculados);
  return Math.ceil(cantidadBase * factor);
}

function validationError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getAuthUserId(req) {
  const raw = req?.user?.sub ?? req?.user?.id;
  const id = Number(raw);
  return Number.isFinite(id) && id > 0 ? id : null;
}

async function getInstitucionScopeCondition(user, query = {}) {
  if (!user) return { condition: "", params: [] };

  const role = String(user.role || "").toLowerCase();
  const userId = Number(user.sub || user.id || 0);

  let targetDirectorId = null;
  if (role === "director_area") {
    targetDirectorId = userId;
  } else if (role === "master" && query.director_area_id) {
    targetDirectorId = Number(query.director_area_id);
  }

  if (targetDirectorId) {
    let directorLevel = String(user.nivel_educativo || user.nivel || "").trim().toLowerCase();
    if (!directorLevel || targetDirectorId !== userId) {
      const uRow = await get("SELECT nivel_educativo FROM usuario WHERE id_usuario = ?", [targetDirectorId]);
      directorLevel = String(uRow?.nivel_educativo || "").trim().toLowerCase();
    }

    if (directorLevel) {
      return {
        condition: ` AND (
          LOWER(TRIM(COALESCE(i.nivel_educativo, ''))) = ?
          OR LOWER(TRIM(COALESCE(i.direccion_area, ''))) = ?
          OR LOWER(TRIM(COALESCE(i.nivel, ''))) = ?
          OR i.id_institucion IN (
            SELECT zi.institucion_id
            FROM zona_institucion zi
            JOIN zona z ON z.id = zi.zona_id
            WHERE z.director_area_id = ? AND z.activo = TRUE
          )
        )`,
        params: [directorLevel, directorLevel, directorLevel, targetDirectorId],
      };
    } else {
      return {
        condition: ` AND i.id_institucion IN (
          SELECT zi.institucion_id
          FROM zona_institucion zi
          JOIN zona z ON z.id = zi.zona_id
          WHERE z.director_area_id = ? AND z.activo = TRUE
        )`,
        params: [targetDirectorId],
      };
    }
  }

  if (role === "supervisor") {
    return {
      condition: ` AND i.id_institucion IN (
        SELECT zi.institucion_id
        FROM zona_supervisor zs
        JOIN zona z ON z.id = zs.zona_id
        JOIN zona_institucion zi ON zi.zona_id = z.id
        WHERE zs.supervisor_id = ? AND z.activo = TRUE
        UNION
        SELECT institucion_id
        FROM supervisor_escuela_asignacion
        WHERE supervisor_id = ?
      )`,
      params: [userId, userId],
    };
  }

  if ((role === "directivo" || role === "operador_escolar") && user.id_institucion) {
    return {
      condition: ` AND i.id_institucion = ?`,
      params: [Number(user.id_institucion)],
    };
  }

  return { condition: "", params: [] };
}

async function canUserAccessInstitucion(user, institucionId) {
  if (!user) return true;
  const role = String(user.role || "").toLowerCase();
  if (role === "admin" || role === "master" || role === "area_compras" || role === "consulta") {
    return true;
  }

  const instId = Number(institucionId);
  const userId = Number(user.sub || user.id || 0);

  if (role === "director_area") {
    let directorLevel = String(user.nivel_educativo || user.nivel || "").trim().toLowerCase();
    if (!directorLevel) {
      const uRow = await get("SELECT nivel_educativo FROM usuario WHERE id_usuario = ?", [userId]);
      directorLevel = String(uRow?.nivel_educativo || "").trim().toLowerCase();
    }

    const check = await get(`
      SELECT 1 FROM institucion i
      WHERE i.id_institucion = ?
        AND (
          LOWER(TRIM(COALESCE(i.nivel_educativo, ''))) = ?
          OR LOWER(TRIM(COALESCE(i.direccion_area, ''))) = ?
          OR LOWER(TRIM(COALESCE(i.nivel, ''))) = ?
          OR i.id_institucion IN (
            SELECT zi.institucion_id
            FROM zona_institucion zi
            JOIN zona z ON z.id = zi.zona_id
            WHERE z.director_area_id = ? AND z.activo = TRUE
          )
        )
    `, [instId, directorLevel, directorLevel, directorLevel, userId]);

    return !!check;
  }

  if (role === "supervisor") {
    const check = await get(`
      SELECT 1 FROM (
        SELECT zi.institucion_id
        FROM zona_supervisor zs
        JOIN zona z ON z.id = zs.zona_id
        JOIN zona_institucion zi ON zi.zona_id = z.id
        WHERE zs.supervisor_id = ? AND z.activo = TRUE
        UNION
        SELECT institucion_id
        FROM supervisor_escuela_asignacion
        WHERE supervisor_id = ?
      ) s WHERE s.institucion_id = ?
    `, [userId, userId, instId]);

    return !!check;
  }

  if (role === "directivo" || role === "operador_escolar") {
    return !user.id_institucion || Number(user.id_institucion) === instId;
  }

  return true;
}

module.exports = {
  NIVELES,
  TIPOS,
  mapNivelToArea,
  calcularFactorAsignacion,
  calcularCantidadAsignada,
  getInstitucionNivelColumn,
  validationError,
  getAuthUserId,
  getInstitucionScopeCondition,
  canUserAccessInstitucion
};
