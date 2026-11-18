const jwt = require("jsonwebtoken");
const authService = require("../services/authService");

function helpCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

exports.register = async (req, res) => {
  try {
    const id = await authService.registerUser(req.body);
    return res.status(201).json({
      ok: true,
      id,
      message: "Usuario creado correctamente. Ya puede iniciar sesión con su email",
    });
  } catch (err) {
    const status = err.status || err.statusCode || 500;

    if (err.code === "DUPLICATE_INSTITUTION_USER" || err.code === "DUPLICATE_USER") {
      const code = helpCode();
      return res.status(409).json({
        ok: false,
        error: err.message,
        helpCode: code,
        message: `${err.message}. Número de ayuda: ${code}`,
      });
    }

    const isProd = process.env.NODE_ENV === "production";
    return res.status(status).json({
      ok: false,
      error: status < 500 || !isProd ? err.message || "Error al registrar usuario" : "Error al registrar usuario",
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { user, institucionInfo } = await authService.loginUser(req.body);

    const token = jwt.sign(
      {
        sub: user.id_usuario,
        nombre: user.nombre,
        apellido: user.apellido,
        email: user.email,
        dni: user.dni,
        role: user.role,
        nivel_educativo: user.nivel_educativo || null,
        director_area_id: user.director_area_id || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    return res.json({
      ok: true,
      message: "Inicio de sesión correcto",
      token,
      user: {
        id: user.id_usuario,
        nombre: user.nombre,
        apellido: user.apellido,
        email: user.email,
        dni: user.dni,
        role: user.role,
        institucion: institucionInfo,
        nivel_educativo: user.nivel_educativo || null,
        director_area_id: user.director_area_id || null,
      },
    });
  } catch (err) {
    const status = err.status || err.statusCode || 500;
    return res.status(status).json({
      error: status < 500 ? err.message || "Error en login" : "Error en login",
      code: err.code || "INTERNAL_ERROR",
    });
  }
};
