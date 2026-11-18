const { get } = require("../../db.pg");

class RequestValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "RequestValidationError";
    this.status = status;
  }
}

function badRequest(message) {
  return new RequestValidationError(message, 400);
}

async function getDirectivoContext(userId) {
  const usuario = await get("SELECT * FROM usuario WHERE id_usuario = $1", [userId]);
  if (!usuario || usuario.role !== "directivo") {
    throw new RequestValidationError("Acceso denegado", 403);
  }
  if (!usuario.id_institucion) {
    throw new RequestValidationError("El usuario no tiene institución asociada", 400);
  }

  const institucion = await get(
    "SELECT id_institucion, nombre, cue, nivel_educativo FROM institucion WHERE id_institucion = $1",
    [usuario.id_institucion]
  );
  if (institucion) {
    institucion.nivel_educativo = institucion.nivel_educativo || usuario.nivel_educativo || null;
  }

  return { usuario, institucion };
}

module.exports = {
  RequestValidationError,
  badRequest,
  getDirectivoContext
};
