const { all, get } = require("../../db.pg");

const ESCUELA_TIPOS = ["normal", "albergue", "jornada_extendida"];

function normalizeTipoEscuela(rawValue) {
  const value = String(rawValue || "").trim().toLowerCase();
  if (value.includes("alberg")) return "albergue";
  if (value.includes("jornada")) return "jornada_extendida";
  return "normal";
}

function formatTipoEscuelaLabel(tipo) {
  if (tipo === "albergue") return "Escuela Albergue";
  if (tipo === "jornada_extendida") return "Jornada Completa";
  return "Jornada Normal";
}

function summarizePedidoItems(items = []) {
  return items
    .map((item) => `${item.producto_nombre} x${item.cantidad}`)
    .join(", ");
}

async function getStockDepositoByProductoIds(productoIds = []) {
  const ids = [...new Set((productoIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
  if (!ids.length) return new Map();

  const rows = await all(
    `SELECT id_producto, COALESCE(SUM(cantidad), 0)::numeric AS stock_actual
     FROM stock_deposito
     WHERE id_producto = ANY($1::int[])
     GROUP BY id_producto`,
    [ids]
  );

  return new Map(rows.map((row) => [Number(row.id_producto), Number(row.stock_actual || 0)]));
}

async function evaluateRefuerzoRouting(items = []) {
  const stockByProducto = await getStockDepositoByProductoIds(items.map((item) => item.producto_id));

  const detalleEvaluado = items.map((item) => {
    const stockDisponible = Number(stockByProducto.get(Number(item.producto_id)) || 0);
    const requiereLicitacion = stockDisponible <= 0;
    return {
      ...item,
      stock_disponible_relevado: stockDisponible,
      requiere_licitacion: requiereLicitacion
    };
  });

  const itemsSinStock = detalleEvaluado.filter((item) => item.requiere_licitacion);

  return {
    detalleEvaluado,
    requiereLicitacion: itemsSinStock.length > 0,
    estadoAbastecimiento: itemsSinStock.length > 0 ? 'requiere_licitacion' : 'stock_disponible',
    itemsSinStock
  };
}

function groupPedidos(rows = []) {
  const grouped = new Map();

  for (const row of rows) {
    const pedidoId = Number(row.id);
    if (!grouped.has(pedidoId)) {
      grouped.set(pedidoId, {
        id: pedidoId,
        estado: row.estado,
        notas: row.notas,
        motivo_supervisor: row.motivo_supervisor || null,
        respuesta_supervisor_tipo: row.respuesta_supervisor_tipo || null,
        tipo: row.tipo || "anual",
        created_at: row.created_at,
        id_institucion: row.id_institucion || null,
        requiere_licitacion: Boolean(row.requiere_licitacion),
        estado_abastecimiento: row.estado_abastecimiento || 'stock_disponible',
        aprobado_por_supervisor_id: row.aprobado_por_supervisor_id || null,
        fecha_aprobacion_supervisor: row.fecha_aprobacion_supervisor || null,
        usuario_nombre: row.usuario_nombre || null,
        institucion: row.institucion || null,
        habilitado_retiro: Boolean(row.habilitado_retiro ?? (row.estado === 'aprobado' && row.aprobado_director_area)),
        kit_id: row.kit_id ? Number(row.kit_id) : null,
        kit_nombre: row.kit_nombre || null,
        producto_id: row.detalle_producto_id ? Number(row.detalle_producto_id) : null,
        producto_nombre: row.kit_nombre || row.detalle_producto_nombre || null,
        stock_actual: row.kit_id ? null : (row.detalle_stock_actual ?? null),
        cantidad: row.kit_id ? Number(row.kit_cantidad || 1) : Number(row.detalle_cantidad || 0),
        items: []
      });
    }

    const pedido = grouped.get(pedidoId);
    if (row.detalle_producto_id) {
      pedido.items.push({
        producto_id: Number(row.detalle_producto_id),
        producto_nombre: row.detalle_producto_nombre,
        cantidad: Number(row.detalle_cantidad || 0),
        unidad_medida: row.detalle_unidad_medida || "unidad",
        stock_actual: row.detalle_stock_actual ?? null,
        requiere_licitacion: Boolean(row.detalle_requiere_licitacion),
        stock_disponible_relevado: row.detalle_stock_disponible_relevado !== null && row.detalle_stock_disponible_relevado !== undefined
          ? Number(row.detalle_stock_disponible_relevado)
          : null
      });
    }
  }

  return Array.from(grouped.values()).map((pedido) => ({
    ...pedido,
    resumen_items: summarizePedidoItems(pedido.items)
  }));
}

function calcularCupoAnual(matriculados, regla) {
  if (!regla) return null;

  const base = Math.max(0, Number(regla.cantidad_base || 0));
  const alumnosPorUnidad = Math.max(0, Number(regla.alumnos_por_unidad || 0));
  const porUnidad = Math.max(0, Number(regla.cantidad_por_unidad || 0));
  const matricula = Math.max(0, Number(matriculados || 0));

  if (!alumnosPorUnidad || !porUnidad) return base;

  const modulos = Math.ceil(matricula / alumnosPorUnidad);
  return base + (modulos * porUnidad);
}

async function ensurePedidosSchema() {
  // Centralized in schemaManager.js
}

async function ensureEstadoCancelado() {
  // Centralized in schemaManager.js
}

async function getEstadoEntregadoDb() {
  const rows = await all(`
    SELECT e.enumlabel
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'estado_tramite'
  `);

  const estados = rows.map(r => r.enumlabel);
  if (estados.includes("entregado")) return "entregado";
  if (estados.includes("finalizado")) return "finalizado";
  return "entregado";
}

async function hasAsignacionesTable() {
  const row = await get("SELECT to_regclass('public.supervisor_escuela_asignacion') AS regclass");
  return Boolean(row?.regclass);
}

async function hasZoneAssignmentTables() {
  const rows = await all(
    `SELECT to_regclass(name) AS regclass
     FROM unnest($1::text[]) AS name`,
    [["public.zona", "public.zona_institucion", "public.zona_supervisor"]]
  );

  return rows.length === 3 && rows.every((row) => Boolean(row?.regclass));
}

async function supervisorHasAssignedInstitution(supervisorId, institucionId) {
  if (await hasZoneAssignmentTables()) {
    const zoneAssignment = await get(
      `SELECT 1
       FROM zona_supervisor zs
       JOIN zona z ON z.id = zs.zona_id
       JOIN zona_institucion zi ON zi.zona_id = z.id
       WHERE zs.supervisor_id = $1
         AND zi.institucion_id = $2
         AND z.activo = TRUE
       LIMIT 1`,
      [supervisorId, institucionId]
    );

    if (zoneAssignment) {
      return true;
    }
  }

  if (!(await hasAsignacionesTable())) {
    return false;
  }

  const legacyAssignment = await get(
    `SELECT 1
     FROM supervisor_escuela_asignacion
     WHERE supervisor_id = $1
       AND institucion_id = $2
     LIMIT 1`,
    [supervisorId, institucionId]
  );

  return Boolean(legacyAssignment);
}

module.exports = {
  ESCUELA_TIPOS,
  normalizeTipoEscuela,
  formatTipoEscuelaLabel,
  summarizePedidoItems,
  getStockDepositoByProductoIds,
  evaluateRefuerzoRouting,
  groupPedidos,
  calcularCupoAnual,
  ensurePedidosSchema,
  ensureEstadoCancelado,
  getEstadoEntregadoDb,
  hasAsignacionesTable,
  hasZoneAssignmentTables,
  supervisorHasAssignedInstitution
};
