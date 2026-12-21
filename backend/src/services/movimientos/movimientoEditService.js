const { pool } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { getCivicoDepositoExpr } = require("./movimientoQueryService");

// Tipos en los que se puede modificar cantidad / producto (con recalculo de stock)
const TIPOS_CON_STOCK_EDITABLE = ["ingreso", "egreso", "devolucion", "traslado"];

/**
 * Devuelve los efectos de stock que produjo un movimiento.
 *  - dep: cambios en stock_deposito (cantidad / reservado)
 *  - prod: cambios en producto (stock_actual / stock_reservado)
 */
function calcularEfectos(mov) {
  const q = Number(mov.cantidad) || 0;
  const efectos = { dep: [], prod: [] };
  if (!q || !mov.id_producto) return efectos;

  switch (mov.tipo) {
    case "ingreso":
    case "devolucion":
      if (mov.id_deposito) efectos.dep.push({ dep: mov.id_deposito, prod: mov.id_producto, cantidad: q, reservado: 0 });
      efectos.prod.push({ prod: mov.id_producto, stock: q, reservado: 0 });
      break;
    case "egreso":
      if (mov.estado_egreso === "aceptado") {
        // Egreso aceptado: el stock está reservado, todavía no descontado
        if (mov.id_deposito) efectos.dep.push({ dep: mov.id_deposito, prod: mov.id_producto, cantidad: 0, reservado: q });
        efectos.prod.push({ prod: mov.id_producto, stock: 0, reservado: q });
      } else {
        if (mov.id_deposito) efectos.dep.push({ dep: mov.id_deposito, prod: mov.id_producto, cantidad: -q, reservado: 0 });
        efectos.prod.push({ prod: mov.id_producto, stock: -q, reservado: 0 });
      }
      break;
    case "traslado":
      if (mov.id_deposito) efectos.dep.push({ dep: mov.id_deposito, prod: mov.id_producto, cantidad: -q, reservado: 0 });
      if (mov.id_deposito_destino) efectos.dep.push({ dep: mov.id_deposito_destino, prod: mov.id_producto, cantidad: q, reservado: 0 });
      break;
    default:
      break;
  }
  return efectos;
}

function combinarEfectos(anterior, nuevo) {
  const dep = new Map();
  const prod = new Map();
  const addDep = (e, sign) => {
    const key = `${e.dep}:${e.prod}`;
    const cur = dep.get(key) || { dep: e.dep, prod: e.prod, cantidad: 0, reservado: 0 };
    cur.cantidad += sign * e.cantidad;
    cur.reservado += sign * e.reservado;
    dep.set(key, cur);
  };
  const addProd = (e, sign) => {
    const cur = prod.get(e.prod) || { prod: e.prod, stock: 0, reservado: 0 };
    cur.stock += sign * e.stock;
    cur.reservado += sign * e.reservado;
    prod.set(e.prod, cur);
  };
  anterior.dep.forEach(e => addDep(e, -1));
  anterior.prod.forEach(e => addProd(e, -1));
  nuevo.dep.forEach(e => addDep(e, 1));
  nuevo.prod.forEach(e => addProd(e, 1));
  return {
    dep: [...dep.values()].filter(e => e.cantidad !== 0 || e.reservado !== 0),
    prod: [...prod.values()].filter(e => e.stock !== 0 || e.reservado !== 0)
  };
}

const toNullableInt = (v) => {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const n = parseInt(v, 10);
  return isNaN(n) ? null : n;
};
const toNullableStr = (v) => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

