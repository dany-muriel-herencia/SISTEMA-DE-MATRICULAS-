USE bd_matricula_universitaria;
SET NAMES utf8mb4;

-- =============================================================================
-- SEED 07: Egresados ESIS (15 nuevos egresados + Kárdex completo 219/219 cr.)
-- =============================================================================
-- Idempotente:
--   1) Asegura secciones históricas ('H') en id_periodo = 1 para ciclos 1..10
--      de ESIS-2023 (id_plan = 3).
--   2) Inserta 15 egresados nuevos (promociones 2018-2021) con credenciales
--      propias (Est2026*) y ficha médica completa.
--   3) Completa el Kárdex al 100% (ciclos 1..10, todos los obligatorios +
--      1 electivo distinto según MOD(id_estudiante, 3) en ciclos 8, 9 y 10)
--      para TODOS los egresados de ESIS-2023 (los 57 existentes + 15 nuevos),
--      recalculando creditos_aprobados = 219, promedio_ponderado y
--      promedio_semestre_anterior reales (12.50 .. 18.50).
-- =============================================================================

SET @app_id_admin = 1;

-- -----------------------------------------------------------------------------
-- 1. Asegurar secciones históricas ('H') en id_periodo = 1 (2026-I)
--    para TODOS los ciclos 1..10 de ESIS-2023 (id_plan = 3)
-- -----------------------------------------------------------------------------
SET @v_doc_hist_egr = (
    SELECT COALESCE(
        (SELECT s.id_docente FROM secciones s WHERE s.id_periodo = 1 AND s.codigo_seccion = 'H' LIMIT 1),
        (SELECT u.id_usuario FROM usuarios u WHERE u.id_rol = 2 ORDER BY u.id_usuario LIMIT 1)
    )
);
SET @v_aula_hist_egr = (
    SELECT COALESCE(
        (SELECT s.id_aula FROM secciones s WHERE s.id_periodo = 1 AND s.codigo_seccion = 'H' LIMIT 1),
        (SELECT MIN(a.id_aula) FROM aulas a)
    )
);

INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT DISTINCT
    1,
    mc.id_curso,
    @v_aula_hist_egr,
    @v_doc_hist_egr,
    'H',
    'MANANA',
    500,
    0,
    0
FROM malla_curricular mc
WHERE mc.id_plan = 3
  AND mc.ciclo <= 10;

-- -----------------------------------------------------------------------------
-- 2. Insertar 15 nuevos usuarios EGRESADOS (id_rol = 3, clave: Est2026*)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO usuarios (
    codigo_usuario, email_institucional, password_hash,
    nombres, apellidos, dni, id_rol, estado
) VALUES
('2018-119801', 'lamendozae@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Luis Alberto',     'Mendoza Espinoza',   '74910001', 3, 'ACTIVO'),
('2018-119802', 'kmquispeco@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Karla Milagros',   'Quispe Condori',     '74910002', 3, 'ACTIVO'),
('2018-119803', 'jrmamanito@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Jorge Renato',     'Mamani Torres',      '74910003', 3, 'ACTIVO'),
('2019-119804', 'vpchuraal@unjbg.edu.pe',   SHA2('Est2026*', 256), 'Valeria Patricia', 'Chura Alarcón',      '74910004', 3, 'ACTIVO'),
('2019-119805', 'dfcalizayav@unjbg.edu.pe', SHA2('Est2026*', 256), 'Diego Fernando',   'Calizaya Vargas',    '74910005', 3, 'ACTIVO'),
('2019-119806', 'afcutipahu@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Andrea Fiorella',  'Cutipa Huanca',      '74910006', 3, 'ACTIVO'),
('2019-119807', 'rgfloresap@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Rodrigo Gabriel',  'Flores Apaza',       '74910007', 3, 'ACTIVO'),
('2020-119808', 'cnlozavill@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Camila Nicole',    'Loza Villalba',      '74910008', 3, 'ACTIVO'),
('2020-119809', 'baatencionc@unjbg.edu.pe', SHA2('Est2026*', 256), 'Bruno Alexander',  'Atencio Copa',       '74910009', 3, 'ACTIVO'),
('2020-119810', 'scvilcapaz@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Sofía Celeste',    'Vilca Paz',          '74910010', 3, 'ACTIVO'),
('2020-119811', 'mhparedesl@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Mauricio Hernán',  'Paredes Laura',      '74910011', 3, 'ACTIVO'),
('2021-119812', 'lgriveraca@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Luciana Gabriela', 'Rivera Cáceres',     '74910012', 3, 'ACTIVO'),
('2021-119813', 'jatapacori@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Sebastián Arturo', 'Tapia Cori',         '74910013', 3, 'ACTIVO'),
('2021-119814', 'dmvallejom@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Daniela Marisol',  'Vallejos Miranda',   '74910014', 3, 'ACTIVO'),
('2021-119815', 'efcentenoj@unjbg.edu.pe',  SHA2('Est2026*', 256), 'Eduardo Fabián',   'Centeno Jiménez',    '74910015', 3, 'ACTIVO');

