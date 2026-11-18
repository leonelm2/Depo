const { all } = require("../../db.pg");
const { ensureEntregasSchema } = require("./entregaHelpers");

async function getRetiroAvailabilityRows(institucionId = null) {
  const params = [];
  let institucionSql = "";
  if (institucionId) {
    params.push(institucionId);
    institucionSql = `AND p.id_institucion = $${params.length}`;
  }

  return all(`
    SELECT
      p.id_pedido AS id_pedido,
      p.id_institucion,
      i.nombre AS institucion_nombre,
      i.cue,
      COALESCE(u.nombre, 'Directivo') AS solicitante_nombre,
      p.fecha_creacion,
      dp.id_producto,
      pr.nombre AS producto_nombre,
      pr.unidad_medida,
      COALESCE(pr.stock_actual, 0) AS stock_actual,
      dp.cantidad_solicitada,
      COALESCE(ent.total_entregado, 0) AS cantidad_entregada,
      COALESCE(res.total_reservado, 0) AS cantidad_reservada
    FROM pedido p
    LEFT JOIN institucion i ON i.id_institucion = p.id_institucion
    LEFT JOIN usuario u ON u.id_usuario = p.id_usuario_solicitante
    JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    JOIN producto pr ON pr.id_producto = dp.id_producto
    LEFT JOIN (
      SELECT id_pedido, id_producto, SUM(cantidad_entregada) AS total_entregado
      FROM pedido_entrega
      GROUP BY id_pedido, id_producto
    ) ent ON ent.id_pedido = p.id_pedido AND ent.id_producto = dp.id_producto
    LEFT JOIN (
      SELECT sr.id_pedido, srd.id_producto, SUM(srd.cantidad_solicitada) AS total_reservado
      FROM solicitud_retiro sr
      JOIN solicitud_retiro_detalle srd ON srd.id_solicitud_retiro = sr.id
      WHERE sr.estado IN ('pendiente', 'aceptada')
      GROUP BY sr.id_pedido, srd.id_producto
    ) res ON res.id_pedido = p.id_pedido AND res.id_producto = dp.id_producto
    WHERE p.estado = 'aprobado'
      AND (
        (COALESCE(p.tipo, 'anual') = 'anual' AND COALESCE(p.aprobado_director_area, TRUE) = TRUE)
        OR (COALESCE(p.tipo, 'anual') = 'refuerzo')
      )
      ${institucionSql}
    ORDER BY p.fecha_creacion DESC, pr.nombre ASC
  `, params);
}

function groupRetiroAvailability(rows = []) {
  const grouped = new Map();

  for (const row of rows) {
    const pedidoId = Number(row.id_pedido);
    if (!grouped.has(pedidoId)) {
      grouped.set(pedidoId, {
        id: pedidoId,
        id_institucion: Number(row.id_institucion),
        institucion_nombre: row.institucion_nombre,
        cue: row.cue || null,
        solicitante_nombre: row.solicitante_nombre,
        fecha_creacion: row.fecha_creacion,
        items: []
      });
    }

    const solicitado = Number(row.cantidad_solicitada || 0);
    const entregado = Number(row.cantidad_entregada || 0);
    const reservado = Number(row.cantidad_reservada || 0);
    const disponibleKit = Math.max(0, solicitado - entregado - reservado);
    const stockActual = Number(row.stock_actual || 0);

    grouped.get(pedidoId).items.push({
      producto_id: Number(row.id_producto),
      producto_nombre: row.producto_nombre,
      unidad_medida: row.unidad_medida || "unidad",
      cantidad_solicitada: solicitado,
      cantidad_entregada: entregado,
      cantidad_reservada: reservado,
      cantidad_disponible_kit: disponibleKit,
      stock_actual: stockActual,
      cantidad_disponible: Math.min(disponibleKit, stockActual)
    });
  }

  return Array.from(grouped.values())
    .map((pedido) => ({
      ...pedido,
      items: pedido.items.filter((item) => item.cantidad_disponible_kit > 0)
    }))
    .filter((pedido) => pedido.items.length > 0);
}

