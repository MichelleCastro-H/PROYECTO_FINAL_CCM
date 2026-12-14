const express = require('express');
const { sql, getPool } = require('../config/db');
const authMiddleware = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/rbacMiddleware');

const router = express.Router();

// Solo el administrador puede consultar o registrar pagos
router.use(authMiddleware, authorizeRoles('ADMIN'));

// El historial incluye el socio y los cargos a los que se aplicó cada pago
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        p.id_pago,
        p.fecha_pago,
        p.monto_total_recibido,
        p.metodo_pago,
        p.referencia,
        u.id_usuario,
        u.numero_socio,
        u.nombre_completo AS socio,
        admin_u.nombre_completo AS registrado_por_nombre,
        dp.id_detalle,
        dp.id_cargo,
        c.concepto AS concepto_cargo,
        dp.monto_abonado
      FROM pagos p
      INNER JOIN usuarios u ON u.id_usuario = p.id_usuario
      INNER JOIN usuarios admin_u ON admin_u.id_usuario = p.registrado_por
      LEFT JOIN detalle_pagos dp ON dp.id_pago = p.id_pago
      LEFT JOIN cargos c ON c.id_cargo = dp.id_cargo
      ORDER BY p.fecha_pago DESC, p.id_pago DESC
    `);

    return res.json(result.recordset);
  } catch (err) {
    console.error('Error en GET /api/pagos:', err);
    return res.status(500).json({ error: 'Error al consultar pagos.' });
  }
});

// El procedimiento guarda el pago y reparte el abono entre los cargos
router.post('/', async (req, res) => {
  const { id_usuario, id_cargo, monto_abonado, metodo_pago, referencia } = req.body;
  const monto = Number(monto_abonado);

  if (!id_usuario || !id_cargo || Number.isNaN(monto) || monto <= 0 || !metodo_pago) {
    return res.status(400).json({
      error: 'Debes enviar id usuario, id cargo, monto abonado (> 0) y metodo pago'
    });
  }

  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('id_usuario', sql.Int, Number(id_usuario))
      .input('registrado_por', sql.Int, Number(req.user.id_usuario))
      .input('id_cargo', sql.Int, Number(id_cargo))
      .input('monto_abonado', sql.Decimal(10, 2), monto)
      .input('metodo_pago', sql.VarChar(20), String(metodo_pago).trim().toUpperCase())
      .input('referencia', sql.VarChar(80), referencia ? String(referencia).trim() : null)
      .execute('sp_RegistrarAbono');

    return res.status(201).json({
      mensaje: 'Abono registrado correctamente.',
      resultado: result.recordset[0] || null
    });
  } catch (err) {
    // Se usan estos código cuando los datos del abono no son validos
    if (err.number >= 50001 && err.number <= 50099) {
      return res.status(400).json({
        error: err.message
      });
    }

    // Este código aparece si el método de pago no cumple la restricción de la tabla
    if (err.number === 547) {
      return res.status(400).json({
        error: 'Datos inválidos o método de pago no permitido (EFECTIVO, TRANSFERENCIA, TARJETA).'
      });
    }

    console.error('Error en POST /api/pagos:', err);
    return res.status(500).json({ error: 'Error al registrar el abono.' });
  }
});

module.exports = router;