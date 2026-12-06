-- =============================================================================
-- Ambientes reales, docente adicional y horarios oficiales ESIS (Período 2026-II)
-- + Base histórica convalidada en 2026-I para desbloqueo de prerrequisitos
-- Script 100% idempotente: conserva aulas y secciones demo existentes.
-- =============================================================================
USE bd_matricula_universitaria;
SET NAMES utf8mb4;

START TRANSACTION;

-- -----------------------------------------------------------------------------
-- 1) Registro de los 12 ambientes reales de ESIS (id_facultad = 1)
-- -----------------------------------------------------------------------------
INSERT INTO aulas (id_facultad, codigo_aula, nombre, tipo, aforo_maximo, equipamiento, estado)
VALUES
    (1, 'AULA-01', 'Aula 01 - Pabellón ESIS',        'TEORIA',      45, 'Pizarra acrílica, Proyector multimedia',    'DISPONIBLE'),
    (1, 'AULA-02', 'Aula 02 - Pabellón ESIS',        'TEORIA',      45, 'Pizarra acrílica, Proyector multimedia',    'DISPONIBLE'),
    (1, 'AULA-03', 'Aula 03 - Pabellón ESIS',        'TEORIA',      45, 'Pizarra acrílica, Proyector multimedia',    'DISPONIBLE'),
    (1, 'AULA-04', 'Aula 04 - Pabellón ESIS',        'TEORIA',      45, 'Pizarra acrílica, Proyector multimedia',    'DISPONIBLE'),
    (1, 'AULA-05', 'Aula 05 - Pabellón ESIS',        'TEORIA',      45, 'Pizarra acrílica, Proyector multimedia',    'DISPONIBLE'),
    (1, 'AULA-06', 'Aula 06 - Pabellón ESIS',        'TEORIA',      45, 'Pizarra acrílica, Proyector multimedia',    'DISPONIBLE'),
    (1, 'LAB-01',  'Laboratorio 01 - ESIS',          'LABORATORIO', 35, '35 PCs Core i7, Proyector, Red Gigabit',    'DISPONIBLE'),
    (1, 'LAB-02',  'Laboratorio 02 - ESIS',          'LABORATORIO', 35, '35 PCs Core i7, Proyector, Red Gigabit',    'DISPONIBLE'),
    (1, 'LAB-03',  'Laboratorio 03 - ESIS',          'LABORATORIO', 35, '35 PCs Core i7, Proyector, Red Gigabit',    'DISPONIBLE'),
    (1, 'LAB-04',  'Laboratorio 04 - ESIS',          'LABORATORIO', 35, '35 PCs Core i7, Proyector, Red Gigabit',    'DISPONIBLE'),
    (1, 'LAB-06',  'Laboratorio 06 - ESIS',          'LABORATORIO', 35, '35 PCs Core i7, Proyector, Red Gigabit',    'DISPONIBLE'),
    (1, 'LAB-FIS', 'Laboratorio de Física - UNJBG',  'LABORATORIO', 35, 'Mesas y equipos de práctica de Física',     'DISPONIBLE')
ON DUPLICATE KEY UPDATE
    nombre       = VALUES(nombre),
    tipo         = VALUES(tipo),
    aforo_maximo = VALUES(aforo_maximo),
    equipamiento = VALUES(equipamiento),
    estado       = 'DISPONIBLE';

-- -----------------------------------------------------------------------------
-- 2) Docente adicional detectado en horario oficial 2do ciclo-A
-- -----------------------------------------------------------------------------
INSERT INTO usuarios (codigo_usuario, email_institucional, password_hash, nombres, apellidos, dni, id_rol, estado)
VALUES
    ('DOC-341', 'ctarapah@unjbg.edu.pe', SHA2('Doc2026*', 256), 'Cecilio Tomas', 'Tarapa Huanca', '47000041', 2, 'ACTIVO')
ON DUPLICATE KEY UPDATE
    nombres   = VALUES(nombres),
    apellidos = VALUES(apellidos),
    estado    = 'ACTIVO';

