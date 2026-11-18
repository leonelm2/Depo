const { get } = require("../../db.pg");
const { isAdminLikeRole } = require("../../middleware/auth");

function getAuthUserId(req) {
  const raw = req?.user?.sub ?? req?.user?.id;
  const id = Number(raw);
  return Number.isFinite(id) && id > 0 ? id : null;
}

function normalizeDni(dni) {
  if (!dni) return null;
  const value = String(dni).replace(/\D/g, "");
  return value || null;
}

function normalizeText(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized || null;
}

function parseOptionalId(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function validationError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizeLevel(value) {
  return normalizeText(value)?.toLowerCase() || null;
}

async function getDirectorAreaCreatorContext(authUserId, authUserRole) {
  if (!authUserId || String(authUserRole || "").toLowerCase() !== "director_area") {
    return null;
  }

  const creator = await get(
    `SELECT id_usuario, role, activo, NULLIF(BTRIM(nivel_educativo), '') AS nivel_educativo
     FROM usuario
     WHERE id_usuario = ?`,
    [authUserId]
  );

  if (!creator || creator.role !== "director_area" || creator.activo !== true) {
    throw validationError("El Director de Area creador no es valido o no esta activo", 403);
  }

  return {
    id: authUserId,
    nivelEducativo: normalizeText(creator.nivel_educativo)
  };
}

async function getManagedSupervisorForDirector(authUserId, authUserRole, targetUserId) {
  const directorContext = await getDirectorAreaCreatorContext(authUserId, authUserRole);
  if (!directorContext) return null;

  return get(
    `SELECT id_usuario, role, nivel_educativo, director_area_id, activo
     FROM usuario
     WHERE id_usuario = ?
       AND role = 'supervisor'
       AND director_area_id = ?
       AND LOWER(COALESCE(nivel_educativo, '')) = LOWER(COALESCE(?, ''))`,
    [targetUserId, directorContext.id, directorContext.nivelEducativo]
  );
}

async function ensureUserAccessForUpdate(authUserId, authUserRole, targetUserId) {
  const authRole = String(authUserRole || "").toLowerCase();

  if (isAdminLikeRole(authRole)) {
    const existing = await get(
      "SELECT id_usuario, role, id_institucion, nivel_educativo, director_area_id, jurisdiccion FROM usuario WHERE id_usuario = ?",
      [targetUserId]
    );
    if (!existing) {
      throw validationError("Usuario no encontrado", 404);
    }
    return existing;
  }

  if (authRole === "director_area") {
    const managedSupervisor = await getManagedSupervisorForDirector(authUserId, authUserRole, targetUserId);
    if (!managedSupervisor) {
      const existing = await get("SELECT id_usuario FROM usuario WHERE id_usuario = ?", [targetUserId]);
      throw validationError(existing ? "No autorizado para editar este usuario" : "Usuario no encontrado", existing ? 403 : 404);
    }

    return {
      id_usuario: managedSupervisor.id_usuario,
      role: managedSupervisor.role,
      id_institucion: null,
      nivel_educativo: managedSupervisor.nivel_educativo,
      director_area_id: managedSupervisor.director_area_id,
      jurisdiccion: null
    };
  }

  throw validationError("No autorizado para editar usuarios", 403);
}

async function validateRoleAssignment({
  normalizedRole,
  institucion,
  nivel,
  director_area_id,
  fallbackInstitucion = null
}) {
  const institucionId = parseOptionalId(institucion);
  const nivelEducativo = normalizeText(nivel);
  const directorAreaId = parseOptionalId(director_area_id);

  const finalInstitucion = normalizedRole === "directivo"
    ? (institucionId || fallbackInstitucion || null)
    : null;

  if (normalizedRole === "directivo" && !finalInstitucion) {
    throw validationError("La institucion es obligatoria para rol directivo");
  }

  if (normalizedRole === "director_area" && !nivelEducativo) {
    throw validationError("El nivel educativo es obligatorio para Director de Area");
  }

  if (normalizedRole === "supervisor") {
    if (!nivelEducativo) {
      throw validationError("El nivel educativo es obligatorio para Supervisor");
    }
    if (!directorAreaId) {
      throw validationError("El Area de Direccion es obligatoria para Supervisor");
    }

    const directorArea = await get(
      `SELECT id_usuario, NULLIF(BTRIM(nivel_educativo), '') AS nivel_educativo
       FROM usuario
       WHERE id_usuario = ? AND role = 'director_area' AND activo = TRUE`,
      [directorAreaId]
    );

    if (!directorArea) {
      throw validationError("El Area seleccionada no corresponde a una Direccion de Area activa");
    }

    if ((directorArea.nivel_educativo || "").toLowerCase() !== nivelEducativo.toLowerCase()) {
      throw validationError("El nivel del supervisor debe coincidir con el nivel de la Direccion de Area seleccionada");
    }
  }

  return {
    institucionId: finalInstitucion,
    nivelEducativo: ["director_area", "supervisor"].includes(normalizedRole) ? nivelEducativo : null,
    directorAreaId: normalizedRole === "supervisor" ? directorAreaId : null
  };
}

module.exports = {
  getAuthUserId,
  normalizeDni,
  normalizeText,
  parseOptionalId,
  validationError,
  normalizeLevel,
  getDirectorAreaCreatorContext,
  getManagedSupervisorForDirector,
  ensureUserAccessForUpdate,
  validateRoleAssignment
};
