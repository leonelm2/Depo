const { listarMovimientos, obtenerMovimiento, obtenerStatsResumen } = require("./movimientos/movimientoQueryService");
const { crearMovimiento, crearLoteMovimientos, crearMovimientoDirecto } = require("./movimientos/movimientoWriteService");
const { registrarBaja, listarBajas, autorizarBaja, obtenerHistorialBaja } = require("./movimientos/bajaMovimientoService");

module.exports = {
  listarMovimientos,
  obtenerMovimiento,
  crearMovimiento,
  crearLoteMovimientos,
  crearMovimientoDirecto,
  obtenerStatsResumen,
  registrarBaja,
  listarBajas,
  autorizarBaja,
  obtenerHistorialBaja
};