async function actualizarMovimiento(idMovimiento, user, body = {}) {
  const role = String(user?.role || "").toLowerCase();
  if (role === "master" || role === "operador_escolar") {
    throw { status: 403, message: "No tenés permisos para modificar movimientos" };
  }

  const idNum = parseInt(idMovimiento, 10);
  if (isNaN(idNum)) throw { status: 400, message: "Id de movimiento inválido" };

  const [hasDepCol, hasVencCol, civicoCond] = await Promise.all([
    columnExists("movimiento_stock", "dependencia_destino"),
    columnExists("movimiento_stock", "fecha_vencimiento"),
    getCivicoDepositoExpr("d")
  ]);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const movRes = await client.query("SELECT * FROM movimiento_stock WHERE id_movimiento = $1 FOR UPDATE", [idNum]);
    const mov = movRes.rows[0];
    if (!mov) throw { status: 404, message: "Movimiento no encontrado" };

    // Restricciones por rol sobre el depósito del movimiento
    if (mov.id_deposito && (role === "operador_civico" || role === "operador")) {
      const civ = await client.query(
        `SELECT 1 FROM deposito d WHERE d.id_deposito = $1 AND (${civicoCond})`,
        [mov.id_deposito]
      );
      const esCivico = civ.rows.length > 0;
      if (role === "operador_civico" && !esCivico) {
        throw { status: 403, message: "El Operador Cívico solo puede modificar movimientos del Centro Cívico." };
      }
      if (role === "operador" && esCivico) {
        throw { status: 403, message: "Los movimientos del Centro Cívico corresponden al Operador Cívico." };
      }
    }

    const nuevo = { ...mov };
    const cambios = {};
    const setCampo = (campo, valor) => {
      if (valor === undefined) return;
      const anterior = mov[campo] instanceof Date ? mov[campo].toISOString().slice(0, 10) : mov[campo];
      if (String(anterior ?? "") !== String(valor ?? "")) {
        cambios[campo] = { antes: anterior ?? null, despues: valor };
        nuevo[campo] = valor;
      }
    };

    // ---- Cantidad y producto ----
    if (body.cantidad !== undefined) {
      const cantidadNum = parseInt(body.cantidad, 10);
      if (isNaN(cantidadNum) || cantidadNum <= 0) {
        throw { status: 400, message: "La cantidad debe ser un número mayor a 0" };
      }
      setCampo("cantidad", cantidadNum);
    }
    const productoId = toNullableInt(body.id_producto ?? body.producto_id);
    if (productoId !== undefined) {
      if (!productoId) throw { status: 400, message: "Debe indicar un producto válido" };
      const prodRes = await client.query("SELECT id_producto FROM producto WHERE id_producto = $1", [productoId]);
      if (!prodRes.rows[0]) throw { status: 404, message: "Producto no encontrado" };
      setCampo("id_producto", productoId);
    }

    const cambiaStock = cambios.cantidad || cambios.id_producto;
    if (cambiaStock && !TIPOS_CON_STOCK_EDITABLE.includes(mov.tipo)) {
      throw { status: 400, message: `No se puede modificar la cantidad o el producto de un movimiento de tipo "${mov.tipo}"` };
    }

    // ---- Campos descriptivos ----
    setCampo("motivo", toNullableStr(body.motivo));
    setCampo("estado_producto", toNullableStr(body.estado_producto));

    if (mov.tipo === "ingreso") {
      setCampo("id_proveedor", toNullableInt(body.id_proveedor ?? body.proveedor_id));
      if (hasVencCol) setCampo("fecha_vencimiento", toNullableStr(body.fecha_vencimiento));
    }

    if (mov.tipo === "egreso" || mov.tipo === "devolucion") {
      setCampo("id_institucion", toNullableInt(body.id_institucion ?? body.institucion_id));
    }

    if (mov.tipo === "egreso") {
      setCampo("cargo_retira", toNullableStr(body.cargo_retira));
      setCampo("fecha_pedido", toNullableStr(body.fecha_pedido));
      setCampo("fecha_salida_camion", toNullableStr(body.fecha_salida_camion));
    }

    if (hasDepCol && (mov.tipo === "egreso" || (mov.tipo === "traslado" && mov.dependencia_destino))) {
      setCampo("dependencia_destino", toNullableStr(body.dependencia_destino));
    }

    if (Object.keys(cambios).length === 0) {
      await client.query("ROLLBACK");
      return { ok: true, message: "No hubo cambios", cambios };
    }

    // ---- Recalcular stock ----
    if (cambiaStock) {
      const delta = combinarEfectos(calcularEfectos(mov), calcularEfectos(nuevo));

      for (const d of delta.dep) {
        const res = await client.query(
          `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad, reservado)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id_deposito, id_producto)
           DO UPDATE SET cantidad = COALESCE(stock_deposito.cantidad, 0) + $3,
                         reservado = COALESCE(stock_deposito.reservado, 0) + $4
           RETURNING cantidad, COALESCE(reservado, 0) AS reservado`,
          [d.dep, d.prod, d.cantidad, d.reservado]
        );
        const row = res.rows[0];
        const disponible = Number(row.cantidad) - Number(row.reservado);
        const deltaDisponible = d.cantidad - d.reservado;
        if (Number(row.cantidad) < 0 || (deltaDisponible < 0 && disponible < 0)) {
          const nombre = await client.query("SELECT nombre FROM producto WHERE id_producto = $1", [d.prod]);
          throw {
            status: 400,
            message: `Stock insuficiente en depósito para "${nombre.rows[0]?.nombre || d.prod}" para aplicar la modificación (disponible resultante: ${disponible}).`
          };
        }
      }

      for (const p of delta.prod) {
        await client.query(
          `UPDATE producto
           SET stock_actual = COALESCE(stock_actual, 0) + $1,
               stock_reservado = COALESCE(stock_reservado, 0) + $2
           WHERE id_producto = $3`,
          [p.stock, p.reservado, p.prod]
        );
      }
    }

    // ---- Persistir cambios ----
    const campos = Object.keys(cambios);
    const sets = campos.map((c, i) => `${c} = $${i + 1}`).join(", ");
    const valores = campos.map(c => nuevo[c]);
    await client.query(
      `UPDATE movimiento_stock SET ${sets} WHERE id_movimiento = $${campos.length + 1}`,
      [...valores, idNum]
    );

    await client.query("COMMIT");

    // Registro de auditoría (no bloqueante)
    try {
      await pool.query(
        `INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios) VALUES ($1, $2, $3, $4, $5)`,
        [user.sub, "movimiento_stock", "editar", idNum, JSON.stringify(cambios)]
      );
    } catch (_) { /* tabla de auditoría opcional */ }

    return { ok: true, message: "Movimiento actualizado", cambios };
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { actualizarMovimiento };
