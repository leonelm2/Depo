const kitsService = require("./pedidos/kitsService");
const cuposService = require("./pedidos/cuposService");
const queriesService = require("./pedidos/queriesService");
const createPedidoService = require("./pedidos/createPedidoService");
const estadoPedidoService = require("./pedidos/estadoPedidoService");

module.exports = {
  listarKits: kitsService.listarKits,
  createKit: kitsService.createKit,
  updateKit: kitsService.updateKit,
  deleteKit: kitsService.deleteKit,
  listarPedidos: queriesService.listarPedidos,
  getCuposAnuales: cuposService.getCuposAnuales,
  getHistorialInstitucion: cuposService.getHistorialInstitucion,
  getPedidoById: queriesService.getPedidoById,
  createPedido: createPedidoService.createPedido,
  updateEstadoPedido: estadoPedidoService.updateEstadoPedido,
  cancelarPedido: estadoPedidoService.cancelarPedido,
  aprobarDirector: estadoPedidoService.aprobarDirector
};
