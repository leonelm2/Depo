const fs = require("fs");
const path = require("path");
const { pool } = require("../db.pg");
const logger = require("../utils/logger");

const MIGRATIONS_DIR = path.resolve(__dirname, "..", "migrations", "sql");

const SEQUENCES_TO_SYNC = [
  { table: "pedido", pk: "id_pedido" },
  { table: "detalle_pedido", pk: "id_detalle_pedido" },
  { table: "usuario", pk: "id_usuario" },
  { table: "institucion", pk: "id_institucion" },
  { table: "producto", pk: "id_producto" },
  { table: "movimiento_stock", pk: "id_movimiento" },
];

/**
 * Ejecuta las migraciones SQL versionadas pendientes desde backend/src/migrations/sql/.
 * Registra cada versión aplicada en la tabla de control `schema_migrations`.
 */
async function initDatabaseSchema() {
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(120) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await client.query("SELECT version FROM schema_migrations");
    const appliedSet = new Set(appliedRes.rows.map((r) => r.version));

    if (fs.existsSync(MIGRATIONS_DIR)) {
      const files = fs
        .readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith(".sql"))
        .sort();

      for (const file of files) {
        if (appliedSet.has(file)) continue;

        const sqlPath = path.join(MIGRATIONS_DIR, file);
        const sqlContent = fs.readFileSync(sqlPath, "utf8");

        try {
          await client.query(sqlContent);
          await client.query(
            "INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING",
            [file]
          );
          logger.info(`[schemaManager] Migración aplicada: ${file}`);
        } catch (err) {
          logger.warn(`[schemaManager] Advertencia aplicando migración ${file}`, {
            error: err.message,
          });
        }
      }
    }

    for (const { table, pk } of SEQUENCES_TO_SYNC) {
      await client
        .query(
          `SELECT setval(
             pg_get_serial_sequence('${table}', '${pk}'),
             COALESCE((SELECT MAX(${pk}) FROM ${table}), 1)
           )`
        )
        .catch(() => {});
    }

    logger.info("[schemaManager] Esquema y migraciones verificados.");
  } finally {
    client.release();
  }
}

module.exports = {
  initDatabaseSchema,
};
