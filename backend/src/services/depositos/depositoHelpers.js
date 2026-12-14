const { columnExists } = require("../../utils/schemaCache");

async function getInstitucionNivelExpr(alias = "i") {
  if (await columnExists("institucion", "direccion_area")) return `${alias}.direccion_area`;
  if (await columnExists("institucion", "nivel_educativo")) return `${alias}.nivel_educativo`;
  if (await columnExists("institucion", "nivel")) return `${alias}.nivel`;
  return "NULL::text";
}

async function getDepartamentoSql(alias = "i") {
  const [
    institucionDepartamento,
    edificioDepartamento,
    edificioDireccionId,
    direccionDepartamento,
  ] = await Promise.all([
    columnExists("institucion", "departamento"),
    columnExists("edificio", "departamento"),
    columnExists("edificio", "id_direccion"),
    columnExists("direccion", "departamento"),
  ]);

  const joins = [];
  const sources = [];
  joins.push(`LEFT JOIN edificio e ON ${alias}.id_edificio = e.id_edificio`);

  if (institucionDepartamento) {
    sources.push(`NULLIF(TRIM(${alias}.departamento), '')`);
  }
  if (edificioDireccionId && direccionDepartamento) {
    joins.push("LEFT JOIN direccion d ON e.id_direccion = d.id_direccion");
    sources.push("NULLIF(TRIM(d.departamento), '')");
  }
  if (edificioDepartamento) {
    sources.push("NULLIF(TRIM(e.departamento), '')");
  }

  return {
    joins: joins.join("\n"),
    expression: sources.length > 0 ? `COALESCE(${sources.join(", ")})` : "NULL::text",
  };
}

async function ensureDepositosSchema() {
  // Centralized in schemaManager.js
}

function isCentroCivicoDep(dep) {
  if (!dep) return false;
  const tipo = String(dep.tipo || dep.tipo_deposito || "").toLowerCase();
  const nombre = String(dep.nombre || "").toLowerCase();
  const id = Number(dep.id_deposito || dep.id);
  return id === 2 || tipo === "centro_civico" || nombre.includes("civico") || nombre.includes("cívico");
}

function isCentralDep(dep) {
  if (!dep) return false;
  const tipo = String(dep.tipo || dep.tipo_deposito || "").toLowerCase();
  const nombre = String(dep.nombre || "").toLowerCase();
  const id = Number(dep.id_deposito || dep.id);
  return id === 1 || tipo === "central" || nombre.includes("central");
}

module.exports = {
  getInstitucionNivelExpr,
  getDepartamentoSql,
  ensureDepositosSchema,
  isCentroCivicoDep,
  isCentralDep
};
