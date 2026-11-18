require("./config/env");

const { Pool } = require("pg");
const dbConfig = require("./config/database");
const logger = require("./utils/logger");

const pool = new Pool(dbConfig);

pool.on("error", (err) => {
  logger.error("[PostgreSQL Pool Error]", err);
});

const TABLE_ID_MAP = {
  usuario: "id_usuario",
  producto: "id_producto",
  institucion: "id_institucion",
  pedido: "id_pedido",
  rol: "id_rol",
  categoria: "id_categoria",
  edificio: "id_edificio",
  movimiento_stock: "id_movimiento",
  proveedor: "id_proveedor",
  detalle_pedido: "id_detalle_pedido",
  baja_stock: "id_baja",
  kit_escuela: "id",
  kit_producto_anual: "id",
  zona: "id",
};

function convertPlaceholders(sql) {
  if (!sql || !sql.includes("?")) return sql;
  const matches = sql.match(/\$(\d+)/g);
  let maxIndex = 0;
  if (matches) {
    for (const m of matches) {
      const num = parseInt(m.substring(1), 10);
      if (!isNaN(num) && num > maxIndex) maxIndex = num;
    }
  }
  let index = maxIndex;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function sanitizeParams(params = []) {
  if (!Array.isArray(params)) return [];
  return params.map((p) => (p === undefined ? null : p));
}

function adaptSql(sql) {
  let adapted = convertPlaceholders(sql);
  adapted = adapted.replace(/CURRENT_TIMESTAMP/gi, "NOW()");
  adapted = adapted.replace(/INTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT/gi, "SERIAL PRIMARY KEY");
  return adapted;
}

function prepareInsertSql(adaptedSql) {
  if (!/^\s*INSERT/i.test(adaptedSql) || /RETURNING/i.test(adaptedSql)) {
    return adaptedSql;
  }
  const cleanSql = adaptedSql.replace(/"/g, "");
  const tableMatch = cleanSql.match(/INSERT\s+INTO\s+(?:public\.)?(\w+)/i);
  const table = tableMatch ? tableMatch[1].toLowerCase() : "";
  const idField = TABLE_ID_MAP[table] || "id";
  return adaptedSql.replace(/;?\s*$/, ` RETURNING ${idField} as id`);
}

async function runWithExecutor(executor, sql, params = []) {
  const adaptedSql = adaptSql(sql);
  const cleanParams = sanitizeParams(params);
  const finalSql = prepareInsertSql(adaptedSql);
  const result = await executor.query(finalSql, cleanParams);
  const returnedId =
    result.rows[0]?.id ||
    (result.rows[0] ? result.rows[0][Object.keys(result.rows[0])[0]] : null);
  return {
    rowCount: result.rowCount,
    rows: result.rows,
    lastID: returnedId,
    changes: result.rowCount,
  };
}

async function run(sql, params = []) {
  return runWithExecutor(pool, sql, params);
}

async function get(sql, params = []) {
  const adaptedSql = adaptSql(sql);
  const cleanParams = sanitizeParams(params);
  const result = await pool.query(adaptedSql, cleanParams);
  return result.rows[0];
}

async function all(sql, params = []) {
  const adaptedSql = adaptSql(sql);
  const cleanParams = sanitizeParams(params);
  const result = await pool.query(adaptedSql, cleanParams);
  return result.rows;
}

/**
 * Ejecuta una función dentro de una transacción PostgreSQL atómica (BEGIN / COMMIT / ROLLBACK).
 * Provee un objeto `tx` con métodos `query`, `run`, `get` y `all` vinculados al mismo cliente.
 */
async function withTransaction(workFn) {
  const client = await pool.connect();
  const tx = {
    client,
    query: (sql, params) => client.query(adaptSql(sql), sanitizeParams(params)),
    run: (sql, params) => runWithExecutor(client, sql, params),
    get: async (sql, params) => {
      const res = await client.query(adaptSql(sql), sanitizeParams(params));
      return res.rows[0];
    },
    all: async (sql, params) => {
      const res = await client.query(adaptSql(sql), sanitizeParams(params));
      return res.rows;
    },
  };

  try {
    await client.query("BEGIN");
    const result = await workFn(tx);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackErr) {
      logger.error("[db.pg] Error en ROLLBACK", rollbackErr);
    }
    throw err;
  } finally {
    client.release();
  }
}

async function initDb() {
  await get("SELECT 1");
  logger.info("Database connection successful");
}

async function closeDb() {
  await pool.end();
}

module.exports = {
  pool,
  run,
  get,
  all,
  withTransaction,
  initDb,
  closeDb,
};
