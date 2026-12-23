const jwt = require("jsonwebtoken");
const { hasPermissionsForRole } = require("../services/rbac");

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Token no enviado" });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;

    // Rol master es exclusivamente de solo lectura
    if (String(payload.role || "").toLowerCase() === "master") {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        return res.status(403).json({
          error: "El rol Super Administrador (Master) tiene acceso de solo lectura. No se permiten modificaciones ni operaciones de escritura."
        });
      }
    }

    return next();
  } catch (err) {
    return res.status(401).json({ error: "Token inválido" });
  }
}

function isAdminLikeRole(role) {
  const r = String(role || "").toLowerCase();
  return r === "admin";
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "No autorizado" });
    }
    return next();
  };
}

function authorizePermissions(...permissions) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "No autenticado" });
    }

    if (isAdminLikeRole(req.user.role)) {
      return next();
    }

    let hasAllPermissions = false;
    try {
      hasAllPermissions = await hasPermissionsForRole(req.user.role, permissions);
    } catch (err) {
      return res.status(500).json({ error: "No se pudieron validar permisos" });
    }

    if (!hasAllPermissions) {
      return res.status(403).json({ error: "No tenés permisos suficientes" });
    }

    return next();
  };
}

function authorizeMasterReadOrPermissions(...permissions) {
  return (req, res, next) => {
    if (req.method === "GET" && String(req.user?.role || "").toLowerCase() === "master") {
      return next();
    }
    return authorizePermissions(...permissions)(req, res, next);
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
  authorizePermissions,
  authorizeMasterReadOrPermissions,
  isAdminLikeRole
};
