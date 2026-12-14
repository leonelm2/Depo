const path = require("path");
const fs = require("fs");
const { validateEnv, isProduction } = require("./config/env");

// Fail-fast en producción si faltan variables críticas (JWT_SECRET, DB_*, CORS_ORIGINS)
validateEnv();

const express = require("express");
const compression = require("compression");
const cors = require("cors");
const { initDb, get, closeDb } = require("./db.pg");
const { ensureRbacSchemaAndSeed } = require("./services/rbac");
const { authenticate, authorizeRoles } = require("./middleware/auth");
const errorHandler = require("./middleware/errorHandler");
const { authLimiter, apiLimiter } = require("./middleware/rateLimiter");
const { initDatabaseSchema } = require("./services/schemaManager");
const logger = require("./utils/logger");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const roleRoutes = require("./routes/roles");
const permissionsRoutes = require("./routes/permissions");
const productosRoutes = require("./routes/productos");
const movimientosRoutes = require("./routes/movimientos");
const ajustesRoutes = require("./routes/ajustes");
const auditoriaRoutes = require("./routes/auditoria");
const pedidosRoutes = require("./routes/pedidos");
const institucionesRoutes = require("./routes/instituciones");
const proveedoresRoutes = require("./routes/proveedores");
const dashboardRoutes = require("./routes/dashboard");
const supervisorRoutes = require("./routes/supervisor");
const directorAreaRoutes = require("./routes/directorArea");
const comprasRoutes = require("./routes/compras");
const directivoRoutes = require("./routes/directivo");
const depositosRoutes = require("./routes/depositos");
const patrimonioRoutes = require("./routes/patrimonio");
const stockInstitucionRoutes = require("./routes/stockInstitucion");
const entregasRoutes = require("./routes/entregas");

let zonesRoutes = null;
let zoneSchoolsRoutes = null;
let zoneSupervisorsRoutes = null;
try {
  zonesRoutes = require("./routes/zones");
  zoneSchoolsRoutes = require("./routes/zoneSchools");
  zoneSupervisorsRoutes = require("./routes/zoneSupervisors");
} catch {
  zonesRoutes = null;
  zoneSchoolsRoutes = null;
  zoneSupervisorsRoutes = null;
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const PORT = process.env.PORT || 4000;
const isVercel = Boolean(process.env.VERCEL);

// --- 0. Cabeceras HTTP de Seguridad ---
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-XSS-Protection", "0");
  if (isProduction) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://*.tile.openstreetmap.org https://unpkg.com; connect-src 'self' https:;"
  );
  next();
});

// --- 1. Compresión de Respuestas ---
app.use(compression());

// --- 2. CORS ---
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (process.env.CORS_ORIGINS) {
        const allowed = process.env.CORS_ORIGINS.split(",").map((s) => s.trim());
        if (allowed.includes(origin)) return callback(null, true);
        return callback(new Error("No permitido por CORS"));
      }
      if (isProduction) {
        return callback(new Error("CORS_ORIGINS obligatorio en producción"));
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

// --- 3. Body parsers ---
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ limit: "2mb", extended: true }));

// --- 3.1 URL Normalization for Serverless ---
app.use((req, res, next) => {
  const pathOnly = (req.url || "").split("?")[0];
  if (
    !pathOnly.startsWith("/api") &&
    (pathOnly.startsWith("/auth") ||
      pathOnly.startsWith("/users") ||
      pathOnly.startsWith("/roles") ||
      pathOnly.startsWith("/permissions") ||
      pathOnly.startsWith("/productos") ||
      pathOnly.startsWith("/movimientos") ||
      pathOnly.startsWith("/ajustes") ||
      pathOnly.startsWith("/auditoria") ||
      pathOnly.startsWith("/pedidos") ||
      pathOnly.startsWith("/instituciones") ||
      pathOnly.startsWith("/proveedores") ||
      pathOnly.startsWith("/dashboard") ||
      pathOnly.startsWith("/supervisor") ||
      pathOnly.startsWith("/director-area") ||
      pathOnly.startsWith("/compras") ||
      pathOnly.startsWith("/directivo") ||
      pathOnly.startsWith("/patrimonio") ||
      pathOnly.startsWith("/zones") ||
      pathOnly.startsWith("/entregas") ||
      pathOnly.startsWith("/depositos") ||
      pathOnly.startsWith("/stock-institucion") ||
      pathOnly.startsWith("/health"))
  ) {
    req.url = "/api" + req.url;
  }
  next();
});

// --- 4. Inicialización controlada de BD ---
let dbInitPromise = null;
async function ensureDbInitialized() {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      await initDb();
      if (!isVercel && !isProduction) {
        await ensureRbacSchemaAndSeed();
        await initDatabaseSchema();
      } else if (process.env.RUN_MIGRATIONS_ON_BOOT === "true") {
        await ensureRbacSchemaAndSeed();
        await initDatabaseSchema();
      }
      logger.info("Database initialized");
    })();
  }
  return dbInitPromise;
}

