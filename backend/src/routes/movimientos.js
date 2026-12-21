const express = require("express");
const { authenticate, authorizePermissions } = require("../middleware/auth");
const { PERMISSIONS } = require("../permissions");
const movimientoController = require("../controllers/movimientoController");
const { upload, validateUploadedFileMagicBytes } = require("../middleware/upload");

const router = express.Router();

router.use(authenticate);

// Listar movimientos
router.get("/", authorizePermissions(PERMISSIONS.MOVIMIENTOS_VIEW), movimientoController.listarMovimientos);

// Estadísticas de movimientos
router.get("/stats/resumen", authorizePermissions(PERMISSIONS.MOVIMIENTOS_VIEW), movimientoController.obtenerStatsResumen);

// Listar bajas registradas
router.get("/bajas", authorizePermissions(PERMISSIONS.MOVIMIENTOS_VIEW), movimientoController.listarBajas);

// Obtener un movimiento (solo IDs numéricos para no colisionar con /bajas)
router.get("/:id(\\d+)", authorizePermissions(PERMISSIONS.MOVIMIENTOS_VIEW), movimientoController.obtenerMovimiento);

// Eliminar un movimiento (sólo admin)
router.delete("/:id(\\d+)", movimientoController.eliminarMovimiento);

// Editar un movimiento (recalcula stock si cambia cantidad/producto)
router.put("/:id(\\d+)", authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE), movimientoController.actualizarMovimiento);

// Crear movimiento
router.post("/", authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE), movimientoController.crearMovimiento);

// Crear lote de movimientos
router.post("/lote", authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE), movimientoController.crearLoteMovimientos);

// Crear movimiento directo (egreso/ingreso)
router.post("/directo", authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE), movimientoController.crearMovimientoDirecto);

// Registrar baja por daño (subir foto opcional con validación de extensión, MIME, peso y magic bytes)
router.post(
  "/baja",
  authorizePermissions(PERMISSIONS.MOVIMIENTOS_CREATE),
  upload.single("foto"),
  validateUploadedFileMagicBytes,
  movimientoController.registrarBaja
);

// Autorizar baja
router.post("/bajas/:id(\\d+)/autorizar", authorizePermissions(PERMISSIONS.BAJAS_AUTHORIZE), movimientoController.autorizarBaja);

// Historial de baja
router.get("/bajas/:id(\\d+)/historial", authorizePermissions(PERMISSIONS.MOVIMIENTOS_VIEW), movimientoController.obtenerHistorialBaja);

module.exports = router;
