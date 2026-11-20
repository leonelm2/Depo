const { all, get } = require("../../db.pg");
const { getInstitucionNivelColumn, columnExists } = require("../../utils/schemaCache");
const {
  validationError,
  getInstitucionScopeCondition,
  canUserAccessInstitucion
} = require("./accessService");

async function getPublicByCue(cue) {
  const cueNormalized = String(cue || "").replace(/\D/g, "");

  if (cueNormalized.length !== 9) {
    throw validationError("CUE inválido", 400);
  }

  const nivelColumn = await getInstitucionNivelColumn();
  if (!nivelColumn) {
    throw validationError("Configuración inválida: falta columna de nivel en institucion", 500);
  }

  const instituciones = await all(`
    SELECT id_institucion as id, cue, nombre, ${nivelColumn} as nivel_educativo, activo
    FROM institucion WHERE cue = ? AND activo = TRUE
  `, [cueNormalized]);

  if (!instituciones || instituciones.length === 0) {
    throw validationError("Institución no encontrada", 404);
  }

  return {
    cue: cueNormalized,
    nombre: instituciones[0].nombre,
    modalidades: instituciones.map(i => ({
      id: i.id,
      nivel_educativo: i.nivel_educativo
    }))
  };
}

async function listPublicInstituciones() {
  const nivelColumn = await getInstitucionNivelColumn();
  if (!nivelColumn) {
    throw validationError("Configuración inválida: falta columna de nivel en institucion", 500);
  }

  const instituciones = await all(`
    SELECT i.id_institucion as id,
           i.cue,
           i.nombre,
           i.${nivelColumn} as nivel_educativo,
           NULLIF(TRIM(COALESCE(d.departamento, i.departamento)), '') AS departamento,
           COALESCE(i.direccion, NULLIF(TRIM(COALESCE(d.calle, '') || ' ' || COALESCE(d.numero_puerta, '')), '')) AS direccion
    FROM institucion i
    LEFT JOIN edificio e ON i.id_edificio = e.id_edificio
    LEFT JOIN direccion d ON e.id_direccion = d.id_direccion
    ORDER BY i.nombre ASC
  `);
  return { instituciones };
}

async function listInstituciones(user, query = {}) {
  const nivelColumn = await getInstitucionNivelColumn();
  if (!nivelColumn) {
    throw validationError("Configuración inválida: falta columna de nivel en institucion", 500);
  }

  const hasKitCantidad = await columnExists("institucion", "kit_cantidad");
  const kitCantidadExpr = hasKitCantidad ? "i.kit_cantidad AS kit_cantidad" : "NULL::int AS kit_cantidad";

  const scope = await getInstitucionScopeCondition(user, query);

  const instituciones = await all(`
    SELECT
      i.id_institucion AS id,
      i.id_edificio AS edificio_id,
      i.nombre,
      i.cue,
      i.${nivelColumn} AS nivel,
      e.cui,
      NULLIF(TRIM(d.departamento), '') AS departamento,
      d.latitud,
      d.longitud,
      i.kit_id,
      ${kitCantidadExpr},
      pk.nombre AS kit_nombre,
      CASE WHEN EXISTS (
        SELECT 1 FROM orden_dispensacion od WHERE od.id_institucion = i.id_institucion
      ) THEN 'retiraron' ELSE 'no_retiraron' END AS status,
      CASE WHEN EXISTS (
        SELECT 1 FROM pedido p WHERE p.id_institucion = i.id_institucion AND COALESCE(p.tipo, 'anual') = 'anual'
      ) THEN 'con_pedido' ELSE 'sin_pedido' END AS pedido_status
    FROM institucion i
    LEFT JOIN edificio e ON i.id_edificio = e.id_edificio
    LEFT JOIN direccion d ON e.id_direccion = d.id_direccion
    LEFT JOIN producto_kit pk ON pk.id = i.kit_id
    WHERE 1=1
      ${scope.condition}
    ORDER BY i.nombre ASC
  `, scope.params);
  return { instituciones };
}

async function getInstitucionById(id, user) {
  if (user) {
    const allowed = await canUserAccessInstitucion(user, id);
    if (!allowed) {
      const role = String(user.role || "").toLowerCase();
      const msg = role === "director_area"
        ? "Acceso denegado: esta institución no pertenece a su Dirección de Área"
        : "Acceso denegado: esta institución no está asignada a sus zonas de supervisión";
      throw validationError(msg, 403);
    }
  }

  const institucion = await get(`
    SELECT 
      i.id_institucion AS id,
      i.cue,
      i.nombre,
      i.nivel_educativo AS nivel,
      COALESCE(i.tipo, i.categoria) AS tipo,
      i.activo,
    e.cui,
    d.calle AS direccion,
    d.localidad,
    d.departamento,
    d.latitud,
    d.longitud
    FROM institucion i
        LEFT JOIN edificio e ON i.id_edificio = e.id_edificio
        LEFT JOIN direccion d ON e.id_direccion = d.id_direccion
    WHERE i.id_institucion = ?
  `, [id]);

  if (!institucion) {
    throw validationError("Institución no encontrada", 404);
  }

  const asignaciones = await all(`
    SELECT 
      a.id, a.producto_id, p.nombre as producto_nombre, p.codigo as producto_codigo,
      a.cantidad_asignada, a.cantidad_entregada, a.periodo
    FROM asignaciones_stock a
    JOIN producto p ON a.producto_id = p.id_producto
    WHERE a.institucion_id = ?
    ORDER BY a.periodo DESC, p.nombre ASC
  `, [id]);

  return { institucion, asignaciones };
}

async function getInstitucionesByCue(cue, user) {
  const instituciones = await all(`
    SELECT 
      i.id_institucion AS id,
      i.cue,
      i.nombre,
      i.nivel_educativo AS nivel,
      COALESCE(i.tipo, i.categoria) AS tipo,
      i.activo,
    e.cui,
    d.calle AS direccion,
    d.localidad,
    d.departamento,
    d.latitud,
    d.longitud
    FROM institucion i
        LEFT JOIN edificio e ON i.id_edificio = e.id_edificio
        LEFT JOIN direccion d ON e.id_direccion = d.id_direccion
    WHERE i.cue = ?
  `, [cue]);

  if (!instituciones || instituciones.length === 0) {
    throw validationError("Institución no encontrada", 404);
  }

  if (user) {
    const filtered = [];
    for (const inst of instituciones) {
      if (await canUserAccessInstitucion(user, inst.id)) {
        filtered.push(inst);
      }
    }
    if (filtered.length === 0) {
      throw validationError("Acceso denegado: no tiene permisos para ver instituciones de este CUE", 403);
    }
    return { instituciones: filtered };
  }

  return { instituciones };
}

module.exports = {
  getPublicByCue,
  listPublicInstituciones,
  listInstituciones,
  getInstitucionById,
  getInstitucionesByCue
};
