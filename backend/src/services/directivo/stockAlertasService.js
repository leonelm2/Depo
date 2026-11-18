const { all, get } = require("../../db.pg");
const { RequestValidationError, getDirectivoContext } = require("./contextService");

async function getAlertas(userId) {
  const context = await getDirectivoContext(userId);
  const { institucion, usuario } = context;

  const pedidosAprobados = await all(
    `SELECT
      p.id_pedido AS id,
      p.estado,
      p.fecha_creacion AS created_at,
      SUM(dp.cantidad_solicitada) AS total_solicitado,
      COALESCE(pe.total_entregado, 0) AS total_entregado,
      (SUM(dp.cantidad_solicitada) - COALESCE(pe.total_entregado, 0)) AS cantidad_pendiente
    FROM pedido p
    LEFT JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    LEFT JOIN (
      SELECT id_pedido, SUM(cantidad_entregada) AS total_entregado
      FROM pedido_entrega
      GROUP BY id_pedido
    ) pe ON pe.id_pedido = p.id_pedido
    WHERE p.id_institucion = $1 AND p.estado = 'aprobado'
    GROUP BY p.id_pedido, p.estado, p.fecha_creacion, pe.total_entregado
    HAVING (SUM(dp.cantidad_solicitada) - COALESCE(pe.total_entregado, 0)) > 0
    ORDER BY p.fecha_creacion DESC`,
    [usuario.id_institucion]
  );

  const movimientosPendientes = await all(
    `SELECT
      CONCAT(p.id_pedido, '-', dp.id_producto) AS id,
      p.id_pedido,
      COALESCE(p.tipo, 'anual') AS tipo_pedido,
      dp.id_producto,
      pr.nombre AS producto_nombre,
      pr.unidad_medida,
      p.fecha_creacion AS fecha,
      dp.cantidad_solicitada,
      COALESCE(pe.total_entregado, 0) AS cantidad_entregada,
      GREATEST(dp.cantidad_solicitada - COALESCE(pe.total_entregado, 0), 0) AS cantidad
    FROM pedido p
    JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    JOIN producto pr ON pr.id_producto = dp.id_producto
    LEFT JOIN (
      SELECT id_pedido, id_producto, SUM(cantidad_entregada) AS total_entregado
      FROM pedido_entrega
      GROUP BY id_pedido, id_producto
    ) pe ON pe.id_pedido = p.id_pedido AND pe.id_producto = dp.id_producto
    WHERE p.id_institucion = $1
      AND p.estado = 'aprobado'
      AND (
        (COALESCE(p.tipo, 'anual') = 'anual' AND p.aprobado_director_area = TRUE)
        OR COALESCE(p.tipo, 'anual') = 'refuerzo'
      )
      AND GREATEST(dp.cantidad_solicitada - COALESCE(pe.total_entregado, 0), 0) > 0
    ORDER BY p.fecha_creacion DESC, pr.nombre ASC
    LIMIT 20`,
    [usuario.id_institucion]
  );

  const ultimasTransacciones = await all(
    `SELECT
      m.id_movimiento AS id,
      m.tipo,
      m.cantidad,
      p.nombre as producto_nombre,
      p.unidad_medida,
      m.fecha_movimiento AS fecha,
      u.nombre AS usuario_nombre
    FROM movimiento_stock m
    JOIN producto p ON m.id_producto = p.id_producto
    LEFT JOIN usuario u ON m.id_usuario = u.id_usuario
    WHERE m.id_institucion = $1
    ORDER BY m.fecha_movimiento DESC
    LIMIT 5`,
    [usuario.id_institucion]
  );

  return {
    institucion,
    alertas: {
      pedidosAprobados: {
        cantidad: pedidosAprobados.length,
        items: pedidosAprobados,
      },
      movimientosPendientes: {
        cantidad: new Set(movimientosPendientes.map((item) => Number(item.id_pedido))).size,
        items: movimientosPendientes,
      },
    },
    ultimasTransacciones,
  };
}

