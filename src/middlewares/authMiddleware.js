const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
  // Las rutas protegidas esperan el token en el encabezado Authorization
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Token de autenticación requerido.'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Dejo los datos básicos del usuario disponibles para la ruta siguiente
    req.user = {
      id_usuario: decoded.id_usuario,
      rol: decoded.rol,
      nombre_completo: decoded.nombre_completo
    };
    return next();
  } catch (err) {
    return res.status(401).json({
      error: 'Token inválido o expirado.'
    });
  }
}

module.exports = authMiddleware;