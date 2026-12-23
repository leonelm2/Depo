const { all, get, run, pool } = require("../../db.pg");
const bcrypt = require("bcryptjs");
const { roleExists, normalizeRoleName, ensureRoleConstraintUpdated } = require("../roles");
const {
  normalizeDni,
  normalizeText,
  parseOptionalId,
  validationError,
  normalizeLevel,
  getDirectorAreaCreatorContext,
  ensureUserAccessForUpdate,
  validateRoleAssignment
} = require("./helpers");

async function runWithRoleConstraintRetry(sql, params, contextLabel) {
  try {
    return await run(sql, params);
  } catch (err) {
    if (err?.code === "23514" || String(err?.message || "").includes("usuario_role_check")) {
      console.warn(`[${contextLabel}] Falló por usuario_role_check, auto-reparando restricción...`);
      const client = await pool.connect();
      try {
        await ensureRoleConstraintUpdated(client);
      } finally {
        client.release();
      }
      return await run(sql, params);
    }
    throw err;
  }
}

async function listUsers(authUserId, authUserRole) {
  const authRole = String(authUserRole || "").toLowerCase();
  let users = [];

  if (authRole === "director_area") {
    const directorContext = await getDirectorAreaCreatorContext(authUserId, authUserRole);
    if (!directorContext?.nivelEducativo) {
      return [];
    }

    users = await all(
      `SELECT u.id_usuario as id,
              u.nombre,
              u.apellido,
              u.email,
              u.dni,
              u.telefono,
              u.role,
              u.activo,
              u.created_at,
              u.nivel_educativo,
              u.director_area_id,
              da.nombre AS director_area_nombre,
              da.apellido AS director_area_apellido
       FROM usuario u
       LEFT JOIN usuario da ON da.id_usuario = u.director_area_id
       WHERE u.role = 'supervisor'
         AND u.director_area_id = ?
         AND LOWER(COALESCE(u.nivel_educativo, '')) = LOWER(COALESCE(?, ''))
       ORDER BY u.id_usuario DESC`,
      [directorContext.id, directorContext.nivelEducativo]
    );
  } else {
    users = await all(
      `SELECT u.id_usuario as id,
              u.nombre,
              u.apellido,
              u.email,
              u.dni,
              u.telefono,
              u.role,
              u.activo,
              u.created_at,
              u.nivel_educativo,
              u.director_area_id,
              da.nombre AS director_area_nombre,
              da.apellido AS director_area_apellido
       FROM usuario u
       LEFT JOIN usuario da ON da.id_usuario = u.director_area_id
       ORDER BY u.id_usuario DESC`
    );
  }

  return users;
}

