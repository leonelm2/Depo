const { all, get, run, pool } = require("../../db.pg");
const { formatTipoEscuelaLabel, ensurePedidosSchema } = require("./helpers");
const { getInstitucionPerfil } = require("./cuposService");

function normalizeKitRows(rows = []) {
  const grouped = new Map();

  for (const row of rows) {
    const kitId = Number(row.id);
    if (!grouped.has(kitId)) {
      grouped.set(kitId, {
        id: kitId,
        nombre: row.nombre,
        tipo_escuela: row.tipo_escuela,
        tipo_escuela_label: formatTipoEscuelaLabel(row.tipo_escuela),
        descripcion: row.descripcion || "",
        activo: Boolean(row.activo),
        created_at: row.created_at,
        updated_at: row.updated_at,
        cantidad_alumnos: row.cantidad_alumnos || null,
        items: []
      });
    }

    if (row.producto_id) {
      grouped.get(kitId).items.push({
        producto_id: Number(row.producto_id),
        producto_nombre: row.producto_nombre,
        unidad_medida: row.unidad_medida || "unidad",
        cantidad: Number(row.cantidad || 0)
      });
    }
  }

  return Array.from(grouped.values()).map((kit) => ({
    ...kit,
    items: kit.items.sort((a, b) =>
      String(a.producto_nombre || "").localeCompare(String(b.producto_nombre || ""), "es", { sensitivity: "base" })
    )
  }));
}

function sanitizeKitItems(rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: "DebÃ©s agregar al menos un producto al kit." };
  }

  const normalized = [];
  const seen = new Set();

  for (const rawItem of rawItems) {
    const productoId = Number(rawItem?.producto_id);
    const cantidad = Number(rawItem?.cantidad);

    if (!Number.isInteger(productoId) || productoId <= 0) {
      return { error: "Cada Ã­tem del kit debe tener un producto vÃ¡lido." };
    }
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      return { error: "Cada Ã­tem del kit debe tener una cantidad mayor a cero." };
    }
    if (seen.has(productoId)) {
      return { error: "No podÃ©s repetir productos dentro del mismo kit." };
    }

    seen.add(productoId);
    normalized.push({
      producto_id: productoId,
      cantidad: Math.round(cantidad * 100) / 100
    });
  }

  return { items: normalized };
}

async function getKitById(kitId, { includeInactive = false } = {}) {
  const rows = await all(
    `SELECT k.id,
            k.nombre,
            k.tipo_escuela,
            k.descripcion,
            k.activo,
            k.created_at,
            k.updated_at,
            d.id_producto AS producto_id,
            p.nombre as producto_nombre,
            p.unidad_medida,
            d.cantidad
     FROM producto_kit k
     LEFT JOIN producto_kit_detalle d ON d.kit_id = k.id
     LEFT JOIN producto p ON p.id_producto = d.id_producto
     WHERE k.id = ?
       ${includeInactive ? "" : "AND k.activo = TRUE"}
     ORDER BY p.nombre ASC`,
    [kitId]
  );

  return normalizeKitRows(rows)[0] || null;
}

async function listarKits(user, includeInactive) {
  await ensurePedidosSchema();

  let whereSql = "WHERE 1 = 1";
  const params = [];
  if (!includeInactive) {
    whereSql += " AND k.activo = TRUE";
  }

  if (user?.role === "directivo") {
    const usuario = await get(
      "SELECT u.id_institucion, i.kit_id FROM usuario u JOIN institucion i ON i.id_institucion = u.id_institucion WHERE u.id_usuario = ?",
      [user.sub]
    );

    const kitAsignadoId = Number(usuario?.kit_id || 0);
    if (kitAsignadoId > 0) {
      whereSql += " AND k.id = ?";
      params.push(kitAsignadoId);
    } else if (usuario?.id_institucion) {
      const perfil = await getInstitucionPerfil(usuario.id_institucion);
      const tipoEscuela = perfil?.tipo_escuela || "normal";
      whereSql += " AND (LOWER(k.tipo_escuela) = LOWER(?) OR k.activo = TRUE)";
      params.push(tipoEscuela);
    }
  }

  const rows = await all(
    "SELECT k.id, k.nombre, k.tipo_escuela, k.descripcion, k.activo, k.created_at, k.updated_at, k.cantidad_alumnos, d.id_producto AS producto_id, p.nombre as producto_nombre, p.unidad_medida, d.cantidad FROM producto_kit k LEFT JOIN producto_kit_detalle d ON d.kit_id = k.id LEFT JOIN producto p ON p.id_producto = d.id_producto " + whereSql + " ORDER BY k.nombre ASC, p.nombre ASC",
    params
  );

  return normalizeKitRows(rows);
}

