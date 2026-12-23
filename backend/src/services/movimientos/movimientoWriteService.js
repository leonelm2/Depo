const { pool } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { TIPOS_MOVIMIENTO, getCivicoDepositoExpr, resolveDefaultDepositoId } = require("./movimientoQueryService");

async function aplicarStockMovimiento(client, { tipo, depositoId, productoId, productoNombre, stockActual, cantidadNum, detailedErrors = false }) {
  if (tipo === "egreso") {
    if (Number(stockActual) < cantidadNum) {
      throw {
        status: 400,
        message: detailedErrors
          ? `Stock insuficiente para ${productoNombre}. Stock actual: ${stockActual}, solicitado: ${cantidadNum}`
          : `Stock insuficiente para ${productoNombre}. Stock actual: ${stockActual}`
      };
    }
    if (depositoId) {
      const sdRes = await client.query(
        "SELECT COALESCE(cantidad, 0) as cantidad FROM stock_deposito WHERE id_deposito = $1 AND id_producto = $2",
        [depositoId, productoId]
      );
      const sdQty = Number(sdRes.rows[0]?.cantidad || 0);
      if (sdQty < cantidadNum) {
        throw {
          status: 400,
          message: detailedErrors
            ? `Stock insuficiente en depósito para ${productoNombre}. Disponible en depósito: ${sdQty}, solicitado: ${cantidadNum}`
            : `Stock insuficiente en depósito para ${productoNombre}. Disponible: ${sdQty}`
        };
      }
      await client.query(
        "UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3",
        [cantidadNum, depositoId, productoId]
      );
    }
    await client.query(
      "UPDATE producto SET stock_actual = COALESCE(stock_actual, 0) - $1 WHERE id_producto = $2",
      [cantidadNum, productoId]
    );
  } else if (tipo === "ingreso") {
    if (depositoId) {
      await client.query(
        `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
         VALUES ($1, $2, $3)
         ON CONFLICT (id_deposito, id_producto)
         DO UPDATE SET cantidad = stock_deposito.cantidad + $3`,
        [depositoId, productoId, cantidadNum]
      );
    }
    await client.query(
      "UPDATE producto SET stock_actual = COALESCE(stock_actual, 0) + $1 WHERE id_producto = $2",
      [cantidadNum, productoId]
    );
  }
}