async function createUser(authUserId, authUserRole, {
  nombre,
  apellido,
  email,
  dni,
  password,
  role,
  telefono,
  institucion,
  nivel,
  director_area_id
}) {
  const creatorContext = await getDirectorAreaCreatorContext(authUserId, authUserRole);
  const normalizedRole = normalizeRoleName(role);
  const nombreNormalized = normalizeText(nombre);
  const apellidoNormalized = normalizeText(apellido);
  const telefonoNormalized = normalizeText(telefono);
  const dniNormalized = normalizeDni(dni);
  const emailNormalized = normalizeText(email)?.toLowerCase() || "";
  let finalNivel = nivel;
  let finalDirectorAreaId = director_area_id;

  if (!nombreNormalized || !emailNormalized || !password || !role) {
    throw validationError("Faltan campos obligatorios", 400);
  }

  if (!emailNormalized.includes("@")) {
    throw validationError("El email no es valido", 400);
  }

  if (String(password).length < 6) {
    throw validationError("La contrasena debe tener al menos 6 caracteres", 400);
  }

  if (!(await roleExists(normalizedRole))) {
    throw validationError("Rol invalido", 400);
  }

  if (creatorContext) {
    if (normalizedRole !== "supervisor") {
      throw validationError("El Director de Area solo puede crear usuarios con rol Supervisor", 403);
    }
    if (!creatorContext.nivelEducativo) {
      throw validationError("El Director de Area no tiene nivel educativo configurado", 400);
    }
    if (normalizeLevel(nivel) && normalizeLevel(nivel) !== normalizeLevel(creatorContext.nivelEducativo)) {
      throw validationError("El nivel del supervisor debe coincidir con el nivel del Director de Area", 400);
    }
    if (parseOptionalId(director_area_id) && parseOptionalId(director_area_id) !== creatorContext.id) {
      throw validationError("El supervisor debe quedar vinculado al Director de Area que lo crea", 400);
    }

    finalNivel = creatorContext.nivelEducativo;
    finalDirectorAreaId = creatorContext.id;
  }

  const assignment = await validateRoleAssignment({
    normalizedRole,
    institucion,
    nivel: finalNivel,
    director_area_id: finalDirectorAreaId
  });

  const existing = await get("SELECT id_usuario FROM usuario WHERE LOWER(email) = ?", [emailNormalized]);
  if (existing) {
    throw validationError("El email ya existe", 409);
  }

  if (dniNormalized) {
    const existingDni = await get("SELECT id_usuario FROM usuario WHERE dni = ?", [dniNormalized]);
    if (existingDni) {
      throw validationError("El DNI ya existe", 409);
    }
  }

  const hash = await bcrypt.hash(password, 10);
  const result = await runWithRoleConstraintRetry(
    "INSERT INTO usuario (nombre, apellido, email, dni, password, telefono, id_institucion, role, activo, nivel_educativo, director_area_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?)",
    [
      nombreNormalized,
      apellidoNormalized,
      emailNormalized,
      dniNormalized,
      hash,
      telefonoNormalized,
      assignment.institucionId,
      normalizedRole,
      assignment.nivelEducativo,
      assignment.directorAreaId
    ],
    "createUser"
  );

  return result.lastID;
}

async function updateUserRole(authUserId, authUserRole, targetUserId, { role, institucion, nivel, director_area_id }) {
  if (String(authUserRole || "").toLowerCase() === "director_area") {
    throw validationError("El Director de Area no puede cambiar roles de usuarios", 403);
  }

  const normalizedRole = normalizeRoleName(role);

  if (!(await roleExists(normalizedRole))) {
    throw validationError("Rol invalido", 400);
  }

  const user = await get("SELECT id_usuario, id_institucion FROM usuario WHERE id_usuario = ?", [targetUserId]);
  if (!user) {
    throw validationError("Usuario no encontrado", 404);
  }

  const assignment = await validateRoleAssignment({
    normalizedRole,
    institucion,
    nivel,
    director_area_id,
    fallbackInstitucion: user.id_institucion || null
  });

  await runWithRoleConstraintRetry(
    "UPDATE usuario SET role = ?, id_institucion = ?, nivel_educativo = ?, director_area_id = ? WHERE id_usuario = ?",
    [
      normalizedRole,
      assignment.institucionId,
      assignment.nivelEducativo,
      assignment.directorAreaId,
      targetUserId
    ],
    "updateUserRole"
  );
  return true;
}

