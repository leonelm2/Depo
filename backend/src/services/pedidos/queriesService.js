const { all, get } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { groupPedidos, ensurePedidosSchema } = require("./helpers");

async function attachLogisticaForAnualAprobado(pedido) {
  if (pedido.tipo === 'anual' && pedido.estado === 'aprobado') {
    const anio = new Date(pedido.created_at).getFullYear();
    const lic = await get("SELECT estado FROM licitacion_publicada WHERE anio = ?", [anio]);
    const progreso = await get("SELECT SUM(pad.cantidad) as total_pedida, COALESCE(SUM(ea.entregada), 0) as total_entregada FROM planilla_pedido_anual_detalle pad LEFT JOIN (SELECT id_institucion, id_producto, SUM(cantidad_entregada) as entregada FROM entrega_anual WHERE anio = $1 GROUP BY id_institucion, id_producto) ea ON ea.id_institucion = pad.id_institucion AND ea.id_producto = pad.id_producto WHERE pad.id_institucion = $2 AND pad.planilla_id IN (SELECT id FROM planilla_pedido_anual WHERE anio = $1)", [anio, pedido.id_institucion]);

    pedido.logistica = {
      estado_licitacion: lic?.estado || null,
      total_pedida: progreso?.total_pedida || 0,
      total_entregada: progreso?.total_entregada || 0,
      porcentaje_entrega: progreso?.total_pedida > 0
        ? Math.round((progreso.total_entregada / progreso.total_pedida) * 100)
        : 0,
      habilitado_retiro: Boolean(pedido.habilitado_retiro !== false)
    };
  }
}

async function listarPedidos(user) {
  await ensurePedidosSchema();

  const hasRequiereLicitacion = await columnExists('pedido', 'requiere_licitacion');
  const requiereLicitacionExpr = hasRequiereLicitacion
    ? "COALESCE(p.requiere_licitacion, FALSE) as requiere_licitacion"
    : "FALSE as requiere_licitacion";

  const hasEstadoAbastecimiento = await columnExists('pedido', 'estado_abastecimiento');
  const estadoAbastecimientoExpr = hasEstadoAbastecimiento
    ? "COALESCE(p.estado_abastecimiento, 'stock_disponible') as estado_abastecimiento"
    : "'stock_disponible' as estado_abastecimiento";

  const hasRequiereLicitacionDetalle = await columnExists('detalle_pedido', 'requiere_licitacion');
  const detalleRequiereLicitacionExpr = hasRequiereLicitacionDetalle
    ? "COALESCE(dp.requiere_licitacion, FALSE) as detalle_requiere_licitacion"
    : "FALSE as detalle_requiere_licitacion";

  const hasStockRelevado = await columnExists('detalle_pedido', 'stock_disponible_relevado');
  const stockRelevadoExpr = hasStockRelevado
    ? "dp.stock_disponible_relevado as detalle_stock_disponible_relevado"
    : "0 as detalle_stock_disponible_relevado";

  const hasHabilitadoRetiro = await columnExists('pedido', 'habilitado_retiro');
  const habilitadoRetiroExpr = hasHabilitadoRetiro
    ? "COALESCE(p.habilitado_retiro, (p.estado::text = 'aprobado' AND COALESCE(p.aprobado_director_area, FALSE) = TRUE)) as habilitado_retiro"
    : "(p.estado::text = 'aprobado' AND COALESCE(p.aprobado_director_area, FALSE) = TRUE) as habilitado_retiro";

  let query = `SELECT p.id_pedido as id, CASE WHEN p.estado::text = 'finalizado' THEN 'entregado' ELSE p.estado::text END as estado, p.observaciones_generales as notas, p.motivo_supervisor, p.respuesta_supervisor_tipo, COALESCE(p.tipo, 'anual') as tipo, p.fecha_creacion as created_at, p.id_institucion, ${requiereLicitacionExpr}, ${estadoAbastecimientoExpr}, ${habilitadoRetiroExpr}, p.aprobado_por_supervisor_id, p.fecha_aprobacion_supervisor, p.kit_id, p.kit_nombre, p.kit_cantidad, dp.id_producto as detalle_producto_id, pr.nombre as detalle_producto_nombre, pr.unidad_medida as detalle_unidad_medida, pr.stock_actual as detalle_stock_actual, ${detalleRequiereLicitacionExpr}, ${stockRelevadoExpr}, dp.cantidad_solicitada as detalle_cantidad, p.aprobado_por_director_id, p.fecha_aprobacion_director, p.aprobado_director_area, u.nombre as usuario_nombre, i.nombre as institucion FROM pedido p LEFT JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido JOIN producto pr ON dp.id_producto = pr.id_producto JOIN usuario u ON p.id_usuario_solicitante = u.id_usuario LEFT JOIN institucion i ON p.id_institucion = i.id_institucion WHERE 1 = 1`;
  const params = [];

  if (user.role === "directivo") {
    query += " AND p.id_institucion = (SELECT id_institucion FROM usuario WHERE id_usuario = ?)";
    params.push(user.sub);
  }

  if (user.role === "director_area") {
    query += " AND LOWER(TRIM(i.nivel_educativo)) = LOWER(TRIM(?))";
    params.push(user.nivel_educativo || '');
  }

  query += " ORDER BY p.fecha_creacion DESC, pr.nombre ASC";
  const pedidoRows = await all(query, params);
  const grouped = groupPedidos(pedidoRows);

  for (const p of grouped) {
    await attachLogisticaForAnualAprobado(p);
  }

  return grouped;
}

