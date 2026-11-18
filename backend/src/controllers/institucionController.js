const institucionService = require("../services/institucionService");

function handleError(res, err, fallbackMessage, includeDetails = false) {
  if (includeDetails) {
    console.error("Error en consulta instituciones:", err.message);
    const status = err?.status || 500;
    const error = err?.status ? err.message : fallbackMessage;
    return res.status(status).json({ error, details: err.message });
  }
  console.error(err);
  if (err?.status) {
    return res.status(err.status).json({ error: err.message });
  }
  return res.status(500).json({ error: fallbackMessage });
}

async function getPublicByCue(req, res) {
  try {
    return res.json(await institucionService.getPublicByCue(req.params.cue));
  } catch (err) {
    return handleError(res, err, "No se pudo buscar la institución");
  }
}

async function listPublic(req, res) {
  try {
    return res.json(await institucionService.listPublicInstituciones());
  } catch (err) {
    return handleError(res, err, "No se pudo listar instituciones");
  }
}

async function list(req, res) {
  try {
    return res.json(await institucionService.listInstituciones(req.user, req.query));
  } catch (err) {
    return handleError(res, err, "No se pudo listar instituciones", true);
  }
}

async function getHistorialGlobal(req, res) {
  try {
    const { desde, hasta, tipo, subtipoPedido, institucionId } = req.query;
    const result = await institucionService.getHistorialGlobal({
      desde, hasta, tipo, subtipoPedido, institucionId, user: req.user,
    });
    return res.json(result);
  } catch (err) {
    return handleError(res, err, "No se pudo obtener el historial");
  }
}

async function getById(req, res) {
  try {
    return res.json(await institucionService.getInstitucionById(req.params.id, req.user));
  } catch (err) {
    return handleError(res, err, "No se pudo obtener la institución");
  }
}

async function getByCue(req, res) {
  try {
    return res.json(await institucionService.getInstitucionesByCue(req.params.cue, req.user));
  } catch (err) {
    return handleError(res, err, "No se pudo buscar la institución");
  }
}

async function create(req, res) {
  try {
    const authUserId = institucionService.getAuthUserId(req);
    return res.status(201).json(await institucionService.createInstitucion(authUserId, req.body || {}));
  } catch (err) {
    return handleError(res, err, "No se pudo crear la institución");
  }
}

async function update(req, res) {
  try {
    const authUserId = institucionService.getAuthUserId(req);
    return res.json(await institucionService.updateInstitucion(authUserId, req.params.id, req.body || {}));
  } catch (err) {
    return handleError(res, err, "No se pudo actualizar la institución");
  }
}

async function deleteInstitucion(req, res) {
  try {
    const authUserId = institucionService.getAuthUserId(req);
    return res.json(await institucionService.deleteInstitucion(authUserId, req.params.id));
  } catch (err) {
    return handleError(res, err, "No se pudo eliminar la institución");
  }
}

async function getAsignaciones(req, res) {
  try {
    const result = await institucionService.getAsignacionesByInstitucion(req.params.id, {
      ...(req.query || {}), user: req.user
    });
    return res.json(result);
  } catch (err) {
    return handleError(res, err, "No se pudo obtener asignaciones");
  }
}

async function asignar(req, res) {
  try {
    return res.json(await institucionService.assignStock(req.params.id, req.body || {}));
  } catch (err) {
    return handleError(res, err, "No se pudo asignar stock");
  }
}

async function asignarMasivo(req, res) {
  try {
    const authUserId = institucionService.getAuthUserId(req);
    return res.json(await institucionService.massAssignStock(authUserId, req.body || {}));
  } catch (err) {
    return handleError(res, err, "No se pudo realizar asignación masiva");
  }
}

async function entregar(req, res) {
  try {
    const authUserId = institucionService.getAuthUserId(req);
    return res.json(await institucionService.deliverStock(authUserId, req.params.id, req.body || {}));
  } catch (err) {
    return handleError(res, err, "No se pudo registrar la entrega");
  }
}

async function getResumenPeriodo(req, res) {
  try {
    return res.json(await institucionService.getResumenPeriodo(req.params.periodo));
  } catch (err) {
    return handleError(res, err, "No se pudo obtener resumen");
  }
}

async function getHistorialInstitucion(req, res) {
  try {
    const result = await institucionService.getHistorialInstitucion(req.params.id, {
      ...(req.query || {}), user: req.user
    });
    return res.json(result);
  } catch (err) {
    return handleError(res, err, "No se pudo obtener el historial");
  }
}

module.exports = {
  getPublicByCue,
  listPublic,
  list,
  getHistorialGlobal,
  getById,
  getByCue,
  create,
  update,
  deleteInstitucion,
  getAsignaciones,
  asignar,
  asignarMasivo,
  entregar,
  getResumenPeriodo,
  getHistorialInstitucion
};
