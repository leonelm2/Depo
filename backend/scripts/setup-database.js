/**
 * Script de setup completo: crea la DB, ejecuta las migraciones versionadas y crea el admin.
 * Ejecutar: npm run setup
 */
require("dotenv").config();
const { Client } = require("pg");
const { initDatabaseSchema } = require("../src/services/schemaManager");
const { ensureRbacSchemaAndSeed } = require("../src/services/rbac");
const { closeDb } = require("../src/db.pg");

const dbName = process.env.DB_NAME || "depo_stock";

async function setup() {
  const adminClient = new Client({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    database: "postgres",
  });

  try {
    await adminClient.connect();
    console.log("1/3 - Conectado a PostgreSQL...");

    const result = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [dbName]
    );

    if (result.rows.length === 0) {
      await adminClient.query(`CREATE DATABASE "${dbName}"`);
      console.log(`     Base de datos "${dbName}" creada.`);
    } else {
      console.log(`     Base de datos "${dbName}" ya existe.`);
    }
  } catch (err) {
    console.error("Error creando la base de datos:", err.message);
    process.exit(1);
  } finally {
    await adminClient.end();
  }

  try {
    console.log("2/3 - Aplicando esquema y migraciones versionadas...");
    await ensureRbacSchemaAndSeed();
    await initDatabaseSchema();
    console.log("     Migraciones aplicadas correctamente.");
  } catch (err) {
    console.error("Error aplicando migraciones:", err.message);
    process.exit(1);
  } finally {
    await closeDb();
  }

  console.log("3/3 - Creando usuario administrador...");
  require("./reset-admin");
}

setup();
