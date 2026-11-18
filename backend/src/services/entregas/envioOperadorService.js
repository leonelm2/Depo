const { all, pool } = require("../../db.pg");
const { getDepartamentoSql, badRequest, ensureEntregasSchema, parsePositiveInt } = require("./entregaHelpers");

async function getEscuelasParaEnvioDirecto(query) {
  await ensureEntregasSchema();
  const anio = Number(query.anio || new Date().getFullYear());
  const departamento = String(query.departamento || "").trim();
  const institucionId = parsePositiveInt(query.institucion_id);
  const search = String(query.search || "").trim();

  const departamentoSql = await getDepartamentoSql("i");

  const instWhere = [];
  const params = [];

  if (departamento) {
    params.push(departamento);
    instWhere.push(`LOWER(COALESCE(NULLIF(TRIM(${departamentoSql.expression}), ''), 'SIN_DEPARTAMENTO')) = LOWER($${params.length})`);
  }

  if (institucionId) {
    params.push(institucionId);
    instWhere.push(`i.id_institucion = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    instWhere.push(`(i.nombre ILIKE $${params.length} OR i.cue ILIKE $${params.length})`);
  }

  const whereStr = instWhere.length > 0 ? `WHERE ${instWhere.join(" AND ")}` : "";

  const instQuery = `
    SELECT
      i.id_institucion,
      i.nombre AS institucion_nombre,
      i.cue,
      COALESCE(NULLIF(TRIM(${departamentoSql.expression}), ''), 'SIN_DEPARTAMENTO') AS departamento
    FROM institucion i
    ${departamentoSql.joins}
    ${whereStr}
    ORDER BY i.nombre ASC
    LIMIT 100
  `;

  let escuelasRows = await all(instQuery, params);
  if (escuelasRows.length === 0 && departamento) {
    const fallbackQuery = `
      SELECT
        i.id_institucion,
        i.nombre AS institucion_nombre,
        i.cue,
        COALESCE(NULLIF(TRIM(${departamentoSql.expression}), ''), 'SIN_DEPARTAMENTO') AS departamento
      FROM institucion i
      ${departamentoSql.joins}
      ${search ? `WHERE (i.nombre ILIKE $1 OR i.cue ILIKE $1)` : ""}
      ORDER BY i.nombre ASC
      LIMIT 100
    `;
    escuelasRows = await all(fallbackQuery, search ? [`%${search}%`] : []);
  }

  if (escuelasRows.length === 0) {
    return { anio, escuelas: [] };
  }

  const instIds = escuelasRows.map((e) => Number(e.id_institucion));

  const pedRows = await all(`
    SELECT
      p.id_pedido,
      p.id_institucion,
      dp.id_producto,
      pr.nombre AS producto_nombre,
      pr.unidad_medida,
      dp.cantidad_solicitada AS cantidad_anual,
      COALESCE(pe.total_entregado, 0) AS cantidad_entregada_total,
      GREATEST(dp.cantidad_solicitada - COALESCE(pe.total_entregado, 0), 0) AS saldo_disponible
    FROM pedido p
    JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
    JOIN producto pr ON pr.id_producto = dp.id_producto
    LEFT JOIN (
      SELECT id_pedido, id_producto, SUM(cantidad_entregada) AS total_entregado
      FROM pedido_entrega
      GROUP BY id_pedido, id_producto
    ) pe ON pe.id_pedido = dp.id_pedido AND pe.id_producto = dp.id_producto
    WHERE p.id_institucion = ANY($1::int[])
      AND COALESCE(p.tipo, 'anual') = 'anual'
      AND p.estado IN ('aprobado', 'finalizado')
  `, [instIds]);

  const catalogProducts = await all(`
    SELECT id_producto AS producto_id, nombre AS producto_nombre, unidad_medida
    FROM producto
    ORDER BY nombre ASC
  `);

  const pedMap = new Map();
  for (const r of pedRows) {
    const instId = Number(r.id_institucion);
    if (!pedMap.has(instId)) pedMap.set(instId, { id_pedido: Number(r.id_pedido), items: [] });
    pedMap.get(instId).items.push({
      producto_id: Number(r.id_producto),
      producto_nombre: r.producto_nombre,
      unidad_medida: r.unidad_medida,
      cantidad_anual: Number(r.cantidad_anual || 0),
      cantidad_entregada_total: Number(r.cantidad_entregada_total || 0),
      saldo_disponible: Number(r.saldo_disponible || 0)
    });
  }

  const escuelas = escuelasRows.map((inst) => {
    const instId = Number(inst.id_institucion);
    const pedInfo = pedMap.get(instId);

    const productos = pedInfo && pedInfo.items.length > 0
      ? pedInfo.items
      : catalogProducts.map((p) => ({
          producto_id: Number(p.producto_id),
          producto_nombre: p.producto_nombre,
          unidad_medida: p.unidad_medida,
          cantidad_anual: 9999,
          cantidad_entregada_total: 0,
          saldo_disponible: 9999
        }));

    return {
      id: instId,
      id_institucion: instId,
      institucion_nombre: inst.institucion_nombre,
      cue: inst.cue,
      departamento: inst.departamento,
      id_pedido: pedInfo ? pedInfo.id_pedido : null,
      productos_pedido_anual: productos
    };
  });

  return { anio, escuelas };
}

async function crearEnvioOperadorDirecto(userId, body) {
  await ensureEntregasSchema();
  const { anio, id_deposito, departamento, zona_id, observaciones, entregas, fecha_despacho_real } = body || {};

  const anioValue = Number(anio || new Date().getFullYear());
  const depositoId = parsePositiveInt(id_deposito);
  const entregasPayload = Array.isArray(entregas) ? entregas : [];

  if (!depositoId || entregasPayload.length === 0) {
    throw badRequest("Debe seleccionar un depósito de origen y al menos una escuela con cantidades a enviar.");
  }

  const porInstitucion = new Map();
  const totalPorProducto = new Map();

  for (const row of entregasPayload) {
    const instId = parsePositiveInt(row?.id_institucion);
    const items = Array.isArray(row?.items) ? row.items : [];
    if (!instId || items.length === 0) continue;

    if (!porInstitucion.has(instId)) porInstitucion.set(instId, []);

    for (const item of items) {
      const prodId = parsePositiveInt(item?.id_producto);
      const cant = parsePositiveInt(item?.cantidad);
      if (!prodId || !cant) continue;

      porInstitucion.get(instId).push({ id_producto: prodId, cantidad: cant });
      totalPorProducto.set(prodId, (totalPorProducto.get(prodId) || 0) + cant);
    }
  }

  if (porInstitucion.size === 0 || totalPorProducto.size === 0) {
    throw badRequest("No hay cantidades válidas para procesar.");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const stockRes = await client.query(
      `SELECT id_producto, cantidad
       FROM stock_deposito
       WHERE id_deposito = $1 AND id_producto = ANY($2::int[])
       FOR UPDATE`,
      [depositoId, [...totalPorProducto.keys()]]
    );
    const stockMap = new Map(stockRes.rows.map((r) => [Number(r.id_producto), Number(r.cantidad || 0)]));

    for (const [prodId, totalReq] of totalPorProducto.entries()) {
      const disp = stockMap.get(prodId) || 0;
      if (disp < totalReq) {
        const prodNameRow = await client.query(`SELECT nombre FROM producto WHERE id_producto = $1`, [prodId]);
        const pName = prodNameRow.rows[0]?.nombre || `ID #${prodId}`;
        throw badRequest(`Stock insuficiente para "${pName}". Disponible en depósito: ${disp}, Requerido: ${totalReq}`);
      }
    }

    for (const [instId, items] of porInstitucion.entries()) {
      const pedRes = await client.query(
        `SELECT id_pedido FROM pedido
         WHERE id_institucion = $1 AND COALESCE(tipo, 'anual') = 'anual'
           AND estado IN ('aprobado', 'finalizado')
         LIMIT 1`,
        [instId]
      );
      if (pedRes.rows.length > 0) {
        const idPedido = Number(pedRes.rows[0].id_pedido);

        for (const item of items) {
          const limitRes = await client.query(
            `SELECT
               dp.cantidad_solicitada AS asignada,
               COALESCE(pe.entregado, 0) AS entregado
             FROM detalle_pedido dp
             LEFT JOIN (
               SELECT id_pedido, id_producto, SUM(cantidad_entregada) AS entregado
               FROM pedido_entrega
               WHERE id_pedido = $1 AND id_producto = $2
               GROUP BY id_pedido, id_producto
             ) pe ON true
             WHERE dp.id_pedido = $1 AND dp.id_producto = $2`,
            [idPedido, item.id_producto]
          );

          if (limitRes.rows.length > 0) {
            const asignada = Number(limitRes.rows[0].asignada || 0);
            const entregado = Number(limitRes.rows[0].entregado || 0);
            const saldoDisponible = Math.max(0, asignada - entregado);

            if (item.cantidad > saldoDisponible) {
              throw badRequest(`La cantidad a enviar (${item.cantidad}) supera el saldo disponible (${saldoDisponible}) de la asignación anual.`);
            }
          }
        }
      }
    }

    const fechaDespacho = fecha_despacho_real ? String(fecha_despacho_real).trim() : null;

    const loteResult = await client.query(
      `INSERT INTO distribucion_lote
         (anio, zona_id, id_deposito, estado, observaciones, usuario_id, origen, departamento, fecha_despacho_real)
       VALUES ($1, $2, $3, 'armado', $4, $5, 'operador_directo', $6, $7)
       RETURNING id`,
      [
        anioValue,
        parsePositiveInt(zona_id) || null,
        depositoId,
        observaciones || `Envío armado por operador - ${departamento || "Sin Departamento"}`,
        userId,
        departamento || null,
        fechaDespacho,
      ]
    );
    const loteId = Number(loteResult.rows[0].id);

    for (const [instId, items] of porInstitucion.entries()) {
      for (const item of items) {
        await client.query(
          `INSERT INTO distribucion_lote_item
             (lote_id, id_institucion, id_producto, cantidad_planificada, cantidad_recibida, estado_recepcion)
           VALUES ($1, $2, $3, $4, 0, 'pendiente')`,
          [loteId, instId, item.id_producto, item.cantidad]
        );

        await client.query(
          `INSERT INTO movimiento_stock
             (id_producto, tipo, cantidad, estado_producto, id_institucion, id_usuario, motivo, fecha_movimiento, id_deposito)
           VALUES ($1, 'egreso', $2, 'nuevo', $3, $4, $5, NOW(), $6)`,
          [
            item.id_producto,
            item.cantidad,
            instId,
            userId,
            `Armado de palet para envío directo por operador (Lote #${loteId})`,
            depositoId,
          ]
        );
      }
    }

    for (const [prodId, total] of totalPorProducto.entries()) {
      await client.query(
        `UPDATE stock_deposito
         SET cantidad = cantidad - $1
         WHERE id_deposito = $2 AND id_producto = $3`,
        [total, depositoId, prodId]
      );
    }

    await client.query("COMMIT");
    return {
      lote_id: loteId,
      estado: "armado",
      fecha_despacho_real: fechaDespacho,
      total_instituciones: porInstitucion.size,
      total_productos: totalPorProducto.size,
      total_cantidad: [...totalPorProducto.values()].reduce((a, b) => a + b, 0),
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getEscuelasParaEnvioDirecto,
  crearEnvioOperadorDirecto
};
