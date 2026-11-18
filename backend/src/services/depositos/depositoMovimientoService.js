const { get, run, pool } = require("../../db.pg");
const { isAdminLikeRole } = require("../../middleware/auth");
const { ensureDepositosSchema } = require("./depositoHelpers");

async function registrarIngreso({ id, id_producto, cantidad, id_proveedor, motivo, fecha_vencimiento, user }) {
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

  await run(`
    INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_proveedor, motivo, id_usuario, id_deposito, fecha_vencimiento)
    VALUES ($1, $2, 'ingreso', $3, $4, $5, $6, $7)
  `, [productoIdNum, cantidadNum, proveedorIdNum, motivo || "Ingreso a depósito", user.sub, depositoIdNum, fecha_vencimiento || null]);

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

async function registrarEgreso({ id, id_producto, cantidad, id_institucion, motivo, cargo_retira, fecha_pedido, fecha_salida_camion, user }) {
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

  await run(`
    INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_institucion, cargo_retira, motivo, id_usuario, id_deposito, estado_egreso, fecha_pedido, fecha_salida_camion)
    VALUES ($1, $2, 'egreso', $3, $4, $5, $6, $7, 'aceptado', $8, $9)
  `, [productoIdNum, cantidadNum, institucionIdNum, cargo_retira || null, motivo || "Egreso de depósito", user.sub, depositoIdNum, fecha_pedido || null, fecha_salida_camion || null]);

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

    const prodCheck = await client.query("SELECT * FROM producto WHERE id_producto = $1", [productoIdNum]);
    if (prodCheck.rowCount === 0) throw { status: 404, message: "Producto no encontrado" };

    await client.query(`
      INSERT INTO movimiento_stock (id_producto, cantidad, tipo, id_institucion, motivo, id_usuario, id_deposito)
      VALUES ($1, $2, 'devolucion', $3, $4, $5, $6)
    `, [productoIdNum, cantidadNum, id_institucion || null, motivo || "Devolución", user.sub, depositoIdNum]);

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
  registrarIngreso,
  registrarEgreso,
  actualizarEstadoEgreso,
  registrarDevolucion
};
