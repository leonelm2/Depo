const { all, get, run, pool } = require("../../db.pg");
const {
  calcularCantidadAsignada,
  validationError,
  canUserAccessInstitucion
} = require("./accessService");

async function getAsignacionesByInstitucion(id, { periodo, user } = {}) {
  if (user) {
    const allowed = await canUserAccessInstitucion(user, id);
    if (!allowed) {
      const role = String(user.role || "").toLowerCase();
      const msg = role === "director_area"
        ? "Acceso denegado: esta institución no pertenece a su Dirección de Área"
        : "Acceso denegado: esta institución no está asignada a sus zonas de supervisión";
      throw validationError(msg, 403);
    }
  }

  let sql = `
    SELECT 
      a.id, a.producto_id, p.nombre as producto_nombre, p.codigo as producto_codigo,
      p.tipo as producto_tipo, a.cantidad_asignada, a.cantidad_entregada, 
      (a.cantidad_asignada - a.cantidad_entregada) as pendiente,
      a.periodo, a.created_at
    FROM asignaciones_stock a
    JOIN producto p ON a.producto_id = p.id_producto
    WHERE a.institucion_id = ?
  `;
  const params = [id];

  if (periodo) {
    sql += " AND a.periodo = ?";
    params.push(periodo);
  }

  sql += " ORDER BY a.periodo DESC, p.tipo, p.nombre";

  const asignaciones = await all(sql, params);
  return { asignaciones };
}

async function assignStock(id, { producto_id, cantidad, periodo }) {
  if (!producto_id || !cantidad || !periodo) {
    throw validationError("producto_id, cantidad y periodo son obligatorios", 400);
  }

  const institucion = await get("SELECT * FROM institucion WHERE id_institucion = ?", [id]);
  if (!institucion) {
    throw validationError("Institución no encontrada", 404);
  }

  const producto = await get("SELECT * FROM producto WHERE id_producto = ?", [producto_id]);
  if (!producto) {
    throw validationError("Producto no encontrado", 404);
  }

  const cantidadFinal = cantidad === "auto"
    ? calcularCantidadAsignada(institucion.matriculados)
    : parseInt(cantidad, 10);

  if (!Number.isInteger(cantidadFinal) || cantidadFinal <= 0) {
    throw validationError("La cantidad asignada debe ser un numero mayor a 0", 400);
  }

  const existing = await get(
    "SELECT id FROM asignaciones_stock WHERE institucion_id = ? AND producto_id = ? AND periodo = ?",
    [id, producto_id, periodo]
  );

  if (existing) {
    await run(
      "UPDATE asignaciones_stock SET cantidad_asignada = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [cantidadFinal, existing.id]
    );
  } else {
    await run(`
      INSERT INTO asignaciones_stock (institucion_id, producto_id, cantidad_asignada, periodo)
      VALUES (?, ?, ?, ?)
    `, [id, producto_id, cantidadFinal, periodo]);
  }

  return {
    ok: true,
    cantidad_asignada: cantidadFinal,
    message: `Asignados ${cantidadFinal} unidades de ${producto.nombre}`
  };
}

async function massAssignStock(authUserId, { producto_id, cantidad_base, periodo }) {
  const cantidadBaseNum = parseInt(cantidad_base, 10);

  if (!producto_id || !cantidad_base || !periodo) {
    throw validationError("producto_id, cantidad_base y periodo son obligatorios", 400);
  }

  if (!Number.isInteger(cantidadBaseNum) || cantidadBaseNum <= 0) {
    throw validationError("cantidad_base debe ser un numero mayor a 0", 400);
  }

  const producto = await get("SELECT * FROM producto WHERE id_producto = ?", [producto_id]);
  if (!producto) {
    throw validationError("Producto no encontrado", 404);
  }

  const instituciones = await all("SELECT id_institucion AS id, nombre, matriculados FROM institucion WHERE activo = TRUE");

  let asignados = 0;
  let totalUnidades = 0;

  for (const inst of instituciones) {
    const cantidad = calcularCantidadAsignada(inst.matriculados, cantidadBaseNum);

    const existing = await get(
      "SELECT id FROM asignaciones_stock WHERE institucion_id = ? AND producto_id = ? AND periodo = ?",
      [inst.id, producto_id, periodo]
    );

    if (existing) {
      await run(
        "UPDATE asignaciones_stock SET cantidad_asignada = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [cantidad, existing.id]
      );
    } else {
      await run(`
        INSERT INTO asignaciones_stock (institucion_id, producto_id, cantidad_asignada, periodo)
        VALUES (?, ?, ?, ?)
      `, [inst.id, producto_id, cantidad, periodo]);
    }

    asignados++;
    totalUnidades += cantidad;
  }

  await run(
    "INSERT INTO auditoria (usuario_id, entidad, accion, id_registro, cambios) VALUES (?, ?, ?, ?, ?)",
    [authUserId, "asignaciones_stock", "ASIGNACION_MASIVA", producto_id,
     JSON.stringify({ producto: producto.nombre, periodo, instituciones: asignados, total_unidades: totalUnidades })]
  );

  return {
    ok: true,
    instituciones_asignadas: asignados,
    total_unidades: totalUnidades,
    message: `Stock asignado a ${asignados} instituciones (${totalUnidades} unidades totales)`
  };
}

