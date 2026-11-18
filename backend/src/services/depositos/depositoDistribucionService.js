const { all, get, pool } = require("../../db.pg");
const { tableExists } = require("../../utils/schemaCache");
const { getInstitucionNivelExpr, getDepartamentoSql, ensureDepositosSchema } = require("./depositoHelpers");

async function getPendientesDistribucion(anio) {
  return await all(`
    SELECT 
      i.id_institucion as id, i.nombre, i.cue,
      COUNT(DISTINCT pad.id_producto) as total_productos,
      (
        SELECT COUNT(*) 
        FROM planilla_pedido_anual_detalle d
        LEFT JOIN (
          SELECT id_institucion, id_producto, SUM(cantidad_entregada) as entregado
          FROM entrega_anual
          WHERE anio = $1
          GROUP BY id_institucion, id_producto
        ) e ON e.id_institucion = d.id_institucion AND e.id_producto = d.id_producto
        WHERE d.id_institucion = i.id_institucion 
          AND d.planilla_id IN (SELECT id FROM planilla_pedido_anual WHERE anio = $1 AND estado = 'adjudicada')
          AND (e.entregado IS NULL OR e.entregado < d.cantidad)
      ) as productos_pendientes
    FROM institucion i
    JOIN planilla_pedido_anual_detalle pad ON pad.id_institucion = i.id_institucion
    JOIN planilla_pedido_anual pa ON pa.id = pad.planilla_id
    WHERE pa.anio = $1 AND pa.estado = 'adjudicada'
    GROUP BY i.id_institucion, i.nombre, i.cue
    HAVING (
        SELECT COUNT(*) 
        FROM planilla_pedido_anual_detalle d
        LEFT JOIN (
          SELECT id_institucion, id_producto, SUM(cantidad_entregada) as entregado
          FROM entrega_anual
          WHERE anio = $1
          GROUP BY id_institucion, id_producto
        ) e ON e.id_institucion = d.id_institucion AND e.id_producto = d.id_producto
        WHERE d.id_institucion = i.id_institucion 
          AND d.planilla_id IN (SELECT id FROM planilla_pedido_anual WHERE anio = $1 AND estado = 'adjudicada')
          AND (e.entregado IS NULL OR e.entregado < d.cantidad)
    ) > 0
    ORDER BY i.nombre ASC
  `, [anio]);
}

async function getDetalleDistribucionEscuela(id, anio) {
  return await all(`
    SELECT 
      p.id_producto as id, p.nombre as producto, p.unidad_medida,
      pad.cantidad as cantidad_adjudicada,
      COALESCE(e.entregado, 0) as cantidad_entregada
    FROM planilla_pedido_anual_detalle pad
    JOIN producto p ON p.id_producto = pad.id_producto
    JOIN planilla_pedido_anual pa ON pa.id = pad.planilla_id
    LEFT JOIN (
      SELECT id_institucion, id_producto, SUM(cantidad_entregada) as entregado
      FROM entrega_anual
      WHERE anio = $1
      GROUP BY id_institucion, id_producto
    ) e ON e.id_institucion = pad.id_institucion AND e.id_producto = pad.id_producto
    WHERE pad.id_institucion = $2 AND pa.anio = $1 AND pa.estado = 'adjudicada'
  `, [anio, id]);
}

