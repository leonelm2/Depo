const { get, run } = require("../../db.pg");
const {
  NIVELES,
  TIPOS,
  calcularFactorAsignacion,
  validationError
} = require("./accessService");

async function createInstitucion(authUserId, {
  cue, nombre, direccion, localidad, departamento,
  telefono, email, nivel, tipo, matriculados, notas
}) {
  if (!cue || !nombre) {
    throw validationError("CUE y nombre son obligatorios", 400);
  }

  const cueNormalized = String(cue).replace(/\D/g, "");
  if (cueNormalized.length !== 9) {
    throw validationError("CUE debe tener exactamente 9 dígitos", 400);
  }

  if (nivel && !NIVELES.includes(nivel)) {
    throw validationError("Nivel inválido", 400);
  }

  if (tipo && !TIPOS.includes(tipo)) {
    throw validationError("Tipo inválido", 400);
  }

  const existing = await get("SELECT id_institucion AS id FROM institucion WHERE cue = ? AND nivel_educativo = ?", [cueNormalized, nivel || null]);
  if (existing) {
    throw validationError("Ya existe una institución con ese CUE y nivel educativo", 409);
  }

  const matriculadosNum = parseInt(matriculados, 10) || 0;
  const factor = calcularFactorAsignacion(matriculadosNum);

  try {
    const result = await run(`
      INSERT INTO institucion (
        cue, nombre, email, telefono, nivel_educativo, nivel, tipo, matriculados, factor_asignacion, notas, direccion, localidad, departamento
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      cueNormalized,
      nombre.trim(),
      email || null,
      telefono || null,
      nivel || null,
      nivel || null,
      tipo || "publica",
      matriculadosNum,
      factor,
      notas || null,
      direccion || null,
      localidad || null,
      departamento || null
    ]);

    await run(
      "INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios) VALUES (?, ?, ?, ?, ?)",
      [authUserId, "instituciones", "CREATE", result.lastID, JSON.stringify({ cue: cueNormalized, nombre, matriculados: matriculadosNum })]
    );

    return {
      id: result.lastID,
      factor_asignacion: factor,
      message: "Institución creada correctamente"
    };
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      throw validationError("Ya existe una institución con ese CUE", 409);
    }
    throw err;
  }
}

async function updateInstitucion(authUserId, id, {
  nombre, direccion, localidad, departamento,
  telefono, email, nivel, tipo, matriculados, notas, activo,
  limite_productos
}) {
  const institucion = await get("SELECT * FROM institucion WHERE id_institucion = ?", [id]);
  if (!institucion) {
    throw validationError("Institución no encontrada", 404);
  }

  const updates = [];
  const params = [];
  const cambios = {};

  if (nombre !== undefined) {
    updates.push("nombre = ?");
    params.push(nombre.trim());
    cambios.nombre = { antes: institucion.nombre, despues: nombre.trim() };
  }
  if (direccion !== undefined) {
    updates.push("direccion = ?");
    params.push(direccion);
    cambios.direccion = { antes: institucion.direccion, despues: direccion };
  }
  if (localidad !== undefined) {
    updates.push("localidad = ?");
    params.push(localidad);
    cambios.localidad = { antes: institucion.localidad, despues: localidad };
  }
  if (departamento !== undefined) {
    updates.push("departamento = ?");
    params.push(departamento);
    cambios.departamento = { antes: institucion.departamento, despues: departamento };
  }
  if (telefono !== undefined) {
    updates.push("telefono = ?");
    params.push(telefono);
  }
  if (email !== undefined) {
    updates.push("email = ?");
    params.push(email);
  }
  if (nivel !== undefined) {
    if (!NIVELES.includes(nivel)) {
      throw validationError("Nivel inválido", 400);
    }
    updates.push("nivel = ?");
    updates.push("nivel_educativo = ?");
    params.push(nivel);
    params.push(nivel);
    cambios.nivel = { antes: institucion.nivel || institucion.nivel_educativo, despues: nivel };
  }
  if (tipo !== undefined) {
    if (!TIPOS.includes(tipo)) {
      throw validationError("Tipo inválido", 400);
    }
    updates.push("tipo = ?");
    params.push(tipo);
  }
  if (matriculados !== undefined) {
    const matriculadosNum = parseInt(matriculados, 10) || 0;
    const factor = calcularFactorAsignacion(matriculadosNum);
    updates.push("matriculados = ?");
    updates.push("factor_asignacion = ?");
    params.push(matriculadosNum);
    params.push(factor);
    cambios.matriculados = { antes: institucion.matriculados, despues: matriculadosNum };
    cambios.factor_asignacion = { antes: institucion.factor_asignacion, despues: factor };
  }
  if (notas !== undefined) {
    updates.push("notas = ?");
    params.push(notas);
  }
  if (limite_productos !== undefined) {
    updates.push("limite_productos = ?");
    params.push(limite_productos || null);
    cambios.limite_productos = { antes: institucion.limite_productos || null, despues: limite_productos || null };
  }
  if (activo !== undefined) {
    updates.push("activo = ?");
    params.push(activo ? true : false);
    cambios.activo = { antes: institucion.activo, despues: activo ? true : false };
  }

  if (updates.length === 0) {
    throw validationError("No hay campos para actualizar", 400);
  }

  updates.push("updated_at = NOW()");
  params.push(id);

  await run(`UPDATE institucion SET ${updates.join(", ")} WHERE id_institucion = ?`, params);

  await run(
    "INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios) VALUES (?, ?, ?, ?, ?)",
    [authUserId, "instituciones", "UPDATE", id, JSON.stringify(cambios)]
  );

  return { ok: true };
}

async function deleteInstitucion(authUserId, id) {
  const institucion = await get("SELECT * FROM institucion WHERE id_institucion = ?", [id]);
  if (!institucion) {
    throw validationError("Institución no encontrada", 404);
  }

  await run("DELETE FROM asignaciones_stock WHERE institucion_id = ?", [id]);
  await run("DELETE FROM institucion WHERE id_institucion = ?", [id]);

  await run(
    "INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios) VALUES (?, ?, ?, ?, ?)",
    [authUserId, "instituciones", "DELETE", id, JSON.stringify({ institucion })]
  );

  return { ok: true };
}

module.exports = {
  createInstitucion,
  updateInstitucion,
  deleteInstitucion
};
