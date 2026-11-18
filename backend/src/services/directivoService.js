const { RequestValidationError, getDirectivoContext } = require("./directivo/contextService");
const stockAlertasService = require("./directivo/stockAlertasService");
const distribucionesQueriesService = require("./directivo/distribucionesQueriesService");
const recepcionService = require("./directivo/recepcionService");
const depositoConsumoService = require("./directivo/depositoConsumoService");

module.exports = {
  RequestValidationError,
  getDirectivoContext,
  ...stockAlertasService,
  ...distribucionesQueriesService,
  ...recepcionService,
  ...depositoConsumoService
};