async function registrarSalidaDistribucion({ id_institucion, anio, entregas, id_deposito, observaciones, user }) {
  if (!id_institucion || !entregas || !id_deposito) {
    throw { status: 400, message: "Faltan datos obligatorios" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const ent of entregas) {
      const { id_producto, cantidad } = ent;
      if (!cantidad || cantidad <= 0) continue;

      const stockRes = await client.query(
        "SELECT cantidad FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2 FOR UPDATE",
        [id_deposito, id_producto]
      );
      const stockDisp = stockRes.rows[0]?.cantidad || 0;
      if (stockDisp < cantidad) {
        throw new Error(`Stock insuficiente para producto ${id_producto}. Disponible: ${stockDisp}`);
      }

      await client.query(
        `INSERT INTO entrega_anual (id_institucion, anio, id_producto, cantidad_entregada, id_deposito, id_usuario, observaciones)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [id_institucion, anio, id_producto, cantidad, id_deposito, user.sub, observaciones]
      );

      await client.query(
        `UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3`,
        [cantidad, id_deposito, id_producto]
      );

      await client.query(
        "UPDATE producto SET stock_actual = stock_actual - $1 WHERE id_producto = $2",
        [cantidad, id_producto]
      );

      await client.query(
        `INSERT INTO movimiento_stock (id_producto, cantidad, tipo, motivo, id_usuario, id_deposito, id_institucion)
         VALUES ($1, $2, 'egreso', $3, $4, $5, $6)`,
        [id_producto, cantidad, `Distribución Anual ${anio}`, user.sub, id_deposito, id_institucion]
      );
    }

    await client.query("COMMIT");
    return { ok: true, message: "Distribución registrada con éxito" };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getDistribucionZonasPendientes(anio) {
  await ensureDepositosSchema();
  const hasZonas = (await tableExists("zona")) && (await tableExists("zona_institucion"));
  if (!hasZonas) {
    throw { status: 400, message: "No existe configuración de zonas para distribución" };
  }

  return await all(
    `WITH pendientes_por_escuela AS (
       SELECT
         pad.id_institucion,
         COUNT(*) FILTER (WHERE GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0) > 0) AS productos_pendientes,
         SUM(GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0)) AS cantidad_pendiente_total
       FROM planilla_pedido_anual_detalle pad
       JOIN planilla_pedido_anual pa ON pa.id = pad.planilla_id
       LEFT JOIN (
         SELECT id_institucion, id_producto, SUM(cantidad_entregada) AS entregado
         FROM entrega_anual
         WHERE anio = $1
         GROUP BY id_institucion, id_producto
       ) e ON e.id_institucion = pad.id_institucion AND e.id_producto = pad.id_producto
       WHERE pa.anio = $1
         AND pa.estado = 'adjudicada'
       GROUP BY pad.id_institucion
     )
     SELECT
       z.id AS zona_id,
       z.name AS zona_nombre,
       COUNT(*) FILTER (WHERE COALESCE(ppe.productos_pendientes, 0) > 0) AS escuelas_pendientes,
       COALESCE(SUM(COALESCE(ppe.productos_pendientes, 0)), 0) AS productos_pendientes,
       COALESCE(SUM(COALESCE(ppe.cantidad_pendiente_total, 0)), 0) AS cantidad_pendiente_total
     FROM zona z
     JOIN zona_institucion zi ON zi.zona_id = z.id
     LEFT JOIN pendientes_por_escuela ppe ON ppe.id_institucion = zi.institucion_id
     WHERE z.activo = TRUE
     GROUP BY z.id, z.name
     HAVING COALESCE(SUM(COALESCE(ppe.productos_pendientes, 0)), 0) > 0
     ORDER BY z.name ASC`,
    [anio]
  );
}

async function getDistribucionZonaDetalle(zonaId, anio) {
  await ensureDepositosSchema();
  if (!zonaId) throw { status: 400, message: "Zona inválida" };

  const hasZonas = (await tableExists("zona")) && (await tableExists("zona_institucion"));
  if (!hasZonas) {
    throw { status: 400, message: "No existe configuración de zonas para distribución" };
  }

  const zona = await get(`SELECT id, name AS nombre FROM zona WHERE id = $1`, [zonaId]);
  if (!zona) throw { status: 404, message: "Zona no encontrada" };

  const nivelExpr = await getInstitucionNivelExpr("i");
  const departamentoSql = await getDepartamentoSql("i");

  const escuelas = await all(
    `WITH pendientes_por_escuela AS (
       SELECT
         pad.id_institucion,
         COUNT(*) FILTER (WHERE GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0) > 0) AS productos_pendientes,
         SUM(GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0)) AS cantidad_pendiente_total
       FROM planilla_pedido_anual_detalle pad
       JOIN planilla_pedido_anual pa ON pa.id = pad.planilla_id
       LEFT JOIN (
         SELECT id_institucion, id_producto, SUM(cantidad_entregada) AS entregado
         FROM entrega_anual
         WHERE anio = $1
         GROUP BY id_institucion, id_producto
       ) e ON e.id_institucion = pad.id_institucion AND e.id_producto = pad.id_producto
       WHERE pa.anio = $1
         AND pa.estado = 'adjudicada'
       GROUP BY pad.id_institucion
     )
     SELECT
       i.id_institucion AS id,
       i.nombre,
       i.cue,
       ${nivelExpr} AS nivel,
       ${departamentoSql.expression} AS ubicacion,
       COALESCE(ppe.productos_pendientes, 0) AS productos_pendientes,
       COALESCE(ppe.cantidad_pendiente_total, 0) AS cantidad_pendiente_total
     FROM zona_institucion zi
     JOIN institucion i ON i.id_institucion = zi.institucion_id
     ${departamentoSql.joins}
     LEFT JOIN pendientes_por_escuela ppe ON ppe.id_institucion = i.id_institucion
     WHERE zi.zona_id = $2
       AND i.activo = TRUE
       AND COALESCE(ppe.productos_pendientes, 0) > 0
     ORDER BY i.nombre ASC`,
    [anio, zonaId]
  );

  const escuelaIds = escuelas.map((e) => Number(e.id)).filter((id) => Number.isInteger(id) && id > 0);
  const itemsPorEscuela = new Map();
  if (escuelaIds.length > 0) {
    const items = await all(
      `SELECT
         pad.id_institucion,
         p.id_producto AS id,
         p.nombre AS producto,
         p.unidad_medida,
         pad.cantidad AS cantidad_adjudicada,
         COALESCE(e.entregado, 0) AS cantidad_entregada,
         GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0) AS cantidad_pendiente
       FROM planilla_pedido_anual_detalle pad
       JOIN planilla_pedido_anual pa ON pa.id = pad.planilla_id
       JOIN producto p ON p.id_producto = pad.id_producto
       LEFT JOIN (
         SELECT id_institucion, id_producto, SUM(cantidad_entregada) AS entregado
         FROM entrega_anual
         WHERE anio = $1
         GROUP BY id_institucion, id_producto
       ) e ON e.id_institucion = pad.id_institucion AND e.id_producto = pad.id_producto
       WHERE pa.anio = $1
         AND pa.estado = 'adjudicada'
         AND pad.id_institucion = ANY($2::int[])
         AND GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0) > 0
       ORDER BY pad.id_institucion, p.nombre`,
      [anio, escuelaIds]
    );

    for (const item of items) {
      const key = Number(item.id_institucion);
      if (!itemsPorEscuela.has(key)) itemsPorEscuela.set(key, []);
      itemsPorEscuela.get(key).push(item);
    }
  }

  const escuelasConItems = escuelas.map((escuela) => ({
    ...escuela,
    items: itemsPorEscuela.get(Number(escuela.id)) || [],
  }));

  return { zona, anio, escuelas: escuelasConItems };
}

module.exports = {
  getPendientesDistribucion,
  getDetalleDistribucionEscuela,
  registrarSalidaDistribucion,
  getDistribucionZonasPendientes,
  getDistribucionZonaDetalle
};
