const { all } = require("../../db.pg");
const {
  getMasterInstitutionIds,
  getSupervisorAssignedInstitutionIds,
  getDirectorAreaAssignedInstitutionIds,
  supervisorHasAssignedInstitution,
  ensureSupervisorSchema
} = require("./helpers");

async function getPedidosPendientes(user, queryJurisdiccion) {
  await ensureSupervisorSchema();

  if (user?.role === "supervisor" || user?.role === "master") {
    const institutionIds =
      user.role === "master"
        ? await getMasterInstitutionIds()
        : await getSupervisorAssignedInstitutionIds(
            user.sub,
            user.jurisdiccion,
            user.nivel_educativo
          );
    if (institutionIds.length === 0) {
      return { pedidos: [] };
    }

    const pedidos = await all(
      `SELECT p.id_pedido AS id,
              COALESCE(p.kit_cantidad, SUM(dp.cantidad_solicitada)) AS cantidad,
              p.observaciones_generales AS notas,
              p.motivo_supervisor,
              p.respuesta_supervisor_tipo,
              CASE WHEN p.estado::text = 'finalizado' THEN 'entregado' ELSE p.estado::text END AS estado,
              p.fecha_creacion AS fecha,
              COALESCE(
                p.kit_nombre,
                STRING_AGG(pr.nombre || ' x' || dp.cantidad_solicitada::text, ', ' ORDER BY pr.nombre)
              ) AS producto,
              i.nombre AS institucion,
              i.id_institucion AS institucion_id,
              0 AS matricula,
              u.nombre AS solicitante,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT('producto', pr.nombre, 'cantidad', dp.cantidad_solicitada)
                  ORDER BY pr.nombre
                ) FILTER (WHERE pr.id_producto IS NOT NULL),
                '[]'::json
              ) AS items
       FROM pedido p
       JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
       JOIN producto pr ON pr.id_producto = dp.id_producto
       JOIN usuario u ON u.id_usuario = p.id_usuario_solicitante
       JOIN institucion i ON i.id_institucion = p.id_institucion
       WHERE p.id_institucion = ANY($1::int[])
         AND p.estado = 'pendiente'
         AND COALESCE(p.respuesta_supervisor_tipo, '') <> 'aclaracion'
       GROUP BY p.id_pedido, p.kit_nombre, p.kit_cantidad, p.observaciones_generales, p.motivo_supervisor,
                p.respuesta_supervisor_tipo, p.estado, p.fecha_creacion, i.nombre, i.id_institucion, u.nombre
       ORDER BY p.fecha_creacion DESC`,
      [institutionIds]
    );

    return { pedidos };
  }

  return { pedidos: [] };
}

async function getSolicitudes(user) {
  await ensureSupervisorSchema();

  if (user?.role === "supervisor" || user?.role === "director_area" || user?.role === "master") {
    let institutionIds = [];
    if (user.role === "supervisor") {
      institutionIds = await getSupervisorAssignedInstitutionIds(
        user.sub,
        user.nivel_educativo
      );
    } else if (user.role === "master") {
      institutionIds = await getMasterInstitutionIds();
    } else {
      institutionIds = await getDirectorAreaAssignedInstitutionIds(user.sub);
    }

    if (institutionIds.length === 0) {
      return { solicitudes: [] };
    }

    const solicitudes = await all(
      `SELECT p.id_pedido AS id,
              COALESCE(p.kit_cantidad, SUM(dp.cantidad_solicitada)) AS cantidad,
              p.observaciones_generales AS notas,
              p.motivo_supervisor,
              p.respuesta_supervisor_tipo,
              CASE WHEN p.estado::text = 'finalizado' THEN 'entregado' ELSE p.estado::text END AS estado,
              p.fecha_creacion AS fecha,
              COALESCE(p.tipo, 'anual') AS tipo,
              COALESCE(
                p.kit_nombre,
                STRING_AGG(pr.nombre || ' x' || dp.cantidad_solicitada::text, ', ' ORDER BY pr.nombre)
              ) AS producto,
              i.nombre AS institucion,
              i.id_institucion AS institucion_id,
              u.nombre AS solicitante,
              usup.nombre AS supervisor_nombre,
              p.fecha_aprobacion_supervisor,
              p.aprobado_director_area,
              p.fecha_aprobacion_director,
              udir.nombre AS director_nombre,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT('producto', pr.nombre, 'cantidad', dp.cantidad_solicitada)
                  ORDER BY pr.nombre
                ) FILTER (WHERE pr.id_producto IS NOT NULL),
                '[]'::json
              ) AS items
       FROM pedido p
       LEFT JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
       LEFT JOIN producto pr ON pr.id_producto = dp.id_producto
       JOIN usuario u ON u.id_usuario = p.id_usuario_solicitante
       JOIN institucion i ON i.id_institucion = p.id_institucion
       LEFT JOIN usuario usup ON usup.id_usuario = p.aprobado_por_supervisor_id
       LEFT JOIN usuario udir ON udir.id_usuario = p.aprobado_por_director_id
       WHERE i.id_institucion = ANY($1::int[])
         AND p.estado::text IN ('pendiente', 'pendiente_director', 'aprobado', 'rechazado', 'cancelado', 'entregado', 'finalizado')
       GROUP BY p.id_pedido, p.kit_nombre, p.kit_cantidad, p.observaciones_generales, p.motivo_supervisor,
                p.respuesta_supervisor_tipo, p.estado, p.fecha_creacion, i.nombre, i.id_institucion, u.nombre, 
                usup.nombre, p.fecha_aprobacion_supervisor, p.aprobado_director_area, p.fecha_aprobacion_director, udir.nombre, p.tipo
       ORDER BY p.fecha_creacion DESC`,
      [institutionIds]
    );

    return { solicitudes };
  }

  return { solicitudes: [] };
}

