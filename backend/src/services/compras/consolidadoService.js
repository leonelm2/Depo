const { all, get, pool } = require("../../db.pg");
const { columnExists, getInstitucionNivelColumn } = require("../../utils/schemaCache");
const { resolvePlanillaDirectorUserId, normalizeEstadoPlanilla } = require("./planillaHelpers");

async function getConsolidado({ anio, directorAreaId, nivel, estado }) {
  const nivelColumn = await getInstitucionNivelColumn();
  if (!nivelColumn) {
    throw { status: 500, message: "No se encontro la columna de nivel educativo en instituciones" };
  }
  const params = [];
  const where = [];

  if (anio) {
    params.push(anio);
    where.push(`p.anio = $${params.length}`);
  }

  if (directorAreaId) {
    params.push(directorAreaId);
    where.push(`p.director_area_id = $${params.length}`);
  }

  const normalizedEstado = normalizeEstadoPlanilla(estado);
  if (normalizedEstado) {
    params.push(normalizedEstado);
    where.push(`LOWER(p.estado) = $${params.length}`);
  } else {
    where.push(`p.estado IN ('aceptada', 'adjudicada', 'cerrada')`);
  }

  if (nivel) {
    params.push(String(nivel).trim().toLowerCase());
    where.push(`LOWER(COALESCE(i.${nivelColumn}, 'sin nivel')) = $${params.length}`);
  }

  params.push(anio || new Date().getFullYear());
  const previousPriceIndex = params.length;

  params.push(anio || new Date().getFullYear());
  const currentYearIndex = params.length;

  const rows = await all(
    `SELECT d.id_producto AS producto_id, pr.nombre AS producto, COALESCE(pr.unidad_medida, 'unidad') AS unidad_medida, SUM(d.cantidad)::numeric AS cantidad_total, COUNT(DISTINCT p.id) AS planillas_origen, COUNT(DISTINCT d.id_institucion) AS escuelas_origen, STRING_AGG(DISTINCT TRIM(CONCAT(u.nombre, ' ', u.apellido)), ', ' ORDER BY TRIM(CONCAT(u.nombre, ' ', u.apellido))) AS directores, STRING_AGG(DISTINCT COALESCE(i.${nivelColumn}, 'Sin nivel'), ', ' ORDER BY COALESCE(i.${nivelColumn}, 'Sin nivel')) AS niveles, prev.anio AS anio_referencia, prev.precio_compra_real AS precio_anterior, prev.id_proveedor AS proveedor_anterior_id, prev.proveedor_nombre AS proveedor_anterior_nombre, actual.id_proveedor AS proveedor_actual_id, actual.precio_compra_real AS precio_actual
     FROM planilla_pedido_anual p JOIN usuario u ON u.id_usuario = p.director_area_id JOIN planilla_pedido_anual_detalle d ON d.planilla_id = p.id JOIN producto pr ON pr.id_producto = d.id_producto JOIN institucion i ON i.id_institucion = d.id_institucion
     LEFT JOIN LATERAL (SELECT h.anio, h.id_proveedor, h.precio_compra_real, prov.nombre AS proveedor_nombre FROM compra_precio_historico h LEFT JOIN proveedor prov ON prov.id_proveedor = h.id_proveedor WHERE h.id_producto = d.id_producto AND h.anio < $${previousPriceIndex} ORDER BY h.anio DESC LIMIT 1) prev ON TRUE
     LEFT JOIN LATERAL (SELECT h.id_proveedor, h.precio_compra_real FROM compra_precio_historico h WHERE h.id_producto = d.id_producto AND h.anio = $${currentYearIndex} LIMIT 1) actual ON TRUE
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     GROUP BY d.id_producto, pr.nombre, pr.unidad_medida, prev.anio, prev.precio_compra_real, prev.id_proveedor, prev.proveedor_nombre, actual.id_proveedor, actual.precio_compra_real
     ORDER BY pr.nombre ASC`,
    params
  );

  return rows.map((row) => ({
    ...row,
    producto_id: Number(row.producto_id),
    cantidad_total: Number(row.cantidad_total || 0),
    planillas_origen: Number(row.planillas_origen || 0),
    escuelas_origen: Number(row.escuelas_origen || 0),
    precio_anterior: row.precio_anterior !== null ? Number(row.precio_anterior) : null,
    proveedor_anterior_id: row.proveedor_anterior_id ? Number(row.proveedor_anterior_id) : null,
    proveedor_actual_id: row.proveedor_actual_id ? Number(row.proveedor_actual_id) : null,
    precio_actual: row.precio_actual !== null ? Number(row.precio_actual) : null
  }));
}

