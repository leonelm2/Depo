const SENSITIVE_KEYS = new Set([
  "password",
  "newpassword",
  "currentpassword",
  "token",
  "authorization",
  "jwt_secret",
  "db_password",
  "database_url",
]);

function redactObject(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value;
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => redactObject(item, depth + 1));

  const clone = {};
  for (const [k, v] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(String(k).toLowerCase())) {
      clone[k] = "[REDACTED]";
    } else {
      clone[k] = redactObject(v, depth + 1);
    }
  }
  return clone;
}

function formatEntry(level, message, meta) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: String(message),
  };
  if (meta !== undefined) {
    entry.meta = meta instanceof Error
      ? { name: meta.name, message: meta.message, code: meta.code }
      : redactObject(meta);
  }
  return JSON.stringify(entry);
}

const logger = {
  info(message, meta) {
    if (process.env.NODE_ENV !== "test") {
      console.log(formatEntry("INFO", message, meta));
    }
  },
  warn(message, meta) {
    console.warn(formatEntry("WARN", message, meta));
  },
  error(message, meta) {
    console.error(formatEntry("ERROR", message, meta));
  },
};

module.exports = logger;
