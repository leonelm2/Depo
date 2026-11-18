const directorAreaService = require("../services/directorAreaService");

function handleError(res, err, logPrefix, fallbackMessage) {
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(logPrefix, err);
  return res.status(500).json({ error: fallbackMessage });
}

async function getCatalogo(req, res) {
  try {
    return res.json(await directorAreaService.getCatalogo(req.user, req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al cargar catalogo de Direccion de Area:", "No se pudo cargar catalogo");
  }
}

async function getAsignaciones(req, res) {
  try {
    return res.json(await directorAreaService.getAsignaciones(req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al cargar asignaciones:", "No se pudieron cargar las asignaciones");
  }
}

async function deleteAsignacion(req, res) {
  try {
    return res.json(await directorAreaService.deleteAsignacion(req.params.id, req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al eliminar asignacion:", "No se pudo eliminar la asignacion");
  }
}

async function asignar(req, res) {
  try {
    const { supervisorId, institucionId } = req.body;
    return res.json(await directorAreaService.asignar(req.user, req.directorAreaActingId, supervisorId, institucionId));
  } catch (err) {
    return handleError(res, err, "Error al asignar:", "No se pudo realizar la asignacion");
  }
}

async function desasignar(req, res) {
  try {
    const { supervisorId, institucionId } = req.body;
    return res.json(await directorAreaService.desasignar(supervisorId, institucionId, req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al desasignar:", "No se pudo eliminar la asignacion");
  }
}

async function getSupervisores(req, res) {
  try {
    return res.json(await directorAreaService.getSupervisores(req.user, req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al cargar supervisores:", "No se pudieron cargar los supervisores");
  }
}

async function createSupervisor(req, res) {
  try {
    const context = {
      user: req.user,
      directorAreaActingId: req.directorAreaActingId,
      directorAreaActingJurisdiccion: req.directorAreaActingJurisdiccion
    };
    return res.status(201).json(await directorAreaService.createSupervisor(context, req.body));
  } catch (err) {
    return handleError(res, err, "Error al crear supervisor:", "No se pudo crear el supervisor");
  }
}

async function getEdificios(req, res) {
  try {
    return res.json(await directorAreaService.getEdificios(req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al cargar edificios:", "No se pudieron cargar los edificios");
  }
}

async function getInstitucionesDelEdificio(req, res) {
  try {
    return res.json(await directorAreaService.getInstitucionesDelEdificio(req.directorAreaActingId, req.params.edificioId));
  } catch (err) {
    return handleError(res, err, "Error al cargar instituciones del edificio:", "No se pudieron cargar las instituciones");
  }
}

async function getZonasEdificio(req, res) {
  try {
    return res.json(await directorAreaService.getZonasEdificio(req.user, req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al cargar zonas por edificio:", "No se pudieron cargar las zonas");
  }
}

async function getInformes(req, res) {
  try {
    return res.json(await directorAreaService.getInformes());
  } catch (err) {
    return handleError(res, err, "Error al cargar informes:", "No se pudieron cargar los informes");
  }
}

async function getSolicitudes(req, res) {
  try {
    return res.json(await directorAreaService.getSolicitudes(req.directorAreaActingId));
  } catch (err) {
    return handleError(res, err, "Error al cargar solicitudes:", "No se pudieron cargar las solicitudes");
  }
}

async function createZona(req, res) {
  try {
    return res.status(201).json(await directorAreaService.createZona(req.user, req.directorAreaActingId, req.body));
  } catch (err) {
    return handleError(res, err, "Error al crear zona:", "Error al crear zona");
  }
}

async function updateZona(req, res) {
  try {
    return res.json(await directorAreaService.updateZona(req.user, req.directorAreaActingId, req.params.zonaId, req.body));
  } catch (err) {
    return handleError(res, err, "Error al editar zona:", "Error al editar zona");
  }
}

async function deleteZona(req, res) {
  try {
    return res.json(await directorAreaService.deleteZona(req.directorAreaActingId, req.params.zonaId));
  } catch (err) {
    return handleError(res, err, "Error al eliminar zona:", "Error al eliminar zona");
  }
}

async function assignSupervisoresZona(req, res) {
  try {
    return res.json(await directorAreaService.assignSupervisoresZona(req.directorAreaActingId, req.params.zonaId, req.body));
  } catch (err) {
    return handleError(res, err, "Error al asignar supervisores:", "Error al asignar supervisores");
  }
}

module.exports = {
  getCatalogo,
  getAsignaciones,
  deleteAsignacion,
  asignar,
  desasignar,
  getSupervisores,
  createSupervisor,
  getEdificios,
  getInstitucionesDelEdificio,
  getZonasEdificio,
  getInformes,
  getSolicitudes,
  createZona,
  updateZona,
  deleteZona,
  assignSupervisoresZona
};
