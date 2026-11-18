const { all, get } = require("../../db.pg");
const { tableExists } = require("../../utils/schemaCache");
const {
  getMasterInstitutionIds,
  getSupervisorAssignedInstitutionIds,
  supervisorHasAssignedInstitution,
  getInstitucionSelectSql,
  ensureSupervisorSchema
} = require("./helpers");

async function getInstituciones(user, queryJurisdiccion) {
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
      return {
        instituciones: [],
        meta: {
          zona_label: "",
          zona_count: 0,
          nivel_educativo: user?.nivel_educativo || null
        }
      };
    }

    const selectSql = await getInstitucionSelectSql();
    const institucionesAsignadas = await all(
      `SELECT i.id_institucion AS id,
              i.id_edificio AS edificio_id,
              i.nombre,
              i.cue,
              ${selectSql.nivelExpr} AS nivel,
              e.cui,
              ${selectSql.departamentoSql.expression} AS departamento,
              d.latitud,
              d.longitud,
              ${selectSql.kitIdExpr} AS kit_id,
              ${selectSql.kitCantidadExpr} AS kit_cantidad,
              ${selectSql.kitNombreExpr} AS kit_nombre,
              CASE 
                WHEN i.kit_id IS NULL THEN 'sin_kit'
                WHEN NOT EXISTS (
                  SELECT 1 FROM pedido p WHERE p.id_institucion = i.id_institucion AND COALESCE(p.tipo, 'anual') = 'anual'
                ) THEN 'sin_solicitud'
                WHEN EXISTS (
                  SELECT 1 FROM pedido p WHERE p.id_institucion = i.id_institucion AND COALESCE(p.tipo, 'anual') = 'anual' AND p.estado::text IN ('aprobado', 'entregado', 'finalizado')
                ) THEN 'solicitud_aprobada'
                ELSE 'solicitud_enviada'
              END as status
       FROM institucion i
       LEFT JOIN edificio e ON i.id_edificio = e.id_edificio
       LEFT JOIN direccion d ON e.id_direccion = d.id_direccion
       ${selectSql.kitJoin}
       WHERE i.id_institucion = ANY($1::int[])
       ORDER BY i.nombre`,
      [institutionIds]
    );

    let zonaLabel = "";
    let zonaCount = 0;
    const hasZonesTables =
      (await tableExists("zona_supervisor")) && (await tableExists("zona"));

    if (hasZonesTables && user.role === "supervisor") {
      const zonas = await all(
        `SELECT DISTINCT z.id, z.name
         FROM zona_supervisor zs
         JOIN zona z ON z.id = zs.zona_id
         WHERE zs.supervisor_id = $1
           AND z.activo = TRUE
         ORDER BY z.name ASC`,
        [user.sub]
      );
      zonaCount = zonas.length;
      zonaLabel = zonas.map((z) => z.name).filter(Boolean).join(", ");
    }

    return {
      instituciones: institucionesAsignadas,
      meta: {
        zona_label: zonaLabel,
        zona_count: zonaCount,
        nivel_educativo: user?.nivel_educativo || null
      }
    };
  }

  return { instituciones: [], meta: { zona_label: "", zona_count: 0, nivel_educativo: user?.nivel_educativo || null } };
}

