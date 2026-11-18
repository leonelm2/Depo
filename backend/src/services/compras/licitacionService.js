const { all, get, run, pool } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { getConsolidado } = require("./consolidadoService");

async function getLicitacionesByAnio(anio, tipo = null) {
  try {
    const hasTipo = await columnExists("licitacion_publicada", "tipo");
    const params = [anio];
    const where = [`lp.anio = $1`];

    if (tipo && hasTipo) {
      params.push(tipo);
      where.push(`COALESCE(lp.tipo, 'anual') = $${params.length}`);
    } else if (tipo) {
      if (tipo !== "anual") return [];
    }

    const selectTipo = hasTipo ? "COALESCE(lp.tipo, 'anual') AS tipo" : "'anual' AS tipo";

    return await all(
      `SELECT lp.id, lp.anio, lp.fecha_publicacion, lp.estado, ${selectTipo}, lp.titulo, lp.motivo, lp.items, lp.usuario_id, u.nombre, u.apellido
       FROM licitacion_publicada lp LEFT JOIN usuario u ON u.id_usuario = lp.usuario_id WHERE ${where.join(" AND ")} ORDER BY lp.fecha_publicacion DESC, lp.id DESC`,
      params
    );
  } catch (err) {
    console.error("Error in getLicitacionesByAnio:", err);
    return [];
  }
}

async function buildLicitacionHistoryRows({ anio = null } = {}) {
  const params = [];
  const where = [];
  if (anio) {
    params.push(anio);
    where.push(`lp.anio = $${params.length}`);
  }
  const rows = await all(
    `SELECT lp.id, lp.anio, lp.fecha_publicacion, lp.estado, COALESCE(lp.tipo, 'anual') AS tipo, lp.titulo, lp.motivo, lp.items, lp.usuario_id, u.nombre AS creador_nombre, u.apellido AS creador_apellido, COUNT(DISTINCT ch.id) AS adjudicaciones_registradas, COALESCE(SUM(ch.precio_compra_real * COALESCE((item_qty.item->>'cantidad_a_licitar')::numeric, (item_qty.item->>'cantidad_solicitada')::numeric, 0)), 0)::numeric AS monto_estimado, COALESCE(rec.total_recibido, 0)::numeric AS total_recibido, MAX(ch.updated_at) AS adjudicada_at, rec.ultima_recepcion
     FROM licitacion_publicada lp LEFT JOIN usuario u ON u.id_usuario = lp.usuario_id LEFT JOIN compra_precio_historico ch ON ch.licitacion_id = lp.id LEFT JOIN LATERAL (SELECT item FROM jsonb_array_elements(COALESCE(lp.items, '[]'::jsonb)) AS item WHERE (item->>'producto_id')::int = ch.id_producto LIMIT 1) item_qty ON TRUE LEFT JOIN LATERAL (SELECT COALESCE(SUM(rl.cantidad_recibida), 0)::numeric AS total_recibido, MAX(rl.created_at) AS ultima_recepcion FROM recepcion_licitacion rl WHERE rl.licitacion_id = lp.id) rec ON TRUE ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     GROUP BY lp.id, lp.anio, lp.fecha_publicacion, lp.estado, COALESCE(lp.tipo, 'anual'), lp.titulo, lp.motivo, lp.items, lp.usuario_id, u.nombre, u.apellido, rec.total_recibido, rec.ultima_recepcion ORDER BY lp.anio DESC, lp.fecha_publicacion DESC, lp.id DESC`,
    params
  );
  const licitaciones = [];
  for (const row of rows) {
    const detalleRows = await all(`SELECT ch.id_producto AS producto_id, p.nombre AS producto, COALESCE(p.unidad_medida, 'unidad') AS unidad_medida, ch.id_proveedor AS proveedor_id, prov.nombre AS proveedor_nombre, ch.precio_compra_real, ch.updated_at, COALESCE((SELECT SUM(rl.cantidad_recibida) FROM recepcion_licitacion rl WHERE rl.licitacion_id = ch.licitacion_id AND rl.producto_id = ch.id_producto), 0)::numeric AS cantidad_recibida FROM compra_precio_historico ch JOIN producto p ON p.id_producto = ch.id_producto LEFT JOIN proveedor prov ON prov.id_proveedor = ch.id_proveedor WHERE ch.licitacion_id = $1 ORDER BY p.nombre ASC`, [row.id]);
    const snapshotItems = typeof row.items === "string" ? JSON.parse(row.items) : (row.items || []);
    const quantityByProducto = new Map(snapshotItems.map((item) => [Number(item.producto_id), Number(item.cantidad_a_licitar || item.cantidad_solicitada || 0)]));
    const detalle = detalleRows.map((detail) => ({
      producto_id: Number(detail.producto_id),
      producto: detail.producto,
      unidad_medida: detail.unidad_medida,
      cantidad_adjudicada: quantityByProducto.get(Number(detail.producto_id)) || 0,
      cantidad_recibida: Number(detail.cantidad_recibida || 0),
      proveedor_id: detail.proveedor_id ? Number(detail.proveedor_id) : null,
      proveedor_nombre: detail.proveedor_nombre || null,
      precio_compra_real: Number(detail.precio_compra_real || 0),
      subtotal_estimado: (quantityByProducto.get(Number(detail.producto_id)) || 0) * Number(detail.precio_compra_real || 0),
      adjudicado_at: detail.updated_at || null
    }));
    licitaciones.push({
      id: Number(row.id),
      anio: Number(row.anio),
      fecha_publicacion: row.fecha_publicacion,
      estado: row.estado,
      tipo: row.tipo || "anual",
      titulo: row.titulo || null,
      motivo: row.motivo || null,
      usuario_id: row.usuario_id ? Number(row.usuario_id) : null,
      creador_nombre: row.creador_nombre || null,
      creador_apellido: row.creador_apellido || null,
      creador: `${row.creador_nombre || ""} ${row.creador_apellido || ""}`.trim() || null,
      total_items_snapshot: Array.isArray(snapshotItems) ? snapshotItems.length : 0,
      adjudicaciones_registradas: Number(row.adjudicaciones_registradas || 0),
      monto_estimado: Number(row.monto_estimado || 0),
      total_recibido: Number(row.total_recibido || 0),
      adjudicada_at: row.adjudicada_at || null,
      ultima_recepcion: row.ultima_recepcion || null,
      detalle
    });
  }
  return licitaciones;
}

