const logger = require("../utils/logger");

const errorHandler = (err, req, res, next) => {
  logger.error("Unhandled request error", {
    method: req?.method,
    url: req?.originalUrl,
    statusCode: err.statusCode || err.status || 500,
    error: err.message,
    code: err.code,
  });

  if (err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "El archivo supera el tamaño máximo permitido (5 MB)."
        : "Error al procesar el archivo adjunto.";
    return res.status(400).json({ ok: false, error: message });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isProd = process.env.NODE_ENV === "production";
  const safeMessage =
    statusCode >= 500 && isProd
      ? "Ha ocurrido un error interno en el servidor."
      : err.message || "Ha ocurrido un error interno en el servidor.";

  const response = {
    error: safeMessage,
    ok: false,
  };

  if (process.env.NODE_ENV === "development") {
    response.stack = err.stack;
    response.details = err.details || null;
  }

  return res.status(statusCode).json(response);
};

module.exports = errorHandler;