app.use(async (req, res, next) => {
  try {
    await ensureDbInitialized();
    return next();
  } catch (err) {
    dbInitPromise = null;
    logger.error("[Database Connection Failure]", err);
    return res.status(500).json({
      ok: false,
      error: "Error de conexión a la base de datos PostgreSQL",
      ...(isProduction ? {} : { details: err.message }),
      code: "DB_CONNECTION_ERROR",
    });
  }
});

// --- 5. Documentación OpenAPI + Scalar (protegida en producción) ---
const openApiPath = path.resolve(__dirname, "..", "openapi.json");
const docsAuthMiddleware = isProduction
  ? [authenticate, authorizeRoles("admin", "master")]
  : [];

app.get("/api/openapi.json", ...docsAuthMiddleware, (req, res) => {
  if (fs.existsSync(openApiPath)) {
    return res.sendFile(openApiPath);
  }
  return res.status(404).json({ ok: false, error: "Especificación OpenAPI no encontrada" });
});

function renderScalarDocs(req, res) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.send(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Depo Stock — API Reference (Scalar)</title>
  </head>
  <body>
    <script id="api-reference" data-url="/api/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`);
}

app.get("/api/docs", ...docsAuthMiddleware, renderScalarDocs);
app.get("/docs", ...docsAuthMiddleware, renderScalarDocs);

// --- 6. Archivos estáticos y adjuntos ---
const frontendDistPath = path.join(__dirname, "..", "..", "frontend", "dist");
const frontendPublicPath = path.join(__dirname, "..", "..", "frontend", "public");
const staticPath = fs.existsSync(frontendDistPath) ? frontendDistPath : frontendPublicPath;

if (!isVercel) {
  app.use(
    express.static(staticPath, {
      maxAge: "1d",
      setHeaders: (res, filePath) => {
        if (filePath.includes("/assets/") || filePath.includes("\\assets\\")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (path.basename(filePath) === "index.html") {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        }
      },
    })
  );

  const uploadsPath = path.join(__dirname, "..", "..", "uploads");
  if (!fs.existsSync(uploadsPath)) {
    try {
      fs.mkdirSync(uploadsPath, { recursive: true });
    } catch {
      /* read-only fs */
    }
  }
  app.use(
    "/uploads",
    express.static(uploadsPath, {
      fallthrough: true,
      dotfiles: "deny",
      index: false,
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'");
      },
    })
  );
}
app.use("/uploads", (req, res) => {
  return res.status(404).json({ error: "Archivo no encontrado" });
});

// --- 7. Rate limiting ---
app.use("/api", apiLimiter);

// --- 8. Health check (verifica lectura básica en PostgreSQL sin efectos secundarios) ---
app.get("/api/health", async (req, res) => {
  try {
    await get("SELECT 1");
    return res.status(200).json({ ok: true, db: "connected" });
  } catch {
    return res.status(503).json({ ok: false, db: "disconnected" });
  }
});

// --- 9. API Routes ---
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/permissions", permissionsRoutes);
app.use("/api/productos", productosRoutes);
app.use("/api/movimientos", movimientosRoutes);
app.use("/api/ajustes", ajustesRoutes);
app.use("/api/auditoria", auditoriaRoutes);
app.use("/api/pedidos", pedidosRoutes);
app.use("/api/instituciones", institucionesRoutes);
app.use("/api/proveedores", proveedoresRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/supervisor", supervisorRoutes);
app.use("/api/director-area", directorAreaRoutes);
app.use("/api/compras", comprasRoutes);
app.use("/api/directivo", directivoRoutes);
app.use("/api/patrimonio", patrimonioRoutes);
if (zonesRoutes) app.use("/api/zones", zonesRoutes);
if (zoneSchoolsRoutes) app.use("/api/zones", zoneSchoolsRoutes);
if (zoneSupervisorsRoutes) app.use("/api/zones", zoneSupervisorsRoutes);
app.use("/api/entregas", entregasRoutes);
app.use("/api/depositos", depositosRoutes);
app.use("/api/stock-institucion", stockInstitucionRoutes);

// --- 10. API 404 ---
app.use("/api", (req, res) => {
  return res.status(404).json({ error: "Ruta API no encontrada" });
});

// --- 11. SPA catch-all ---
if (!isVercel) {
  app.get("*", (req, res) => {
    res.sendFile(path.join(staticPath, "index.html"));
  });
}

// --- 12. Error handler centralizado ---
app.use(errorHandler);

// --- 13. Iniciar servidor con Graceful Shutdown (solo modo standalone) ---
if (require.main === module) {
  ensureDbInitialized()
    .then(() => {
      const server = app.listen(PORT, () => {
        logger.info(`Servidor corriendo en http://localhost:${PORT}`);
      });

      const gracefulShutdown = async (signal) => {
        logger.info(`Señal ${signal} recibida. Cerrando servidor y pool PostgreSQL...`);
        server.close(async () => {
          try {
            await closeDb();
            logger.info("Pool de conexiones PostgreSQL cerrado correctamente.");
            process.exit(0);
          } catch (err) {
            logger.error("Error cerrando pool PostgreSQL", err);
            process.exit(1);
          }
        });
      };

      process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
      process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    })
    .catch((err) => {
      logger.error("Error inicializando servidor", err);
      process.exit(1);
    });
}

module.exports = app;
