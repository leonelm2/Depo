const depositoService = require("../services/depositoService");

async function handle(res, action, logLabel, fallbackMessage, includeDetails = false) {
  try {
    return await action();
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message });
    if (logLabel) console.error(logLabel, includeDetails && logLabel.includes("detallado") ? err.message : err);
    const payload = { error: fallbackMessage || err?.message || "Error interno" };
    if (includeDetails && err?.message) payload.details = err.message;
    return res.status(500).json(payload);
  }
}

const listDepositos = (req, res) =>
  handle(res, async () => res.json({ depositos: await depositoService.listDepositos(req.user) }), "Error listando depósitos:", "No se pudo listar depósitos", true);

const getProductosByDeposito = (req, res) =>
  handle(res, async () => res.json({ productos: await depositoService.getProductosByDeposito(req.params.id) }), "Error listando productos en deposito:", "No se pudo listar productos en el deposito");

const getStockPorProducto = (req, res) =>
  handle(res, async () => res.json({ productos: await depositoService.getStockPorProducto(req.user) }), "Error listando stock:", "No se pudo listar stock", true);

const getStockByDeposito = (req, res) =>
  handle(res, async () => res.json(await depositoService.getStockByDeposito(req.params.id, req.user)), "Error obteniendo stock:", "No se pudo obtener stock");

const moverStock = (req, res) =>
  handle(res, async () => {
    const { id_producto, cantidad, origen_id, destino_id, motivo, dependencia_destino } = req.body || {};
    const dependencia = typeof dependencia_destino === "string" ? dependencia_destino.trim() : "";
    if (!id_producto || !cantidad || !origen_id || (!destino_id && !dependencia)) {
      return res.status(400).json({ error: "Faltan campos obligatorios" });
    }
    return res.json(await depositoService.moverStock({
      id_producto,
      cantidad,
      origen_id,
      destino_id: destino_id || null,
      dependencia_destino: dependencia || null,
      motivo,
      user: req.user
    }));
  }, "Error moviendo entre depósitos:", "Error moviendo entre depósitos");

const getTraslados = (req, res) =>
  handle(res, async () => res.json({ traslados: await depositoService.getTraslados() }), "Error obteniendo traslados:", "No se pudo obtener el historial de traslados");

const registrarIngreso = (req, res) =>
  handle(res, async () => {
    const { id_producto, cantidad, id_proveedor, motivo, fecha_vencimiento, imagen } = req.body || {};
    if (!id_producto || !cantidad) {
      return res.status(400).json({ error: "Producto y cantidad requeridos" });
    }
    return res.json(await depositoService.registrarIngreso({
      id: req.params.id,
      id_producto,
      cantidad,
      id_proveedor,
      motivo,
      fecha_vencimiento,
      imagen,
      user: req.user
    }));
  }, "Error en ingreso:", "No se pudo registrar ingreso", true);

const registrarEgreso = (req, res) =>
  handle(res, async () => res.json(await depositoService.registrarEgreso({ id: req.params.id, ...req.body, user: req.user })), "Error en egreso:", "No se pudo registrar egreso");

const actualizarEstadoEgreso = (req, res) =>
  handle(res, async () => res.json(await depositoService.actualizarEstadoEgreso({ id_movimiento: req.params.id_movimiento, nuevo_estado: req.body?.nuevo_estado, user: req.user })), "Error al actualizar egreso:", "No se pudo actualizar el estado del egreso");

const getRecepcionesLicitacion = (req, res) =>
  handle(res, async () => res.json({ licitaciones: await depositoService.getRecepcionesLicitacion() }), "Error al obtener recepciones:", "Error al obtener recepciones", true);

const getDetalleRecepcion = (req, res) =>
  handle(res, async () => res.json(await depositoService.getDetalleRecepcion(req.params.id)), "Error al obtener detalle recepcion:", "Error al obtener detalle");

const registrarIngresoLicitacion = (req, res) =>
  handle(res, async () => res.json(await depositoService.registrarIngresoLicitacion({ ...req.body, user: req.user })), "Error al registrar ingreso licitación:", "Error al procesar el ingreso");

