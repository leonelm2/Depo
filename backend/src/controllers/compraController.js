const compraService = require("../services/compraService");

async function handle(res, action, logLabel, fallbackMessage, fallbackStatus = 500, includeDetails = false) {
  try {
    return await action();
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message });
    if (logLabel) console.error(logLabel, err);
    const payload = { error: fallbackMessage || err?.message || "Error interno" };
    if (includeDetails && err?.message) payload.details = err.message;
    return res.status(fallbackStatus).json(payload);
  }
}

const listarPlanillas = (req, res) =>
  handle(res, async () => res.json({ planillas: await compraService.listarPlanillas(req.user, req.query) }), "Error al listar planillas:", "No se pudieron listar planillas");

const getPlanillaById = (req, res) =>
  handle(res, async () => res.json(await compraService.getPlanillaById(Number(req.params.id), req.user)), "Error al obtener planilla:", "No se pudo obtener la planilla");

const createPlanilla = (req, res) =>
  handle(res, async () => res.status(201).json(await compraService.createPlanilla(req.user, req.body, req.query)), "Error al crear planilla:", "No se pudo crear la planilla");

const enviarPlanilla = (req, res) =>
  handle(res, async () => res.json(await compraService.enviarPlanilla(Number(req.params.id), req.user)), "Error al enviar planilla:", "No se pudo enviar la planilla");

const aceptarPlanilla = (req, res) =>
  handle(res, async () => res.json(await compraService.aceptarPlanilla(Number(req.params.id), req.user)), "Error al aceptar planilla:", "No se pudo aceptar la planilla");

const devolverPlanilla = (req, res) =>
  handle(res, async () => res.json(await compraService.devolverPlanilla(Number(req.params.id), req.body?.motivo)), "Error al devolver planilla:", null);

const deletePlanilla = (req, res) =>
  handle(res, async () => res.json(await compraService.deletePlanilla(Number(req.params.id), req.user)), "Error al eliminar planilla:", "No se pudo eliminar la planilla");

const getLicitacionConsolidado = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    const directorAreaId = Number(req.query.director_area_id || 0) || null;
    const { nivel = "", estado = "" } = req.query;
    const items = await compraService.getConsolidado({ anio, directorAreaId, nivel, estado });
    return res.json({ anio, items });
  }, "Error al generar consolidado de licitación:", "No se pudo generar el listado final");

const getLicitacionAnualConsolidado = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    return res.json({ anio, items: await compraService.getConsolidadoRealTime({ anio }) });
  }, "[ERROR] Licitación Consolidado Real-Time:", null);

const getLicitacionAnualEstadoDirectores = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    return res.json({ anio, directores: await compraService.getEstadoDirectores({ anio }) });
  }, "[ERROR] Licitación Estado Directores:", null);

const getEnviadaStatus = (req, res) =>
  handle(res, async () => res.json(await compraService.getEnviadaStatus(req.user, req.query)), "Error al obtener estado de envío:", "No se pudo obtener el estado de envío", 500, true);

const getEscuelasPendientes = (req, res) =>
  handle(res, async () => res.json(await compraService.getEscuelasPendientes(req.user, req.query)), "Error al obtener escuelas pendientes:", "No se pudieron obtener las escuelas pendientes");

const enviarLicitacionFinal = (req, res) =>
  handle(res, async () => res.json(await compraService.enviarLicitacionFinal(req.user, req.body, req.query)), "Error al enviar a compras:", null, 400);

const getFinalItems = (req, res) =>
  handle(res, async () => res.json(await compraService.getFinalItems(Number(req.query.anio || new Date().getFullYear()))), "Error al obtener items finales:", "No se pudieron obtener los items finales");

const publicarLicitacion = (req, res) =>
  handle(res, async () => res.json(await compraService.publicarLicitacion(req.user, req.body)), "Error al publicar licitación:", "No se pudo publicar la licitación");

const reabrirLicitacion = (req, res) =>
  handle(res, async () => res.json(await compraService.reabrirLicitacion(Number(req.params.id))), "Error al reabrir licitación:", null);

const getPublicadaStatus = (req, res) =>
  handle(res, async () => res.json(await compraService.getPublicadaStatus(req.query)), null, "Error al obtener estado de publicación");

const getRefuerzosPendientesLicitacion = (req, res) =>
  handle(res, async () => res.json(await compraService.getRefuerzosPendientesLicitacion(Number(req.query.anio || new Date().getFullYear()))), "Error al obtener refuerzos pendientes de licitación:", "No se pudieron obtener los refuerzos pendientes de licitación");

const getLicitacionesCerradas = (req, res) =>
  handle(res, async () => {
    const anio = req.query?.anio ? Number(req.query.anio) : null;
    const rows = await compraService.buildLicitacionHistoryRows({ anio });
    return res.json({ licitaciones: rows.filter((row) => ["adjudicada", "en_deposito", "completada"].includes(row.estado)) });
  }, null, "Error al obtener licitaciones cerradas");

const getAdjudicacionHistorial = (req, res) =>
  handle(res, async () => {
    const anio = req.query?.anio ? Number(req.query.anio) : null;
    return res.json({ licitaciones: await compraService.buildLicitacionHistoryRows({ anio }) });
  }, "Error al obtener historial de adjudicaciones:", "No se pudo obtener el historial de adjudicaciones");

const enviarADeposito = (req, res) =>
  handle(res, async () => res.json(await compraService.enviarADeposito(req.body?.id)), null, "No se pudo enviar a depósito");

const getAdjudicacion = (req, res) =>
  handle(res, async () => res.json(await compraService.getAdjudicacion(req.query)), "Error al cargar adjudicación:", "No se pudo cargar la adjudicación");

const adjudicar = (req, res) =>
  handle(res, async () => res.json(await compraService.adjudicar(req.body)), "Error al guardar adjudicación:", null, 400);

module.exports = {
  listarPlanillas,
  getPlanillaById,
  createPlanilla,
  enviarPlanilla,
  aceptarPlanilla,
  devolverPlanilla,
  deletePlanilla,
  getLicitacionConsolidado,
  getLicitacionAnualConsolidado,
  getLicitacionAnualEstadoDirectores,
  getEnviadaStatus,
  getEscuelasPendientes,
  enviarLicitacionFinal,
  getFinalItems,
  getLicitacionesCerradas,
  getAdjudicacionHistorial,
  enviarADeposito,
  getAdjudicacion,
  adjudicar,
  publicarLicitacion,
  reabrirLicitacion,
  getPublicadaStatus,
  getRefuerzosPendientesLicitacion
};
