const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { sql, getPool } = require('../config/db');

const router = express.Router();

// Valida la cuenta y devuelve un token para las siguientes peticiones
router.post('/login', async (req, res) => {
  const { correo, password } = req.body;

  if (!correo || !password) {
    return res.status(400).json({
      error: 'Debes enviar correo y contraseña.'
    });
  }

  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('correo', sql.VarChar(100), correo.trim().toLowerCase())
      .query(`
        SELECT id_usuario, numero_socio, nombre_completo, correo, password_hash, rol, activo
        FROM usuarios
        WHERE LOWER(correo) = @correo
      `);

    const usuario = result.recordset[0];

    if (!usuario) {
      return res.status(401).json({
        error: 'Credenciales inválidas.'
      });
    }

    if (!usuario.activo) {
      return res.status(403).json({
        error: 'Tu cuenta se encuentra inactiva.'
      });
    }

    // Comparo la contraseña con su hash, sin guardar ni devolver la contraseña original
    const passwordValido = await bcrypt.compare(password, usuario.password_hash);

    if (!passwordValido) {
      return res.status(401).json({
        error: 'Credenciales inválidas.'
      });
    }

    // El token lleva lo necesario para identificar al usuario durante la sesión
    const token = jwt.sign(
      {
        id_usuario: usuario.id_usuario,
        rol: usuario.rol,
        nombre_completo: usuario.nombre_completo
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({
      token,
      usuario: {
        id_usuario: usuario.id_usuario,
        numero_socio: usuario.numero_socio,
        nombre_completo: usuario.nombre_completo,
        correo: usuario.correo,
        rol: usuario.rol
      }
    });
  } catch (err) {
    console.error('Error en POST /api/auth/login:', err);
    return res.status(500).json({
      error: 'Error interno al iniciar sesión.'
    });
  }
});

module.exports = router;