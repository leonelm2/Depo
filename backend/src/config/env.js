const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

const envCandidates = [
  path.resolve(__dirname, "..", "..", "..", ".env"),
  path.resolve(process.cwd(), ".env"),
  path.resolve(__dirname, "..", "..", ".env"),
];

const envPath = envCandidates.find((candidate) => fs.existsSync(candidate));
if (envPath) {
  dotenv.config({ path: envPath });
} else {
  dotenv.config();
}

const isProduction = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

function validateEnv() {
  const missing = [];

  if (!process.env.JWT_SECRET) {
    if (isProduction) {
      missing.push("JWT_SECRET");
    } else if (!isTest) {
      // Solo para desarrollo local/test cuando no está en producción
      process.env.JWT_SECRET = "dev_only_local_jwt_secret_change_in_env";
    } else {
      process.env.JWT_SECRET = "test_only_jwt_secret";
    }
  }

  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  const hasDbParts = Boolean(
    (process.env.DB_HOST || process.env.PGHOST) &&
      (process.env.DB_NAME || process.env.PGDATABASE) &&
      (process.env.DB_USER || process.env.PGUSER)
  );

  if (isProduction && !hasDatabaseUrl && !hasDbParts) {
    missing.push("DATABASE_URL (o DB_HOST, DB_NAME, DB_USER, DB_PASSWORD)");
  }

  if (isProduction && !process.env.CORS_ORIGINS) {
    missing.push("CORS_ORIGINS");
  }

  if (missing.length > 0) {
    const errorMsg = `[FATAL CONFIG] Faltan variables de entorno obligatorias en producción: ${missing.join(", ")}`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }
}

module.exports = {
  validateEnv,
  isProduction,
  isTest,
};
