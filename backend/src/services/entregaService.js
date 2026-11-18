const { listarPedidosDisponibles } = require("./entregas/retiroCommonService");
const solicitudRetiroService = require("./entregas/solicitudRetiroService");
const gestionRetiroService = require("./entregas/gestionRetiroService");
const envioDeptoQueryService = require("./entregas/envioDeptoQueryService");
const envioDeptoEgresoService = require("./entregas/envioDeptoEgresoService");
const seguimientoLoteService = require("./entregas/seguimientoLoteService");
const pedidoDirectoService = require("./entregas/pedidoDirectoService");
const sedeEnvioService = require("./entregas/sedeEnvioService");
const envioOperadorService = require("./entregas/envioOperadorService");
const despachoResultadoService = require("./entregas/despachoResultadoService");

module.exports = {
  listarPedidosDisponibles,
  ...solicitudRetiroService,
  ...envioDeptoQueryService,
  ...envioDeptoEgresoService,
  ...seguimientoLoteService,
  ...sedeEnvioService,
  ...gestionRetiroService,
  ...pedidoDirectoService,
  ...envioOperadorService,
  ...despachoResultadoService
};
