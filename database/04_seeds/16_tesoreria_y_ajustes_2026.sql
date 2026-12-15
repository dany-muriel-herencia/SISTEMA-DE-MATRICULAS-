-- =============================================================================
-- SEED 16: Tesorería Multiverso (7 Facultades) + Ajustes de Consistencia 2026-II
-- =============================================================================
-- Idempotente y sin cambios al DDL/MR ni triggers:
--   1) Corrige el cruce de aula en LAB-01 (19.084E3-A pasa a AULA-06 libre).
--   2) Completa contactos de emergencia y datos base en fichas médicas de ESIS.
--   3) Añade 2 conceptos TUPA vigentes (TUPA-CON-03, TUPA-EXT-04).
--   4) Carga 43 órdenes de pago en 2026-II (42 alumnos, 6 por cada facultad)
--      cubriendo PENDIENTE, VENCIDO, FRACCIONADO y PAGADO con boletas QR.
--   Contraseña estándar de los alumnos de prueba: Est2026*
-- =============================================================================

USE bd_matricula_universitaria;
SET NAMES utf8mb4;

START TRANSACTION;

-- -----------------------------------------------------------------------------
-- 1) Corregir único cruce de aula 2026-II: 19.084E3 sección A (LAB-01 -> AULA-06)
-- -----------------------------------------------------------------------------
SET @id_aula_06 := (SELECT id_aula FROM aulas WHERE codigo_aula = 'AULA-06' LIMIT 1);

UPDATE secciones s
INNER JOIN cursos c ON c.id_curso = s.id_curso
SET s.id_aula = @id_aula_06
WHERE s.id_periodo = 2
  AND c.codigo_curso = '19.084E3'
  AND s.codigo_seccion = 'A'
  AND @id_aula_06 IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2) Completar contacto de emergencia en fichas médicas de ESIS sin datos
-- -----------------------------------------------------------------------------
UPDATE ficha_medica fm
INNER JOIN estudiantes e ON e.id_estudiante = fm.id_estudiante
INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
SET
    fm.contacto_emergencia_nombre   = CONCAT('Familiar ', SUBSTRING_INDEX(u.apellidos, ' ', 1)),
    fm.contacto_emergencia_telefono = CONCAT('952', LPAD(MOD(e.id_estudiante * 7919, 1000000), 6, '0')),
    fm.peso_kg                      = COALESCE(fm.peso_kg, 64.00),
    fm.talla_m                      = COALESCE(fm.talla_m, 1.68),
    fm.alergias                     = COALESCE(NULLIF(TRIM(fm.alergias), ''), 'Ninguna'),
    fm.antecedentes_medicos         = COALESCE(NULLIF(TRIM(fm.antecedentes_medicos), ''), 'Sin antecedentes relevantes')
WHERE fm.contacto_emergencia_nombre IS NULL
   OR TRIM(fm.contacto_emergencia_nombre) = '';

-- -----------------------------------------------------------------------------
-- 3) Conceptos TUPA adicionales
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO conceptos_pago (codigo_tupa, nombre, monto, tipo, vigente) VALUES
('TUPA-CON-03', 'Constancia de Matrícula y Estudios', 15.00, 'CONSTANCIA', 1),
('TUPA-EXT-04', 'Recargo por Matrícula Extemporánea', 25.00, 'PENALIDAD', 1);