-- -----------------------------------------------------------------------------
-- 3) Secciones (86) y bloques horarios oficiales en período activo 2026-II (id_periodo = 2)
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_sec_esis;
CREATE TEMPORARY TABLE tmp_sec_esis (
    codigo_curso   VARCHAR(15) NOT NULL,
    codigo_seccion VARCHAR(5)  NOT NULL,
    turno          ENUM('MANANA','TARDE','NOCHE') NOT NULL,
    codigo_aula    VARCHAR(15) NOT NULL,
    codigo_docente VARCHAR(20) NOT NULL,
    PRIMARY KEY (codigo_curso, codigo_seccion)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

INSERT INTO tmp_sec_esis (codigo_curso, codigo_seccion, turno, codigo_aula, codigo_docente) VALUES
    -- A) ESIS-2026 — 2do ciclo (14 secciones)
    ('19.02508', 'A', 'MANANA', 'AULA-02', 'DOC-335'),
    ('19.02508', 'B', 'TARDE',  'AULA-02', 'DOC-337'),
    ('19.02509', 'A', 'MANANA', 'AULA-02', 'DOC-336'),
    ('19.02509', 'B', 'TARDE',  'AULA-02', 'DOC-336'),
    ('19.02510', 'A', 'MANANA', 'AULA-02', 'DOC-334'),
    ('19.02510', 'B', 'TARDE',  'AULA-02', 'DOC-339'),
    ('19.02511', 'A', 'MANANA', 'AULA-02', 'DOC-333'),
    ('19.02511', 'B', 'TARDE',  'AULA-02', 'DOC-338'),
    ('19.02512', 'A', 'MANANA', 'AULA-02', 'DOC-341'),
    ('19.02512', 'B', 'TARDE',  'AULA-02', 'DOC-340'),
    ('19.02513', 'A', 'MANANA', 'AULA-02', 'DOC-329'),
    ('19.02513', 'B', 'TARDE',  'AULA-02', 'DOC-329'),
    ('19.02514', 'A', 'MANANA', 'AULA-02', 'DOC-310'),
    ('19.02514', 'B', 'TARDE',  'AULA-02', 'DOC-304'),

    -- B) ESIS-2023 — 2do ciclo (14 secciones)
    ('19.02408', 'A', 'MANANA', 'AULA-05', 'DOC-335'),
    ('19.02408', 'B', 'TARDE',  'AULA-05', 'DOC-337'),
    ('19.02409', 'A', 'MANANA', 'AULA-05', 'DOC-336'),
    ('19.02409', 'B', 'TARDE',  'AULA-05', 'DOC-336'),
    ('19.02410', 'A', 'MANANA', 'AULA-05', 'DOC-334'),
    ('19.02410', 'B', 'TARDE',  'AULA-05', 'DOC-339'),
    ('19.02411', 'A', 'MANANA', 'AULA-05', 'DOC-331'),
    ('19.02411', 'B', 'TARDE',  'AULA-05', 'DOC-328'),
    ('19.02412', 'A', 'MANANA', 'AULA-05', 'DOC-333'),
    ('19.02412', 'B', 'TARDE',  'AULA-05', 'DOC-338'),
    ('19.02413', 'A', 'MANANA', 'AULA-05', 'DOC-329'),
    ('19.02413', 'B', 'TARDE',  'AULA-05', 'DOC-329'),
    ('19.02414', 'A', 'MANANA', 'AULA-05', 'DOC-310'),
    ('19.02414', 'B', 'TARDE',  'AULA-05', 'DOC-304'),

    -- C) ESIS-2023 — 4to ciclo (12 secciones)
    ('19.04421', 'A', 'MANANA', 'AULA-04', 'DOC-308'),
    ('19.04421', 'B', 'TARDE',  'AULA-04', 'DOC-313'),
    ('19.04422', 'A', 'MANANA', 'AULA-04', 'DOC-319'),
    ('19.04422', 'B', 'TARDE',  'AULA-04', 'DOC-315'),
    ('19.04423', 'A', 'MANANA', 'AULA-04', 'DOC-302'),
    ('19.04423', 'B', 'TARDE',  'AULA-04', 'DOC-314'),
    ('19.04424', 'A', 'MANANA', 'AULA-04', 'DOC-332'),
    ('19.04424', 'B', 'TARDE',  'AULA-04', 'DOC-332'),
    ('19.04425', 'A', 'MANANA', 'AULA-04', 'DOC-331'),
    ('19.04425', 'B', 'TARDE',  'AULA-04', 'DOC-328'),
    ('19.04426', 'A', 'MANANA', 'AULA-04', 'DOC-330'),
    ('19.04426', 'B', 'TARDE',  'AULA-04', 'DOC-330'),

    -- D) ESIS-2023 — 6to ciclo (12 secciones)
    ('19.06432', 'A', 'MANANA', 'AULA-03', 'DOC-313'),
    ('19.06432', 'B', 'TARDE',  'AULA-03', 'DOC-308'),
    ('19.06433', 'A', 'MANANA', 'AULA-03', 'DOC-320'),
    ('19.06433', 'B', 'TARDE',  'AULA-03', 'DOC-321'),
    ('19.06434', 'A', 'MANANA', 'AULA-03', 'DOC-304'),
    ('19.06434', 'B', 'TARDE',  'AULA-03', 'DOC-310'),
    ('19.06435', 'A', 'MANANA', 'AULA-03', 'DOC-310'),
    ('19.06435', 'B', 'TARDE',  'AULA-03', 'DOC-309'),
    ('19.06436', 'A', 'MANANA', 'AULA-03', 'DOC-306'),
    ('19.06436', 'B', 'TARDE',  'AULA-03', 'DOC-316'),
    ('19.06437', 'A', 'MANANA', 'AULA-03', 'DOC-311'),
    ('19.06437', 'B', 'TARDE',  'AULA-03', 'DOC-308'),

    -- E) ESIS-2023 — 8vo ciclo (16 secciones)
    ('19.08444', 'A', 'MANANA', 'AULA-06', 'DOC-305'),
    ('19.08444', 'B', 'TARDE',  'AULA-06', 'DOC-321'),
    ('19.08445', 'A', 'MANANA', 'AULA-06', 'DOC-306'),
    ('19.08445', 'B', 'TARDE',  'AULA-06', 'DOC-305'),
    ('19.08446', 'A', 'MANANA', 'AULA-06', 'DOC-314'),
    ('19.08446', 'B', 'TARDE',  'AULA-06', 'DOC-321'),
    ('19.08447', 'A', 'MANANA', 'AULA-06', 'DOC-311'),
    ('19.08447', 'B', 'TARDE',  'AULA-06', 'DOC-307'),
    ('19.08448', 'A', 'MANANA', 'AULA-06', 'DOC-317'),
    ('19.08448', 'B', 'TARDE',  'AULA-06', 'DOC-315'),
    ('19.084E1', 'A', 'MANANA', 'LAB-06',  'DOC-318'),
    ('19.084E1', 'B', 'TARDE',  'LAB-02',  'DOC-307'),
    ('19.084E2', 'A', 'MANANA', 'LAB-02',  'DOC-312'),
    ('19.084E2', 'B', 'TARDE',  'LAB-01',  'DOC-309'),
    ('19.084E3', 'A', 'MANANA', 'LAB-01',  'DOC-311'),
    ('19.084E3', 'B', 'TARDE',  'LAB-06',  'DOC-317'),

    -- F) ESIS-2023 — 10mo ciclo (18 secciones)
    ('19.10454', 'A', 'MANANA', 'AULA-01', 'DOC-319'),
    ('19.10454', 'B', 'TARDE',  'AULA-01', 'DOC-306'),
    ('19.10455', 'A', 'MANANA', 'LAB-01',  'DOC-302'),
    ('19.10455', 'B', 'TARDE',  'LAB-02',  'DOC-312'),
    ('19.10456', 'A', 'MANANA', 'AULA-01', 'DOC-318'),
    ('19.10456', 'B', 'TARDE',  'AULA-01', 'DOC-320'),
    ('19.10457', 'A', 'MANANA', 'AULA-01', 'DOC-307'),
    ('19.10457', 'B', 'TARDE',  'AULA-01', 'DOC-317'),
    ('19.10458', 'A', 'MANANA', 'AULA-01', 'DOC-319'),
    ('19.10458', 'B', 'TARDE',  'AULA-01', 'DOC-303'),
    ('19.10459', 'A', 'MANANA', 'AULA-01', 'DOC-317'),
    ('19.10459', 'B', 'TARDE',  'AULA-01', 'DOC-312'),
    ('19.104E7', 'A', 'MANANA', 'LAB-01',  'DOC-314'),
    ('19.104E7', 'B', 'TARDE',  'LAB-01',  'DOC-301'),
    ('19.104E8', 'A', 'MANANA', 'LAB-02',  'DOC-320'),
    ('19.104E8', 'B', 'TARDE',  'LAB-02',  'DOC-318'),
    ('19.104E9', 'A', 'MANANA', 'LAB-03',  'DOC-315'),
    ('19.104E9', 'B', 'TARDE',  'LAB-03',  'DOC-316');

