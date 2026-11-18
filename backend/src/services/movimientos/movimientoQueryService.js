const { all, get, pool } = require("../../db.pg");

const TIPOS_MOVIMIENTO = ["ingreso", "egreso", "ajuste", "devolucion"];

async function listarMovimientos(queryParams) {
  const { producto_id, id_deposito, tipo, proveedor, limit = 50, offset = 0 } = queryParams;

  let query = `
    SELECT 
      m.id_movimiento as id,
      m.id_producto,
      p.nombre as producto_nombre,
      m.tipo,
      m.cantidad,
      m.estado_producto,
      m.cargo_retira,
      i.nombre as institucion_nombre,
      COALESCE(pr.nombre, pr_lic.proveedor_nombre) as proveedor_nombre,
      m.motivo,
      u.nombre as usuario_nombre,
      u.email as usuario_email,
      m.fecha_movimiento as created_at,
      m.fecha_pedido,
      m.fecha_salida_camion,
      m.id_deposito,
      d.nombre as deposito_nombre,
      m.estado_egreso
    FROM movimiento_stock m
    LEFT JOIN producto p ON m.id_producto = p.id_producto
    LEFT JOIN usuario u ON m.id_usuario = u.id_usuario
    LEFT JOIN institucion i ON m.id_institucion = i.id_institucion
    LEFT JOIN proveedor pr ON m.id_proveedor = pr.id_proveedor
    LEFT JOIN LATERAL (
      SELECT cph.id_proveedor, prov.nombre AS proveedor_nombre
      FROM compra_precio_historico cph
      JOIN proveedor prov ON prov.id_proveedor = cph.id_proveedor
      WHERE cph.id_producto = m.id_producto
      ORDER BY 
        (CASE 
          WHEN cph.anio = (
            CASE
              WHEN substring(m.motivo from 'REMITO-([0-9]{4})-') IS NOT NULL
                THEN CAST(substring(m.motivo from 'REMITO-([0-9]{4})-') AS INT)
              WHEN substring(m.motivo from 'Licitación #([0-9]+)') IS NOT NULL
                THEN (
                  SELECT lp.anio
                  FROM licitacion_publicada lp
                  WHERE lp.id = CAST(substring(m.motivo from 'Licitación #([0-9]+)') AS INT)
                  LIMIT 1
                )
              ELSE NULL
            END
          ) THEN 1 
          ELSE 0 
        END) DESC,
        cph.updated_at DESC NULLS LAST, 
        cph.id_proveedor
      LIMIT 1
    ) pr_lic ON m.id_proveedor IS NULL
    LEFT JOIN deposito d ON m.id_deposito = d.id_deposito
    WHERE 1 = 1
  `;
  const params = [];
  let paramIndex = 1;

  if (producto_id) {
    query += ` AND m.id_producto = $${paramIndex++}`;
    params.push(producto_id);
  }

  if (tipo && TIPOS_MOVIMIENTO.includes(tipo)) {
    query += ` AND m.tipo = $${paramIndex++}`;
    params.push(tipo);
  }

  if (id_deposito) {
    query += ` AND m.id_deposito = $${paramIndex++}`;
    params.push(id_deposito);
  }

  if (proveedor) {
    const proveedorStr = String(proveedor).trim();
    if (proveedorStr) {
      if (/^\d+$/.test(proveedorStr)) {
        query += ` AND COALESCE(m.id_proveedor, pr_lic.id_proveedor) = $${paramIndex++}`;
        params.push(parseInt(proveedorStr, 10));
      } else {
        query += ` AND COALESCE(pr.nombre, pr_lic.proveedor_nombre) ILIKE $${paramIndex++}`;
        params.push(`%${proveedorStr}%`);
      }
    }
  }

  query += ` ORDER BY m.fecha_movimiento DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
  params.push(parseInt(limit, 10), parseInt(offset, 10));

  return await all(query, params);
}

async function obtenerMovimiento(id) {
  return await get(`
    SELECT 
      m.id_movimiento as id,
      m.id_producto,
      p.nombre as producto_nombre,
      m.tipo,
      m.cantidad,
      m.estado_producto,
      m.cargo_retira,
      i.nombre as institucion_nombre,
      COALESCE(pr.nombre, pr_lic.proveedor_nombre) as proveedor_nombre,
      m.motivo,
      u.nombre as usuario_nombre,
      m.fecha_movimiento as created_at,
      m.fecha_pedido,
      m.fecha_salida_camion,
      m.estado_egreso
    FROM movimiento_stock m
    LEFT JOIN producto p ON m.id_producto = p.id_producto
    LEFT JOIN usuario u ON m.id_usuario = u.id_usuario
    LEFT JOIN institucion i ON m.id_institucion = i.id_institucion
    LEFT JOIN proveedor pr ON m.id_proveedor = pr.id_proveedor
    LEFT JOIN LATERAL (
      SELECT cph.id_proveedor, prov.nombre AS proveedor_nombre
      FROM compra_precio_historico cph
      JOIN proveedor prov ON prov.id_proveedor = cph.id_proveedor
      WHERE cph.id_producto = m.id_producto
      ORDER BY 
        (CASE 
          WHEN cph.anio = (
            CASE
              WHEN substring(m.motivo from 'REMITO-([0-9]{4})-') IS NOT NULL
                THEN CAST(substring(m.motivo from 'REMITO-([0-9]{4})-') AS INT)
              WHEN substring(m.motivo from 'Licitación #([0-9]+)') IS NOT NULL
                THEN (
                  SELECT lp.anio
                  FROM licitacion_publicada lp
                  WHERE lp.id = CAST(substring(m.motivo from 'Licitación #([0-9]+)') AS INT)
                  LIMIT 1
                )
              ELSE NULL
            END
          ) THEN 1 
          ELSE 0 
        END) DESC,
        cph.updated_at DESC NULLS LAST, 
        cph.id_proveedor
      LIMIT 1
    ) pr_lic ON m.id_proveedor IS NULL
    WHERE m.id_movimiento = ?
  `, [id]);
}

async function resolveDefaultDepositoId(client = pool) {
  try {
    const res = await client.query(
      `SELECT id_deposito FROM deposito 
       ORDER BY (CASE WHEN (tipo = 'central' OR tipo_deposito = 'central' OR nombre ILIKE '%central%') THEN 0 ELSE 1 END), id_deposito ASC 
       LIMIT 1`
    );
    return res.rows[0]?.id_deposito || 1;
  } catch {
    return 1;
  }
}

async function obtenerStatsResumen() {
  return await get(`
    SELECT 
      SUM(CASE WHEN tipo = 'ingreso' THEN cantidad ELSE 0 END) as total_ingresos,
      SUM(CASE WHEN tipo = 'egreso' THEN cantidad ELSE 0 END) as total_egresos,
      SUM(CASE WHEN tipo = 'ajuste' THEN cantidad ELSE 0 END) as total_ajustes,
      SUM(CASE WHEN tipo = 'devolucion' THEN cantidad ELSE 0 END) as total_devoluciones
    FROM movimiento_stock
  `);
}

module.exports = {
  TIPOS_MOVIMIENTO,
  listarMovimientos,
  obtenerMovimiento,
  resolveDefaultDepositoId,
  obtenerStatsResumen
};