-- -----------------------------------------------------------------------------
-- 4) 43 órdenes de pago en 2026-II (42 alumnos: 6 por cada una de las 7 facultades)
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_tesoreria_casos;
CREATE TEMPORARY TABLE tmp_tesoreria_casos (
    ord INT PRIMARY KEY,
    codigo_univ VARCHAR(20) NOT NULL,
    codigo_tupa VARCHAR(15) NOT NULL,
    estado_objetivo VARCHAR(20) NOT NULL,
    dias_venc INT NOT NULL,
    monto_pagado DECIMAL(8,2) NOT NULL,
    metodo_pago VARCHAR(20) NULL,
    nro_operacion VARCHAR(60) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO tmp_tesoreria_casos (ord, codigo_univ, codigo_tupa, estado_objetivo, dias_venc, monto_pagado, metodo_pago, nro_operacion) VALUES
-- FAIN (ESIS)
( 1, '2011-119056', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
( 2, '2012-36146',  'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
( 3, '2012-36146',  'TUPA-CAR-02', 'PENDIENTE',   20,  0.00, NULL,            NULL),
( 4, '2012-36178',  'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
( 5, '2015-119066', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'VENTANILLA',    'VENT-2026-2001'),
( 6, '2016-119057', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'BANCO',         'BN-2026-2002'),
( 7, '2017-119007', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TARJETA',       'POS-2026-2003'),
-- FCAG (AGRON / VETZ)
( 8, '2021-105001', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
( 9, '2021-105002', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(10, '2021-105003', 'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
(11, '2021-105004', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'VENTANILLA',    'VENT-2026-2004'),
(12, '2021-105005', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TRANSFERENCIA', 'TRF-2026-2005'),
(13, '2021-106001', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'VENTANILLA',    'VENT-2026-2006'),
-- FCJE (DERECHO / CONTAB)
(14, '2020-113001', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(15, '2020-113002', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(16, '2020-113003', 'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
(17, '2020-113004', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'BANCO',         'BN-2026-2007'),
(18, '2020-113005', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'BANCO',         'BN-2026-2008'),
(19, '2021-111001', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TARJETA',       'POS-2026-2009'),
-- FECH (EDUMAT / EDUSOC)
(20, '2021-124001', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(21, '2021-124002', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(22, '2021-124003', 'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
(23, '2021-125001', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'TRANSFERENCIA', 'TRF-2026-2010'),
(24, '2021-125002', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TRANSFERENCIA', 'TRF-2026-2011'),
(25, '2021-125003', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'VENTANILLA',    'VENT-2026-2012'),
-- FIAG (CIVIL / GEOGEOT)
(26, '2021-134001', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(27, '2021-134002', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(28, '2021-134003', 'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
(29, '2021-134004', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'TARJETA',       'POS-2026-2013'),
(30, '2021-134005', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'BANCO',         'BN-2026-2014'),
(31, '2021-135001', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TARJETA',       'POS-2026-2015'),
-- FACS (MEDHUM / OBST)
(32, '2020-121001', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(33, '2020-121002', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(34, '2020-121003', 'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
(35, '2020-121004', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'VENTANILLA',    'VENT-2026-2016'),
(36, '2020-121005', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TRANSFERENCIA', 'TRF-2026-2017'),
(37, '2021-118001', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'VENTANILLA',    'VENT-2026-2018'),
-- FACI (BIOMICRO)
(38, '2021-115001', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(39, '2021-115002', 'TUPA-MAT-01', 'PENDIENTE',   15,  0.00, NULL,            NULL),
(40, '2021-115003', 'TUPA-MAT-01', 'VENCIDO',    -10,  0.00, NULL,            NULL),
(41, '2021-115004', 'TUPA-MAT-01', 'FRACCIONADO', 15, 20.00, 'BANCO',         'BN-2026-2019'),
(42, '2021-115005', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'BANCO',         'BN-2026-2020'),
(43, '2021-115006', 'TUPA-MAT-01', 'PAGADO',      15, 35.00, 'TARJETA',       'POS-2026-2021');

-- Insertar deudas sin duplicar
INSERT INTO deudas_estudiante (id_estudiante, id_concepto, id_periodo, monto, estado, fecha_vencimiento)
SELECT
    e.id_estudiante,
    cp.id_concepto,
    2,
    cp.monto,
    IF(t.estado_objetivo = 'VENCIDO', 'PENDIENTE', t.estado_objetivo),
    DATE_ADD(CURDATE(), INTERVAL t.dias_venc DAY)
FROM tmp_tesoreria_casos t
INNER JOIN estudiantes e ON e.codigo_universitario = t.codigo_univ
INNER JOIN conceptos_pago cp ON cp.codigo_tupa = t.codigo_tupa
WHERE NOT EXISTS (
    SELECT 1
    FROM deudas_estudiante d
    WHERE d.id_estudiante = e.id_estudiante
      AND d.id_concepto   = cp.id_concepto
      AND d.id_periodo    = 2
      AND d.estado       <> 'ANULADO'
)
ORDER BY t.ord ASC;

-- Insertar pagos para FRACCIONADO y PAGADO
INSERT IGNORE INTO pagos (id_deuda, id_estudiante, id_admin, monto_pagado, metodo_pago, nro_operacion)
SELECT
    d.id_deuda,
    e.id_estudiante,
    1,
    t.monto_pagado,
    t.metodo_pago,
    t.nro_operacion
FROM tmp_tesoreria_casos t
INNER JOIN estudiantes e ON e.codigo_universitario = t.codigo_univ
INNER JOIN conceptos_pago cp ON cp.codigo_tupa = t.codigo_tupa
INNER JOIN deudas_estudiante d
    ON d.id_estudiante = e.id_estudiante
   AND d.id_concepto   = cp.id_concepto
   AND d.id_periodo    = 2
   AND d.estado       <> 'ANULADO'
WHERE t.monto_pagado > 0
  AND NOT EXISTS (
      SELECT 1 FROM pagos p2 WHERE p2.id_deuda = d.id_deuda
  )
ORDER BY t.ord ASC;

-- Emitir boletas B001 con hash SHA-256 automático por trg_comprobantes_hash_qr
SET @max_corr := COALESCE((SELECT MAX(correlativo) FROM comprobantes WHERE serie = 'B001'), 100);

INSERT INTO comprobantes (id_pago, serie, correlativo, tipo_comprobante, monto_total, hash_qr)
SELECT
    p.id_pago,
    'B001',
    @max_corr + ROW_NUMBER() OVER (ORDER BY p.id_pago),
    'BOLETA',
    p.monto_pagado,
    NULL
FROM pagos p
LEFT JOIN comprobantes c ON c.id_pago = p.id_pago
WHERE c.id_comprobante IS NULL
ORDER BY p.id_pago ASC;

DROP TEMPORARY TABLE IF EXISTS tmp_tesoreria_casos;

COMMIT;