async function getSolicitudRetiro(id, client = null) {
  const executor = client
    ? (sql, params) => client.query(sql, params).then((result) => result.rows)
    : all;

  const rows = await executor(`
    SELECT
      sr.id,
      sr.id_pedido,
      sr.id_institucion,
      i.nombre AS institucion_nombre,
      i.cue,
      sr.id_usuario_solicitante,
      us.nombre AS solicitante_nombre,
      sr.id_usuario_acepta,
      ua.nombre AS acepta_usuario_nombre,
      sr.fecha_retiro,
      sr.retira_tipo,
      sr.retira_nombre,
      sr.retira_dni,
      COALESCE(sr.solicitar_envio, FALSE) AS solicitar_envio,
      sr.departamento_envio,
      sr.estado,
      sr.id_usuario_entrega,
      ue.nombre AS entrega_usuario_nombre,
      sr.fecha_entrega,
      sr.observaciones,
      sr.created_at,
      COALESCE(pd.tipo, 'anual') AS tipo_pedido,
      srd.id_producto,
      pr.nombre AS producto_nombre,
      pr.unidad_medida,
      pr.stock_actual,
      srd.cantidad_solicitada,
      srd.cantidad_entregada,
      srd.id_movimiento
    FROM solicitud_retiro sr
    JOIN institucion i ON i.id_institucion = sr.id_institucion
    JOIN usuario us ON us.id_usuario = sr.id_usuario_solicitante
    JOIN pedido pd ON pd.id_pedido = sr.id_pedido
    LEFT JOIN usuario ue ON ue.id_usuario = sr.id_usuario_entrega
    LEFT JOIN usuario ua ON ua.id_usuario = sr.id_usuario_acepta
    JOIN solicitud_retiro_detalle srd ON srd.id_solicitud_retiro = sr.id
    JOIN producto pr ON pr.id_producto = srd.id_producto
    WHERE sr.id = $1
    ORDER BY pr.nombre ASC
  `, [id]);

  if (!rows.length) return null;

  const first = rows[0];
  return {
    id: Number(first.id),
    id_pedido: Number(first.id_pedido),
    id_institucion: Number(first.id_institucion),
    institucion_nombre: first.institucion_nombre,
    cue: first.cue || null,
    id_usuario_solicitante: Number(first.id_usuario_solicitante),
    solicitante_nombre: first.solicitante_nombre,
    fecha_retiro: first.fecha_retiro,
    retira_tipo: first.retira_tipo,
    retira_nombre: first.retira_nombre,
    retira_dni: first.retira_dni,
    solicitar_envio: Boolean(first.solicitar_envio),
    departamento_envio: first.departamento_envio || null,
    estado: first.estado,
    id_usuario_acepta: first.id_usuario_acepta ? Number(first.id_usuario_acepta) : null,
    acepta_usuario_nombre: first.acepta_usuario_nombre || null,
    id_usuario_entrega: first.id_usuario_entrega ? Number(first.id_usuario_entrega) : null,
    entrega_usuario_nombre: first.entrega_usuario_nombre || null,
    fecha_entrega: first.fecha_entrega,
    observaciones: first.observaciones,
    created_at: first.created_at,
    tipo_pedido: first.tipo_pedido || "anual",
    items: rows.map((row) => ({
      producto_id: Number(row.id_producto),
      producto_nombre: row.producto_nombre,
      unidad_medida: row.unidad_medida || "unidad",
      stock_actual: Number(row.stock_actual || 0),
      cantidad_solicitada: Number(row.cantidad_solicitada || 0),
      cantidad_entregada: Number(row.cantidad_entregada || 0),
      id_movimiento: row.id_movimiento ? Number(row.id_movimiento) : null
    }))
  };
}

async function listarPedidosDisponibles() {
  await ensureEntregasSchema();

  const rows = await all(`
    SELECT 
      p.id_pedido AS id,
      p.id_institucion,
      i.nombre AS institucion_nombre,
      p.estado,
      p.aprobado_director_area,
      p.fecha_creacion,
      u.nombre AS solicitante_nombre,
      COALESCE(
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'producto_id', pr.id_producto,
            'producto_nombre', pr.nombre,
            'unidad_medida', pr.unidad_medida,
            'cantidad_solicitada', dp.cantidad_solicitada,
            'stock_actual', COALESCE(pr.stock_actual, 0)
          )
          ORDER BY pr.nombre
        ) FILTER (WHERE pr.id_producto IS NOT NULL),
        '[]'::json
      ) AS items
    FROM pedido p
    JOIN institucion i ON i.id_institucion = p.id_institucion
    JOIN usuario u ON u.id_usuario = p.id_usuario_solicitante
    JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    JOIN producto pr ON pr.id_producto = dp.id_producto
    WHERE p.estado = 'aprobado'
      AND p.aprobado_director_area = TRUE
      AND COALESCE(p.tipo, 'anual') = 'anual'
    GROUP BY p.id_pedido, p.id_institucion, i.nombre, p.estado, 
             p.aprobado_director_area, p.fecha_creacion, u.nombre
    ORDER BY p.fecha_creacion DESC
  `);

  const entregasRows = await all(`
    SELECT 
      id_pedido,
      id_producto,
      SUM(cantidad_entregada) AS total_entregado
    FROM pedido_entrega
    GROUP BY id_pedido, id_producto
  `);

  const entregasMap = new Map();
  for (const row of entregasRows) {
    const key = `${row.id_pedido}-${row.id_producto}`;
    entregasMap.set(key, Number(row.total_entregado));
  }

  const pedidos = rows.map((pedido) => {
    const itemsConEntregas = pedido.items.map((item) => {
      const key = `${pedido.id}-${item.producto_id}`;
      const entregado = entregasMap.get(key) || 0;
      const pendiente = item.cantidad_solicitada - entregado;

      return {
        ...item,
        cantidad_solicitada: Number(item.cantidad_solicitada),
        stock_actual: Number(item.stock_actual),
        cantidad_entregada: entregado,
        cantidad_pendiente: Math.max(0, pendiente),
        puede_entregar: pendiente > 0 && Number(item.stock_actual) >= Math.min(pendiente, Number(item.stock_actual))
      };
    });

    return {
      id: Number(pedido.id),
      id_institucion: Number(pedido.id_institucion),
      institucion_nombre: pedido.institucion_nombre,
      estado: pedido.estado,
      aprobado_director_area: pedido.aprobado_director_area,
      fecha_creacion: pedido.fecha_creacion,
      solicitante_nombre: pedido.solicitante_nombre,
      items: itemsConEntregas,
      tiene_pendientes: itemsConEntregas.some((item) => item.cantidad_pendiente > 0)
    };
  });

  return pedidos.filter((p) => p.tiene_pendientes);
}

module.exports = {
  getRetiroAvailabilityRows,
  groupRetiroAvailability,
  getSolicitudRetiro,
  listarPedidosDisponibles
};
