const depositoStockService = require("./depositos/depositoStockService");
const depositoDiagnosticoService = require("./depositos/depositoDiagnosticoService");
const depositoMovimientoService = require("./depositos/depositoMovimientoService");
const depositoRecepcionService = require("./depositos/depositoRecepcionService");
const depositoRemitoService = require("./depositos/depositoRemitoService");
const depositoDistribucionService = require("./depositos/depositoDistribucionService");
const depositoZonalEgresoService = require("./depositos/depositoZonalEgresoService");

module.exports = {
  ...depositoStockService,
  ...depositoDiagnosticoService,
  ...depositoMovimientoService,
  ...depositoRecepcionService,
  ...depositoRemitoService,
  ...depositoDistribucionService,
  ...depositoZonalEgresoService
};
