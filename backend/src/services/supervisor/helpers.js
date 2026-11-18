const { all, get } = require("../../db.pg");
const { columnExists, tableExists } = require("../../utils/schemaCache");

async function getMasterInstitutionIds() {
  const rows = await all(`SELECT id_institucion FROM institucion ORDER BY id_institucion ASC`);
  return rows.map((r) => Number(r.id_institucion)).filter((id) => Number.isInteger(id) && id > 0);
}

async function hasAsignacionesTable() {
  const row = await get(
    `SELECT to_regclass('public.supervisor_escuela_asignacion') AS regclass`
  );
  return Boolean(row?.regclass);
}

async function getInstitucionNivelExpr(alias = "i") {
  if (await columnExists("institucion", "direccion_area")) return `${alias}.direccion_area`;
  if (await columnExists("institucion", "nivel_educativo")) return `${alias}.nivel_educativo`;
  if (await columnExists("institucion", "nivel")) return `${alias}.nivel`;
  return "NULL::text";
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

  joins.push("LEFT JOIN edificio e ON i.id_edificio = e.id_edificio");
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

async function getSupervisorAssignedInstitutionIds(supervisorId, nivelEducativo) {
  const parsedId = Number.parseInt(supervisorId, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) return [];

  const hasZonesTables =
    (await tableExists("zona_supervisor")) && (await tableExists("zona_institucion")) && (await tableExists("zona"));

  if (hasZonesTables) {
    const nivelExpr = await getInstitucionNivelExpr("i");
    const departamentoSql = await getDepartamentoSql();
    const niveles = nivelEducativo ? nivelEducativo.split(',').map(n => n.trim().toLowerCase()).filter(Boolean) : [];
    const filterNivel = niveles.length > 0 ? ` AND LOWER(COALESCE(${nivelExpr}, '')) = ANY($2::text[])` : "";
    const params = [parsedId];
    if (niveles.length > 0) params.push(niveles);

    const rows = await all(
      `SELECT DISTINCT zi.institucion_id AS id
       FROM zona_supervisor zs
       JOIN zona z ON z.id = zs.zona_id
       JOIN zona_institucion zi ON zi.zona_id = z.id
       JOIN institucion i ON i.id_institucion = zi.institucion_id
       ${departamentoSql.joins}
       WHERE zs.supervisor_id = $1
         AND z.activo = TRUE
         AND i.activo = TRUE${filterNivel}`,
      params
    );

    return rows.map((r) => r.id).filter((v) => Number.isInteger(v) && v > 0);
  }

  if (await hasAsignacionesTable()) {
    const rows = await all(
      `SELECT DISTINCT institucion_id AS id
       FROM supervisor_escuela_asignacion
       WHERE supervisor_id = $1`,
      [parsedId]
    );
    return [...new Set(rows.map((r) => r.id).filter((v) => Number.isInteger(v) && v > 0))];
  }

  return [];
}

async function getDirectorAreaAssignedInstitutionIds(directorAreaId) {
  const parsedId = Number.parseInt(directorAreaId, 10);
  if (!Number.isInteger(parsedId) || parsedId <= 0) return [];

  const hasZonesTables =
    (await tableExists("zona_institucion")) && (await tableExists("zona"));

  if (hasZonesTables) {
    const rows = await all(
      `SELECT DISTINCT zi.institucion_id AS id
       FROM zona z
       JOIN zona_institucion zi ON zi.zona_id = z.id
       WHERE z.director_area_id = $1
         AND z.activo = TRUE`,
      [parsedId]
    );

    return rows.map((r) => r.id).filter((v) => Number.isInteger(v) && v > 0);
  }

  return [];
}

async function supervisorHasAssignedInstitution(supervisorId, institucionId) {
  const ids = await getSupervisorAssignedInstitutionIds(supervisorId);
  const parsedInst = Number.parseInt(institucionId, 10);
  return ids.includes(parsedInst);
}

async function getInstitucionSelectSql() {
  const [
    hasTipoEscuela,
    hasKitId,
    hasAmbito,
    hasTipo,
    hasCategoria,
    hasMatriculados,
    hasProductoKit,
    hasKitCantidad
  ] = await Promise.all([
    columnExists("institucion", "tipo_escuela"),
    columnExists("institucion", "kit_id"),
    columnExists("institucion", "ambito"),
    columnExists("institucion", "tipo"),
    columnExists("institucion", "categoria"),
    columnExists("institucion", "matriculados"),
    tableExists("producto_kit"),
    columnExists("institucion", "kit_cantidad")
  ]);
  const departamentoSql = await getDepartamentoSql();
  const nivelExpr = await getInstitucionNivelExpr();

  return {
    departamentoSql,
    nivelExpr,
    tipoEscuelaExpr: hasTipoEscuela ? "COALESCE(i.tipo_escuela, 'normal')" : "'normal'::text",
    kitIdExpr: hasKitId ? "i.kit_id" : "NULL::int",
    kitCantidadExpr: hasKitCantidad ? "i.kit_cantidad" : "NULL::int",
    kitJoin: hasKitId && hasProductoKit ? "LEFT JOIN producto_kit k ON k.id = i.kit_id" : "",
    kitNombreExpr: hasKitId && hasProductoKit ? "k.nombre" : "NULL::text",
    tipoExpr: hasAmbito ? "i.ambito" : hasTipo ? "i.tipo" : "NULL::text",
    categoriaExpr: hasCategoria ? "i.categoria" : "NULL::text",
    matriculaExpr: hasMatriculados ? "COALESCE(i.matriculados, 0)" : "0",
    matriculaGroupBy: hasMatriculados ? "i.matriculados" : ""
  };
}

async function ensureSupervisorSchema() {
  // Centralized in schemaManager.js
}

module.exports = {
  getMasterInstitutionIds,
  hasAsignacionesTable,
  getInstitucionNivelExpr,
  getDepartamentoSql,
  getSupervisorAssignedInstitutionIds,
  getDirectorAreaAssignedInstitutionIds,
  supervisorHasAssignedInstitution,
  getInstitucionSelectSql,
  ensureSupervisorSchema
};
