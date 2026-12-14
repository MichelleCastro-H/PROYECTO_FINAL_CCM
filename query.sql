CREATE DATABASE ControlAsociacionDB;
GO
USE ControlAsociacionDB;
GO

CREATE TABLE usuarios (
    id_usuario INT IDENTITY(1,1) PRIMARY KEY,
    numero_socio VARCHAR(20) NULL,
    nombre_completo VARCHAR(120) NOT NULL,
    correo VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(15) NOT NULL CHECK (rol IN ('ADMIN', 'MIEMBRO')),
    cuota_mensual_base DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (cuota_mensual_base >= 0),
    activo BIT NOT NULL DEFAULT 1,
    fecha_registro DATETIME NOT NULL DEFAULT GETDATE()
);

CREATE UNIQUE INDEX UQ_usuarios_numero_socio 
ON usuarios(numero_socio) WHERE numero_socio IS NOT NULL;

CREATE TABLE cargos (
    id_cargo INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario INT NOT NULL FOREIGN KEY REFERENCES usuarios(id_usuario),
    tipo_cargo VARCHAR(20) NOT NULL CHECK (tipo_cargo IN ('CUOTA_MENSUAL', 'EXTRAORDINARIO')),
    concepto VARCHAR(150) NOT NULL,
    periodo_mes TINYINT NULL CHECK (periodo_mes BETWEEN 1 AND 12),
    periodo_anio SMALLINT NULL CHECK (periodo_anio >= 2000),
    monto_total DECIMAL(10,2) NOT NULL CHECK (monto_total > 0),
    monto_pagado DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (monto_pagado >= 0),
    saldo_pendiente AS (monto_total - monto_pagado) PERSISTED,
    estatus VARCHAR(15) NOT NULL DEFAULT 'PENDIENTE' CHECK (estatus IN ('PENDIENTE', 'PARCIAL', 'LIQUIDADO')),
    fecha_emision DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    fecha_vencimiento DATE NULL,
    CONSTRAINT CK_cargos_montos CHECK (monto_pagado <= monto_total)
);

CREATE UNIQUE INDEX UQ_cuota_mensual_periodo 
ON cargos(id_usuario, periodo_mes, periodo_anio) 
WHERE tipo_cargo = 'CUOTA_MENSUAL';

CREATE TABLE pagos (
    id_pago INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario INT NOT NULL FOREIGN KEY REFERENCES usuarios(id_usuario),
    registrado_por INT NOT NULL FOREIGN KEY REFERENCES usuarios(id_usuario),
    fecha_pago DATETIME NOT NULL DEFAULT GETDATE(),
    monto_total_recibido DECIMAL(10,2) NOT NULL CHECK (monto_total_recibido > 0),
    metodo_pago VARCHAR(20) NOT NULL CHECK (metodo_pago IN ('EFECTIVO', 'TRANSFERENCIA', 'TARJETA')),
    referencia VARCHAR(80) NULL
);

CREATE TABLE detalle_pagos (
    id_detalle INT IDENTITY(1,1) PRIMARY KEY,
    id_pago INT NOT NULL FOREIGN KEY REFERENCES pagos(id_pago),
    id_cargo INT NOT NULL FOREIGN KEY REFERENCES cargos(id_cargo),
    monto_abonado DECIMAL(10,2) NOT NULL CHECK (monto_abonado > 0)
);

CREATE TABLE egresos (
    id_egreso INT IDENTITY(1,1) PRIMARY KEY,
    registrado_por INT NOT NULL FOREIGN KEY REFERENCES usuarios(id_usuario),
    concepto VARCHAR(150) NOT NULL,
    categoria VARCHAR(60) NOT NULL,
    monto DECIMAL(10,2) NOT NULL CHECK (monto > 0),
    fecha_egreso DATETIME NOT NULL DEFAULT GETDATE(),
    comprobante_ref VARCHAR(100) NULL
);