const cerrarLicitacion = (req, res) =>
  handle(res, async () => res.json(await depositoService.cerrarLicitacion(req.params.id)), "Error cerrando licitación:", "No se pudo cerrar la licitación");

const registrarDanioImagen = (req, res) =>
  handle(res, async () => res.json(await depositoService.registrarDanioImagen(req.body)), "Error guardando imagen de daño:", "No se pudo guardar la imagen de daño");

const getRemitosByLicitacion = (req, res) =>
  handle(res, async () => res.json(await depositoService.getRemitosByLicitacion(req.params.id)), "Error obteniendo remitos:", "No se pudo obtener el historial de remitos");

const getRemitoGeneralLicitacion = (req, res) =>
  handle(res, async () => res.json(await depositoService.getRemitoGeneralLicitacion(req.params.id)), "Error generando remito general:", "No se pudo generar el remito general");

const getVencimientosProximos = (req, res) =>
  handle(res, async () => res.json({ alertas: await depositoService.getVencimientosProximos(Number(req.query.dias || 60), req.user) }), "[vencimientos-proximos] Error detallado:", "Error al obtener alertas de vencimiento", true);

const getDistribucionZonasPendientes = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    return res.json({ zonas: await depositoService.getDistribucionZonasPendientes(anio), anio });
  }, "Error al obtener zonas pendientes:", "Error al obtener zonas pendientes");

const getDistribucionZonaDetalle = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    return res.json(await depositoService.getDistribucionZonaDetalle(Number(req.params.id), anio));
  }, "Error al obtener detalle zonal:", "Error al obtener detalle de zona");

const registrarEgresoMultipleZona = (req, res) =>
  handle(res, async () => res.json(await depositoService.registrarEgresoMultipleZona({ ...req.body, user: req.user })), "Error en egreso múltiple zonal:", null);

const getPendientesDistribucion = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    return res.json({ pendientes: await depositoService.getPendientesDistribucion(anio) });
  }, "Error al obtener pendientes de distribución:", "Error al obtener pendientes de distribución");

const getDetalleDistribucionEscuela = (req, res) =>
  handle(res, async () => {
    const anio = Number(req.query.anio || new Date().getFullYear());
    return res.json({ items: await depositoService.getDetalleDistribucionEscuela(req.params.id, anio) });
  }, "Error al obtener detalle de escuela:", "Error al obtener detalle de escuela");

const registrarSalidaDistribucion = (req, res) =>
  handle(res, async () => res.json(await depositoService.registrarSalidaDistribucion({ ...req.body, user: req.user })), "Error al registrar salida distribución:", null);

const diagnosticoStock = (req, res) =>
  handle(res, async () => res.json(await depositoService.diagnosticoStock(req.user)), "Error en diagnóstico de stock:", "Error al ejecutar diagnóstico de stock");

const reconciliarStock = (req, res) =>
  handle(res, async () => res.json(await depositoService.reconciliarStock(req.user.sub, req.user)), "Error en reconciliación de stock:", "Error al reconciliar stock");

const registrarDevolucion = (req, res) =>
  handle(res, async () => res.json(await depositoService.registrarDevolucion(req.params.id, req.body, req.user)), "Error al registrar devolución:", "No se pudo registrar la devolución");

module.exports = {
  listDepositos,
  getProductosByDeposito,
  getStockPorProducto,
  getStockByDeposito,
  moverStock,
  getTraslados,
  registrarIngreso,
  registrarEgreso,
  actualizarEstadoEgreso,
  getRecepcionesLicitacion,
  getDetalleRecepcion,
  registrarIngresoLicitacion,
  cerrarLicitacion,
  registrarDanioImagen,
  getRemitosByLicitacion,
  getRemitoGeneralLicitacion,
  getVencimientosProximos,
  getDistribucionZonasPendientes,
  getDistribucionZonaDetalle,
  registrarEgresoMultipleZona,
  getPendientesDistribucion,
  getDetalleDistribucionEscuela,
  registrarSalidaDistribucion,
  diagnosticoStock,
  reconciliarStock,
  registrarDevolucion
};