async function getConsolidadoRealTime({ anio }) {
  const query = `
    SELECT dp.id_producto AS producto_id, pr.nombre AS producto, COALESCE(pr.unidad_medida, 'unidad') AS unidad_medida, SUM(dp.cantidad_solicitada)::numeric AS cantidad_total, COALESCE((SELECT SUM(sd.cantidad) FROM stock_deposito sd WHERE sd.id_producto = dp.id_producto), 0)::numeric AS stock_actual
    FROM pedido p JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido JOIN producto pr ON pr.id_producto = dp.id_producto
    WHERE COALESCE(p.tipo, 'anual') = 'anual' AND p.estado = 'aprobado' AND p.aprobado_director_area IS TRUE AND EXTRACT(YEAR FROM p.fecha_creacion) = $1
      AND EXISTS (SELECT 1 FROM planilla_pedido_anual ppa JOIN supervisor_escuela_asignacion sea ON sea.director_area_id = ppa.director_area_id WHERE sea.institucion_id = p.id_institucion AND ppa.anio = $2 AND ppa.estado IN ('enviada', 'aceptada'))
    GROUP BY dp.id_producto, pr.nombre, pr.unidad_medida ORDER BY pr.nombre ASC
  `;
  const rows = await all(query, [anio, anio]);
  return rows.map((row) => ({ ...row, producto_id: Number(row.producto_id), cantidad_total: Number(row.cantidad_total || 0), stock_actual: Number(row.stock_actual || 0) }));
}

async function getEstadoDirectores({ anio }) {
  try {
    const hasDireccionArea = await columnExists("planilla_pedido_anual", "direccion_area");
    if (!hasDireccionArea) return [];

    const areaCol = await getInstitucionNivelColumn();
    return await all(
      `SELECT COALESCE(da, 'Sin dirección') AS direccion_area, EXISTS (SELECT 1 FROM planilla_pedido_anual ppa WHERE ppa.direccion_area = da AND ppa.anio = $1 AND ppa.estado IN ('enviada', 'aceptada', 'adjudicada', 'cerrada')) AS enviado, (SELECT ppa.id FROM planilla_pedido_anual ppa WHERE ppa.direccion_area = da AND ppa.anio = $1 AND ppa.estado IN ('enviada', 'aceptada', 'adjudicada', 'cerrada') ORDER BY ppa.created_at DESC, ppa.id DESC LIMIT 1) AS planilla_id, (SELECT ppa.estado FROM planilla_pedido_anual ppa WHERE ppa.direccion_area = da AND ppa.anio = $1 AND ppa.estado IN ('enviada', 'aceptada', 'adjudicada', 'cerrada') ORDER BY ppa.created_at DESC, ppa.id DESC LIMIT 1) AS planilla_estado
       FROM (SELECT DISTINCT NULLIF(BTRIM(i.${areaCol}), '') AS da FROM institucion i WHERE i.${areaCol} IS NOT NULL AND BTRIM(i.${areaCol}) != '') sub ORDER BY da ASC`,
      [anio]
    );
  } catch (err) {
    return [];
  }
}

async function getEnviadaStatus(user, query) {
  try {
    const anio = Number(query.anio || new Date().getFullYear());
    const directorUserId = await resolvePlanillaDirectorUserId(user, {}, query);
    if (!directorUserId) return { sent: false, planilla: null };
    const planilla = await get(
      `SELECT id, estado, enviada_at, aceptada_at, motivo_devolucion FROM planilla_pedido_anual WHERE director_area_id = $1 AND anio = $2 ORDER BY created_at DESC, id DESC LIMIT 1`,
      [directorUserId, anio]
    );
    const sent = !!planilla && ["enviada", "aceptada", "adjudicada", "cerrada"].includes(String(planilla.estado || "").toLowerCase());
    return { sent, planilla: planilla || null };
  } catch (err) {
    console.error("[getEnviadaStatus Error]", err.message);
    return { sent: false, planilla: null };
  }
}

async function getEscuelasPendientes(user, query) {
  const anio = Number(query.anio || new Date().getFullYear());
  const directorUserId = await resolvePlanillaDirectorUserId(user, {}, query);
  if (!directorUserId) return { pendientes: [] };

  const assigned = await all(
    `SELECT DISTINCT i.id_institucion AS id, i.nombre, COALESCE(i.cue, '') AS cue FROM supervisor_escuela_asignacion sea JOIN institucion i ON i.id_institucion = sea.institucion_id WHERE sea.director_area_id = $1 ORDER BY i.nombre ASC`,
    [directorUserId]
  );

  const approved = await all(
    `SELECT DISTINCT id_institucion FROM pedido WHERE COALESCE(tipo, 'anual') = 'anual' AND estado = 'aprobado' AND aprobado_director_area IS TRUE AND EXTRACT(YEAR FROM fecha_creacion) = $1`,
    [anio]
  );

  const approvedSet = new Set(approved.map((a) => Number(a.id_institucion)));
  const pendientes = assigned.filter((i) => !approvedSet.has(Number(i.id)));
  return { pendientes };
}

