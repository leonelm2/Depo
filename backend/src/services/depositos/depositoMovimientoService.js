const { all, get, run, pool } = require("../../db.pg");
const { isAdminLikeRole } = require("../../middleware/auth");
const { ensureDepositosSchema, isCentroCivicoDep } = require("./depositoHelpers");

async function moverStock({ id_producto, cantidad, origen_id, destino_id, dependencia_destino, motivo, user }) {
  if (!id_producto || !cantidad || !origen_id || (!destino_id && !dependencia_destino)) {
    throw { status: 400, message: "Faltan campos obligatorios" };
  }
  await ensureDepositosSchema();
  const esTrasladoAReparticion = !destino_id && !!dependencia_destino;
  const origenDep = await get("SELECT * FROM deposito WHERE id_deposito = $1", [origen_id]);
  const destinoDep = esTrasladoAReparticion
    ? null
    : await get("SELECT * FROM deposito WHERE id_deposito = $1", [destino_id]);
  if (!origenDep || (!esTrasladoAReparticion && !destinoDep)) {
    throw { status: 404, message: "Depósito de origen o destino no encontrado" };
  }

  if (esTrasladoAReparticion && !isCentroCivicoDep(origenDep)) {
    throw { status: 400, message: "Los traslados a reparticiones solo pueden realizarse desde el depósito Centro Cívico." };
  }

  const role = String(user?.role || "").toLowerCase();
  if (role === "operador" && isCentroCivicoDep(origenDep)) {
    throw { status: 403, message: "El rol Operador Depósito no puede trasladar desde el Centro Cívico. Esta operación corresponde al Operador Cívico." };
  } else if (role === "operador_civico" && !isCentroCivicoDep(origenDep)) {
    throw { status: 403, message: "El Operador Cívico solo puede realizar traslados desde su propio depósito (Centro Cívico)." };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const src = await client.query(
      `SELECT cantidad FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2 FOR UPDATE`,
      [origen_id, id_producto]
    );
    const available = src.rows[0]?.cantidad || 0;
    if (available < cantidad) {
      await client.query("ROLLBACK");
      throw { status: 400, message: "Stock insuficiente en origen" };
    }
    await client.query(
      `UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3`,
      [cantidad, origen_id, id_producto]
    );

    if (esTrasladoAReparticion) {
      const mot = motivo || `Traslado a ${dependencia_destino}`;
      await client.query(
        `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, motivo, id_usuario, id_deposito, dependencia_destino)
         VALUES ($1, 'traslado', $2, $3, $4, $5, $6)`,
        [id_producto, cantidad, mot, user.sub, origen_id, dependencia_destino]
      );
    } else {
      await client.query(
        `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad) VALUES ($1, $2, $3)
         ON CONFLICT (id_deposito, id_producto) DO UPDATE SET cantidad = stock_deposito.cantidad + EXCLUDED.cantidad`,
        [destino_id, id_producto, cantidad]
      );
      const mot = motivo || `Traslado ${id_producto} ${origen_id}→${destino_id}`;
      await client.query(
        `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, motivo, id_usuario, id_deposito, id_deposito_destino)
         VALUES ($1, 'traslado', $2, $3, $4, $5, $6)`,
        [id_producto, cantidad, mot, user.sub, origen_id, destino_id]
      );
    }
    await client.query("COMMIT");
    return { ok: true, moved: true };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getTraslados() {
  return await all(`
    SELECT
      m.id_movimiento,
      m.id_producto,
      p.nombre as producto_nombre,
      m.cantidad,
      m.motivo,
      m.fecha_movimiento AS created_at,
      m.id_deposito AS origen_id,
      d1.nombre AS origen_nombre,
      m.id_deposito_destino AS destino_id,
      COALESCE(d2.nombre, m.dependencia_destino) AS destino_nombre,
      m.dependencia_destino,
      u.nombre AS usuario_nombre
    FROM movimiento_stock m
    JOIN producto p ON p.id_producto = m.id_producto
    JOIN deposito d1 ON d1.id_deposito = m.id_deposito
    LEFT JOIN deposito d2 ON d2.id_deposito = m.id_deposito_destino
    LEFT JOIN usuario u ON u.id_usuario = m.id_usuario
    WHERE m.tipo = 'traslado'
      AND (m.id_deposito_destino IS NOT NULL OR m.dependencia_destino IS NOT NULL)
    ORDER BY m.fecha_movimiento DESC
  `);
}

async function registrarIngreso({ id, id_producto, cantidad, id_proveedor, motivo, fecha_vencimiento, imagen, user }) {
  if (!id_producto || !cantidad) {
    throw { status: 400, message: "Producto y cantidad requeridos" };
  }
  await ensureDepositosSchema();
  const productoIdNum = parseInt(id_producto, 10);
  const cantidadNum = parseInt(cantidad, 10);
  const depositoIdNum = parseInt(id, 10);
  const proveedorIdNum = id_proveedor ? parseInt(id_proveedor, 10) : null;

  const deposito = await get("SELECT * FROM deposito WHERE id_deposito = $1", [depositoIdNum]);
  if (!deposito) {
    throw { status: 404, message: "Depósito no encontrado" };
  }

  const role = String(user?.role || "").toLowerCase();
  if (role === "operador_civico" && !isCentroCivicoDep(deposito)) {
    throw { status: 403, message: "El Operador Cívico solo opera sobre el depósito Centro Cívico." };
  } else if (role === "operador" && isCentroCivicoDep(deposito)) {
    throw { status: 403, message: "Las operaciones directas del Centro Cívico corresponden al Operador Cívico." };
  }

  const producto = await get("SELECT * FROM producto WHERE id_producto = $1", [productoIdNum]);
  if (!producto) {
    throw { status: 404, message: "Producto no encontrado" };
  }

  if (producto.requiere_autorizacion) {
    const esCapsula = deposito.tipo === "capsula";
    if (esCapsula && !isAdminLikeRole(user.role)) {
      throw { status: 403, message: "Requiere autorización para ingresos a Cápsula" };
    }
  }

  const movRes = await pool.query(`
    INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_proveedor, motivo, id_usuario, id_deposito, fecha_vencimiento)
    VALUES ($1, $2, 'ingreso', $3, $4, $5, $6, $7)
    RETURNING id_movimiento
  `, [productoIdNum, cantidadNum, proveedorIdNum, motivo || "Ingreso a depósito", user.sub, depositoIdNum, fecha_vencimiento || null]);

  if (imagen && typeof imagen.datos === "string" && imagen.datos.startsWith("data:image/")) {
    await pool.query(`
      INSERT INTO movimiento_imagen (id_movimiento, nombre, mime_type, datos)
      VALUES ($1, $2, $3, $4)
    `, [movRes.rows[0].id_movimiento, imagen.nombre || "ingreso.jpg", imagen.mime_type || "image/jpeg", imagen.datos]);
  }

  await pool.query(`
    INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
    VALUES ($1, $2, $3)
    ON CONFLICT (id_deposito, id_producto) 
    DO UPDATE SET cantidad = stock_deposito.cantidad + $3
  `, [depositoIdNum, productoIdNum, cantidadNum]);

  await pool.query(
    "UPDATE producto SET stock_actual = COALESCE(stock_actual, 0) + $1 WHERE id_producto = $2",
    [cantidadNum, productoIdNum]
  );

  return { ok: true, message: "Ingreso registrado" };
}

async function registrarEgreso({ id, id_producto, cantidad, id_institucion, motivo, cargo_retira, fecha_pedido, fecha_salida_camion, dependencia_destino, user }) {
  if (!id_producto || !cantidad) {
    throw { status: 400, message: "Producto y cantidad requeridos" };
  }
  await ensureDepositosSchema();
  const productoIdNum = parseInt(id_producto, 10);
  const cantidadNum = parseInt(cantidad, 10);
  const depositoIdNum = parseInt(id, 10);
  const institucionIdNum = id_institucion ? parseInt(id_institucion, 10) : null;

  const deposito = await get("SELECT * FROM deposito WHERE id_deposito = $1", [depositoIdNum]);
  if (!deposito) {
    throw { status: 404, message: "Depósito no encontrado" };
  }

  const role = String(user?.role || "").toLowerCase();
  if (role === "operador_civico" && !isCentroCivicoDep(deposito)) {
    throw { status: 403, message: "El Operador Cívico solo opera sobre el depósito Centro Cívico." };
  } else if (role === "operador" && isCentroCivicoDep(deposito)) {
    throw { status: 403, message: "Las operaciones directas del Centro Cívico corresponden al Operador Cívico." };
  }

  const stockDep = await get(
    "SELECT cantidad, reservado FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2",
    [depositoIdNum, productoIdNum]
  );
  const stockDisp = (stockDep?.cantidad || 0) - (stockDep?.reservado || 0);
  if (stockDisp < cantidadNum) {
    throw { status: 400, message: `Stock insuficiente. Disponible: ${stockDisp}` };
  }

  const producto = await get("SELECT requiere_autorizacion FROM producto WHERE id_producto = $1", [productoIdNum]);
  if (producto?.requiere_autorizacion) {
    const esCapsula = deposito.tipo === "capsula";
    if (esCapsula && !isAdminLikeRole(user.role)) {
      throw { status: 403, message: "Requiere autorización para egresar de Cápsula" };
    }
  }

  const finalMotivo = (role === "operador_civico" && dependencia_destino)
    ? `[Centro Cívico - ${dependencia_destino}] ${motivo || "Egreso a dependencia"}`
    : (motivo || (role === "operador_civico" && institucionIdNum ? "[Centro Cívico] Egreso a escuela" : "Egreso de depósito"));

  await run(`
    INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_institucion, cargo_retira, motivo, id_usuario, id_deposito, estado_egreso, fecha_pedido, fecha_salida_camion, dependencia_destino)
    VALUES ($1, $2, 'egreso', $3, $4, $5, $6, $7, 'aceptado', $8, $9, $10)
  `, [productoIdNum, cantidadNum, institucionIdNum, cargo_retira || null, finalMotivo, user.sub, depositoIdNum, fecha_pedido || null, fecha_salida_camion || null, dependencia_destino || null]);

  await run(
    "UPDATE stock_deposito SET reservado = reservado + $1 WHERE id_deposito = $2 AND id_producto = $3",
    [cantidadNum, depositoIdNum, productoIdNum]
  );

  await pool.query(
    "UPDATE producto SET stock_reservado = COALESCE(stock_reservado, 0) + $1 WHERE id_producto = $2",
    [cantidadNum, productoIdNum]
  );

  return { ok: true, message: "Egreso registrado" };
}

async function actualizarEstadoEgreso({ id_movimiento, nuevo_estado }) {
  if (!nuevo_estado) {
    throw { status: 400, message: "El nuevo estado es requerido" };
  }
  await ensureDepositosSchema();
  const idMovNum = parseInt(id_movimiento, 10);

  if (!["aceptado", "despachado", "entregado"].includes(nuevo_estado)) {
    throw { status: 400, message: "Estado de egreso inválido" };
  }

  const mov = await get("SELECT * FROM movimiento_stock WHERE id_movimiento = $1 AND tipo = 'egreso'", [idMovNum]);
  if (!mov) {
    throw { status: 404, message: "Movimiento de egreso no encontrado" };
  }

  if (mov.estado_egreso === nuevo_estado) {
    return { ok: true, message: "El egreso ya se encuentra en este estado" };
  }

  if (mov.estado_egreso === "aceptado" && nuevo_estado === "despachado") {
    if (mov.id_deposito) {
      await run(
        "UPDATE stock_deposito SET reservado = reservado - $1, cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3",
        [mov.cantidad, mov.id_deposito, mov.id_producto]
      );
    }
    await pool.query(
      "UPDATE producto SET stock_reservado = stock_reservado - $1, stock_actual = stock_actual - $1 WHERE id_producto = $2",
      [mov.cantidad, mov.id_producto]
    );
  } else if (mov.estado_egreso === "despachado" && nuevo_estado === "aceptado") {
    if (mov.id_deposito) {
      await run(
        "UPDATE stock_deposito SET reservado = reservado + $1, cantidad = cantidad + $1 WHERE id_deposito = $2 AND id_producto = $3",
        [mov.cantidad, mov.id_deposito, mov.id_producto]
      );
    }
    await pool.query(
      "UPDATE producto SET stock_reservado = stock_reservado + $1, stock_actual = stock_actual + $1 WHERE id_producto = $2",
      [mov.cantidad, mov.id_producto]
    );
  }

  await run("UPDATE movimiento_stock SET estado_egreso = $1 WHERE id_movimiento = $2", [nuevo_estado, idMovNum]);
  return { ok: true, message: `Egreso actualizado a estado ${nuevo_estado}` };
}

async function registrarDevolucion(depositoId, payload, user) {
  await ensureDepositosSchema();
  const depositoIdNum = parseInt(depositoId, 10);
  const { id_producto, cantidad, mantener_reserva, motivo, id_institucion } = payload;
  const productoIdNum = parseInt(id_producto, 10);
  const cantidadNum = parseInt(cantidad, 10);
  const mantenerReservaBool = mantener_reserva === true || mantener_reserva === "true";

  if (isNaN(depositoIdNum) || isNaN(productoIdNum) || isNaN(cantidadNum) || cantidadNum <= 0) {
    throw { status: 400, message: "Datos de devolución inválidos" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const depCheck = await client.query("SELECT * FROM deposito WHERE id_deposito = $1", [depositoIdNum]);
    if (depCheck.rowCount === 0) throw { status: 404, message: "Depósito no encontrado" };
    const deposito = depCheck.rows[0];

    const role = String(user?.role || "").toLowerCase();
    if (role === "operador_civico" && !isCentroCivicoDep(deposito)) {
      throw { status: 403, message: "El Operador Cívico solo opera sobre el depósito Centro Cívico." };
    } else if (role === "operador" && isCentroCivicoDep(deposito)) {
      throw { status: 403, message: "Las operaciones directas del Centro Cívico corresponden al Operador Cívico." };
    }

    const prodCheck = await client.query("SELECT * FROM producto WHERE id_producto = $1", [productoIdNum]);
    if (prodCheck.rowCount === 0) throw { status: 404, message: "Producto no encontrado" };

    const movRes = await client.query(`
      INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_institucion, motivo, id_usuario, id_deposito)
      VALUES ($1, $2, 'devolucion', $3, $4, $5, $6)
      RETURNING id_movimiento
    `, [productoIdNum, cantidadNum, id_institucion || null, motivo || "Devolución", user.sub, depositoIdNum]);

    const movId = movRes.rows[0].id_movimiento;

    if (Array.isArray(payload.imagenes) && payload.imagenes.length > 0) {
      for (const img of payload.imagenes.slice(0, 2)) {
        await client.query(`
          INSERT INTO movimiento_imagen (id_movimiento, nombre, mime_type, datos)
          VALUES ($1, $2, $3, $4)
        `, [movId, img.nombre || "evidencia.jpg", img.mime_type || "image/jpeg", img.datos]);
      }
    }

    await client.query(
      "UPDATE producto SET stock_actual = COALESCE(stock_actual, 0) + $1 WHERE id_producto = $2",
      [cantidadNum, productoIdNum]
    );

    await client.query(
      `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad) 
       VALUES ($1, $2, $3)
       ON CONFLICT (id_deposito, id_producto) 
       DO UPDATE SET cantidad = stock_deposito.cantidad + $3`,
      [depositoIdNum, productoIdNum, cantidadNum]
    );

    if (mantenerReservaBool) {
      await client.query(
        "UPDATE producto SET stock_reservado = COALESCE(stock_reservado, 0) + $1 WHERE id_producto = $2",
        [cantidadNum, productoIdNum]
      );
      await client.query(
        "UPDATE stock_deposito SET reservado = COALESCE(reservado, 0) + $1 WHERE id_deposito = $2 AND id_producto = $3",
        [cantidadNum, depositoIdNum, productoIdNum]
      );
    }

    await client.query("COMMIT");
    return {
      ok: true,
      message: mantenerReservaBool
        ? "Devolución registrada manteniendo reserva"
        : "Devolución registrada, stock liberado"
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  moverStock,
  getTraslados,
  registrarIngreso,
  registrarEgreso,
  actualizarEstadoEgreso,
  registrarDevolucion
};
