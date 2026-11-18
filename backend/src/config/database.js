/**
 * Configuración de conexión a PostgreSQL.
 * Prioriza variables DB_* y DATABASE_URL desde variables de entorno sin credenciales hardcodeadas.
 * Optimizado para entornos serverless (Vercel) y standalone.
 */
const isProduction = process.env.NODE_ENV === "production";
const isVercel = Boolean(process.env.VERCEL);

const host = process.env.DB_HOST || process.env.PGHOST || (isProduction ? undefined : "localhost");
const port = parseInt(process.env.DB_PORT || process.env.PGPORT, 10) || 5432;
const database = process.env.DB_NAME || process.env.PGDATABASE || (isProduction ? undefined : "depo_stock");
const user = process.env.DB_USER || process.env.PGUSER || (isProduction ? undefined : "postgres");
const password =
  process.env.DB_PASSWORD ??
  process.env.PGPASSWORD ??
  process.env.POSTGRES_PASSWORD ??
  (isProduction ? undefined : "postgres");

const baseConfig = {
  max: isVercel ? 3 : parseInt(process.env.DB_POOL_MAX, 10) || 20,
  idleTimeoutMillis: isVercel ? 10000 : 30000,
  connectionTimeoutMillis: isVercel ? 10000 : 5000,
};

let dbConfig = {};

const effectiveDbUrl = process.env.DATABASE_URL ? process.env.DATABASE_URL.trim() : null;

if (effectiveDbUrl) {
  const isLocalDb =
    effectiveDbUrl.includes("localhost") || effectiveDbUrl.includes("127.0.0.1");
  dbConfig = {
    ...baseConfig,
    connectionString: effectiveDbUrl,
    ...(isLocalDb ? {} : { ssl: { rejectUnauthorized: false } }),
  };
} else {
  dbConfig = {
    ...baseConfig,
    host,
    port,
    database,
    user,
    password,
  };
}

module.exports = dbConfig;

module.exports.getDbConfigForLogs = () => ({
  host: host || (effectiveDbUrl ? "via_database_url" : "unconfigured"),
  port,
  database: database || (effectiveDbUrl ? "via_database_url" : "unconfigured"),
  user: user || (effectiveDbUrl ? "via_database_url" : "unconfigured"),
  hasPassword: Boolean(password || effectiveDbUrl),
});