INSERT INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT
    2,
    c.id_curso,
    a.id_aula,
    u.id_usuario,
    t.codigo_seccion,
    t.turno,
    40,
    0,
    0
FROM tmp_sec_esis t
INNER JOIN cursos c   ON c.codigo_curso = t.codigo_curso
INNER JOIN aulas a    ON a.codigo_aula  = t.codigo_aula
INNER JOIN usuarios u ON u.codigo_usuario = t.codigo_docente
ON DUPLICATE KEY UPDATE
    id_aula        = VALUES(id_aula),
    id_docente     = VALUES(id_docente),
    turno          = VALUES(turno),
    vacantes_total = VALUES(vacantes_total);

DROP TEMPORARY TABLE IF EXISTS tmp_hor_esis;
CREATE TEMPORARY TABLE tmp_hor_esis (
    codigo_curso   VARCHAR(15) NOT NULL,
    codigo_seccion VARCHAR(5)  NOT NULL,
    dia_semana     ENUM('LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO') NOT NULL,
    hora_inicio    TIME NOT NULL,
    hora_fin       TIME NOT NULL,
    PRIMARY KEY (codigo_curso, codigo_seccion, dia_semana, hora_inicio)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

INSERT INTO tmp_hor_esis (codigo_curso, codigo_seccion, dia_semana, hora_inicio, hora_fin) VALUES
    -- A) ESIS-2026 — 2do ciclo
    ('19.02508', 'A', 'JUEVES',    '08:40:00', '10:20:00'),
    ('19.02508', 'A', 'VIERNES',   '12:00:00', '13:40:00'),
    ('19.02508', 'B', 'JUEVES',    '13:40:00', '15:20:00'),
    ('19.02508', 'B', 'VIERNES',   '15:20:00', '17:00:00'),
    ('19.02509', 'A', 'MIERCOLES', '10:20:00', '13:40:00'),
    ('19.02509', 'B', 'LUNES',     '17:00:00', '20:20:00'),
    ('19.02510', 'A', 'VIERNES',   '07:00:00', '10:20:00'),
    ('19.02510', 'B', 'LUNES',     '15:20:00', '17:00:00'),
    ('19.02510', 'B', 'JUEVES',    '18:40:00', '20:20:00'),
    ('19.02511', 'A', 'LUNES',     '07:00:00', '08:40:00'),
    ('19.02511', 'A', 'MARTES',    '07:00:00', '08:40:00'),
    ('19.02511', 'A', 'MIERCOLES', '07:00:00', '08:40:00'),
    ('19.02511', 'B', 'MIERCOLES', '13:40:00', '15:20:00'),
    ('19.02511', 'B', 'VIERNES',   '13:40:00', '15:20:00'),
    ('19.02512', 'A', 'MARTES',    '12:00:00', '13:40:00'),
    ('19.02512', 'A', 'VIERNES',   '10:20:00', '12:00:00'),
    ('19.02512', 'B', 'MARTES',    '18:40:00', '20:20:00'),
    ('19.02512', 'B', 'VIERNES',   '17:00:00', '18:40:00'),
    ('19.02513', 'A', 'LUNES',     '10:20:00', '12:00:00'),
    ('19.02513', 'A', 'MARTES',    '10:20:00', '12:00:00'),
    ('19.02513', 'A', 'JUEVES',    '10:20:00', '12:00:00'),
    ('19.02513', 'B', 'MARTES',    '17:00:00', '18:40:00'),
    ('19.02513', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.02513', 'B', 'JUEVES',    '17:00:00', '18:40:00'),
    ('19.02514', 'A', 'LUNES',     '08:40:00', '10:20:00'),
    ('19.02514', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.02514', 'A', 'MIERCOLES', '08:40:00', '10:20:00'),
    ('19.02514', 'B', 'MARTES',    '15:20:00', '17:00:00'),
    ('19.02514', 'B', 'MIERCOLES', '15:20:00', '17:00:00'),
    ('19.02514', 'B', 'JUEVES',    '15:20:00', '17:00:00'),

    -- B) ESIS-2023 — 2do ciclo
    ('19.02408', 'A', 'JUEVES',    '08:40:00', '10:20:00'),
    ('19.02408', 'A', 'VIERNES',   '12:00:00', '13:40:00'),
    ('19.02408', 'B', 'JUEVES',    '13:40:00', '15:20:00'),
    ('19.02408', 'B', 'VIERNES',   '15:20:00', '17:00:00'),
    ('19.02409', 'A', 'MIERCOLES', '10:20:00', '13:40:00'),
    ('19.02409', 'B', 'LUNES',     '17:00:00', '20:20:00'),
    ('19.02410', 'A', 'VIERNES',   '07:00:00', '10:20:00'),
    ('19.02410', 'B', 'LUNES',     '15:20:00', '17:00:00'),
    ('19.02410', 'B', 'JUEVES',    '18:40:00', '20:20:00'),
    ('19.02411', 'A', 'MARTES',    '12:00:00', '13:40:00'),
    ('19.02411', 'A', 'VIERNES',   '10:20:00', '12:00:00'),
    ('19.02411', 'B', 'MARTES',    '18:40:00', '20:20:00'),
    ('19.02411', 'B', 'VIERNES',   '17:00:00', '18:40:00'),
    ('19.02412', 'A', 'LUNES',     '07:00:00', '08:40:00'),
    ('19.02412', 'A', 'MARTES',    '07:00:00', '08:40:00'),
    ('19.02412', 'A', 'MIERCOLES', '07:00:00', '08:40:00'),
    ('19.02412', 'B', 'MIERCOLES', '13:40:00', '15:20:00'),
    ('19.02412', 'B', 'VIERNES',   '13:40:00', '15:20:00'),
    ('19.02413', 'A', 'LUNES',     '10:20:00', '12:00:00'),
    ('19.02413', 'A', 'MARTES',    '10:20:00', '12:00:00'),
    ('19.02413', 'A', 'JUEVES',    '10:20:00', '12:00:00'),
    ('19.02413', 'B', 'MARTES',    '17:00:00', '18:40:00'),
    ('19.02413', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.02413', 'B', 'JUEVES',    '17:00:00', '18:40:00'),
    ('19.02414', 'A', 'LUNES',     '08:40:00', '10:20:00'),
    ('19.02414', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.02414', 'A', 'MIERCOLES', '08:40:00', '10:20:00'),
    ('19.02414', 'B', 'MARTES',    '15:20:00', '17:00:00'),
    ('19.02414', 'B', 'MIERCOLES', '15:20:00', '17:00:00'),
    ('19.02414', 'B', 'JUEVES',    '15:20:00', '17:00:00'),

    -- C) ESIS-2023 — 4to ciclo
    ('19.04421', 'A', 'MIERCOLES', '10:20:00', '13:40:00'),
    ('19.04421', 'A', 'JUEVES',    '10:20:00', '12:00:00'),
    ('19.04421', 'B', 'LUNES',     '18:40:00', '20:20:00'),
    ('19.04421', 'B', 'MARTES',    '15:20:00', '17:00:00'),
    ('19.04421', 'B', 'MIERCOLES', '15:20:00', '17:00:00'),
    ('19.04422', 'A', 'LUNES',     '09:30:00', '12:00:00'),
    ('19.04422', 'A', 'VIERNES',   '12:00:00', '13:40:00'),
    ('19.04422', 'B', 'JUEVES',    '14:30:00', '17:00:00'),
    ('19.04422', 'B', 'VIERNES',   '13:40:00', '15:20:00'),
    ('19.04423', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.04423', 'A', 'MIERCOLES', '08:40:00', '10:20:00'),
    ('19.04423', 'A', 'JUEVES',    '08:40:00', '10:20:00'),
    ('19.04423', 'B', 'MARTES',    '17:00:00', '18:40:00'),
    ('19.04423', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.04423', 'B', 'JUEVES',    '17:00:00', '18:40:00'),
    ('19.04424', 'A', 'LUNES',     '07:50:00', '09:30:00'),
    ('19.04424', 'A', 'MARTES',    '12:00:00', '13:40:00'),
    ('19.04424', 'B', 'MARTES',    '13:40:00', '15:20:00'),
    ('19.04424', 'B', 'MIERCOLES', '13:40:00', '15:20:00'),
    ('19.04425', 'A', 'MARTES',    '10:20:00', '12:00:00'),
    ('19.04425', 'A', 'VIERNES',   '07:00:00', '09:30:00'),
    ('19.04425', 'B', 'LUNES',     '16:10:00', '18:40:00'),
    ('19.04425', 'B', 'MIERCOLES', '18:40:00', '20:20:00'),
    ('19.04426', 'A', 'JUEVES',    '12:00:00', '13:40:00'),
    ('19.04426', 'A', 'VIERNES',   '09:30:00', '12:00:00'),
    ('19.04426', 'B', 'LUNES',     '13:40:00', '16:10:00'),
    ('19.04426', 'B', 'VIERNES',   '15:20:00', '17:00:00'),

    -- D) ESIS-2023 — 6to ciclo
    ('19.06432', 'A', 'LUNES',     '07:00:00', '08:40:00'),
    ('19.06432', 'A', 'LUNES',     '12:00:00', '13:40:00'),
    ('19.06432', 'A', 'MARTES',    '07:00:00', '08:40:00'),
    ('19.06432', 'B', 'LUNES',     '18:40:00', '20:20:00'),
    ('19.06432', 'B', 'MARTES',    '17:00:00', '20:20:00'),
    ('19.06433', 'A', 'LUNES',     '10:20:00', '12:00:00'),
    ('19.06433', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.06433', 'A', 'VIERNES',   '12:00:00', '13:40:00'),
    ('19.06433', 'B', 'MARTES',    '13:40:00', '15:20:00'),
    ('19.06433', 'B', 'JUEVES',    '13:40:00', '17:00:00'),
    ('19.06434', 'A', 'LUNES',     '08:40:00', '10:20:00'),
    ('19.06434', 'A', 'MIERCOLES', '08:40:00', '10:20:00'),
    ('19.06434', 'B', 'LUNES',     '15:20:00', '17:00:00'),
    ('19.06434', 'B', 'MARTES',    '15:20:00', '17:00:00'),
    ('19.06435', 'A', 'JUEVES',    '08:40:00', '10:20:00'),
    ('19.06435', 'A', 'VIERNES',   '08:40:00', '12:00:00'),
    ('19.06435', 'B', 'JUEVES',    '17:00:00', '18:40:00'),
    ('19.06435', 'B', 'VIERNES',   '15:20:00', '18:40:00'),
    ('19.06436', 'A', 'MIERCOLES', '10:20:00', '12:00:00'),
    ('19.06436', 'A', 'JUEVES',    '12:00:00', '13:40:00'),
    ('19.06436', 'B', 'MIERCOLES', '15:20:00', '17:00:00'),
    ('19.06436', 'B', 'VIERNES',   '13:40:00', '15:20:00'),
    ('19.06437', 'A', 'MARTES',    '10:20:00', '12:00:00'),
    ('19.06437', 'A', 'JUEVES',    '10:20:00', '12:00:00'),
    ('19.06437', 'B', 'LUNES',     '17:00:00', '18:40:00'),
    ('19.06437', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),

    -- E) ESIS-2023 — 8vo ciclo
    ('19.08444', 'A', 'MARTES',    '10:20:00', '12:00:00'),
    ('19.08444', 'A', 'JUEVES',    '08:40:00', '10:20:00'),
    ('19.08444', 'A', 'VIERNES',   '08:40:00', '10:20:00'),
    ('19.08444', 'B', 'LUNES',     '15:20:00', '17:00:00'),
    ('19.08444', 'B', 'MARTES',    '15:20:00', '17:00:00'),
    ('19.08444', 'B', 'VIERNES',   '15:20:00', '17:00:00'),
    ('19.08445', 'A', 'MIERCOLES', '07:50:00', '09:30:00'),
    ('19.08445', 'A', 'JUEVES',    '10:20:00', '12:00:00'),
    ('19.08445', 'B', 'MARTES',    '13:40:00', '15:20:00'),
    ('19.08445', 'B', 'JUEVES',    '13:40:00', '15:20:00'),
    ('19.08446', 'A', 'LUNES',     '11:10:00', '13:40:00'),
    ('19.08446', 'A', 'MARTES',    '07:00:00', '08:40:00'),
    ('19.08446', 'B', 'LUNES',     '13:40:00', '15:20:00'),
    ('19.08446', 'B', 'MIERCOLES', '14:30:00', '17:00:00'),
    ('19.08447', 'A', 'MIERCOLES', '09:30:00', '12:00:00'),
    ('19.08447', 'A', 'VIERNES',   '10:20:00', '12:00:00'),
    ('19.08447', 'B', 'JUEVES',    '15:20:00', '17:50:00'),
    ('19.08447', 'B', 'VIERNES',   '17:00:00', '18:40:00'),
    ('19.08448', 'A', 'MARTES',    '12:00:00', '13:40:00'),
    ('19.08448', 'A', 'MIERCOLES', '12:00:00', '13:40:00'),
    ('19.08448', 'B', 'LUNES',     '17:00:00', '18:40:00'),
    ('19.08448', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.084E1', 'A', 'LUNES',     '08:40:00', '11:10:00'),
    ('19.084E1', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.084E1', 'B', 'MARTES',    '17:00:00', '19:30:00'),
    ('19.084E1', 'B', 'VIERNES',   '18:40:00', '20:20:00'),
    ('19.084E2', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.084E2', 'A', 'MIERCOLES', '07:00:00', '07:50:00'),
    ('19.084E2', 'A', 'JUEVES',    '07:00:00', '08:40:00'),
    ('19.084E2', 'B', 'MARTES',    '17:00:00', '19:30:00'),
    ('19.084E2', 'B', 'VIERNES',   '18:40:00', '20:20:00'),
    ('19.084E3', 'A', 'LUNES',     '08:40:00', '11:10:00'),
    ('19.084E3', 'A', 'MARTES',    '08:40:00', '10:20:00'),
    ('19.084E3', 'B', 'MARTES',    '17:00:00', '19:30:00'),
    ('19.084E3', 'B', 'VIERNES',   '18:40:00', '20:20:00'),

    -- F) ESIS-2023 — 10mo ciclo
    ('19.10454', 'A', 'LUNES',     '12:00:00', '13:40:00'),
    ('19.10454', 'A', 'MARTES',    '10:20:00', '12:00:00'),
    ('19.10454', 'A', 'JUEVES',    '07:00:00', '08:40:00'),
    ('19.10454', 'B', 'LUNES',     '15:20:00', '17:00:00'),
    ('19.10454', 'B', 'MARTES',    '17:00:00', '18:40:00'),
    ('19.10454', 'B', 'MIERCOLES', '15:20:00', '17:00:00'),
    ('19.10455', 'A', 'LUNES',     '10:20:00', '12:00:00'),
    ('19.10455', 'A', 'MIERCOLES', '10:20:00', '12:00:00'),
    ('19.10455', 'B', 'JUEVES',    '18:40:00', '22:00:00'),
    ('19.10456', 'A', 'MARTES',    '12:00:00', '13:40:00'),
    ('19.10456', 'A', 'JUEVES',    '10:20:00', '12:00:00'),
    ('19.10456', 'A', 'VIERNES',   '09:30:00', '11:10:00'),
    ('19.10456', 'B', 'LUNES',     '18:40:00', '20:20:00'),
    ('19.10456', 'B', 'MIERCOLES', '18:40:00', '20:20:00'),
    ('19.10456', 'B', 'VIERNES',   '18:40:00', '20:20:00'),
    ('19.10457', 'A', 'LUNES',     '08:40:00', '10:20:00'),
    ('19.10457', 'A', 'VIERNES',   '07:00:00', '09:30:00'),
    ('19.10457', 'B', 'LUNES',     '17:00:00', '18:40:00'),
    ('19.10457', 'B', 'VIERNES',   '16:10:00', '18:40:00'),
    ('19.10458', 'A', 'MARTES',    '07:50:00', '10:20:00'),
    ('19.10458', 'A', 'JUEVES',    '08:40:00', '10:20:00'),
    ('19.10458', 'B', 'MARTES',    '14:30:00', '17:00:00'),
    ('19.10458', 'B', 'JUEVES',    '15:20:00', '17:00:00'),
    ('19.10459', 'A', 'VIERNES',   '11:10:00', '13:40:00'),
    ('19.10459', 'B', 'MARTES',    '18:40:00', '21:10:00'),
    ('19.104E7', 'A', 'LUNES',     '07:00:00', '08:40:00'),
    ('19.104E7', 'A', 'MIERCOLES', '07:50:00', '10:20:00'),
    ('19.104E7', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.104E7', 'B', 'JUEVES',    '17:00:00', '18:40:00'),
    ('19.104E8', 'A', 'LUNES',     '07:00:00', '08:40:00'),
    ('19.104E8', 'A', 'MIERCOLES', '07:50:00', '10:20:00'),
    ('19.104E8', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.104E8', 'B', 'JUEVES',    '17:00:00', '18:40:00'),
    ('19.104E9', 'A', 'LUNES',     '07:00:00', '08:40:00'),
    ('19.104E9', 'A', 'MIERCOLES', '07:50:00', '10:20:00'),
    ('19.104E9', 'B', 'MIERCOLES', '17:00:00', '18:40:00'),
    ('19.104E9', 'B', 'JUEVES',    '17:00:00', '18:40:00');

DELETE hs
FROM horarios_seccion hs
INNER JOIN secciones s     ON s.id_seccion = hs.id_seccion
INNER JOIN cursos c        ON c.id_curso = s.id_curso
INNER JOIN tmp_sec_esis ts ON ts.codigo_curso = c.codigo_curso AND ts.codigo_seccion = s.codigo_seccion
WHERE s.id_periodo = 2;

INSERT INTO horarios_seccion (id_seccion, dia_semana, hora_inicio, hora_fin)
SELECT
    s.id_seccion,
    th.dia_semana,
    th.hora_inicio,
    th.hora_fin
FROM tmp_hor_esis th
INNER JOIN cursos c    ON c.codigo_curso = th.codigo_curso
INNER JOIN secciones s ON s.id_periodo = 2 AND s.id_curso = c.id_curso AND s.codigo_seccion = th.codigo_seccion;

-- -----------------------------------------------------------------------------
-- 4) Base histórica convalidada en período cerrado 2026-I (id_periodo = 1)
--    Desbloquea prerrequisitos para estudiantes ESIS-2023 y ESIS-2026
-- -----------------------------------------------------------------------------
SELECT id_aula INTO @aula_hist FROM aulas WHERE codigo_aula = 'AULA-01' LIMIT 1;
SELECT id_usuario INTO @doc_hist FROM usuarios WHERE codigo_usuario = 'DOC-301' LIMIT 1;

-- Secciones históricas 'H' en 2026-I para cursos de ciclos 1..9 (ESIS-2023) y ciclo 1 (ESIS-2026)
INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT DISTINCT
    1,
    mc.id_curso,
    @aula_hist,
    @doc_hist,
    'H',
    'MANANA',
    500,
    0,
    0
FROM malla_curricular mc
WHERE (mc.id_plan = 3 AND mc.ciclo BETWEEN 1 AND 9)
   OR (mc.id_plan = 4 AND mc.ciclo = 1);

-- Cabecera de matrícula histórica en 2026-I para estudiantes activos de ESIS-2023 / ESIS-2026
INSERT IGNORE INTO matriculas (
    id_estudiante, id_periodo, tipo_matricula, estado, total_creditos, nro_constancia
)
SELECT
    e.id_estudiante,
    1,
    'REGULAR',
    'CONFIRMADA',
    22,
    CONCAT('HIST-2026-I-', e.id_estudiante)
FROM estudiantes e
LEFT JOIN matriculas m_ex
    ON m_ex.id_estudiante = e.id_estudiante
   AND m_ex.id_periodo = 1
WHERE e.id_plan IN (3, 4)
  AND e.estado_academico <> 'EGRESADO'
  AND m_ex.id_matricula IS NULL;

-- Detalle de cursos convalidados previos al ciclo par objetivo
INSERT IGNORE INTO detalle_matricula (
    id_matricula, id_seccion, estado, nota_final, origen
)
SELECT
    m.id_matricula,
    s.id_seccion,
    'CONVALIDADO',
    14.00,
    'PRIMERA_VEZ'
FROM estudiantes e
INNER JOIN matriculas m
    ON m.id_estudiante = e.id_estudiante
   AND m.id_periodo = 1
   AND m.estado <> 'ANULADA'
INNER JOIN malla_curricular mc
    ON mc.id_plan = e.id_plan
   AND mc.ciclo <= CASE
       WHEN e.id_plan = 4 THEN 1
       WHEN e.ciclo_actual <= 2 THEN 1
       WHEN e.ciclo_actual <= 4 THEN 3
       WHEN e.ciclo_actual <= 6 THEN 5
       WHEN e.ciclo_actual <= 8 THEN 7
       ELSE 9
   END
INNER JOIN secciones s
    ON s.id_periodo = 1
   AND s.id_curso = mc.id_curso
   AND s.codigo_seccion = 'H'
WHERE e.id_plan IN (3, 4)
  AND e.estado_academico <> 'EGRESADO';

DROP TEMPORARY TABLE IF EXISTS tmp_hor_esis;
DROP TEMPORARY TABLE IF EXISTS tmp_sec_esis;

COMMIT;