async function getMiStock(userId) {
  const usuario = await get("SELECT id_institucion FROM usuario WHERE id_usuario = $1", [userId]);
  if (!usuario?.id_institucion) {
    throw new RequestValidationError("Usuario sin institución asociada", 400);
  }

  const inst = await get("SELECT kit_id FROM institucion WHERE id_institucion = $1", [usuario.id_institucion]);
  const kitId = Number(inst?.kit_id || 0);
  if (!kitId) {
    return { kit: null, items: [] };
  }

  const rows = await all(
    `WITH movimientos_clasificados AS (
       SELECT
         m.id_producto,
         m.cantidad,
         COALESCE(pd.tipo, pd_motivo.tipo, 'anual') AS tipo_pedido
       FROM movimiento_stock m
       LEFT JOIN pedido_entrega pe ON pe.id_movimiento = m.id_movimiento
       LEFT JOIN pedido pd ON pd.id_pedido = pe.id_pedido
       LEFT JOIN pedido pd_motivo ON pd_motivo.id_pedido = NULLIF(SUBSTRING(m.motivo FROM 'pedido[^#]*#([0-9]+)'), '')::int
       WHERE m.id_institucion = $1
         AND m.tipo = 'egreso'
     )
     SELECT d.id_producto AS producto_id, p.nombre AS producto_nombre, p.unidad_medida, d.cantidad AS cantidad_por_kit,
            COALESCE(ms.retirado_anual, 0) AS retirado_anual,
            COALESCE(ms.retirado_refuerzo, 0) AS retirado_refuerzo,
            COALESCE(ref_solicitado.total_solicitado, 0) AS pedido_refuerzo,
            COALESCE(ms.total_egresos, 0) AS total_egresos
     FROM producto_kit_detalle d
     LEFT JOIN producto p ON p.id_producto = d.id_producto
     LEFT JOIN (
       SELECT
         id_producto,
         SUM(cantidad) AS total_egresos,
         SUM(cantidad) FILTER (WHERE COALESCE(tipo_pedido, 'anual') = 'anual') AS retirado_anual,
         SUM(cantidad) FILTER (WHERE COALESCE(tipo_pedido, 'anual') = 'refuerzo') AS retirado_refuerzo
       FROM movimientos_clasificados
       GROUP BY id_producto
     ) ms ON ms.id_producto = d.id_producto
     LEFT JOIN (
       SELECT dp.id_producto, SUM(dp.cantidad_solicitada) AS total_solicitado
       FROM detalle_pedido dp
       JOIN pedido pd ON pd.id_pedido = dp.id_pedido
       WHERE pd.id_institucion = $2
         AND pd.estado::text IN ('aprobado', 'entregado', 'finalizado')
         AND COALESCE(pd.tipo, 'anual') = 'refuerzo'
       GROUP BY dp.id_producto
     ) ref_solicitado ON ref_solicitado.id_producto = d.id_producto
     WHERE d.kit_id = $3
     ORDER BY p.nombre ASC`,
    [usuario.id_institucion, usuario.id_institucion, kitId]
  );

  const items = rows.map((r) => {
    const cantidad_por_kit = Number(r.cantidad_por_kit || 0);
    const retirado_anual = Number(r.retirado_anual || 0);
    const retirado_refuerzo = Number(r.retirado_refuerzo || 0);
    const pedido_refuerzo = Number(r.pedido_refuerzo || 0);

    const necesario_anual = Math.max(0, cantidad_por_kit - retirado_anual);
    const pendiente_refuerzo = Math.max(0, pedido_refuerzo - retirado_refuerzo);
    const restante_total = necesario_anual + pendiente_refuerzo;

    return {
      producto_id: Number(r.producto_id),
      producto_nombre: r.producto_nombre,
      unidad_medida: r.unidad_medida,
      cantidad_por_kit,
      retirado_anual,
      retirado_refuerzo,
      pedido_refuerzo,
      restante: restante_total,
      total_retirado: retirado_anual + retirado_refuerzo,
    };
  });

  const kit = await get("SELECT id, nombre, tipo_escuela, cantidad_alumnos FROM producto_kit WHERE id = $1", [kitId]);

  return { kit: kit || null, items };
}

async function getHistorialRetiros(userId) {
  const context = await getDirectivoContext(userId);
  const rows = await all(
    `WITH movimientos_clasificados AS (
       SELECT
         m.id_movimiento,
         m.id_producto,
         p.nombre AS producto_nombre,
         p.unidad_medida,
         m.cantidad,
         m.fecha_movimiento,
         m.cargo_retira,
         m.motivo,
         pe.id_solicitud_retiro,
         COALESCE(pe.id_pedido, pd_motivo.id_pedido) AS id_pedido,
         COALESCE(pd.tipo, pd_motivo.tipo, 'anual') AS tipo_pedido
       FROM movimiento_stock m
       JOIN producto p ON p.id_producto = m.id_producto
       LEFT JOIN pedido_entrega pe ON pe.id_movimiento = m.id_movimiento
       LEFT JOIN pedido pd ON pd.id_pedido = pe.id_pedido
       LEFT JOIN pedido pd_motivo ON pd_motivo.id_pedido = NULLIF(SUBSTRING(m.motivo FROM 'pedido[^#]*#([0-9]+)'), '')::int
       WHERE m.id_institucion = $1
         AND m.tipo = 'egreso'
     )
     SELECT
       COALESCE(id_solicitud_retiro::text, 'mov-' || COALESCE(id_pedido::text, TO_CHAR(fecha_movimiento, 'YYYYMMDDHH24MISS'))) AS id,
       id_solicitud_retiro,
       id_pedido,
       tipo_pedido,
       MIN(fecha_movimiento) AS fecha_retiro,
       MAX(fecha_movimiento) AS fecha_entrega,
       COALESCE(NULLIF(MAX(cargo_retira), ''), 'Directivo') AS retira,
       JSON_AGG(
         JSON_BUILD_OBJECT(
           'producto_id', id_producto,
           'producto_nombre', producto_nombre,
           'unidad_medida', unidad_medida,
           'cantidad_entregada', cantidad
         )
         ORDER BY producto_nombre
       ) AS items
     FROM movimientos_clasificados
     GROUP BY id_solicitud_retiro, id_pedido, tipo_pedido, COALESCE(id_solicitud_retiro::text, 'mov-' || COALESCE(id_pedido::text, TO_CHAR(fecha_movimiento, 'YYYYMMDDHH24MISS')))
     ORDER BY MAX(fecha_movimiento) DESC
     LIMIT 80`,
    [context.usuario.id_institucion]
  );

  return rows.map((row) => ({
    id: row.id,
    id_solicitud_retiro: row.id_solicitud_retiro ? Number(row.id_solicitud_retiro) : null,
    id_pedido: row.id_pedido ? Number(row.id_pedido) : null,
    tipo_pedido: row.tipo_pedido || "anual",
    fecha_retiro: row.fecha_retiro,
    fecha_entrega: row.fecha_entrega,
    retira: row.retira || "Directivo",
    items: Array.isArray(row.items) ? row.items : [],
  }));
}

module.exports = {
  getAlertas,
  getMiStock,
  getHistorialRetiros
};
