const { listarMovimientos, obtenerMovimiento, obtenerStatsResumen } = require("./movimientos/movimientoQueryService");
const { crearMovimiento, crearLoteMovimientos, crearMovimientoDirecto, eliminarMovimiento } = require("./movimientos/movimientoWriteService");
const { registrarBaja, listarBajas, autorizarBaja, obtenerHistorialBaja } = require("./movimientos/bajaMovimientoService");

module.exports = {
  listarMovimientos,
  obtenerMovimiento,
  crearMovimiento,
  crearLoteMovimientos,
  crearMovimientoDirecto,
  eliminarMovimiento,
  obtenerStatsResumen,
  registrarBaja,
  listarBajas,
  autorizarBaja,
  obtenerHistorialBaja
};