async function updateUser(authUserId, authUserRole, targetUserId, {
  nombre,
  apellido,
  email,
  dni,
  telefono,
  nivel,
  director_area_id,
  password
}) {
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    throw validationError("ID invalido", 400);
  }

  const accessibleUser = await ensureUserAccessForUpdate(authUserId, authUserRole, targetUserId);
  const authRole = String(authUserRole || "").toLowerCase();
  const directorContext = authRole === "director_area" ? await getDirectorAreaCreatorContext(authUserId, authUserRole) : null;

  const finalNombre = normalizeText(nombre);
  const finalApellido = normalizeText(apellido);
  const finalTelefono = normalizeText(telefono);
  const finalEmail = normalizeText(email)?.toLowerCase() || null;
  const finalDni = normalizeDni(dni);

  let finalNivel = nivel;
  let finalDirectorAreaId = director_area_id;

  if (!finalNombre || !finalEmail) {
    throw validationError("Nombre y email son obligatorios", 400);
  }
  if (!finalEmail.includes("@")) {
    throw validationError("El email no es valido", 400);
  }

  if (authRole === "director_area") {
    finalNivel = directorContext?.nivelEducativo || null;
    finalDirectorAreaId = directorContext?.id || null;
    if (!finalNivel) {
      throw validationError("El Director de Area no tiene nivel educativo configurado", 400);
    }
  }

  const finalPassword = normalizeText(password);
  if (finalPassword && finalPassword.length < 6) {
    throw validationError("La contrasena debe tener al menos 6 caracteres", 400);
  }

  const assignment = await validateRoleAssignment({
    normalizedRole: accessibleUser.role,
    institucion: accessibleUser.id_institucion || null,
    nivel: finalNivel,
    director_area_id: finalDirectorAreaId
  });

  const existingEmail = await get(
    "SELECT id_usuario FROM usuario WHERE LOWER(email) = ? AND id_usuario <> ?",
    [finalEmail, targetUserId]
  );
  if (existingEmail) {
    throw validationError("El email ya existe", 409);
  }

  if (finalDni) {
    const existingDni = await get(
      "SELECT id_usuario FROM usuario WHERE dni = ? AND id_usuario <> ?",
      [finalDni, targetUserId]
    );
    if (existingDni) {
      throw validationError("El DNI ya existe", 409);
    }
  }

  let passwordHash = null;
  if (finalPassword) {
    passwordHash = await bcrypt.hash(finalPassword, 10);
  }

  await run(
    `UPDATE usuario
     SET nombre = ?,
         apellido = ?,
         email = ?,
         dni = ?,
         telefono = ?,
         nivel_educativo = ?,
         director_area_id = ?,
         password = COALESCE(?, password)
     WHERE id_usuario = ?`,
    [
      finalNombre,
      finalApellido,
      finalEmail,
      finalDni,
      finalTelefono,
      assignment.nivelEducativo,
      assignment.directorAreaId,
      passwordHash,
      targetUserId
    ]
  );

  return true;
}

async function updateUserActive(authUserId, authUserRole, targetUserId, activo) {
  if (String(authUserRole || "").toLowerCase() === "director_area") {
    await ensureUserAccessForUpdate(authUserId, authUserRole, targetUserId);
  }

  await run("UPDATE usuario SET activo = ? WHERE id_usuario = ?", [activo ? true : false, targetUserId]);
  return true;
}

async function deleteUser(authUserId, targetUserId) {
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    throw validationError("ID invalido", 400);
  }

  if (authUserId === targetUserId) {
    throw validationError("No podes eliminar tu propio usuario", 400);
  }

  const existing = await get("SELECT id_usuario, role FROM usuario WHERE id_usuario = ?", [targetUserId]);
  if (!existing) {
    throw validationError("Usuario no encontrado", 404);
  }

  const pedidosAsociados = await get(
    "SELECT COUNT(*)::int AS total FROM pedido WHERE id_usuario_solicitante = ?",
    [targetUserId]
  );
  if ((pedidosAsociados?.total || 0) > 0) {
    throw validationError(
      "No se puede eliminar el usuario porque tiene pedidos asociados. Desactivalo en lugar de eliminarlo.",
      409
    );
  }

  try {
    await run("DELETE FROM usuario WHERE id_usuario = ?", [targetUserId]);
  } catch (err) {
    if (err && String(err.code) === "23503") {
      throw validationError(
        "No se puede eliminar el usuario porque tiene registros relacionados en el sistema.",
        409
      );
    }
    throw err;
  }
  return true;
}

module.exports = {
  listUsers,
  createUser,
  updateUserRole,
  updateUser,
  updateUserActive,
  deleteUser
};
