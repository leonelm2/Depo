const { all, get, run, pool } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { ensureDepositosSchema } = require("./depositoHelpers");

async function getRecepcionesLicitacion() {
  await ensureDepositosSchema();
  const hasMotivo = await columnExists("licitacion_publicada", "motivo");
  const motivoExpr = hasMotivo ? "COALESCE(lp.motivo, 'Licitación Anual ' || lp.anio::text)" : "'Licitación Anual ' || lp.anio::text";
  const tituloDisplayExpr = hasMotivo ? "COALESCE(NULLIF(BTRIM(lp.motivo), ''), 'Licitación Anual ' || lp.anio::text)" : "'Licitación Anual ' || lp.anio::text";

  return await all(
    `SELECT lp.id,
            lp.anio,
            lp.fecha_publicacion,
            lp.estado,
            ${motivoExpr} AS motivo,
            ${tituloDisplayExpr} AS titulo_display,
            COALESCE(prov_data.proveedores, 'Sin proveedor asignado') AS proveedores
     FROM licitacion_publicada lp
     LEFT JOIN LATERAL (
       SELECT string_agg(DISTINCT pr.nombre, ', ' ORDER BY pr.nombre) AS proveedores
       FROM jsonb_array_elements(lp.items) it
       LEFT JOIN compra_precio_historico cph
         ON cph.anio = lp.anio
        AND cph.id_producto = CASE
          WHEN (it->>'producto_id') ~ '^\\d+$' THEN (it->>'producto_id')::INT
          ELSE NULL
        END
       LEFT JOIN proveedor pr ON pr.id_proveedor = cph.id_proveedor
     ) prov_data ON TRUE
     WHERE lp.estado IN ('en_deposito', 'completada')
     ORDER BY
       CASE
         WHEN lp.estado = 'en_deposito' THEN 0
         WHEN lp.estado = 'completada' THEN 1
         ELSE 2
       END,
       lp.fecha_publicacion DESC,
       lp.id DESC`
  );
}

async function getDetalleRecepcion(id) {
  await ensureDepositosSchema();
  const row = await get(
    `SELECT id, items, anio, titulo, motivo, estado,
            COALESCE(NULLIF(BTRIM(motivo), ''), NULLIF(BTRIM(titulo), ''), 'Licitación Anual ' || anio::text) AS titulo_display
     FROM licitacion_publicada
     WHERE id = $1`,
    [id]
  );
  if (!row) throw { status: 404, message: "Licitación no encontrada" };

  const items = typeof row.items === "string" ? JSON.parse(row.items) : row.items;
  const consolidatedMap = {};
  items.forEach((item) => {
    const key = item.producto.trim().toLowerCase();
    if (!consolidatedMap[key]) {
      consolidatedMap[key] = {
        producto_id: item.producto_id,
        producto: item.producto,
        unidad_medida: item.unidad_medida,
        cantidad_total: 0
      };
    }
    consolidatedMap[key].cantidad_total += Number(item.cantidad_a_licitar || 0);
  });
  const cleanItems = Object.values(consolidatedMap);

  const proveedoresRows = await all(
    `SELECT cph.id_producto, cph.id_proveedor, pr.nombre AS proveedor_nombre
     FROM compra_precio_historico cph
     LEFT JOIN proveedor pr ON pr.id_proveedor = cph.id_proveedor
     WHERE cph.anio = $1`,
    [row.anio]
  );
  const proveedorPorProducto = new Map(
    proveedoresRows.map((r) => [Number(r.id_producto), { id: r.id_proveedor, nombre: r.proveedor_nombre }])
  );

  const itemsEnriquecidos = cleanItems.map((item) => {
    const proveedor = proveedorPorProducto.get(Number(item.producto_id));
    return {
      ...item,
      proveedor_id: proveedor?.id || null,
      proveedor_nombre: proveedor?.nombre || "Sin proveedor asignado",
    };
  });

  const recibidos = await all(
    `SELECT pr.nombre AS producto, SUM(rl.cantidad_recibida) as total_recibida
     FROM recepcion_licitacion rl
     JOIN producto pr ON pr.id_producto = rl.producto_id
     WHERE rl.licitacion_id = $1
     GROUP BY pr.nombre`,
    [id]
  );

  return {
    id: row.id,
    anio: row.anio,
    estado: row.estado,
    titulo: row.titulo || null,
    motivo: row.motivo || null,
    titulo_display: row.titulo_display,
    items: itemsEnriquecidos,
    recibidos,
  };
}

