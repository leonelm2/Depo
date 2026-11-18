const queriesService = require("./productos/queriesService");
const mutationsService = require("./productos/mutationsService");
const importService = require("./productos/importService");

module.exports = {
  ...queriesService,
  ...mutationsService,
  ...importService
};
