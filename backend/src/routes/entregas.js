const express = require("express");
const { authenticate, authorizePermissions, authorizeMasterReadOrPermissions } = require("../middleware/auth");
const { PERMISSIONS } = require("../permissions");
const entregaController = require("../controllers/entregaController");

const router = express.Router();
router.use(authenticate);

// GET /api/entregas/pedidos-disponibles - Obtener pedidos anuales aprobados disponibles para retirar
router.get(
  "/pedidos-disponibles",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.listarPedidosDisponibles
);

// GET /api/entregas/solicitudes/productos-disponibles - Obtener productos disponibles para retirar (rol directivo)
router.get(
  "/solicitudes/productos-disponibles",
  authorizePermissions(PERMISSIONS.PEDIDOS_CREATE),
  entregaController.getProductosDisponiblesRetiro
);

// GET /api/entregas/solicitudes/mis - Obtener solicitudes propias (rol directivo)
router.get(
  "/solicitudes/mis",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.listarMisSolicitudesRetiro
);

// POST /api/entregas/solicitudes - Crear una nueva solicitud de retiro (rol directivo)
router.post(
  "/solicitudes",
  authorizePermissions(PERMISSIONS.PEDIDOS_CREATE),
  entregaController.createSolicitudRetiro
);

// GET /api/entregas/solicitudes-envio/departamentos - Listado consolidado de solicitudes de envío por departamento
router.get(
  "/solicitudes-envio/departamentos",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.listarSolicitudesEnvioDepartamentos
);

// GET /api/entregas/solicitudes-envio/departamentos/:departamento/detalle - Detalle e instituciones de un departamento con envío
router.get(
  "/solicitudes-envio/departamentos/:departamento/detalle",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.getDetalleSolicitudesEnvioDepartamento
);

// POST /api/entregas/solicitudes-envio/egreso-multiple - Egreso de stock y creación de lote en tránsito para envío por departamento
router.post(
  "/solicitudes-envio/egreso-multiple",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.registrarEgresoMultipleEnvio
);

// GET /api/entregas/solicitudes-envio/seguimiento - Historial y seguimiento de lotes de distribución
router.get(
  "/solicitudes-envio/seguimiento",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.listarSeguimientoEnvios
);

// GET /api/entregas/solicitudes-envio/seguimiento/:loteId - Detalle de un lote de distribución con recepción por escuela
router.get(
  "/solicitudes-envio/seguimiento/:loteId",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.getDetalleSeguimientoLote
);

// PATCH /api/entregas/solicitudes/:id/aceptar - Aceptar solicitud de retiro (pasa a aceptada)
router.patch(
  "/solicitudes/:id/aceptar",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.aceptarSolicitudRetiro
);

// GET /api/entregas/solicitudes/pendientes - Obtener solicitudes pendientes o aceptadas
router.get(
  "/solicitudes/pendientes",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.listarSolicitudesPendientes
);

// GET /api/entregas/solicitudes/entregadas - Obtener historial de solicitudes entregadas
router.get(
  "/solicitudes/entregadas",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.listarSolicitudesEntregadas
);

// GET /api/entregas/solicitudes/:id/comprobante - Obtener comprobante de una solicitud
router.get(
  "/solicitudes/:id/comprobante",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.getComprobanteRetiro
);

// POST /api/entregas/solicitudes/:id/entregar - Entregar solicitud de retiro (egreso de stock central)
router.post(
  "/solicitudes/:id/entregar",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.entregarSolicitudRetiro
);

// POST /api/entregas/retirar - Registrar entrega directa (sin solicitud previa)
router.post(
  "/retirar",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.retirarPedido
);

// GET /api/entregas/historial/:id_pedido - Historial de entregas de un pedido
router.get(
  "/historial/:id_pedido",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.getHistorialEntregasPedido
);

// GET /api/entregas/sedes/en-sede - Solicitudes actualmente en la sede
router.get(
  "/sedes/en-sede",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.listarEnSede
);

// POST /api/entregas/operador-directo - Crear envio armado directamente por el operador (sin solicitud previa)
router.post(
  "/operador-directo",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.crearEnvioOperadorDirecto
);

// PATCH /api/entregas/lote/:loteId/despachar - Cambiar estado de un lote de 'armado' a 'despachado'
router.patch(
  "/lote/:loteId/despachar",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.despacharEnvioLote
);

// POST /api/entregas/lote/:loteId/registrar-resultado - Registrar resultado de entrega en escuela (exitosa, rotura con vale, retorno)
router.post(
  "/lote/:loteId/registrar-resultado",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.registrarResultadoEntrega
);

// GET /api/entregas/departamentos-todos - Obtener lista completa de departamentos
router.get(
  "/departamentos-todos",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.getTodosDepartamentos
);

// GET /api/entregas/escuelas-envio-directo - Obtener escuelas con asignación anual aprobada
router.get(
  "/escuelas-envio-directo",
  authorizeMasterReadOrPermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  entregaController.getEscuelasParaEnvioDirecto
);

// GET /api/entregas/vales/:valeId - Obtener detalle de vale de reposicion
router.get(
  "/vales/:valeId",
  authorizePermissions(PERMISSIONS.PEDIDOS_VIEW),
  entregaController.getValeReposicion
);

module.exports = router;
