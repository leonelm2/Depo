const { all, get, pool } = require("../../db.pg");
const { ensureEntregasSchema, parsePositiveInt } = require("./entregaHelpers");

async function retirarPedido(userId, body) {
  await ensureEntregasSchema();

  const { id_pedido, items, cargo_retira, observaciones } = body;
  const pedidoId = parsePositiveInt(id_pedido);

  if (!pedidoId || !items || !Array.isArray(items) || items.length === 0) {
    throw { status: 400, message: "Faltan campos obligatorios (id_pedido, items)" };
  }

  if (!cargo_retira) {
    throw { status: 400, message: "El cargo de quien retira es obligatorio" };
  }

  const parsedItems = items.map((item) => ({
    producto_id: parsePositiveInt(item?.producto_id),
    cantidad: parsePositiveInt(item?.cantidad),
    estado_producto: String(item?.estado_producto || "nuevo").trim() || "nuevo"
  }));

  if (parsedItems.some((item) => !item.producto_id || !item.cantidad)) {
    throw { status: 400, message: "Todos los items deben tener producto_id y cantidad mayor a cero" };
  }

  const uniqueProductIds = new Set(parsedItems.map((item) => item.producto_id));
  if (uniqueProductIds.size !== parsedItems.length) {
    throw { status: 400, message: "No podés repetir productos en la misma entrega" };
  }

  const pedido = await get(`
    SELECT p.id_pedido, p.id_institucion, p.estado, p.aprobado_director_area, i.nombre AS institucion_nombre
    FROM pedido p
    JOIN institucion i ON i.id_institucion = p.id_institucion
    WHERE p.id_pedido = $1
      AND p.estado = 'aprobado'
      AND p.aprobado_director_area = TRUE
      AND COALESCE(p.tipo, 'anual') = 'anual'
  `, [pedidoId]);

  if (!pedido) {
    throw { status: 404, message: "Pedido no encontrado o no está disponible para retirar" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const movimientosIds = [];
    const entregasData = [];

    for (const item of parsedItems) {
      const { producto_id, cantidad, estado_producto } = item;

      if (!producto_id || !cantidad || cantidad <= 0) {
        throw { status: 400, message: `Item inválido: producto_id ${producto_id}, cantidad ${cantidad}` };
      }

      const productoResult = await client.query(
        "SELECT id_producto, nombre, COALESCE(stock_actual, 0) AS stock_actual FROM producto WHERE id_producto = $1 FOR UPDATE",
        [producto_id]
      );
      const producto = productoResult.rows[0];

      if (!producto) {
        throw { status: 404, message: `Producto ${producto_id} no encontrado` };
      }

      if (Number(producto.stock_actual) < cantidad) {
        throw {
          status: 400,
          message: `Stock insuficiente para ${producto.nombre}. Stock: ${producto.stock_actual}, Solicitado: ${cantidad}`
        };
      }

      const detallePedidoResult = await client.query(`
        SELECT cantidad_solicitada FROM detalle_pedido 
        WHERE id_pedido = $1 AND id_producto = $2
      `, [pedidoId, producto_id]);
      const detallePedido = detallePedidoResult.rows[0];

      if (!detallePedido) {
        throw { status: 400, message: `Producto ${producto.nombre} no pertenece a este pedido` };
      }

      const entregadoPrevioResult = await client.query(`
        SELECT COALESCE(SUM(cantidad_entregada), 0) AS total 
        FROM pedido_entrega 
        WHERE id_pedido = $1 AND id_producto = $2
      `, [pedidoId, producto_id]);
      const entregadoPrevio = entregadoPrevioResult.rows[0];

      const totalEntregado = Number(entregadoPrevio?.total || 0) + cantidad;
      const cantidadSolicitada = Number(detallePedido.cantidad_solicitada);

      if (totalEntregado > cantidadSolicitada) {
        throw {
          status: 400,
          message: `No se puede entregar más de lo solicitado para ${producto.nombre}. 
                  Solicitado: ${cantidadSolicitada}, Entregado previamente: ${entregadoPrevio?.total || 0}, 
                  Intenta entregar: ${cantidad}`
        };
      }

      const movResult = await client.query(`
        INSERT INTO movimiento_stock 
          (id_producto, tipo, cantidad, estado_producto, cargo_retira, id_institucion, id_usuario, motivo, fecha_movimiento)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        RETURNING id_movimiento
      `, [
        producto_id,
        "egreso",
        cantidad,
        estado_producto,
        cargo_retira,
        pedido.id_institucion,
        userId,
        observaciones || `Retiro desde pedido anual #${pedidoId}`
      ]);

      const idMovimiento = movResult.rows[0].id_movimiento;
      movimientosIds.push(idMovimiento);

      const entregaResult = await client.query(`
        INSERT INTO pedido_entrega 
          (id_pedido, id_movimiento, id_producto, cantidad_entregada, id_usuario, observaciones)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
      `, [pedidoId, idMovimiento, producto_id, cantidad, userId, observaciones || null]);

      entregasData.push({
        id: entregaResult.rows[0].id,
        producto_id,
        cantidad
      });
    }

    const itemsTotalesResult = await client.query(`
      SELECT dp.id_producto, dp.cantidad_solicitada
      FROM detalle_pedido dp
      WHERE dp.id_pedido = $1
    `, [pedidoId]);
    const itemsTotales = itemsTotalesResult.rows;

    let pedidoCompleto = true;
    for (const itemTotal of itemsTotales) {
      const entregadoResult = await client.query(`
        SELECT COALESCE(SUM(cantidad_entregada), 0) AS total
        FROM pedido_entrega
        WHERE id_pedido = $1 AND id_producto = $2
      `, [pedidoId, itemTotal.id_producto]);
      const entregado = entregadoResult.rows[0];

      if (Number(entregado?.total || 0) < Number(itemTotal.cantidad_solicitada)) {
        pedidoCompleto = false;
        break;
      }
    }

    if (pedidoCompleto) {
      await client.query(`
        UPDATE pedido 
        SET estado = 'finalizado' 
        WHERE id_pedido = $1
      `, [pedidoId]);
    }

    await client.query("COMMIT");

    return {
      movimientos: movimientosIds,
      entregas: entregasData,
      pedido_completo: pedidoCompleto,
    };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function getHistorialEntregasPedido(id_pedido, user) {
  await ensureEntregasSchema();

  if (user && String(user.role || "").toLowerCase() === "directivo") {
    const pedidoRow = await get("SELECT id_institucion FROM pedido WHERE id_pedido = ?", [id_pedido]);
    if (!pedidoRow) throw { status: 404, message: "Pedido no encontrado" };

    const usuarioRow = await get("SELECT id_institucion FROM usuario WHERE id_usuario = ?", [user.sub]);
    if (!usuarioRow || usuarioRow.id_institucion !== pedidoRow.id_institucion) {
      throw { status: 403, message: "No tenés acceso a este historial" };
    }
  }

  return await all(`
    SELECT 
      pe.id,
      pe.id_pedido,
      pe.id_producto,
      p.nombre as producto_nombre,
      p.unidad_medida,
      pe.cantidad_entregada,
      pe.fecha_entrega,
      pe.observaciones,
      u.nombre AS usuario_nombre,
      pe.id_movimiento,
      ms.cargo_retira,
      i.nombre AS institucion_nombre
    FROM pedido_entrega pe
    JOIN producto p ON p.id_producto = pe.id_producto
    LEFT JOIN usuario u ON u.id_usuario = pe.id_usuario
    LEFT JOIN movimiento_stock ms ON ms.id_movimiento = pe.id_movimiento
    LEFT JOIN institucion i ON i.id_institucion = ms.id_institucion
    WHERE pe.id_pedido = $1
    ORDER BY pe.fecha_entrega DESC
  `, [id_pedido]);
}

module.exports = {
  retirarPedido,
  getHistorialEntregasPedido
};