async function crearMovimiento(user, body) {
  if (user.role === "operador_escolar") {
    throw { status: 403, message: "No tenés permisos para realizar movimientos manuales" };
  }

  const { producto_id, tipo, cantidad, motivo, id_deposito } = body;

  if (!producto_id || !tipo || !cantidad) {
    throw { status: 400, message: "Faltan campos obligatorios (producto_id, tipo, cantidad)" };
  }

  if (!TIPOS_MOVIMIENTO.includes(tipo)) {
    throw { status: 400, message: `Tipo inválido. Valores válidos: ${TIPOS_MOVIMIENTO.join(", ")}` };
  }

  const cantidadNum = parseInt(cantidad, 10);
  if (isNaN(cantidadNum) || cantidadNum <= 0) {
    throw { status: 400, message: "La cantidad debe ser un número mayor a 0" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const prodRes = await client.query(
      "SELECT id_producto, nombre, COALESCE(stock_actual, 0) AS stock_actual FROM producto WHERE id_producto = $1",
      [producto_id]
    );
    const producto = prodRes.rows[0];
    if (!producto) {
      throw { status: 404, message: "Producto no encontrado" };
    }

    const depositoId = id_deposito ? parseInt(id_deposito, 10) : await resolveDefaultDepositoId(client);

    await aplicarStockMovimiento(client, {
      tipo,
      depositoId,
      productoId: producto_id,
      productoNombre: producto.nombre,
      stockActual: producto.stock_actual,
      cantidadNum
    });

    const result = await client.query(
      "INSERT INTO movimiento_stock (id_producto, tipo, cantidad, id_usuario, motivo, id_deposito, fecha_movimiento) VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING id_movimiento",
      [producto_id, tipo, cantidadNum, user.sub, motivo || null, depositoId]
    );

    await client.query("COMMIT");
    return result.rows[0].id_movimiento;
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function crearLoteMovimientos(user, body) {
  if (user.role === "operador_escolar") {
    throw { status: 403, message: "No tenés permisos para realizar movimientos manuales" };
  }

  const { tipo, motivo, id_deposito } = body;
  const movimientos = body.movimientos || body.items;

  if (!tipo || !movimientos || !Array.isArray(movimientos) || movimientos.length === 0) {
    throw { status: 400, message: "Faltan campos obligatorios (tipo, movimientos array)" };
  }

  if (!TIPOS_MOVIMIENTO.includes(tipo)) {
    throw { status: 400, message: `Tipo inválido. Valores válidos: ${TIPOS_MOVIMIENTO.join(", ")}` };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const depositoId = id_deposito ? parseInt(id_deposito, 10) : await resolveDefaultDepositoId(client);
    const ids = [];

    for (const mov of movimientos) {
      if (!mov.producto_id || !mov.cantidad) {
        throw { status: 400, message: "Cada movimiento debe tener producto_id y cantidad" };
      }
      const cantidadNum = parseInt(mov.cantidad, 10);
      if (isNaN(cantidadNum) || cantidadNum <= 0) {
        throw { status: 400, message: "La cantidad debe ser un número mayor a 0" };
      }

      const prodRes = await client.query(
        "SELECT id_producto, nombre, COALESCE(stock_actual, 0) AS stock_actual FROM producto WHERE id_producto = $1",
        [mov.producto_id]
      );
      const producto = prodRes.rows[0];
      if (!producto) {
        throw { status: 404, message: `Producto con id ${mov.producto_id} no encontrado` };
      }

      await aplicarStockMovimiento(client, {
        tipo,
        depositoId,
        productoId: mov.producto_id,
        productoNombre: producto.nombre,
        stockActual: producto.stock_actual,
        cantidadNum
      });

      const result = await client.query(
        "INSERT INTO movimiento_stock (id_producto, tipo, cantidad, id_usuario, motivo, id_deposito, fecha_movimiento) VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING id_movimiento",
        [mov.producto_id, tipo, cantidadNum, user.sub, motivo || null, depositoId]
      );
      ids.push(result.rows[0].id_movimiento);
    }

    await client.query("COMMIT");
    return ids;
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function crearMovimientoDirecto(user, body) {
  if (user.role === "operador_escolar") {
    throw { status: 403, message: "No tenés permisos para realizar movimientos manuales" };
  }

  const { tipo, institucion_id, cargo_retira, proveedor_id, motivo, productos, id_deposito, fecha_pedido, fecha_salida_camion, dependencia_destino, area_destino } = body;

  if (!tipo || !productos || !Array.isArray(productos) || productos.length === 0) {
    throw { status: 400, message: "Faltan campos obligatorios (tipo, productos array)" };
  }

  if (!TIPOS_MOVIMIENTO.includes(tipo)) {
    throw { status: 400, message: `Tipo inválido. Valores válidos: ${TIPOS_MOVIMIENTO.join(", ")}` };
  }

  const role = String(user?.role || "").toLowerCase();
  const isCivico = role === "operador_civico";
  const finalDependencia = dependencia_destino || body.dependencia || area_destino || null;
  const canUseCivicoDestino = isCivico || role === "jefe_deposito" || role === "admin";
  if (tipo === "egreso") {
    if (isCivico || (finalDependencia && canUseCivicoDestino)) {
      if (!institucion_id && !finalDependencia && !motivo) {
        throw { status: 400, message: "Para egresos del Centro Cívico se requiere indicar la escuela o la dependencia/área de destino" };
      }
      if (institucion_id && !cargo_retira && !body.persona_recibe) {
        throw { status: 400, message: "Para egresos a escuelas se requiere indicar el cargo o persona que recibe" };
      }
    } else {
      if (!institucion_id || !cargo_retira) {
        throw { status: 400, message: "Para egresos se requiere institución y cargo de quien recibe" };
      }
    }
  }

  for (const prod of productos) {
    if (!prod.estado) {
      prod.estado = "bueno";
    }
    if (!prod.producto_id || !prod.cantidad) {
      throw { status: 400, message: "Cada producto debe tener producto_id, cantidad y estado" };
    }
    const cantidadNum = parseInt(prod.cantidad, 10);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      throw { status: 400, message: "La cantidad debe ser un número mayor a 0" };
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const [hasDepCol, civicoCond] = await Promise.all([
      columnExists("movimiento_stock", "dependencia_destino"),
      getCivicoDepositoExpr("deposito")
    ]);

    let depositoId = id_deposito ? parseInt(id_deposito, 10) : await resolveDefaultDepositoId(client);
    let isTargetCivico = isCivico;
    if (isCivico) {
      const civDep = await client.query(`SELECT id_deposito FROM deposito WHERE ${civicoCond} LIMIT 1`);
      depositoId = civDep.rows[0]?.id_deposito || 2;
      isTargetCivico = true;
    } else {
      const civCheck = await client.query(`SELECT id_deposito FROM deposito WHERE id_deposito = $1 AND (${civicoCond})`, [depositoId]);
      isTargetCivico = civCheck.rows.length > 0;
      if (role === "operador" && isTargetCivico) {
        throw { status: 403, message: "Las operaciones directas del Centro Cívico corresponden al Operador Cívico." };
      }
      if (tipo === "egreso" && finalDependencia && !isTargetCivico) {
        throw { status: 400, message: "Los egresos a reparticiones solo pueden realizarse desde el depósito Centro Cívico." };
      }
    }
    const ids = [];

    for (const prod of productos) {
      const cantidadNum = parseInt(prod.cantidad, 10);

      const prodRes = await client.query(
        "SELECT id_producto, nombre, COALESCE(stock_actual, 0) AS stock_actual FROM producto WHERE id_producto = $1",
        [prod.producto_id]
      );
      const producto = prodRes.rows[0];

      if (!producto) {
        throw { status: 404, message: `Producto con id ${prod.producto_id} no encontrado` };
      }

      await aplicarStockMovimiento(client, {
        tipo,
        depositoId,
        productoId: prod.producto_id,
        productoNombre: producto.nombre,
        stockActual: producto.stock_actual,
        cantidadNum,
        detailedErrors: true
      });

      const finalMotivo = (isCivico || isTargetCivico) && finalDependencia
        ? (motivo && motivo.includes(finalDependencia) ? motivo : `[Centro Cívico - ${finalDependencia}] ${motivo || "Egreso a dependencia"}`)
        : (isCivico && institucion_id
          ? (motivo || "Egreso a escuela")
          : (motivo || null));

      const insertCols = hasDepCol
        ? "(id_producto, tipo, cantidad, estado_producto, cargo_retira, id_institucion, id_proveedor, id_usuario, motivo, id_deposito, fecha_movimiento, fecha_pedido, fecha_salida_camion, dependencia_destino)"
        : "(id_producto, tipo, cantidad, estado_producto, cargo_retira, id_institucion, id_proveedor, id_usuario, motivo, id_deposito, fecha_movimiento, fecha_pedido, fecha_salida_camion)";
      const insertVals = hasDepCol
        ? "($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), $11, $12, $13)"
        : "($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), $11, $12)";
      const insertParams = [
        prod.producto_id,
        tipo,
        cantidadNum,
        prod.estado,
        tipo === "egreso" ? cargo_retira : null,
        tipo === "egreso" ? (institucion_id ? parseInt(institucion_id, 10) : null) : null,
        tipo === "ingreso" ? (proveedor_id ? parseInt(proveedor_id, 10) : null) : null,
        user.sub,
        finalMotivo,
        depositoId,
        fecha_pedido || null,
        fecha_salida_camion || null
      ];
      if (hasDepCol) {
        insertParams.push(finalDependencia);
      }

      const movRes = await client.query(
        `INSERT INTO movimiento_stock ${insertCols} VALUES ${insertVals} RETURNING id_movimiento`,
        insertParams
      );

      ids.push(movRes.rows[0].id_movimiento);
    }

    await client.query("COMMIT");
    return ids;
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function eliminarMovimiento(idMovimiento, user) {
  if (user.role !== "admin" && user.role !== "superadmin") {
    throw { status: 403, message: "No tenés permisos para eliminar movimientos" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const movRes = await client.query("SELECT * FROM movimiento_stock WHERE id_movimiento = $1", [idMovimiento]);
    const mov = movRes.rows[0];

    if (!mov) {
      throw { status: 404, message: "Movimiento no encontrado" };
    }

    const { tipo, cantidad, id_producto, id_deposito } = mov;
    const cantidadNum = parseInt(cantidad, 10);

    if (tipo === "egreso") {
      await client.query(
        "UPDATE producto SET stock_actual = COALESCE(stock_actual, 0) + $1 WHERE id_producto = $2",
        [cantidadNum, id_producto]
      );
      if (id_deposito) {
        await client.query(
          `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
           VALUES ($1, $2, $3)
           ON CONFLICT (id_deposito, id_producto)
           DO UPDATE SET cantidad = stock_deposito.cantidad + $3`,
          [id_deposito, id_producto, cantidadNum]
        );
      }
    } else if (tipo === "ingreso") {
      await client.query(
        "UPDATE producto SET stock_actual = COALESCE(stock_actual, 0) - $1 WHERE id_producto = $2",
        [cantidadNum, id_producto]
      );
      if (id_deposito) {
        await client.query(
          "UPDATE stock_deposito SET cantidad = cantidad - $1 WHERE id_deposito = $2 AND id_producto = $3",
          [cantidadNum, id_deposito, id_producto]
        );
      }
    }

    await client.query("DELETE FROM movimiento_stock WHERE id_movimiento = $1", [idMovimiento]);

    await client.query("COMMIT");
    return true;
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  crearMovimiento,
  crearLoteMovimientos,
  crearMovimientoDirecto,
  eliminarMovimiento
};
