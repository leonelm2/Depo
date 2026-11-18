const { get } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");

async function getInstitucionNivelColumn() {
  const row = await get(`
    SELECT CASE
      WHEN EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'institucion' AND column_name = 'direccion_area'
      ) THEN 'direccion_area'
      WHEN EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'institucion' AND column_name = 'nivel_educativo'
      ) THEN 'nivel_educativo'
      WHEN EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'institucion' AND column_name = 'nivel'
      ) THEN 'nivel'
      ELSE NULL
    END AS col
  `);
  return row?.col || null;
}

async function getDepartamentoSql() {
  const [
    institucionDepartamento,
    edificioDepartamento,
    edificioDireccionId,
    direccionDepartamento
  ] = await Promise.all([
    columnExists("institucion", "departamento"),
    columnExists("edificio", "departamento"),
    columnExists("edificio", "id_direccion"),
    columnExists("direccion", "departamento")
  ]);

  const sources = [];
  const joins = [];

  if (institucionDepartamento) {
    sources.push("NULLIF(TRIM(i.departamento), '')");
  }
  if (edificioDireccionId && direccionDepartamento) {
    joins.push("LEFT JOIN direccion d ON e.id_direccion = d.id_direccion");
    sources.push("NULLIF(TRIM(d.departamento), '')");
  }
  if (edificioDepartamento) {
    sources.push("NULLIF(TRIM(e.departamento), '')");
  }

  return {
    expression: sources.length > 0 ? `COALESCE(${sources.join(", ")})` : "NULL::text",
    joins: joins.join("\n"),
    hasDepartamento: sources.length > 0
  };
}

async function getDirectorAreaNivel(userId) {
  try {
    const row = await get(
      `SELECT nivel_educativo
       FROM usuario
       WHERE id_usuario = ?`,
      [userId]
    );
    const nivel = row?.nivel_educativo;
    return nivel ? nivel.trim() : null;
  } catch (e) {
    console.error("Error al obtener el nivel del Director de Area:", e);
    return null;
  }
}

function normalizeText(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized || null;
}

function normalizeLevel(value) {
  return normalizeText(value)?.toLowerCase() || null;
}

function toPositiveIntArray(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map((value) => Number.parseInt(value, 10)).filter((value) => Number.isInteger(value) && value > 0))];
}

async function getDirectorAreaLevel(user, directorAreaActingId) {
  const tokenLevel = normalizeText(user?.nivel_educativo || user?.nivel);
  if (tokenLevel) return tokenLevel;
  const acting = Number(directorAreaActingId);
  if (Number.isFinite(acting) && acting > 0) {
    return getDirectorAreaNivel(acting);
  }
  return getDirectorAreaNivel(user?.sub);
}

async function ensureTables() {
  // Centralized in schemaManager.js
}

async function getDirectorAreaUser(id) {
  return get(
    `SELECT id_usuario
     FROM usuario
     WHERE id_usuario = ? AND role = 'director_area' AND (activo IS NULL OR activo = TRUE)`,
    [id]
  );
}

async function getFirstDirectorAreaUser() {
  return get(
    `SELECT id_usuario
     FROM usuario
     WHERE role = 'director_area' AND (activo IS NULL OR activo = TRUE)
     ORDER BY id_usuario ASC
     LIMIT 1`
  );
}

module.exports = {
  getInstitucionNivelColumn,
  getDepartamentoSql,
  getDirectorAreaNivel,
  normalizeText,
  normalizeLevel,
  toPositiveIntArray,
  getDirectorAreaLevel,
  ensureTables,
  getDirectorAreaUser,
  getFirstDirectorAreaUser
};