async function enviarLicitacionFinal(user, body, query) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const anio = new Date().getFullYear();
    const directorUserId = await resolvePlanillaDirectorUserId(user, body, query);
    if (!directorUserId) {
      await client.query("ROLLBACK");
      throw { status: 400, message: "No hay un Director de Area activo. Creá uno o pasá director_area_id." };
    }

    const dirRow = await client.query(
      `SELECT DISTINCT NULLIF(BTRIM(i.direccion_area), '') AS direccion_area FROM supervisor_escuela_asignacion sea JOIN institucion i ON i.id_institucion = sea.institucion_id WHERE sea.director_area_id = $1 AND i.direccion_area IS NOT NULL AND BTRIM(i.direccion_area) != '' LIMIT 1`,
      [directorUserId]
    );
    const direccionArea = dirRow.rows[0]?.direccion_area || null;

    if (direccionArea) {
      const crossCheck = await client.query(
        `SELECT id FROM planilla_pedido_anual WHERE direccion_area = $1 AND anio = $2 AND estado IN ('enviada', 'aceptada', 'adjudicada', 'cerrada') LIMIT 1`,
        [direccionArea, anio]
      );
      if (crossCheck.rowCount > 0) {
        await client.query("ROLLBACK");
        throw { status: 409, message: `La Dirección de Área "${direccionArea}" ya envió la licitación anual ${anio}. No se puede enviar nuevamente.` };
      }
    }

    const existing = await client.query(
      `SELECT id, estado FROM planilla_pedido_anual WHERE director_area_id = $1 AND anio = $2 ORDER BY created_at DESC, id DESC`,
      [directorUserId, anio]
    );

    const alreadySent = existing.rows.some((row) => ["enviada", "aceptada", "adjudicada", "cerrada"].includes(String(row.estado || "").toLowerCase()));
    if (alreadySent) {
      await client.query("ROLLBACK");
      throw { status: 409, message: `La Dirección de Área ya envió la licitación anual ${anio}. No se puede enviar nuevamente.` };
    }

    const borradorExistente = existing.rows.find((row) => ["borrador", "devuelta"].includes(String(row.estado || "").toLowerCase()));
    if (borradorExistente) {
      await client.query(
        `UPDATE planilla_pedido_anual SET estado = 'enviada', enviada_at = NOW(), direccion_area = COALESCE(direccion_area, $2) WHERE id = $1`,
        [borradorExistente.id, direccionArea]
      );
    } else {
      await client.query(
        `INSERT INTO planilla_pedido_anual (director_area_id, anio, estado, enviada_at, direccion_area) VALUES ($1, $2, 'enviada', NOW(), $3) RETURNING id`,
        [directorUserId, anio, direccionArea]
      );
    }

    await client.query("COMMIT");
    return { ok: true, message: "Envío realizado con éxito", anio };
  } catch (err) {
    await client.query("ROLLBACK");
    if (!err.status) {
      console.error(err);
      throw { status: 400, message: err.message };
    }
    throw err;
  } finally {
    client.release();
  }
}

async function getFinalItems(anio) {
  const query = `
    SELECT p.id_pedido, i.nombre AS institucion, u.nivel_educativo AS nivel, pr.id_producto AS producto_id, pr.nombre AS producto, COALESCE(pr.unidad_medida, 'unidad') AS unidad_medida, SUM(dp.cantidad_solicitada)::numeric AS cantidad_solicitada, ppa.estado AS estado, ppa.enviada_at AS fecha
    FROM pedido p JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido JOIN producto pr ON pr.id_producto = dp.id_producto JOIN institucion i ON i.id_institucion = p.id_institucion JOIN supervisor_escuela_asignacion sea ON sea.institucion_id = i.id_institucion JOIN usuario u ON u.id_usuario = sea.director_area_id
    JOIN LATERAL (SELECT ppa.estado, ppa.enviada_at FROM planilla_pedido_anual ppa WHERE ppa.director_area_id = u.id_usuario AND ppa.anio = $1 AND ppa.estado IN ('enviada', 'aceptada') ORDER BY ppa.created_at DESC, ppa.id DESC LIMIT 1) ppa ON TRUE
    WHERE ppa.estado IN ('enviada', 'aceptada') AND COALESCE(p.tipo, 'anual') = 'anual' AND p.estado = 'aprobado' AND p.aprobado_director_area IS TRUE AND EXTRACT(YEAR FROM p.fecha_creacion) = $1
    GROUP BY p.id_pedido, i.nombre, u.nivel_educativo, pr.id_producto, pr.nombre, pr.unidad_medida, ppa.estado, ppa.enviada_at ORDER BY i.nombre, pr.nombre
  `;
  const items = await all(query, [anio]);
  return { items };
}

module.exports = {
  getConsolidado,
  getConsolidadoRealTime,
  getEstadoDirectores,
  getEnviadaStatus,
  getEscuelasPendientes,
  enviarLicitacionFinal,
  getFinalItems
};
