const entregaService = require("../services/entregaService");

async function handle(res, action, logLabel, fallbackMessage) {
  try {
    return await action();
  } catch (err) {
    if (err?.status) return res.status(Number(err.status)).json({ error: err.message });
    if (logLabel) console.error(logLabel, err);
    return res.status(500).json({ error: fallbackMessage || err?.message || "Error interno" });
  }
}

const listarPedidosDisponibles = (req, res) =>
  handle(res, async () => res.json({ pedidos: await entregaService.listarPedidosDisponibles() }), "Error al obtener pedidos disponibles:", "No se pudieron obtener los pedidos disponibles");

const getProductosDisponiblesRetiro = (req, res) =>
  handle(res, async () => res.json({ pedidos: await entregaService.getProductosDisponiblesRetiro(req.user.sub, req.user.role) }), "Error al obtener productos para solicitud de retiro:", "No se pudieron obtener productos disponibles para retiro");

const listarMisSolicitudesRetiro = (req, res) =>
  handle(res, async () => res.json({ solicitudes: await entregaService.getMisSolicitudesRetiro(req.user.sub, req.user.role) }), "Error al listar solicitudes propias de retiro:", "No se pudieron obtener las solicitudes de retiro");

const createSolicitudRetiro = (req, res) =>
  handle(res, async () => res.status(201).json({ ok: true, solicitud: await entregaService.createSolicitudRetiro(req.user.sub, req.user.role, req.body) }), "Error al crear solicitud de retiro:", "No se pudo crear la solicitud de retiro");

const listarSolicitudesEnvioDepartamentos = (req, res) =>
  handle(res, async () => res.json(await entregaService.getSolicitudesEnvioDepartamentos(req.query.anio)), "Error al listar solicitudes con envio por departamento:", "No se pudieron obtener solicitudes con envio por departamento");

const getDetalleSolicitudesEnvioDepartamento = (req, res) =>
  handle(res, async () => res.json(await entregaService.getDetalleSolicitudesEnvioDepartamento(req.params.departamento, req.query.anio)), "Error al obtener detalle de solicitudes con envio:", "No se pudo obtener el detalle de solicitudes con envio");

const registrarEgresoMultipleEnvio = (req, res) =>
  handle(res, async () => {
    const result = await entregaService.registrarEgresoMultipleEnvio(req.user.sub, req.body);
    return res.json({ ok: true, ...result, message: "Egreso múltiple por departamento registrado con éxito" });
  }, "Error al registrar egreso múltiple por departamento:", null);

const listarSeguimientoEnvios = (req, res) =>
  handle(res, async () => res.json(await entregaService.getSeguimientoEnvios(req.query)), "Error al obtener seguimiento de envíos por departamento:", "No se pudo obtener el seguimiento de envíos");

const getDetalleSeguimientoLote = (req, res) =>
  handle(res, async () => res.json(await entregaService.getDetalleSeguimientoLote(req.params.loteId)), "Error al obtener detalle de seguimiento del lote:", "No se pudo obtener el detalle del lote");

const aceptarSolicitudRetiro = (req, res) =>
  handle(res, async () => res.json({ ok: true, estado: "aceptada", solicitud: await entregaService.aceptarSolicitudRetiro(req.params.id, req.user.sub) }), "Error al aceptar solicitud de retiro:", "No se pudo aceptar la solicitud");

const listarSolicitudesPendientes = (req, res) =>
  handle(res, async () => res.json({ solicitudes: await entregaService.getSolicitudesPendientes() }), "Error al listar solicitudes pendientes:", "No se pudieron obtener las solicitudes pendientes");

const listarSolicitudesEntregadas = (req, res) =>
  handle(res, async () => res.json({ solicitudes: await entregaService.getSolicitudesEntregadas(req.user) }), "Error al obtener historial de solicitudes entregadas:", "No se pudo obtener el historial");

const getComprobanteRetiro = (req, res) =>
  handle(res, async () => res.json({ solicitud: await entregaService.getComprobanteRetiro(req.params.id, req.user) }), "Error al obtener comprobante de retiro:", "No se pudo obtener el comprobante");

