const institucionesService = require("./supervisor/institucionesService");
const solicitudesHistorialService = require("./supervisor/solicitudesHistorialService");

module.exports = {
  ...institucionesService,
  ...solicitudesHistorialService
};
