require('dotenv').config();
const sql = require('mssql');

// Mantengo una sola conexión compartida para las consultas de la API
let poolPromise;

// DB_ENCRYPT también acepta valores comunes como "1" o "yes"
function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === '') {
    return defaultValue;
  }

  return ['true', '1', 'yes', 'si', 'sí'].includes(
    String(value).trim().toLowerCase()
  );
}

async function getPool() {
  if (!poolPromise) {
    const encrypt = parseBoolean(process.env.DB_ENCRYPT, false);

    if (
      !process.env.DB_SERVER ||
      !process.env.DB_NAME ||
      !process.env.DB_USER ||
      !process.env.DB_PASSWORD
    ) {
      throw new Error(
        'Faltan variables de conexion SQL Server: DB_SERVER, DB_NAME, DB_USER y DB_PASSWORD'
      );
    }

    const config = {
      server: process.env.DB_SERVER,
      port: Number(process.env.DB_PORT || 1433),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      options: {
        encrypt,
        trustServerCertificate: true
      },
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
      }
    };

    poolPromise = sql.connect(config);
  }

  try {
    return await poolPromise;
  } catch (error) {
    // Si la conexión falla, permito que el siguiente intento la cree de nuevo
    poolPromise = undefined;
    throw error;
  }
}

module.exports = {
  sql,
  getPool
};