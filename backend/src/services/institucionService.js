const accessService = require("./instituciones/accessService");
const queriesService = require("./instituciones/queriesService");
const mutationsService = require("./instituciones/mutationsService");
const stockService = require("./instituciones/stockService");
const historialService = require("./instituciones/historialService");

module.exports = {
  ...accessService,
  ...queriesService,
  ...mutationsService,
  ...stockService,
  ...historialService
};
