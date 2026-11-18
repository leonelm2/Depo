const planillaService = require("./compras/planillaService");
const consolidadoService = require("./compras/consolidadoService");
const licitacionService = require("./compras/licitacionService");

module.exports = {
  ...planillaService,
  ...consolidadoService,
  ...licitacionService
};