async function getSelectedLicitacion({ anio, licitacionId, tipo = null }) {
  const licitacionIdNum = Number(licitacionId || 0);
  if (licitacionIdNum > 0) {
    return get(`SELECT lp.id, lp.anio, lp.fecha_publicacion, lp.estado, COALESCE(lp.tipo, 'anual') AS tipo, lp.titulo, lp.motivo, lp.items, lp.usuario_id, u.nombre, u.apellido FROM licitacion_publicada lp LEFT JOIN usuario u ON u.id_usuario = lp.usuario_id WHERE lp.id = $1`, [licitacionIdNum]);
  }
  const licitaciones = await getLicitacionesByAnio(anio, tipo);
  return licitaciones[0] || null;
}

async function publicarLicitacion(user, body) {
  const client = await pool.connect();
  try {
    const { anio, items, titulo, motivo } = body;
    const tipo = String(body?.tipo || "anual").trim().toLowerCase() === "refuerzo" ? "refuerzo" : "anual";
    if (!anio || !items || !items.length) {
      throw { status: 400, message: "Datos insuficientes para publicar" };
    }
    const motivoSanitizado = String(motivo || titulo || `Licitación Anual ${anio}`).trim();
    const tituloSanitizado = String(titulo || motivoSanitizado).trim();
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO licitacion_publicada (anio, usuario_id, items, titulo, motivo, estado, tipo) VALUES ($1, $2, $3, $4, $5, 'publicada', $6) RETURNING id, anio, fecha_publicacion, estado, tipo, titulo, motivo`,
      [anio, user.sub, JSON.stringify(items), tituloSanitizado || null, motivoSanitizado || null, tipo]
    );
    await client.query("COMMIT");
    return { ok: true, message: "Licitación publicada con éxito", licitacion: inserted.rows[0] };
  } catch (err) {
    await client.query("ROLLBACK");
    if (!err.status) throw { status: 500, message: "No se pudo publicar la licitación" };
    throw err;
  } finally {
    client.release();
  }
}

async function reabrirLicitacion(id) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lp = await client.query("SELECT estado FROM licitacion_publicada WHERE id = $1", [id]);
    if (lp.rowCount === 0) throw { status: 400, message: "La licitación seleccionada no existe." };
    if (["en_deposito", "completada"].includes(lp.rows[0].estado)) throw { status: 400, message: "No se puede reabrir una licitación que ya fue adjudicada o enviada a depósito." };
    await client.query("DELETE FROM licitacion_publicada WHERE id = $1", [id]);
    await client.query("COMMIT");
    return { ok: true, message: "Licitación reabierta con éxito" };
  } catch (err) {
    await client.query("ROLLBACK");
    if (!err.status) throw { status: 500, message: err.message || "No se pudo reabrir la licitación" };
    throw err;
  } finally {
    client.release();
  }
}

async function getPublicadaStatus(query) {
  const anio = Number(query.anio || new Date().getFullYear());
  const tipo = query.tipo ? String(query.tipo).trim().toLowerCase() : null;
  const licitaciones = await getLicitacionesByAnio(anio, tipo);
  const row = licitaciones[0] || null;
  return { publicada: licitaciones.length > 0, data: row, licitaciones };
}

async function getRefuerzosPendientesLicitacion(anio) {
  const rows = await all(
    `SELECT dp.id_producto AS producto_id, pr.nombre AS producto, COALESCE(pr.unidad_medida, 'unidad') AS unidad_medida, SUM(dp.cantidad_solicitada)::numeric AS cantidad_total, COALESCE((SELECT SUM(sd.cantidad) FROM stock_deposito sd WHERE sd.id_producto = dp.id_producto), 0)::numeric AS stock_actual, MIN(dp.stock_disponible_relevado)::numeric AS stock_relevado_al_crear, COUNT(DISTINCT p.id_pedido) AS pedidos_origen, COUNT(DISTINCT p.id_institucion) AS escuelas_origen, STRING_AGG(DISTINCT i.nombre, ', ' ORDER BY i.nombre) AS instituciones FROM pedido p JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido JOIN producto pr ON pr.id_producto = dp.id_producto JOIN institucion i ON i.id_institucion = p.id_institucion WHERE COALESCE(p.tipo, 'anual') = 'refuerzo' AND p.estado = 'aprobado' AND COALESCE(p.requiere_licitacion, FALSE) = TRUE AND COALESCE(dp.requiere_licitacion, FALSE) = TRUE AND EXTRACT(YEAR FROM p.fecha_creacion) = $1 GROUP BY dp.id_producto, pr.nombre, pr.unidad_medida ORDER BY pr.nombre ASC`,
    [anio]
  );
  return {
    anio,
    items: rows.map((row) => ({
      ...row,
      producto_id: Number(row.producto_id),
      cantidad_total: Number(row.cantidad_total || 0),
      stock_actual: Number(row.stock_actual || 0),
      stock_relevado_al_crear: row.stock_relevado_al_crear !== null ? Number(row.stock_relevado_al_crear) : null,
      pedidos_origen: Number(row.pedidos_origen || 0),
      escuelas_origen: Number(row.escuelas_origen || 0),
      cantidad_a_licitar: Number(row.cantidad_total || 0)
    }))
  };
}

async function getAdjudicacion(query) {
  const anio = Number(query.anio || new Date().getFullYear());
  const licitacionId = Number(query.licitacion_id || 0);
  const tipo = query.tipo ? String(query.tipo).trim().toLowerCase() : null;
  const publicada = await getSelectedLicitacion({ anio, licitacionId, tipo });

  let items = [];
  if (publicada && publicada.items) {
    const rawItems = typeof publicada.items === "string" ? JSON.parse(publicada.items) : publicada.items;
    const consolidadoMap = {};
    rawItems.forEach((item) => {
      const key = item.producto.trim().toLowerCase();
      if (!consolidadoMap[key]) {
        consolidadoMap[key] = { producto_id: item.producto_id, producto: item.producto, unidad_medida: item.unidad_medida, cantidad_total: 0 };
      }
      consolidadoMap[key].cantidad_total += Number(item.cantidad_a_licitar || item.cantidad_solicitada || 0);
    });
    items = Object.values(consolidadoMap);
  } else {
    items = await getConsolidado({ anio });
  }

  const proveedores = await all(`SELECT id_proveedor AS id, nombre, cuit, contacto, telefono, email, categoria FROM proveedor WHERE COALESCE(activo, TRUE) = TRUE ORDER BY nombre ASC`);

  for (const item of items) {
    let hist = null;
    if (publicada?.id) {
      hist = await get(`SELECT precio_compra_real, id_proveedor FROM compra_precio_historico WHERE licitacion_id = $1 AND id_producto = $2`, [publicada.id, item.producto_id]);
    }
    if (!hist) {
      hist = await get(`SELECT precio_compra_real, id_proveedor FROM compra_precio_historico WHERE anio = $1 AND id_producto = $2 ORDER BY updated_at DESC, id DESC LIMIT 1`, [anio, item.producto_id]);
    }
    if (hist) {
      item.precio_actual = hist.precio_compra_real;
      item.proveedor_actual_id = hist.id_proveedor;
    }
    const ref = await get(`SELECT precio_compra_real, anio FROM compra_precio_historico WHERE id_producto = $1 AND anio < $2 ORDER BY anio DESC LIMIT 1`, [item.producto_id, anio]);
    if (ref) {
      item.precio_anterior = ref.precio_compra_real;
      item.anio_referencia = ref.anio;
    }
  }

  return { anio, items, proveedores, licitacion: publicada || null };
}

async function adjudicar(body) {
  const client = await pool.connect();
  try {
    const anio = Number(body?.anio || new Date().getFullYear());
    const licitacionId = Number(body?.licitacion_id || 0);
    const items = Array.isArray(body?.items) ? body.items : [];
    if (!items.length) throw { status: 400, message: "No hay productos para adjudicar" };
    const publicada = await getSelectedLicitacion({ anio, licitacionId });
    if (!publicada?.id) throw { status: 400, message: "Debes seleccionar una licitación válida para adjudicar." };

    let productoPermitidos;
    if (publicada && publicada.items) {
      const rawItems = typeof publicada.items === "string" ? JSON.parse(publicada.items) : publicada.items;
      productoPermitidos = new Set(rawItems.map((item) => Number(item.producto_id)));
    } else {
      const consolidado = await getConsolidado({ anio });
      productoPermitidos = new Set(consolidado.map((item) => Number(item.producto_id)));
    }

    await client.query("BEGIN");
    for (const item of items) {
      const productoId = Number(item?.producto_id);
      const proveedorId = Number(item?.proveedor_id);
      const precio = Number(item?.precio_compra_real);
      if (!productoPermitidos.has(productoId)) throw { status: 400, message: "Uno de los productos no forma parte del listado consolidado." };
      if (!Number.isInteger(proveedorId) || proveedorId <= 0) throw { status: 400, message: "Cada producto debe tener un proveedor ganador válido." };
      if (!Number.isFinite(precio) || precio <= 0) throw { status: 400, message: "Cada producto debe tener un precio de compra real mayor a cero." };

      const proveedor = await client.query(`SELECT id_proveedor FROM proveedor WHERE id_proveedor = $1 AND COALESCE(activo, TRUE) = TRUE`, [proveedorId]);
      if (proveedor.rowCount === 0) throw { status: 400, message: "Uno de los proveedores seleccionados no existe o está inactivo." };

      const prodResult = await client.query("SELECT nombre FROM producto WHERE id_producto = $1", [productoId]);
      if (prodResult.rowCount === 0) throw { status: 400, message: `Producto con ID ${productoId} no encontrado.` };
      const prodNombre = prodResult.rows[0].nombre;

      const allProds = await client.query("SELECT id_producto FROM producto WHERE LOWER(TRIM(nombre)) = LOWER(TRIM($1))", [prodNombre]);
      for (const p of allProds.rows) {
        await client.query(`INSERT INTO compra_precio_historico (anio, licitacion_id, id_producto, id_proveedor, precio_compra_real, updated_at) VALUES ($1, $2, $3, $4, $5, NOW()) ON CONFLICT (licitacion_id, id_producto) DO UPDATE SET id_proveedor = EXCLUDED.id_proveedor, precio_compra_real = EXCLUDED.precio_compra_real, updated_at = NOW()`, [anio, publicada.id, p.id_producto, proveedorId, precio]);
      }
    }
    await client.query(`UPDATE licitacion_publicada SET estado = 'adjudicada' WHERE id = $1`, [publicada.id]);
    await client.query("COMMIT");
    return { ok: true, anio, licitacion_id: publicada.id };
  } catch (err) {
    await client.query("ROLLBACK");
    if (!err.status) throw { status: 400, message: err.message || "No se pudo guardar la adjudicación" };
    throw err;
  } finally {
    client.release();
  }
}

async function enviarADeposito(id) {
  await run(`UPDATE licitacion_publicada SET estado = 'en_deposito' WHERE id = $1`, [id]);
  return { ok: true };
}

module.exports = {
  getLicitacionesByAnio,
  buildLicitacionHistoryRows,
  getSelectedLicitacion,
  publicarLicitacion,
  reabrirLicitacion,
  getPublicadaStatus,
  getRefuerzosPendientesLicitacion,
  getAdjudicacion,
  adjudicar,
  enviarADeposito
};