const entregarSolicitudRetiro = (req, res) =>
  handle(res, async () => res.json({ ok: true, ...(await entregaService.entregarSolicitudRetiro(req.params.id, req.user.sub)) }), "Error al confirmar solicitud de retiro:", "No se pudo confirmar la entrega");

const retirarPedido = (req, res) =>
  handle(res, async () => {
    const result = await entregaService.retirarPedido(req.user.sub, req.body);
    return res.status(201).json({
      ok: true,
      ...result,
      mensaje: result.pedido_completo
        ? `Pedido #${req.body.id_pedido} completado y marcado como finalizado`
        : `Entrega registrada para pedido #${req.body.id_pedido}`
    });
  }, "Error al registrar entrega:", "No se pudo registrar la entrega");

const getHistorialEntregasPedido = (req, res) =>
  handle(res, async () => res.json({ entregas: await entregaService.getHistorialEntregasPedido(req.params.id_pedido, req.user) }), "Error al obtener historial de entregas:", "No se pudo obtener el historial de entregas");

const listarEnSede = (req, res) =>
  handle(res, async () => res.json({ solicitudes: await entregaService.listarEnSede(req.user.sub, req.user.role) }), "Error al listar solicitudes en sede:", "No se pudieron obtener las solicitudes en sede");

const entregarDesdeSede = (req, res) =>
  handle(res, async () => res.json(await entregaService.entregarDesdeSede(req.user.sub, req.params.id)), "Error al entregar desde sede:", "No se pudo entregar desde sede");

const crearEnvioOperadorDirecto = (req, res) =>
  handle(res, async () => {
    const result = await entregaService.crearEnvioOperadorDirecto(req.user.sub, req.body);
    return res.status(201).json({ ok: true, ...result, message: "Envío armado directamente por el operador con éxito" });
  }, "Error al crear envío directo por operador:", null);

const despacharEnvioLote = (req, res) =>
  handle(res, async () => res.json(await entregaService.despacharEnvioLote(req.params.loteId, req.user.sub, req.body)), "Error al despachar lote de envío:", null);

const registrarResultadoEntrega = (req, res) =>
  handle(res, async () => res.json(await entregaService.registrarResultadoEntrega(req.params.loteId, req.user.sub, req.body)), "Error al registrar resultado de entrega:", null);

const getValeReposicion = (req, res) =>
  handle(res, async () => res.json(await entregaService.getValeReposicion(req.params.valeId)), "Error al obtener vale de reposición:", null);

const getTodosDepartamentos = (req, res) =>
  handle(res, async () => res.json({ departamentos: await entregaService.getTodosDepartamentos() }), "Error al obtener departamentos:", "No se pudieron obtener los departamentos");

const getEscuelasParaEnvioDirecto = (req, res) =>
  handle(res, async () => res.json(await entregaService.getEscuelasParaEnvioDirecto(req.query)), "Error al obtener escuelas para envío directo:", "No se pudieron obtener las escuelas");

module.exports = {
  listarPedidosDisponibles,
  getProductosDisponiblesRetiro,
  listarMisSolicitudesRetiro,
  createSolicitudRetiro,
  listarSolicitudesEnvioDepartamentos,
  getDetalleSolicitudesEnvioDepartamento,
  registrarEgresoMultipleEnvio,
  listarSeguimientoEnvios,
  getDetalleSeguimientoLote,
  aceptarSolicitudRetiro,
  listarSolicitudesPendientes,
  listarSolicitudesEntregadas,
  getComprobanteRetiro,
  entregarSolicitudRetiro,
  retirarPedido,
  getHistorialEntregasPedido,
  listarEnSede,
  entregarDesdeSede,
  crearEnvioOperadorDirecto,
  despacharEnvioLote,
  registrarResultadoEntrega,
  getValeReposicion,
  getTodosDepartamentos,
  getEscuelasParaEnvioDirecto,
};
