const { all, get } = require("../../db.pg");
const { columnExists, ensureEntregasSchema, parsePositiveInt } = require("./entregaHelpers");

async function getSeguimientoEnvios(query) {
  await ensureEntregasSchema();

  const anioValue = Number(query.anio || new Date().getFullYear());
  const departamento = String(query.departamento || "").trim();
  const estadoLote = String(query.estado_lote || "").trim().toLowerCase();

  const hasDepto = await columnExists("distribucion_lote", "departamento");
  const hasOrigen = await columnExists("distribucion_lote", "origen");

  if (!hasDepto || !hasOrigen) {
    return {
      anio: anioValue,
      resumen: {
        total_lotes: 0,
        en_transito: 0,
        parcialmente_recibidos: 0,
        con_reclamos: 0,
        recibidos_totales: 0,
      },
      lotes: [],
    };
  }

  const origenFilter = String(query.origen || "").trim();
  const clauses = ["l.anio = $1"];
  const params = [anioValue];

  if (origenFilter) {
    params.push(origenFilter);
    clauses.push(`l.origen = $${params.length}`);
  }

  if (departamento) {
    params.push(departamento);
    clauses.push(`LOWER(COALESCE(l.departamento, 'SIN_DEPARTAMENTO')) = LOWER($${params.length})`);
  }
  if (estadoLote) {
    params.push(estadoLote);
    clauses.push(`LOWER(COALESCE(l.estado, 'en_transito')) = LOWER($${params.length})`);
  }

  const rows = await all(
    `SELECT
       l.id AS lote_id,
       l.anio,
       l.origen,
       l.fecha_despacho_real,
       COALESCE(NULLIF(TRIM(l.departamento), ''), 'SIN_DEPARTAMENTO') AS departamento,
       COALESCE(NULLIF(TRIM(l.estado), ''), 'en_transito') AS estado_lote,
       l.created_at,
       l.observaciones,
       l.id_deposito,
       d.nombre AS deposito_nombre,
       u.nombre AS usuario_nombre,
       u.apellido AS usuario_apellido,
       COALESCE(stats.total_instituciones, 0) AS total_instituciones,
       COALESCE(stats.total_items, 0) AS total_items,
       COALESCE(stats.cantidad_planificada_total, 0) AS cantidad_planificada_total,
       COALESCE(stats.cantidad_recibida_total, 0) AS cantidad_recibida_total,
       COALESCE(stats.cantidad_danada_total, 0) AS cantidad_danada_total,
       COALESCE(stats.items_pendientes, 0) AS items_pendientes,
       COALESCE(stats.items_parciales, 0) AS items_parciales,
       COALESCE(stats.items_recibidos, 0) AS items_recibidos,
       COALESCE(stats.items_reclamo, 0) AS items_reclamo
     FROM distribucion_lote l
     LEFT JOIN deposito d ON d.id_deposito = l.id_deposito
     LEFT JOIN usuario u ON u.id_usuario = l.usuario_id
     LEFT JOIN (
       SELECT
         lote_id,
         COUNT(DISTINCT id_institucion) AS total_instituciones,
         COUNT(*) AS total_items,
         SUM(COALESCE(cantidad_planificada, 0)) AS cantidad_planificada_total,
         SUM(COALESCE(cantidad_recibida, 0)) AS cantidad_recibida_total,
         SUM(COALESCE(cantidad_danada, 0)) AS cantidad_danada_total,
         COUNT(*) FILTER (WHERE estado_recepcion = 'pendiente') AS items_pendientes,
         COUNT(*) FILTER (WHERE estado_recepcion = 'parcial') AS items_parciales,
         COUNT(*) FILTER (WHERE estado_recepcion = 'recibido') AS items_recibidos,
         COUNT(*) FILTER (WHERE estado_recepcion = 'reclamo') AS items_reclamo
       FROM distribucion_lote_item
       GROUP BY lote_id
     ) stats ON stats.lote_id = l.id
     WHERE ${clauses.join(" AND ")}
     ORDER BY l.created_at DESC, l.id DESC`,
    params
  );

  const resumen = {
    total_lotes: rows.length,
    armados: rows.filter((row) => String(row.estado_lote) === "armado").length,
    despachados: rows.filter((row) => String(row.estado_lote) === "despachado" || String(row.estado_lote) === "en_transito").length,
    entregados: rows.filter((row) => String(row.estado_lote) === "entregado" || String(row.estado_lote) === "recibido_total").length,
    con_rotura: rows.filter((row) => String(row.estado_lote) === "con_rotura" || String(row.estado_lote) === "con_reclamos").length,
    retorno_deposito: rows.filter((row) => String(row.estado_lote) === "retorno_deposito" || String(row.estado_lote) === "devuelto").length,
  };

  return { anio: anioValue, resumen, lotes: rows };
}