async function getPedidoById(id, user) {
  const hasHabilitadoRetiro = await columnExists('pedido', 'habilitado_retiro');
  const habilitadoRetiroExpr = hasHabilitadoRetiro
    ? "COALESCE(p.habilitado_retiro, (p.estado::text = 'aprobado' AND COALESCE(p.aprobado_director_area, FALSE) = TRUE)) as habilitado_retiro"
    : "(p.estado::text = 'aprobado' AND COALESCE(p.aprobado_director_area, FALSE) = TRUE) as habilitado_retiro";

  const pedidoRows = await all(
    `SELECT p.id_pedido as id, CASE WHEN p.estado::text = 'finalizado' THEN 'entregado' ELSE p.estado::text END as estado, p.observaciones_generales as notas, p.fecha_creacion as created_at, p.id_institucion, COALESCE(p.tipo, 'anual') as tipo, ${habilitadoRetiroExpr}, p.motivo_supervisor, p.respuesta_supervisor_tipo, p.aprobado_por_supervisor_id, p.fecha_aprobacion_supervisor, p.kit_id, p.kit_nombre, p.kit_cantidad, dp.id_producto as detalle_producto_id, pr.nombre as detalle_producto_nombre, pr.unidad_medida as detalle_unidad_medida, pr.stock_actual as detalle_stock_actual, dp.cantidad_solicitada as detalle_cantidad, u.nombre as usuario_nombre, i.nombre as institucion FROM pedido p JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido JOIN producto pr ON dp.id_producto = pr.id_producto JOIN usuario u ON p.id_usuario_solicitante = u.id_usuario LEFT JOIN institucion i ON i.id_institucion = p.id_institucion WHERE p.id_pedido = ? ORDER BY pr.nombre ASC`,
    [id]
  );

  const pedido = groupPedidos(pedidoRows)[0];
  if (!pedido) throw { status: 404, message: "Pedido no encontrado" };

  await attachLogisticaForAnualAprobado(pedido);

  if (user.role === "directivo") {
    const userInstitution = await get(
      "SELECT id_institucion FROM usuario WHERE id_usuario = ?",
      [user.sub]
    );
    if (!userInstitution || pedido.id_institucion !== userInstitution.id_institucion) {
      throw { status: 403, message: "No tenés acceso a este pedido" };
    }
  }

  return pedido;
}

module.exports = {
  listarPedidos,
  getPedidoById
};