-- -----------------------------------------------------------------------------
-- 3. Insertar filas en estudiantes (ESIS-2023, ciclo 10, EGRESADO)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO estudiantes (
    id_usuario, id_escuela, id_plan, codigo_universitario,
    anio_ingreso, modalidad_ingreso, ciclo_actual, estado_academico,
    promedio_ponderado, promedio_semestre_anterior, creditos_aprobados
)
SELECT
    u.id_usuario,
    1,
    3,
    u.codigo_usuario,
    CAST(LEFT(u.codigo_usuario, 4) AS UNSIGNED),
    CASE MOD(u.id_usuario, 4)
        WHEN 0 THEN 'EXAMEN ORDINARIO'
        WHEN 1 THEN 'CEPU'
        WHEN 2 THEN 'PRIMEROS PUESTOS'
        ELSE 'EXAMEN EXTRAORDINARIO'
    END,
    10,
    'EGRESADO',
    14.00,
    14.00,
    219
FROM usuarios u
WHERE u.codigo_usuario BETWEEN '2018-119801' AND '2021-119815'
  AND u.id_rol = 3;

-- -----------------------------------------------------------------------------
-- 4. Insertar fichas médicas completas para los 15 egresados nuevos
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO ficha_medica (
    id_estudiante, grupo_sanguineo, peso_kg, talla_m, alergias,
    antecedentes_medicos, contacto_emergencia_nombre, contacto_emergencia_telefono,
    apto_medico, fecha_examen
)
SELECT
    e.id_estudiante,
    ELT(1 + MOD(e.id_estudiante, 6), 'O+', 'A+', 'B+', 'O-', 'A-', 'AB+'),
    56.00 + MOD(e.id_estudiante * 3, 22),
    1.58 + (MOD(e.id_estudiante * 2, 18) * 0.01),
    IF(MOD(e.id_estudiante, 5) = 0, 'Rinitis alérgica leve', 'Ninguna'),
    'Sin antecedentes patológicos de riesgo.',
    CONCAT('Familiar de ', SUBSTRING_INDEX(u.apellidos, ' ', 1)),
    CONCAT('952', LPAD(100000 + MOD(e.id_estudiante * 7919, 899999), 6, '0')),
    1,
    '2025-11-15'
FROM estudiantes e
INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
WHERE e.codigo_universitario BETWEEN '2018-119801' AND '2021-119815';

