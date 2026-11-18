const { all, get } = require("../../db.pg");
const {
  ESCUELA_TIPOS,
  normalizeTipoEscuela,
  calcularCupoAnual,
  ensurePedidosSchema
} = require("./helpers");

async function hasInstitucionColumn(columnName) {
  try {
    const res = await get(`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'institucion' AND column_name = ?
      ) AS exists`, [columnName]);
    return res.exists;
  } catch {
    return false;
  }
}

async function getInstitucionPerfil(institucionId) {
  await ensurePedidosSchema();

  const [hasTipoEscuela, hasMatriculados, hasCategoria, hasAmbito] = await Promise.all([
    hasInstitucionColumn("tipo_escuela"),
    hasInstitucionColumn("matriculados"),
    hasInstitucionColumn("categoria"),
    hasInstitucionColumn("ambito")
  ]);

  const tipoExpr = hasTipoEscuela ? "i.tipo_escuela" : "NULL::text";
  const matriculaExpr = hasMatriculados ? "COALESCE(i.matriculados, 0)" : "0";
  const categoriaExpr = hasCategoria ? "i.categoria" : "NULL::text";
  const ambitoExpr = hasAmbito ? "i.ambito" : "NULL::text";

  const institucion = await get(
    `SELECT i.id_institucion,
            ${tipoExpr} AS tipo_escuela,
            ${matriculaExpr} AS matriculados,
            ${categoriaExpr} AS categoria,
            ${ambitoExpr} AS ambito
     FROM institucion i
     WHERE i.id_institucion = ?`,
    [institucionId]
  );

  if (!institucion) return null;

  const tipo = normalizeTipoEscuela(
    institucion.tipo_escuela || institucion.categoria || institucion.ambito
  );

  return {
    id_institucion: institucion.id_institucion,
    tipo_escuela: ESCUELA_TIPOS.includes(tipo) ? tipo : "normal",
    matriculados: Math.max(0, Number(institucion.matriculados || 0))
  };
}

async function getReglaKit(tipoEscuela, productoId) {
  await ensurePedidosSchema();

  return get(
    `SELECT tipo_escuela, id_producto, cantidad_base, alumnos_por_unidad, cantidad_por_unidad, activo
     FROM kit_producto_anual
     WHERE tipo_escuela = ?
       AND id_producto = ?
       AND activo = TRUE`,
    [tipoEscuela, productoId]
  );
}

async function getConsumoAnualProducto(institucionId, productoId, anio, excludePedidoId = null) {
  const params = [institucionId, productoId, anio];
  let extraSql = "";
  if (excludePedidoId) {
    params.push(excludePedidoId);
    extraSql = " AND p.id_pedido <> ?";
  }

  const row = await get(
    `SELECT COALESCE(SUM(dp.cantidad_solicitada), 0) AS total
     FROM pedido p
     JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
     WHERE p.id_institucion = ?
       AND dp.id_producto = ?
       AND COALESCE(p.tipo, 'anual') = 'anual'
       AND EXTRACT(YEAR FROM p.fecha_creacion) = ?
       AND p.estado::text NOT IN ('rechazado', 'cancelado')
       ${extraSql}`,
    params
  );

  return Math.max(0, Number(row?.total || 0));
}

async function getDisponibilidadAnual(institucionId, productoId, anio) {
  const perfil = await getInstitucionPerfil(institucionId);
  if (!perfil) return null;

  const regla = await getReglaKit(perfil.tipo_escuela, productoId);
  if (!regla) {
    return {
      tipo_escuela: perfil.tipo_escuela,
      matriculados: perfil.matriculados,
      cuota_anual: null,
      solicitado_anual: 0,
      disponible_anual: null,
      tiene_regla: false
    };
  }

  const cuota = calcularCupoAnual(perfil.matriculados, regla);
  const solicitado = await getConsumoAnualProducto(institucionId, productoId, anio);

  return {
    tipo_escuela: perfil.tipo_escuela,
    matriculados: perfil.matriculados,
    cuota_anual: cuota,
    solicitado_anual: solicitado,
    disponible_anual: Math.max(0, cuota - solicitado),
    tiene_regla: true
  };
}

async function getPedidoActivoBloqueante(institucionId) {
  return get(
    `SELECT p.id_pedido AS id,
            CASE WHEN p.estado::text = 'finalizado' THEN 'entregado' ELSE p.estado::text END AS estado,
            p.motivo_supervisor,
            p.respuesta_supervisor_tipo,
            COALESCE(p.tipo, 'anual') AS tipo,
            p.fecha_creacion AS created_at
     FROM pedido p
     WHERE p.id_institucion = ?
       AND p.estado::text = 'pendiente'
     ORDER BY p.fecha_creacion DESC
     LIMIT 1`,
    [institucionId]
  );
}