async function getHistorialConsumoInstitucion(institucionId, user) {
  if (user?.role === "supervisor" && !(await supervisorHasAssignedInstitution(user.sub, institucionId))) {
    throw { status: 403, message: "No tenés acceso a esta institución" };
  }

  const pedidos = await all(
    `SELECT 
       p.id_pedido AS id,
       COALESCE(p.tipo, 'anual') AS tipo,
       p.estado,
       p.fecha_creacion AS fecha,
       p.fecha_aprobacion_supervisor,
       COALESCE(
         p.kit_nombre,
         STRING_AGG(pr.nombre || ' x' || dp.cantidad_solicitada::text, ', ' ORDER BY pr.nombre)
       ) AS detalle,
       u.nombre AS solicitante,
       usup.nombre AS supervisor_nombre,
       COUNT(dp.id_producto) AS cantidad_productos
     FROM pedido p
     LEFT JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
     LEFT JOIN producto pr ON pr.id_producto = dp.id_producto
     LEFT JOIN usuario u ON u.id_usuario = p.id_usuario_solicitante
     LEFT JOIN usuario usup ON usup.id_usuario = p.aprobado_por_supervisor_id
     WHERE p.id_institucion = ?
       AND p.estado::text IN ('aprobado', 'entregado', 'finalizado', 'pendiente_director')
     GROUP BY p.id_pedido, p.tipo, p.estado, p.fecha_creacion, p.fecha_aprobacion_supervisor,
              u.nombre, usup.nombre, p.kit_nombre
     ORDER BY p.fecha_creacion DESC
     LIMIT 20`,
    [institucionId]
  );

  const movimientos = await all(
    `SELECT 
       ms.id_movimiento AS id,
       ms.fecha_movimiento AS fecha,
       pr.nombre AS producto,
       ms.cantidad,
       ms.tipo,
       ms.estado_producto,
       u.nombre AS usuario,
       ms.observacion
     FROM movimiento_stock ms
     LEFT JOIN producto pr ON pr.id_producto = ms.id_producto
     LEFT JOIN usuario u ON u.id_usuario = ms.id_usuario
     WHERE ms.id_institucion = ?
       AND ms.tipo = 'egreso'
     ORDER BY ms.fecha_movimiento DESC
     LIMIT 20`,
    [institucionId]
  );

  const consumoPorProducto = await all(
    `SELECT 
       pr.nombre AS producto,
       pr.unidad_medida,
       COALESCE(SUM(ms.cantidad), 0) AS total_consumido,
       COUNT(ms.id_movimiento) AS cantidad_movimientos,
       MAX(ms.fecha_movimiento) AS ultima_entrega
     FROM movimiento_stock ms
     JOIN producto pr ON pr.id_producto = ms.id_producto
     WHERE ms.id_institucion = ?
       AND ms.tipo = 'egreso'
     GROUP BY pr.id_producto, pr.nombre, pr.unidad_medida
     ORDER BY total_consumido DESC`,
    [institucionId]
  );

  const resumenPedidos = await all(
    `SELECT 
       COALESCE(p.tipo, 'anual') AS tipo,
       COUNT(*) AS total,
       COUNT(CASE WHEN p.estado::text IN ('entregado', 'finalizado') THEN 1 END) AS entregados,
       COUNT(CASE WHEN p.estado::text = 'aprobado' OR p.estado::text = 'pendiente_director' THEN 1 END) AS pendientes
     FROM pedido p
     WHERE p.id_institucion = ?
     GROUP BY COALESCE(p.tipo, 'anual')`,
    [institucionId]
  );

  return {
    pedidos,
    movimientos,
    consumo_por_producto: consumoPorProducto,
    resumen: {
      pedidos_anuales: resumenPedidos.find(r => r.tipo === 'anual') || { total: 0, entregados: 0, pendientes: 0 },
      pedidos_refuerzo: resumenPedidos.find(r => r.tipo === 'refuerzo') || { total: 0, entregados: 0, pendientes: 0 }
    }
  };
}

async function getHistorialInstitucion(id) {
  const institucionService = require("../institucionService");
  return institucionService.getHistorialInstitucion(id, {});
}

module.exports = {
  getPedidosPendientes,
  getSolicitudes,
  getHistorialInstitucion,
  getHistorialConsumoInstitucion
};