async function createKit(data, userId) {
  const { nombre, descripcion, items } = data;
  const parsedItems = sanitizeKitItems(items);

  if (!nombre) throw { status: 400, message: "El nombre del kit es obligatorio." };
  if (parsedItems.error) throw { status: 400, message: parsedItems.error };

  const productoIds = parsedItems.items.map((item) => item.producto_id);
  const productos = await all(
    "SELECT id_producto FROM producto WHERE id_producto = ANY($1::int[])",
    [productoIds]
  );
  if (productos.length !== productoIds.length) {
    throw { status: 400, message: "Uno o más productos seleccionados no existen." };
  }

  const client = await pool.connect();
  try {
    await ensurePedidosSchema();
    await client.query("BEGIN");
    const insertKit = await client.query(
      "INSERT INTO producto_kit (nombre, tipo_escuela, descripcion, activo, created_by) VALUES ($1, $2, $3, TRUE, $4) RETURNING id",
      [nombre, "normal", descripcion, userId]
    );
    const kitId = Number(insertKit.rows[0].id);

    for (const item of parsedItems.items) {
      await client.query(
        "INSERT INTO producto_kit_detalle (kit_id, id_producto, cantidad) VALUES ($1, $2, $3)",
        [kitId, item.producto_id, item.cantidad]
      );
    }

    await client.query("COMMIT");
    return await getKitById(kitId, { includeInactive: true });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function updateKit(id, data) {
  const { nombre, descripcion, activo, items } = data;
  const parsedItems = sanitizeKitItems(items);

  if (!nombre) throw { status: 400, message: "El nombre del kit es obligatorio." };
  if (parsedItems.error) throw { status: 400, message: parsedItems.error };

  const existing = await get("SELECT id FROM producto_kit WHERE id = ?", [id]);
  if (!existing) throw { status: 404, message: "Kit no encontrado." };

  const productoIds = parsedItems.items.map((item) => item.producto_id);
  const productos = await all(
    "SELECT id_producto FROM producto WHERE id_producto = ANY($1::int[])",
    [productoIds]
  );
  if (productos.length !== productoIds.length) {
    throw { status: 400, message: "Uno o más productos seleccionados no existen." };
  }

  const client = await pool.connect();
  try {
    await ensurePedidosSchema();
    await client.query("BEGIN");
    const existingKit = await client.query(
      "SELECT tipo_escuela FROM producto_kit WHERE id = $1",
      [id]
    );
    const tipoEscuela = existingKit.rows[0]?.tipo_escuela || "normal";
    await client.query(
      "UPDATE producto_kit SET nombre = $1, tipo_escuela = $2, descripcion = $3, activo = $4, updated_at = NOW() WHERE id = $5",
      [nombre, tipoEscuela, descripcion, activo !== false, id]
    );
    await client.query("DELETE FROM producto_kit_detalle WHERE kit_id = $1", [id]);

    for (const item of parsedItems.items) {
      await client.query(
        "INSERT INTO producto_kit_detalle (kit_id, id_producto, cantidad) VALUES ($1, $2, $3)",
        [id, item.producto_id, item.cantidad]
      );
    }

    await client.query("COMMIT");
    return await getKitById(id, { includeInactive: true });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function deleteKit(id) {
  await ensurePedidosSchema();
  const existing = await get("SELECT id FROM producto_kit WHERE id = ?", [id]);
  if (!existing) throw { status: 404, message: "Kit no encontrado." };

  await run(
    "UPDATE producto_kit SET activo = FALSE, updated_at = NOW() WHERE id = ?",
    [id]
  );
}

module.exports = {
  normalizeKitRows,
  sanitizeKitItems,
  getKitById,
  listarKits,
  createKit,
  updateKit,
  deleteKit
};