async function getCuposAnuales(user, queryInstitucionId, queryAnio) {
  await ensurePedidosSchema();

  let institucionId = Number(queryInstitucionId || 0);

  if (user.role === "directivo") {
    const usuario = await get(
      "SELECT id_institucion FROM usuario WHERE id_usuario = ?",
      [user.sub]
    );
    institucionId = Number(usuario?.id_institucion || 0);
  }

  if (!Number.isInteger(institucionId) || institucionId <= 0) {
    throw { status: 400, message: "Institución inválida" };
  }

  const perfil = await getInstitucionPerfil(institucionId);
  if (!perfil) throw { status: 404, message: "Institución no encontrada" };

  const anio = Number(queryAnio || new Date().getFullYear());

  const productos = await all(
    "SELECT p.id_producto AS id, p.nombre, p.unidad_medida, k.cantidad_base, k.alumnos_por_unidad, k.cantidad_por_unidad FROM kit_producto_anual k JOIN producto p ON p.id_producto = k.id_producto WHERE k.tipo_escuela = ? AND k.activo = TRUE ORDER BY p.nombre ASC",
    [perfil.tipo_escuela]
  );

  const consumoRows = await all(
    "SELECT dp.id_producto, COALESCE(SUM(dp.cantidad_solicitada), 0) AS total FROM pedido p JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido WHERE p.id_institucion = ? AND COALESCE(p.tipo, 'anual') = 'anual' AND EXTRACT(YEAR FROM p.fecha_creacion) = ? AND p.estado::text NOT IN ('rechazado', 'cancelado') GROUP BY dp.id_producto",
    [institucionId, anio]
  );

  const consumoByProducto = new Map(
    consumoRows.map((row) => [Number(row.id_producto), Number(row.total || 0)])
  );

  const cupos = productos.map((p) => {
    const regla = p.cantidad_base === null
      ? null
      : {
          cantidad_base: p.cantidad_base,
          alumnos_por_unidad: p.alumnos_por_unidad,
          cantidad_por_unidad: p.cantidad_por_unidad
        };

    const cuota = calcularCupoAnual(perfil.matriculados, regla);
    const solicitado = consumoByProducto.get(Number(p.id)) || 0;

    return {
      producto_id: p.id,
      producto_nombre: p.nombre,
      unidad_medida: p.unidad_medida,
      tipo_escuela: perfil.tipo_escuela,
      matriculados: perfil.matriculados,
      cuota_anual: cuota,
      solicitado_anual: solicitado,
      disponible_anual: cuota === null ? null : Math.max(0, cuota - solicitado),
      regla: regla ? {
        cantidad_base: Number(regla.cantidad_base || 0),
        alumnos_por_unidad: Number(regla.alumnos_por_unidad || 0),
        cantidad_por_unidad: Number(regla.cantidad_por_unidad || 0)
      } : null
    };
  });

  return {
    institucion_id: institucionId,
    tipo_escuela: perfil.tipo_escuela,
    matriculados: perfil.matriculados,
    anio,
    cupos
  };
}

async function getHistorialInstitucion(institucion, user) {
  return await all(
    "SELECT ms.id_movimiento as id, ms.tipo, ms.cantidad, ms.fecha_movimiento as created_at, ms.id_institucion, ms.id_producto as producto_id, pr.nombre AS producto_nombre, pr.unidad_medida, ms.estado_producto, ms.cargo_retira, ms.motivo, u.nombre as usuario_nombre FROM movimiento_stock ms LEFT JOIN producto pr ON ms.id_producto = pr.id_producto LEFT JOIN usuario u ON ms.id_usuario = u.id_usuario JOIN institucion i ON ms.id_institucion = i.id_institucion WHERE ms.id_institucion = ? AND ms.tipo = 'egreso' AND (? != 'director_area' OR LOWER(TRIM(i.nivel_educativo)) = LOWER(TRIM(?))) ORDER BY ms.fecha_movimiento DESC, ms.id_movimiento DESC LIMIT 5",
    [institucion, user.role, user.nivel_educativo || '']
  );
}

module.exports = {
  hasInstitucionColumn,
  getInstitucionPerfil,
  getReglaKit,
  getConsumoAnualProducto,
  getDisponibilidadAnual,
  getPedidoActivoBloqueante,
  getCuposAnuales,
  getHistorialInstitucion
};
