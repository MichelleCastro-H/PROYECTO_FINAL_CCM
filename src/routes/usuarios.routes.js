const express = require('express');
const bcrypt = require('bcryptjs');
const { sql, getPool } = require('../config/db');
const authMiddleware = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/rbacMiddleware');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('ADMIN'));

// Devuelvo los datos del padrón, pero nunca el hash de la contraseña
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        id_usuario,
        numero_socio,
        nombre_completo,
        correo,
        rol,
        cuota_mensual_base,
        activo
      FROM usuarios
      ORDER BY id_usuario ASC
    `);
    return res.json(result.recordset);
  } catch (err) {
    console.error('Error en GET /api/usuarios:', err);
    return res.status(500).json({ error: 'Error al consultar usuarios.' });
  }
});

// Creo la cuenta y, si llega un adeudo inicial, también su primer cargo
router.post('/', async (req, res) => {
  const {
    numero_socio,
    nombre_completo,
    correo,
    password,
    rol,
    cuota_mensual_base,
    adeudo_inicial,
    concepto_adeudo
  } = req.body;

  const rolNormalizado = String(rol || '').trim().toUpperCase();
  const cuota = Number(cuota_mensual_base ?? 0);
  const adeudo = Number(adeudo_inicial ?? 0);

  if (!nombre_completo || !correo || !password) {
    return res.status(400).json({
      error: 'Debes enviar nombre_completo, correo y password'
    });
  }

  if (!['ADMIN', 'MIEMBRO'].includes(rolNormalizado)) {
    return res.status(400).json({
      error: 'El rol debe ser ADMIN o MIEMBRO'
    });
  }

  if (Number.isNaN(cuota) || cuota < 0 || Number.isNaN(adeudo) || adeudo < 0) {
    return res.status(400).json({
      error: 'cuota mensual base y adeudo inicial deben ser números mayores o iguales a 0'
    });
  }

  try {
    const pool = await getPool();
    // Guardo la contraseña como hash antes de insertar al usuario
    const passwordHash = await bcrypt.hash(String(password), 10);

    const userResult = await pool
      .request()
      .input('numero_socio', sql.VarChar(30), rolNormalizado === 'MIEMBRO' && numero_socio ? String(numero_socio).trim() : null)
      .input('nombre_completo', sql.VarChar(120), String(nombre_completo).trim())
      .input('correo', sql.VarChar(120), String(correo).trim().toLowerCase())
      .input('password_hash', sql.VarChar(255), passwordHash)
      .input('rol', sql.VarChar(15), rolNormalizado)
      .input('cuota_mensual_base', sql.Decimal(10, 2), rolNormalizado === 'MIEMBRO' ? cuota : 0.00)
      .query(`
        INSERT INTO usuarios (
          numero_socio,
          nombre_completo,
          correo,
          password_hash,
          rol,
          cuota_mensual_base,
          activo
        )
        OUTPUT
          INSERTED.id_usuario,
          INSERTED.numero_socio,
          INSERTED.nombre_completo,
          INSERTED.correo,
          INSERTED.rol,
          INSERTED.cuota_mensual_base,
          INSERTED.activo
        VALUES (
          @numero_socio,
          @nombre_completo,
          @correo,
          @password_hash,
          @rol,
          @cuota_mensual_base,
          1
        )
      `);

    const nuevoUsuario = userResult.recordset[0];
    let cargoInicialCreado = null;

    if (rolNormalizado === 'MIEMBRO' && adeudo > 0) {
      const cargoResult = await pool
        .request()
        .input('id_usuario', sql.Int, nuevoUsuario.id_usuario)
        .input('concepto', sql.VarChar(150), (concepto_adeudo && String(concepto_adeudo).trim()) || 'Adeudo / Saldo inicial')
        .input('monto_total', sql.Decimal(10, 2), adeudo)
        .query(`
          INSERT INTO cargos (
            id_usuario,
            tipo_cargo,
            concepto,
            monto_total,
            monto_pagado,
            estatus,
            fecha_emision
          )
          OUTPUT INSERTED.id_cargo, INSERTED.concepto, INSERTED.monto_total, INSERTED.estatus
          VALUES (
            @id_usuario,
            'EXTRAORDINARIO',
            @concepto,
            @monto_total,
            0.00,
            'PENDIENTE',
            CAST(GETDATE() AS DATE)
          )
        `);
      cargoInicialCreado = cargoResult.recordset[0];
    }

    return res.status(201).json({
      mensaje: 'Usuario creado correctamente.',
      usuario: nuevoUsuario,
      cargo_inicial: cargoInicialCreado
    });
  } catch (err) {
    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({
        error: 'Ya existe un usuario con ese correo o número de socio'
      });
    }
    console.error('Error en POST /api/usuarios:', err);
    return res.status(500).json({ error: 'Error al crear el usuario' });
  }
});

module.exports = router;