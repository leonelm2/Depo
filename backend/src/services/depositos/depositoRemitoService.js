const { all, get } = require("../../db.pg");
const { ensureDepositosSchema } = require("./depositoHelpers");

async function getRemitosByLicitacion(id) {
  await ensureDepositosSchema();
  const licRow = await get(`SELECT anio FROM licitacion_publicada WHERE id = $1`, [id]);
  if (!licRow) throw { status: 404, message: "Licitación no encontrada" };
  const anio = licRow.anio;

  const remitos = await all(
    `SELECT r.id, r.numero, r.created_at, r.observaciones,
            d.nombre AS deposito_nombre,
            u.nombre AS usuario_nombre
     FROM remito_licitacion r
     LEFT JOIN deposito d ON d.id_deposito = r.id_deposito
     LEFT JOIN usuario u ON u.id_usuario = r.usuario_id
     WHERE r.licitacion_id = $1
     ORDER BY r.created_at DESC`,
    [id]
  );

  for (const remito of remitos) {
    remito.items = await all(
      `SELECT rl.id, rl.producto_id, p.nombre as producto_nombre, p.unidad_medida,
              rl.cantidad_recibida, rl.cantidad_danada, rl.obs_danio, rl.fecha_vencimiento,
              pr.nombre AS proveedor_nombre
       FROM recepcion_licitacion rl
       JOIN producto p ON p.id_producto = rl.producto_id
       LEFT JOIN compra_precio_historico cph ON cph.id_producto = rl.producto_id AND cph.anio = $2
       LEFT JOIN proveedor pr ON pr.id_proveedor = cph.id_proveedor
       WHERE rl.remito_id = $1
       ORDER BY p.nombre`,
      [remito.id, anio]
    );

    remito.imagenes = await all(
      `SELECT id, producto_id, nombre, mime_type, datos, created_at
       FROM recepcion_danio_imagen
       WHERE remito_id = $1
       ORDER BY created_at DESC`,
      [remito.id]
    );
  }

  return { remitos };
}

async function getRemitoGeneralLicitacion(id) {
  await ensureDepositosSchema();
  const lic = await get(
    `SELECT id, anio, estado, items, titulo, motivo,
            COALESCE(NULLIF(BTRIM(motivo), ''), NULLIF(BTRIM(titulo), ''), 'Licitación Anual ' || anio::text) AS titulo_display
     FROM licitacion_publicada
     WHERE id = $1`,
    [id]
  );
  if (!lic) throw { status: 404, message: "Licitación no encontrada" };
  if (lic.estado !== "completada") {
    throw { status: 400, message: "El Remito General solo está disponible cuando la licitación está completada" };
  }

  const anio = lic.anio;
  const rawItems = typeof lic.items === "string" ? JSON.parse(lic.items) : lic.items;

  const adjudicadoMap = {};
  rawItems.forEach((item) => {
    const pid = item.producto_id;
    if (!adjudicadoMap[pid]) {
      adjudicadoMap[pid] = { producto_id: pid, producto: item.producto, unidad_medida: item.unidad_medida, cantidad_adjudicada: 0 };
    }
    adjudicadoMap[pid].cantidad_adjudicada += Number(item.cantidad_a_licitar || 0);
  });

  const recibidos = await all(
    `SELECT rl.producto_id, SUM(rl.cantidad_recibida) AS total_recibido
     FROM recepcion_licitacion rl WHERE rl.licitacion_id = $1
     GROUP BY rl.producto_id`,
    [id]
  );
  const recibidoMap = {};
  recibidos.forEach((r) => { recibidoMap[r.producto_id] = Number(r.total_recibido); });

  const danados = await all(
    `SELECT rl.producto_id, SUM(rl.cantidad_danada) AS total_danado
     FROM recepcion_licitacion rl WHERE rl.licitacion_id = $1
     GROUP BY rl.producto_id`,
    [id]
  );
  const danadoMap = {};
  danados.forEach((d) => { danadoMap[d.producto_id] = Number(d.total_danado); });

  const proveedores = await all(
    `SELECT cph.id_producto, pr.nombre AS proveedor_nombre, cph.precio_compra_real
     FROM compra_precio_historico cph
     JOIN proveedor pr ON pr.id_proveedor = cph.id_proveedor
     WHERE cph.anio = $1`,
    [anio]
  );
  const proveedorMap = {};
  proveedores.forEach((p) => { proveedorMap[p.id_producto] = { nombre: p.proveedor_nombre, precio: p.precio_compra_real }; });

  const items = Object.values(adjudicadoMap).map((item) => ({
    ...item,
    total_recibido: recibidoMap[item.producto_id] || 0,
    total_danado: danadoMap[item.producto_id] || 0,
    diferencia: (recibidoMap[item.producto_id] || 0) - item.cantidad_adjudicada,
    proveedor_nombre: proveedorMap[item.producto_id]?.nombre || "-",
    precio_unitario: proveedorMap[item.producto_id]?.precio || null,
  }));

  const remitos = await all(
    `SELECT r.numero, r.created_at, u.nombre AS usuario_nombre, d.nombre AS deposito_nombre
     FROM remito_licitacion r
     LEFT JOIN usuario u ON u.id_usuario = r.usuario_id
     LEFT JOIN deposito d ON d.id_deposito = r.id_deposito
     WHERE r.licitacion_id = $1 ORDER BY r.created_at`,
    [id]
  );

  return {
    licitacion_id: lic.id,
    anio,
    estado: lic.estado,
    titulo: lic.titulo || null,
    motivo: lic.motivo || null,
    titulo_display: lic.titulo_display,
    items,
    remitos,
  };
}

module.exports = {
  getRemitosByLicitacion,
  getRemitoGeneralLicitacion
};