CREATE PROCEDURE sp_RegistrarAbono
    @id_usuario INT,
    @registrado_por INT,
    @id_cargo INT,
    @monto_abonado DECIMAL(10,2),
    @metodo_pago VARCHAR(20),
    @referencia VARCHAR(80) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @saldo_actual DECIMAL(10,2);
        DECLARE @dueno_cargo INT;

        
        SELECT @saldo_actual = saldo_pendiente, @dueno_cargo = id_usuario
        FROM cargos WITH (UPDLOCK)
        WHERE id_cargo = @id_cargo;

        IF @saldo_actual IS NULL
            THROW 50001, 'El cargo especificado no existe.', 1;

        IF @dueno_cargo <> @id_usuario
            THROW 50002, 'El cargo no pertenece al socio seleccionado.', 1;

        IF @monto_abonado > @saldo_actual
            THROW 50003, 'El abono excede el saldo pendiente del cargo.', 1;

        INSERT INTO pagos (id_usuario, registrado_por, monto_total_recibido, metodo_pago, referencia)
        VALUES (@id_usuario, @registrado_por, @monto_abonado, @metodo_pago, @referencia);

        DECLARE @nuevo_id_pago INT = SCOPE_IDENTITY();

        INSERT INTO detalle_pagos (id_pago, id_cargo, monto_abonado)
        VALUES (@nuevo_id_pago, @id_cargo, @monto_abonado);

        UPDATE cargos
        SET monto_pagado = monto_pagado + @monto_abonado,
            estatus = CASE 
                        WHEN (monto_pagado + @monto_abonado) = monto_total THEN 'LIQUIDADO'
                        ELSE 'PARCIAL'
                      END
        WHERE id_cargo = @id_cargo;

        COMMIT TRANSACTION;
        SELECT @nuevo_id_pago AS id_pago_generado, 'OK' AS mensaje;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO



DECLARE @FechaInicio DATE = '2026-03-01';
DECLARE @FechaFin DATE = '2026-03-31';

WITH Resumen AS (
    SELECT
        ISNULL((SELECT SUM(monto_total_recibido) FROM pagos WHERE fecha_pago < CAST(@FechaInicio AS DATETIME)), 0) -
        ISNULL((SELECT SUM(monto) FROM egresos WHERE fecha_egreso < CAST(@FechaInicio AS DATETIME)), 0) AS saldo_inicial,

        ISNULL((SELECT SUM(monto_total_recibido) FROM pagos 
                WHERE fecha_pago >= CAST(@FechaInicio AS DATETIME) 
                  AND fecha_pago < DATEADD(DAY, 1, CAST(@FechaFin AS DATETIME))), 0) AS ingresos_periodo,

        ISNULL((SELECT SUM(monto) FROM egresos 
                WHERE fecha_egreso >= CAST(@FechaInicio AS DATETIME) 
                  AND fecha_egreso < DATEADD(DAY, 1, CAST(@FechaFin AS DATETIME))), 0) AS egresos_periodo
)
SELECT 
    saldo_inicial,
    ingresos_periodo,
    egresos_periodo,
    (ingresos_periodo - egresos_periodo) AS flujo_neto_periodo,
    (saldo_inicial + ingresos_periodo - egresos_periodo) AS saldo_final_caja
FROM Resumen;


INSERT INTO usuarios (numero_socio, nombre_completo, correo, password_hash, rol, cuota_mensual_base, activo)
VALUES
(NULL, 'Admin General', 'admin@asociacion.com', '$2a$10$8xuX5atTzjQvsLrs1CxRnemnhX4sZLbZhl4JF0tFiQEweixELf3u2', 'ADMIN', 0.00, 1),
('SOC-001', 'Michelle', 'michelle@asociacion.com', '$2a$10$8xuX5atTzjQvsLrs1CxRnemnhX4sZLbZhl4JF0tFiQEweixELf3u2', 'MIEMBRO', 500.00, 1);