const rateLimit = require("express-rate-limit");

const isTest = process.env.NODE_ENV === "test";
const isProd = process.env.NODE_ENV === "production";

/**
 * Rate limiter para rutas de autenticación (login/register).
 * En producción: máximo 15 intentos por ventana de 15 minutos por IP.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: isTest ? 100000 : parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || (isProd ? 15 : 200),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Demasiados intentos de autenticación. Intentá de nuevo en 15 minutos.",
  },
});

/**
 * Rate limiter general para la API.
 * 200 requests por ventana de 1 minuto por IP.
 */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: isTest ? 100000 : parseInt(process.env.API_RATE_LIMIT_MAX, 10) || 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Demasiadas solicitudes. Intentá de nuevo en un momento.",
  },
});

module.exports = { authLimiter, apiLimiter };
