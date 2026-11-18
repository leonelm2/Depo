const { all, get } = require("../../db.pg");

const columnExistsCache = new Map();

async function columnExists(tableName, columnName) {
  const cacheKey = `${tableName}.${columnName}`;
  if (columnExistsCache.has(cacheKey)) return columnExistsCache.get(cacheKey);

  const row = await get(
    `SELECT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = $1
         AND column_name = $2
     ) AS column_exists`,
    [tableName, columnName]
  );

  const exists = Boolean(row?.column_exists);
  columnExistsCache.set(cacheKey, exists);
  return exists;
}

async function getDepartamentoSql(alias = "i") {
  const [
    institucionDepartamento,
    edificioDepartamento,
    edificioDireccionId,
    direccionDepartamento,
  ] = await Promise.all([
    columnExists("institucion", "departamento"),
    columnExists("edificio", "departamento"),
    columnExists("edificio", "id_direccion"),
    columnExists("direccion", "departamento"),
  ]);

  const joins = [];
  const sources = [];
  joins.push(`LEFT JOIN edificio e ON ${alias}.id_edificio = e.id_edificio`);

  if (institucionDepartamento) {
    sources.push(`NULLIF(TRIM(${alias}.departamento), '')`);
  }
  if (edificioDireccionId && direccionDepartamento) {
    joins.push("LEFT JOIN direccion d ON e.id_direccion = d.id_direccion");
    sources.push("NULLIF(TRIM(d.departamento), '')");
  }
  if (edificioDepartamento) {
    sources.push("NULLIF(TRIM(e.departamento), '')");
  }

  return {
    joins: joins.join("\n"),
    expression: sources.length > 0 ? `COALESCE(${sources.join(", ")})` : "NULL::text",
  };
}

async function resolveInstitucionDepartamento(institucionId, client = null) {
  const departamentoSql = await getDepartamentoSql("i");
  const query = `
    SELECT ${departamentoSql.expression} AS departamento
    FROM institucion i
    ${departamentoSql.joins}
    WHERE i.id_institucion = $1
  `;

  let row = null;
  if (client) {
    const result = await client.query(query, [institucionId]);
    row = result.rows[0] || null;
  } else {
    row = await get(query, [institucionId]);
  }

  const departamento = String(row?.departamento || "").trim();
  return departamento || null;
}

async function getInstitucionesFaltantesSolicitudPorDepartamento(departamento, anio) {
  const departamentoSql = await getDepartamentoSql("i");

  const rows = await all(
    `WITH pedidos_objetivo AS (
       SELECT p.id_pedido, p.id_institucion
       FROM pedido p
       WHERE COALESCE(p.tipo, 'anual') = 'anual'
         AND p.estado = 'aprobado'
         AND p.aprobado_director_area = TRUE
     ),
     saldo_por_institucion AS (
       SELECT
         po.id_institucion,
         COUNT(*) FILTER (WHERE GREATEST(dp.cantidad_solicitada - COALESCE(pe.entregado, 0), 0) > 0) AS productos_pendientes,
         COALESCE(SUM(GREATEST(dp.cantidad_solicitada - COALESCE(pe.entregado, 0), 0)), 0) AS cantidad_pendiente_total
       FROM pedidos_objetivo po
       JOIN detalle_pedido dp ON dp.id_pedido = po.id_pedido
       LEFT JOIN (
         SELECT id_pedido, id_producto, SUM(cantidad_entregada) AS entregado
         FROM pedido_entrega
         GROUP BY id_pedido, id_producto
       ) pe ON pe.id_pedido = dp.id_pedido AND pe.id_producto = dp.id_producto
       GROUP BY po.id_institucion
     ),
     institucion_departamento AS (
       SELECT
         i.id_institucion,
         i.nombre,
         i.cue,
         COALESCE(NULLIF(TRIM(${departamentoSql.expression}), ''), 'SIN_DEPARTAMENTO') AS departamento
       FROM institucion i
       ${departamentoSql.joins}
       WHERE COALESCE(i.activo, TRUE) = TRUE
     )
     SELECT
       idp.id_institucion,
       idp.nombre AS institucion_nombre,
       idp.cue,
       spi.productos_pendientes,
       spi.cantidad_pendiente_total
     FROM saldo_por_institucion spi
     JOIN institucion_departamento idp ON idp.id_institucion = spi.id_institucion
     WHERE LOWER(idp.departamento) = LOWER($1)
       AND COALESCE(spi.cantidad_pendiente_total, 0) > 0
       AND NOT EXISTS (
         SELECT 1
         FROM solicitud_retiro sr
         WHERE sr.id_institucion = idp.id_institucion
           AND EXTRACT(YEAR FROM sr.fecha_retiro) = $2
       )
     ORDER BY idp.nombre ASC`,
    [departamento, anio]
  );

  return rows.map((row) => ({
    id_institucion: Number(row.id_institucion),
    institucion_nombre: row.institucion_nombre,
    cue: row.cue || null,
    productos_pendientes: Number(row.productos_pendientes || 0),
    cantidad_pendiente_total: Number(row.cantidad_pendiente_total || 0),
  }));
}

function parseBoolean(value) {
  if (value === true || value === false) return value;
  if (typeof value === "number") return value === 1;
  const normalized = String(value || "").trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "si" || normalized === "sí";
}

class RequestValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "RequestValidationError";
    this.status = status;
  }
}

function badRequest(message) {
  return new RequestValidationError(message, 400);
}

async function ensureEntregasSchema() {
  // Centralized in schemaManager.js
}

function parsePositiveInt(value) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function normalizeRetiraTipo(value) {
  return String(value || "").trim().toLowerCase() === "otro" ? "otro" : "directivo";
}

module.exports = {
  columnExists,
  getDepartamentoSql,
  resolveInstitucionDepartamento,
  getInstitucionesFaltantesSolicitudPorDepartamento,
  parseBoolean,
  RequestValidationError,
  badRequest,
  ensureEntregasSchema,
  parsePositiveInt,
  normalizeRetiraTipo
};