-- -----------------------------------------------------------------------------
-- 5. Completar Kárdex al 100% (219/219 cr.) para TODOS los EGRESADOS ESIS-2023
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_egr_esis;
CREATE TEMPORARY TABLE tmp_egr_esis (
    id_estudiante     INT UNSIGNED NOT NULL PRIMARY KEY,
    id_matricula_hist INT UNSIGNED NULL,
    electivo_c8       SMALLINT UNSIGNED NOT NULL,
    electivo_c9       SMALLINT UNSIGNED NOT NULL,
    electivo_c10      SMALLINT UNSIGNED NOT NULL,
    rango_perfil      TINYINT UNSIGNED NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_egr_esis (
    id_estudiante, electivo_c8, electivo_c9, electivo_c10, rango_perfil
)
SELECT
    e.id_estudiante,
    66 + MOD(e.id_estudiante, 3),
    74 + MOD(e.id_estudiante, 3),
    83 + MOD(e.id_estudiante, 3),
    MOD(e.id_estudiante, 3) -- 0: Quinto superior | 1: Tercio superior | 2: Regular egresado
FROM estudiantes e
WHERE e.id_plan = 3
  AND e.estado_academico = 'EGRESADO';

INSERT IGNORE INTO matriculas (
    id_estudiante, id_periodo, tipo_matricula, estado,
    total_creditos, creditos_adicionales, fecha_matricula, nro_constancia
)
SELECT
    t.id_estudiante,
    1,
    'REGULAR',
    'CONFIRMADA',
    219,
    0,
    '2026-04-01 09:00:00',
    CONCAT('HIST-EGR-', LPAD(t.id_estudiante, 5, '0'))
FROM tmp_egr_esis t;

UPDATE tmp_egr_esis t
INNER JOIN matriculas m
    ON m.id_estudiante = t.id_estudiante
   AND m.id_periodo = 1
SET t.id_matricula_hist = m.id_matricula;

DELETE dm
FROM detalle_matricula dm
INNER JOIN tmp_egr_esis t ON t.id_matricula_hist = dm.id_matricula;

DROP TEMPORARY TABLE IF EXISTS tmp_sec_hist_egr;
CREATE TEMPORARY TABLE tmp_sec_hist_egr (
    id_curso   SMALLINT UNSIGNED NOT NULL PRIMARY KEY,
    id_seccion INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_sec_hist_egr (id_curso, id_seccion)
SELECT s.id_curso, MIN(s.id_seccion)
FROM secciones s
WHERE s.id_periodo = 1
  AND s.codigo_seccion = 'H'
GROUP BY s.id_curso;

INSERT INTO detalle_matricula (
    id_matricula, id_seccion, estado, nota_final, nota_teoria, nota_practica, origen
)
SELECT
    t.id_matricula_hist,
    shm.id_seccion,
    'INSCRITO',
    CASE t.rango_perfil
        WHEN 0 THEN 16.00 + MOD(t.id_estudiante * 3 + c.id_curso * 5, 6) * 0.50 -- 16.00 .. 18.50
        WHEN 1 THEN 14.50 + MOD(t.id_estudiante * 5 + c.id_curso * 3, 5) * 0.50 -- 14.50 .. 16.50
        ELSE        12.50 + MOD(t.id_estudiante * 7 + c.id_curso * 3, 5) * 0.50 -- 12.50 .. 14.50
    END AS nota_final,
    NULL,
    NULL,
    'PRIMERA_VEZ'
FROM tmp_egr_esis t
INNER JOIN malla_curricular mc
    ON mc.id_plan = 3
   AND mc.ciclo <= 10
INNER JOIN cursos c
    ON c.id_curso = mc.id_curso
INNER JOIN tmp_sec_hist_egr shm
    ON shm.id_curso = c.id_curso
WHERE c.tipo = 'OBLIGATORIO'
   OR c.id_curso IN (t.electivo_c8, t.electivo_c9, t.electivo_c10);

-- -----------------------------------------------------------------------------
-- 6. Recalcular métricas reales en matriculas y estudiantes (219/219 cr.)
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_egr_metricas;
CREATE TEMPORARY TABLE tmp_egr_metricas (
    id_estudiante         INT UNSIGNED NOT NULL PRIMARY KEY,
    total_creditos_hist   TINYINT UNSIGNED NOT NULL,
    creditos_aprob_calc   SMALLINT UNSIGNED NOT NULL,
    promedio_pond_calc    DECIMAL(4,2) NOT NULL,
    promedio_c10_calc     DECIMAL(4,2) NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_egr_metricas (
    id_estudiante, total_creditos_hist, creditos_aprob_calc, promedio_pond_calc, promedio_c10_calc
)
SELECT
    t.id_estudiante,
    LEAST(SUM(c.creditos), 255) AS total_creditos_hist,
    SUM(c.creditos) AS creditos_aprob_calc,
    ROUND(SUM(dm.nota_final * c.creditos) / NULLIF(SUM(c.creditos), 0), 2) AS promedio_pond_calc,
    ROUND(
        SUM(CASE WHEN mc.ciclo = 10 THEN dm.nota_final * c.creditos ELSE 0 END)
        / NULLIF(SUM(CASE WHEN mc.ciclo = 10 THEN c.creditos ELSE 0 END), 0),
        2
    ) AS promedio_c10_calc
FROM tmp_egr_esis t
INNER JOIN detalle_matricula dm ON dm.id_matricula = t.id_matricula_hist
INNER JOIN secciones s          ON s.id_seccion = dm.id_seccion
INNER JOIN cursos c             ON c.id_curso = s.id_curso
INNER JOIN malla_curricular mc  ON mc.id_plan = 3 AND mc.id_curso = c.id_curso
GROUP BY t.id_estudiante;

UPDATE matriculas m
INNER JOIN tmp_egr_esis t      ON t.id_matricula_hist = m.id_matricula
INNER JOIN tmp_egr_metricas tm ON tm.id_estudiante = t.id_estudiante
SET m.total_creditos = tm.total_creditos_hist;

UPDATE estudiantes e
INNER JOIN tmp_egr_metricas tm ON tm.id_estudiante = e.id_estudiante
SET e.ciclo_actual               = 10,
    e.estado_academico           = 'EGRESADO',
    e.creditos_aprobados         = tm.creditos_aprob_calc,
    e.promedio_ponderado         = tm.promedio_pond_calc,
    e.promedio_semestre_anterior = tm.promedio_c10_calc;

DROP TEMPORARY TABLE IF EXISTS tmp_egr_metricas;
DROP TEMPORARY TABLE IF EXISTS tmp_sec_hist_egr;
DROP TEMPORARY TABLE IF EXISTS tmp_egr_esis;

SET @app_id_admin = NULL;
