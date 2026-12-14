function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    // Primero confirmo que haya sesión y después reviso el rol permitido
    if (!req.user || !req.user.rol) {
      return res.status(401).json({
        error: 'Usuario no autenticado.'
      });
    }

    if (!allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({
        error: 'Acceso denegado: no cuentas con permisos para esta operación.'
      });
    }

    return next();
  };
}

module.exports = { authorizeRoles };