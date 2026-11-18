const { get, run } = require("../../db.pg");
const bcrypt = require("bcryptjs");
const {
  normalizeDni,
  normalizeText,
  validationError
} = require("./helpers");

async function getMe(userId) {
  if (!userId) {
    throw validationError("No autenticado", 401);
  }

  const user = await get(
    "SELECT id_usuario as id, nombre, apellido, email, dni, role, telefono, id_institucion, nivel_educativo, director_area_id FROM usuario WHERE id_usuario = ?",
    [userId]
  );
  if (!user) {
    throw validationError("Usuario no encontrado", 404);
  }

  let institucion = null;
  if (user.id_institucion) {
    const row = await get(
      "SELECT id_institucion as id, nombre, cue, nivel_educativo FROM institucion WHERE id_institucion = ?",
      [user.id_institucion]
    );
    if (row) institucion = row;
  }

  const nivelEducativoFinal = user.nivel_educativo || institucion?.nivel_educativo || null;

  return {
    id: user.id,
    nombre: user.nombre,
    apellido: user.apellido,
    email: user.email,
    dni: user.dni,
    role: user.role,
    telefono: user.telefono,
    institucion: institucion ? {
      ...institucion,
      nivel_educativo: institucion.nivel_educativo || nivelEducativoFinal
    } : null,
    nivel_educativo: nivelEducativoFinal,
    director_area_id: user.director_area_id || null
  };
}

async function updateMe(userId, { nombre, apellido, email, dni, telefono }) {
  if (!userId) {
    throw validationError("No autenticado", 401);
  }

  const current = await get("SELECT id_usuario, nombre, apellido, email, dni, telefono FROM usuario WHERE id_usuario = ?", [userId]);
  if (!current) {
    throw validationError("Usuario no encontrado", 404);
  }

  const finalNombre = normalizeText(nombre) || current.nombre;
  const finalApellido = normalizeText(apellido) || current.apellido;
  const finalEmail = email ? String(email).trim().toLowerCase() : current.email;
  const finalDni = normalizeDni(dni) || current.dni;
  const finalTelefono = normalizeText(telefono) || current.telefono;

  if (finalEmail && !finalEmail.includes("@")) {
    throw validationError("El email no es válido", 400);
  }

  if (finalEmail && finalEmail !== String(current.email || "").toLowerCase()) {
    const other = await get(
      "SELECT id_usuario FROM usuario WHERE LOWER(email) = ? AND id_usuario <> ?",
      [finalEmail, userId]
    );
    if (other) {
      throw validationError("Ya existe un usuario con ese email", 409);
    }
  }

  await run(
    "UPDATE usuario SET nombre = COALESCE(?, nombre), apellido = COALESCE(?, apellido), email = COALESCE(?, email), telefono = COALESCE(?, telefono) WHERE id_usuario = ?",
    [finalNombre || null, finalApellido || null, finalEmail || null, finalTelefono || null, userId]
  );

  const updated = await get(
    "SELECT id_usuario as id, nombre, apellido, email, dni, role, telefono, id_institucion, nivel_educativo, director_area_id, jurisdiccion FROM usuario WHERE id_usuario = ?",
    [userId]
  );

  let institucion = null;
  if (String(updated.role || "").toLowerCase() === "directivo" && updated.id_institucion) {
    const row = await get(
      "SELECT id_institucion as id, nombre, cue FROM institucion WHERE id_institucion = ?",
      [updated.id_institucion]
    );
    if (row) institucion = row;
  }

  return {
    id: updated.id,
    nombre: updated.nombre,
    apellido: updated.apellido,
    email: updated.email,
    dni: finalDni || updated.dni,
    role: updated.role,
    telefono: updated.telefono,
    institucion,
    nivel_educativo: updated.nivel_educativo || null,
    director_area_id: updated.director_area_id || null,
    jurisdiccion: updated.jurisdiccion || null
  };
}

async function updateMyPassword(userId, currentPassword, newPassword) {
  if (!userId) {
    throw validationError("No autenticado", 401);
  }
  if (!currentPassword || !newPassword) {
    throw validationError("Debe ingresar contraseña actual y nueva", 400);
  }
  if (String(newPassword).length < 6) {
    throw validationError("La contraseña debe tener al menos 6 caracteres", 400);
  }

  const user = await get("SELECT password FROM usuario WHERE id_usuario = ?", [userId]);
  if (!user) {
    throw validationError("Usuario no encontrado", 404);
  }

  const ok = await bcrypt.compare(String(currentPassword), user.password);
  if (!ok) {
    throw validationError("La contraseña actual es incorrecta", 401);
  }

  const hash = await bcrypt.hash(String(newPassword), 10);
  await run("UPDATE usuario SET password = ? WHERE id_usuario = ?", [hash, userId]);
  return true;
}

module.exports = {
  getMe,
  updateMe,
  updateMyPassword
};