async function getDetalleSeguimientoLote(loteIdQuery) {
  await ensureEntregasSchema();

  const loteId = parsePositiveInt(loteIdQuery);
  if (!loteId) throw { status: 400, message: "Lote inválido" };

  const lote = await get(
    `SELECT
       l.id AS lote_id,
       l.anio,
       l.origen,
       l.fecha_despacho_real,
       COALESCE(NULLIF(TRIM(l.departamento), ''), 'SIN_DEPARTAMENTO') AS departamento,
       COALESCE(NULLIF(TRIM(l.estado), ''), 'en_transito') AS estado_lote,
       l.created_at,
       l.observaciones,
       l.id_deposito,
       d.nombre AS deposito_nombre,
       u.nombre AS usuario_nombre,
       u.apellido AS usuario_apellido
     FROM distribucion_lote l
     LEFT JOIN deposito d ON d.id_deposito = l.id_deposito
     LEFT JOIN usuario u ON u.id_usuario = l.usuario_id
     WHERE l.id = $1`,
    [loteId]
  );

  if (!lote) throw { status: 404, message: "Lote no encontrado" };

  const itemsRows = await all(
    `SELECT
       li.id AS lote_item_id,
       li.id_institucion,
       i.nombre AS institucion_nombre,
       i.cue,
       li.id_producto,
       p.nombre || COALESCE(' - ' || NULLIF(p.marca, ''), '') AS producto_nombre,
       p.unidad_medida,
       COALESCE(li.cantidad_planificada, 0) AS cantidad_planificada,
       COALESCE(li.cantidad_recibida, 0) AS cantidad_recibida,
       COALESCE(li.cantidad_danada, 0) AS cantidad_danada,
       COALESCE(li.estado_recepcion, 'pendiente') AS estado_recepcion,
       COALESCE(li.coincide_esperado, TRUE) AS coincide_esperado,
       li.reclamo_directivo,
       li.detalle_danio,
       li.observaciones_directivo,
       li.recibido_at,
       du.nombre AS directivo_nombre,
       du.apellido AS directivo_apellido
     FROM distribucion_lote_item li
     JOIN institucion i ON i.id_institucion = li.id_institucion
     JOIN producto p ON p.id_producto = li.id_producto
     LEFT JOIN usuario du ON du.id_usuario = li.directivo_usuario_id
     WHERE li.lote_id = $1
     ORDER BY i.nombre ASC, p.nombre ASC`,
    [loteId]
  );

  const institucionesMap = new Map();
  for (const row of itemsRows) {
    const institucionId = Number(row.id_institucion);
    if (!institucionesMap.has(institucionId)) {
      institucionesMap.set(institucionId, {
        id_institucion: institucionId,
        institucion_nombre: row.institucion_nombre,
        cue: row.cue || null,
        items: [],
      });
    }
    institucionesMap.get(institucionId).items.push({
      lote_item_id: Number(row.lote_item_id),
      id_producto: Number(row.id_producto),
      producto_nombre: row.producto_nombre,
      unidad_medida: row.unidad_medida || "unidad",
      cantidad_planificada: Number(row.cantidad_planificada || 0),
      cantidad_recibida: Number(row.cantidad_recibida || 0),
      cantidad_danada: Number(row.cantidad_danada || 0),
      estado_recepcion: row.estado_recepcion,
      coincide_esperado: Boolean(row.coincide_esperado),
      reclamo_directivo: row.reclamo_directivo || null,
      detalle_danio: row.detalle_danio || null,
      observaciones_directivo: row.observaciones_directivo || null,
      recibido_at: row.recibido_at || null,
      directivo_nombre: row.directivo_nombre || null,
      directivo_apellido: row.directivo_apellido || null,
    });
  }

  const items = itemsRows.map((row) => ({
    cantidad_planificada: Number(row.cantidad_planificada || 0),
    cantidad_recibida: Number(row.cantidad_recibida || 0),
    cantidad_danada: Number(row.cantidad_danada || 0),
    estado_recepcion: row.estado_recepcion,
  }));

  const resumen = {
    total_instituciones: institucionesMap.size,
    total_items: items.length,
    cantidad_planificada_total: items.reduce((acc, row) => acc + row.cantidad_planificada, 0),
    cantidad_recibida_total: items.reduce((acc, row) => acc + row.cantidad_recibida, 0),
    cantidad_danada_total: items.reduce((acc, row) => acc + row.cantidad_danada, 0),
    items_pendientes: items.filter((row) => row.estado_recepcion === "pendiente").length,
    items_parciales: items.filter((row) => row.estado_recepcion === "parcial").length,
    items_recibidos: items.filter((row) => row.estado_recepcion === "recibido").length,
    items_reclamo: items.filter((row) => row.estado_recepcion === "reclamo").length,
  };

  return {
    lote,
    resumen,
    instituciones: Array.from(institucionesMap.values()),
  };
}

module.exports = {
  getSeguimientoEnvios,
  getDetalleSeguimientoLote
};