async function getDashboardStats(user) {
  await ensureSupervisorSchema();

  if (user?.role !== "supervisor" && user?.role !== "master") {
    throw { status: 403, message: "Solo el supervisor puede ver estas estadísticas." };
  }

  const institutionIds =
    user.role === "master"
      ? await getMasterInstitutionIds()
      : await getSupervisorAssignedInstitutionIds(
          user.sub,
          user.nivel_educativo
        );

  if (institutionIds.length === 0) {
    return {
      totales: {
        total: 0,
        sin_kit: 0,
        sin_solicitud: 0,
        solicitud_enviada: 0,
        solicitud_aprobada: 0
      },
      pedidos_recientes: [],
      entregas_recientes: []
    };
  }

  const stats = await get(`
    WITH escuelas_estado AS (
      SELECT i.id_institucion,
             CASE 
               WHEN i.kit_id IS NULL THEN 'sin_kit'
               WHEN NOT EXISTS (
                 SELECT 1 FROM pedido p WHERE p.id_institucion = i.id_institucion AND COALESCE(p.tipo, 'anual') = 'anual'
               ) THEN 'sin_solicitud'
               WHEN EXISTS (
                 SELECT 1 FROM pedido p WHERE p.id_institucion = i.id_institucion AND COALESCE(p.tipo, 'anual') = 'anual' AND p.estado::text IN ('aprobado', 'entregado', 'finalizado')
               ) THEN 'solicitud_aprobada'
               ELSE 'solicitud_enviada'
             END as estado
      FROM institucion i
      WHERE i.id_institucion = ANY($1::int[])
    )
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN estado = 'sin_kit' THEN 1 ELSE 0 END) as sin_kit,
      SUM(CASE WHEN estado = 'sin_solicitud' THEN 1 ELSE 0 END) as sin_solicitud,
      SUM(CASE WHEN estado = 'solicitud_enviada' THEN 1 ELSE 0 END) as solicitud_enviada,
      SUM(CASE WHEN estado = 'solicitud_aprobada' THEN 1 ELSE 0 END) as solicitud_aprobada
    FROM escuelas_estado
  `, [institutionIds]);

  const pedidosRecientes = await all(`
    SELECT p.id_pedido as id, p.fecha_creacion as fecha, p.estado, i.nombre as institucion
    FROM pedido p
    JOIN institucion i ON p.id_institucion = i.id_institucion
    WHERE p.id_institucion = ANY($1::int[])
    ORDER BY p.fecha_creacion DESC
    LIMIT 5
  `, [institutionIds]);

  const entregasRecientes = await all(`
    SELECT ms.id_movimiento as id, ms.fecha_movimiento as fecha, ms.cantidad, p.nombre as producto, i.nombre as institucion
    FROM movimiento_stock ms
    JOIN producto p ON ms.id_producto = p.id_producto
    JOIN institucion i ON ms.id_institucion = i.id_institucion
    WHERE ms.id_institucion = ANY($1::int[]) AND ms.tipo = 'egreso'
    ORDER BY ms.fecha_movimiento DESC
    LIMIT 5
  `, [institutionIds]);

  return {
    totales: {
      total: parseInt(stats.total) || 0,
      sin_kit: parseInt(stats.sin_kit) || 0,
      sin_solicitud: parseInt(stats.sin_solicitud) || 0,
      solicitud_enviada: parseInt(stats.solicitud_enviada) || 0,
      solicitud_aprobada: parseInt(stats.solicitud_aprobada) || 0
    },
    pedidos_recientes: pedidosRecientes,
    entregas_recientes: entregasRecientes
  };
}

async function updateInstitucionKit(user, institucionId, kitId, kitCantidad = 0) {
  await ensureSupervisorSchema();

  if (user?.role !== "supervisor" && user?.role !== "master") {
    throw { status: 403, message: "Solo el supervisor puede asignar kit." };
  }

  if (!Number.isInteger(institucionId) || institucionId <= 0) {
    throw { status: 400, message: "Institución inválida." };
  }
  if (!Number.isInteger(kitId) || kitId <= 0) {
    throw { status: 400, message: "Kit inválido." };
  }
  if (!Number.isInteger(kitCantidad) || kitCantidad < 0) {
    throw { status: 400, message: "Cantidad de kit inválida." };
  }

  if (!(await supervisorHasAssignedInstitution(user.sub, institucionId))) {
    throw { status: 404, message: "La escuela no está asignada a este supervisor." };
  }

  const kit = await get(
    `SELECT id, nombre
     FROM producto_kit
     WHERE id = ? AND activo = TRUE`,
    [kitId]
  );

  if (!kit) {
    throw { status: 404, message: "El kit seleccionado no existe o está inactivo." };
  }

  await get(
    `UPDATE institucion
     SET kit_id = $1,
         kit_cantidad = $2,
         updated_at = NOW()
     WHERE id_institucion = $3
     RETURNING id_institucion`,
    [kitId, kitCantidad, institucionId]
  );

  return { ok: true, kit_id: kitId, kit_nombre: kit.nombre };
}

module.exports = {
  getInstituciones,
  getDashboardStats,
  updateInstitucionKit
};