async function registrarIngresoLicitacion({ licitacion_id, ingresos, id_deposito, observaciones, user }) {
  if (!licitacion_id || !ingresos || !id_deposito) {
    throw { status: 400, message: "Faltan datos obligatorios" };
  }

  await ensureDepositosSchema();

  const ingresosValidos = ingresos.filter(
    (ing) => Number(ing.cantidad) > 0 || Number(ing.cantidad_danada) > 0
  );
  if (ingresosValidos.length === 0) {
    throw { status: 400, message: "Cargue al menos una cantidad recibida o dañada mayor a 0" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const licRow = await client.query(
      `SELECT anio FROM licitacion_publicada WHERE id = $1`,
      [licitacion_id]
    );
    if (!licRow.rowCount) {
      await client.query("ROLLBACK");
      throw { status: 404, message: "Licitación no encontrada" };
    }
    const anio = licRow.rows[0].anio;

    const proveedoresPorProductoRows = await client.query(
      `SELECT cph.id_producto, MIN(cph.id_proveedor) AS id_proveedor
       FROM compra_precio_historico cph
       WHERE cph.anio = $1
       GROUP BY cph.id_producto`,
      [anio]
    );
    const proveedorPorProducto = new Map(
      proveedoresPorProductoRows.rows.map((r) => [Number(r.id_producto), Number(r.id_proveedor)])
    );

    const countRow = await client.query(
      `SELECT COUNT(*) AS total FROM remito_licitacion
       WHERE licitacion_id IN (SELECT id FROM licitacion_publicada WHERE anio = $1)`,
      [anio]
    );
    const seq = String(Number(countRow.rows[0].total) + 1).padStart(3, "0");
    const numero = `REMITO-${anio}-${seq}`;

    const remitoRes = await client.query(
      `INSERT INTO remito_licitacion (numero, licitacion_id, id_deposito, usuario_id, observaciones)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [numero, licitacion_id, id_deposito, user.sub, observaciones || null]
    );
    const remito_id = remitoRes.rows[0].id;

    for (const ing of ingresosValidos) {
      const { producto_id, cantidad, cantidad_danada, obs_danio, fecha_vencimiento } = ing;
      const cantidadBuena = Number(cantidad) || 0;
      const cantidadDanada = Number(cantidad_danada) || 0;

      if (cantidadBuena < 0 || cantidadDanada < 0) {
        await client.query("ROLLBACK");
        throw { status: 400, message: "Las cantidades no pueden ser negativas" };
      }

      await client.query(
        `INSERT INTO recepcion_licitacion (licitacion_id, producto_id, cantidad_recibida, usuario_id, observaciones, fecha_vencimiento, id_deposito, remito_id, cantidad_danada, obs_danio)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          licitacion_id,
          producto_id,
          cantidadBuena,
          user.sub,
          observaciones || null,
          fecha_vencimiento || null,
          id_deposito,
          remito_id,
          cantidadDanada,
          obs_danio || null,
        ]
      );

      if (cantidadBuena > 0) {
        const proveedorId = proveedorPorProducto.get(Number(producto_id)) || null;

        await client.query(
          `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
           VALUES ($1, $2, $3)
           ON CONFLICT (id_deposito, id_producto)
           DO UPDATE SET cantidad = stock_deposito.cantidad + $3`,
          [id_deposito, producto_id, cantidadBuena]
        );

        await client.query(
          `INSERT INTO movimiento_stock (id_producto, cantidad, tipo, motivo, id_usuario, id_deposito, fecha_vencimiento, id_proveedor)
           VALUES ($1, $2, 'ingreso', $3, $4, $5, $6, $7)`,
          [
            producto_id,
            cantidadBuena,
            `Ingreso por Licitación #${licitacion_id} — ${numero}`,
            user.sub,
            id_deposito,
            fecha_vencimiento || null,
            proveedorId,
          ]
        );
      }
    }

    await client.query("COMMIT");
    return { ok: true, message: "Mercadería ingresada con éxito", numero_remito: numero, remito_id };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function cerrarLicitacion(id) {
  await ensureDepositosSchema();
  const lic = await get(`SELECT id, estado FROM licitacion_publicada WHERE id = $1`, [id]);
  if (!lic) throw { status: 404, message: "Licitación no encontrada" };
  if (lic.estado === "completada") return { ok: true, message: "La licitación ya estaba completada" };
  if (lic.estado !== "en_deposito") {
    throw { status: 400, message: "Solo se puede cerrar una licitación en estado 'en_deposito'" };
  }
  await run(`UPDATE licitacion_publicada SET estado = 'completada' WHERE id = $1`, [id]);
  return { ok: true, message: "Licitación cerrada correctamente" };
}

async function registrarDanioImagen({ remito_id, producto_id, nombre, mime_type, datos }) {
  await ensureDepositosSchema();
  if (!remito_id || !datos) {
    throw { status: 400, message: "remito_id y datos son obligatorios" };
  }

  const remito = await get(`SELECT id FROM remito_licitacion WHERE id = $1`, [remito_id]);
  if (!remito) {
    throw { status: 404, message: "Remito no encontrado" };
  }

  await run(
    `INSERT INTO recepcion_danio_imagen (remito_id, producto_id, nombre, mime_type, datos)
     VALUES ($1, $2, $3, $4, $5)`,
    [remito_id, producto_id || null, nombre || null, mime_type || null, datos]
  );
  return { ok: true };
}

module.exports = {
  getRecepcionesLicitacion,
  getDetalleRecepcion,
  registrarIngresoLicitacion,
  cerrarLicitacion,
  registrarDanioImagen
};
