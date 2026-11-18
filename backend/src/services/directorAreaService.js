const helpers = require("./directorArea/helpers");
const zonasService = require("./directorArea/zonasService");
const supervisoresService = require("./directorArea/supervisoresService");

module.exports = {
  ...supervisoresService,
  ...zonasService,
  getDirectorAreaUser: helpers.getDirectorAreaUser,
  getFirstDirectorAreaUser: helpers.getFirstDirectorAreaUser
};