async function deliverStock(authUserId, id, { asignacion_id, cantidad }) {
  if (!asignacion_id || !cantidad) {
    throw validationError("asignacion_id y cantidad son obligatorios", 400);
  }

  const cantidadNum = parseInt(cantidad, 10);
  if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) {
    throw validationError("La cantidad debe ser un numero mayor a 0", 400);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const asignacionResult = await client.query(
      `SELECT a.*, i.nombre as institucion_nombre, i.cue, p.nombre as producto_nombre, p.stock_actual
       FROM asignaciones_stock a
       JOIN institucion i ON a.institucion_id = i.id_institucion
       JOIN producto p ON a.producto_id = p.id_producto
       WHERE a.id = $1 AND a.institucion_id = $2
       FOR UPDATE`,
      [asignacion_id, id]
    );
    const asignacion = asignacionResult.rows[0];
    if (!asignacion) {
      await client.query("ROLLBACK");
      throw validationError("Asignacion no encontrada", 404);
    }

    const pendiente = asignacion.cantidad_asignada - asignacion.cantidad_entregada;

    if (cantidadNum > pendiente) {
      await client.query("ROLLBACK");
      throw validationError(`Solo hay ${pendiente} unidades pendientes de entregar`, 400);
    }

    if (cantidadNum > asignacion.stock_actual) {
      await client.query("ROLLBACK");
      throw validationError(`Stock insuficiente. Disponible: ${asignacion.stock_actual}`, 400);
    }

    await client.query(
      "UPDATE asignaciones_stock SET cantidad_entregada = cantidad_entregada + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [cantidadNum, asignacion_id]
    );

    await client.query(
      `INSERT INTO movimiento_stock (id_producto, tipo, cantidad, id_usuario, motivo, id_institucion, fecha_movimiento)
       VALUES ($1, 'egreso', $2, $3, $4, $5, NOW())`,
      [asignacion.producto_id, cantidadNum, authUserId, `Entrega a ${asignacion.institucion_nombre} - Periodo ${asignacion.periodo}`, id]
    );

    await client.query(
      "UPDATE producto SET stock_actual = stock_actual - $1, updated_at = CURRENT_TIMESTAMP WHERE id_producto = $2",
      [cantidadNum, asignacion.producto_id]
    );

    await client.query(
      `INSERT INTO stock_deposito (id_deposito, id_producto, cantidad)
       VALUES (1, $2, 0)
       ON CONFLICT (id_deposito, id_producto)
       DO UPDATE SET cantidad = GREATEST(0, stock_deposito.cantidad - $1)`,
      [cantidadNum, asignacion.producto_id]
    );

    await client.query("COMMIT");

    return {
      ok: true,
      message: `Entregadas ${cantidadNum} unidades de ${asignacion.producto_nombre} a ${asignacion.institucion_nombre}`
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function getResumenPeriodo(periodo) {
  const resumen = await all(`
    SELECT 
      p.id_producto as producto_id,
      p.codigo,
      p.nombre as producto,
      p.tipo,
      p.stock_actual,
      SUM(a.cantidad_asignada) as total_asignado,
      SUM(a.cantidad_entregada) as total_entregado,
      SUM(a.cantidad_asignada - a.cantidad_entregada) as total_pendiente,
      COUNT(DISTINCT a.institucion_id) as instituciones
    FROM producto p
    LEFT JOIN asignaciones_stock a ON p.id_producto = a.producto_id AND a.periodo = ?
    GROUP BY p.id_producto
    ORDER BY p.tipo, p.nombre
  `, [periodo]);

  const instituciones = await all(`
    SELECT 
      i.id_institucion AS id, i.cue, i.nombre, i.matriculados, i.factor_asignacion,
      SUM(a.cantidad_asignada) as total_asignado,
      SUM(a.cantidad_entregada) as total_entregado
    FROM institucion i
    LEFT JOIN asignaciones_stock a ON i.id_institucion = a.institucion_id AND a.periodo = ?
    WHERE i.activo = TRUE
    GROUP BY i.id_institucion
    ORDER BY i.nombre
  `, [periodo]);

  return { resumen, instituciones };
}

module.exports = {
  getAsignacionesByInstitucion,
  assignStock,
  massAssignStock,
  deliverStock,
  getResumenPeriodo
};
