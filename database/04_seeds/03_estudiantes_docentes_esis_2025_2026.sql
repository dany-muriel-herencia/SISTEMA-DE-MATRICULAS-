-- =============================================================================
-- Padrón Oficial ESIS UNJBG (Docentes Tutores + Estudiantes 2025 y 2026)
-- Fuentes:
--   1) RF. Nro. 10629 Anexo Padrón de Distribución de Tutorados 2026 ESIS (359 alumnos)
--   2) Tutoría ESIS 2025 actualizado al 20250512 (complemento histórico único)
-- Script idempotente — no rompe datos DEMO ni tests de integración.
-- =============================================================================
USE bd_matricula_universitaria;
SET NAMES utf8mb4;

START TRANSACTION;

SELECT id_plan INTO @plan_2023 FROM planes_estudio WHERE id_escuela = 1 AND codigo_plan = 'ESIS-2023' LIMIT 1;
SELECT id_plan INTO @plan_2026 FROM planes_estudio WHERE id_escuela = 1 AND codigo_plan = 'ESIS-2026' LIMIT 1;

-- -----------------------------------------------------------------------------
-- 1) Limpieza de colisiones con códigos demo semilla (conserva IDs, correos y Kárdex)
-- -----------------------------------------------------------------------------
UPDATE usuarios
SET codigo_usuario = CONCAT('DEMO-', LPAD(id_usuario - 10, 3, '0'))
WHERE id_usuario BETWEEN 11 AND 20
  AND codigo_usuario LIKE '2024-1190%';

UPDATE estudiantes
SET codigo_universitario = CONCAT('DEMO-', LPAD(id_estudiante, 3, '0'))
WHERE id_estudiante BETWEEN 1 AND 10
  AND codigo_universitario LIKE '2024-1190%';

-- Actualizar alumno real ya creado (id_usuario=28 / id_estudiante=17 -> Franklin Anahua)
UPDATE usuarios
SET codigo_usuario = '2024-119055',
    nombres        = 'Franklin Cristofier',
    apellidos      = 'Anahua Cahuachia'
WHERE id_usuario = 28
  AND email_institucional = 'fcanahuac@unjbg.edu.pe';

UPDATE estudiantes
SET codigo_universitario = '2024-119055',
    id_plan              = @plan_2023,
    anio_ingreso         = 2024,
    ciclo_actual         = 4
WHERE id_estudiante = 17;

-- Liberar código 2026-119002 del usuario de prueba anonimo@unjbg.edu.pe
UPDATE usuarios
SET codigo_usuario = 'DEMO-018'
WHERE id_usuario = 29
  AND codigo_usuario = '2026-119002';

UPDATE estudiantes
SET codigo_universitario = 'DEMO-018'
WHERE id_estudiante = 18
  AND codigo_universitario = '2026-119002';

-- -----------------------------------------------------------------------------
-- 2) Los 11 Docentes Tutores reales de ESIS (clave: Doc2026*)
-- -----------------------------------------------------------------------------
INSERT INTO usuarios (codigo_usuario, email_institucional, password_hash, nombres, apellidos, dni, id_rol, estado)
VALUES
    ('DOC-301', 'etayaa@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Edgar Aurelio',     'Taya Acosta',       '47000001', 2, 'ACTIVO'),
    ('DOC-302', 'ehinojosar@unjbg.edu.pe', SHA2('Doc2026*', 256), 'Edwin Antonio',     'Hinojosa Ramos',    '47000002', 2, 'ACTIVO'),
    ('DOC-303', 'eosco@unjbg.edu.pe',      SHA2('Doc2026*', 256), 'Erbert Francisco',  'Osco Mamani',       '47000003', 2, 'ACTIVO'),
    ('DOC-304', 'hmbarrazav@unjbg.edu.pe', SHA2('Doc2026*', 256), 'Hugo Manuel',       'Barraza Vizcarra',  '47000004', 2, 'ACTIVO'),
    ('DOC-305', 'acorim@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Ana Silvia',        'Cori Moron',        '47000005', 2, 'ACTIVO'),
    ('DOC-306', 'ksupog@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Karin Yanet',       'Supo Gavancho',     '47000006', 2, 'ACTIVO'),
    ('DOC-307', 'mcohailag@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Milagros Gleny',    'Cohaila Gonzales',  '47000007', 2, 'ACTIVO'),
    ('DOC-308', 'gmalagat@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Gianfranco Alexey', 'Málaga Tejada',     '47000008', 2, 'ACTIVO'),
    ('DOC-309', 'osantanac@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Oliver Israel',     'Santana Carbajal',  '47000009', 2, 'ACTIVO'),
    ('DOC-310', 'aloaizaf@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Arnold Christian',  'Loaiza Fabian',     '47000010', 2, 'ACTIVO'),
    ('DOC-311', 'lmoris@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Luis Johnson Paúl', 'Mori Sosa',         '47000011', 2, 'ACTIVO')
ON DUPLICATE KEY UPDATE
    nombres   = VALUES(nombres),
    apellidos = VALUES(apellidos),
    estado    = 'ACTIVO';

-- -----------------------------------------------------------------------------
-- 3) Carga masiva idempotente de estudiantes ESIS 2025 + 2026 (clave: Est2026*)
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_padron_esis;
CREATE TEMPORARY TABLE tmp_padron_esis (
    ord               INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    codigo            VARCHAR(15) NOT NULL,
    apellidos         VARCHAR(100) NOT NULL,
    nombres           VARCHAR(100) NOT NULL,
    ciclo             TINYINT UNSIGNED NOT NULL,
    email             VARCHAR(100) NOT NULL,
    anio_ingreso      YEAR NOT NULL,
    modalidad         VARCHAR(80) NOT NULL,
    estado_academico  VARCHAR(20) NOT NULL,
    id_plan           SMALLINT UNSIGNED NOT NULL,
    UNIQUE KEY uq_tmp_codigo (codigo),
    UNIQUE KEY uq_tmp_email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

INSERT IGNORE INTO tmp_padron_esis (codigo, apellidos, nombres, ciclo, email, anio_ingreso, modalidad, estado_academico, id_plan) VALUES
    -- =========================================================================
    -- PADRÓN OFICIAL 2026 (RF. Nro. 10629 — 359 estudiantes)
    -- Tutor 1: Dr. Edgar Aurelio Taya Acosta
    -- =========================================================================
    ('2025-119042', 'Gomez Amachi', 'Yamile Naorujsa', 2, 'yngomeza@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119043', 'Humpiri Gonzales', 'Matias Eduardo', 2, 'mhumpirig@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119044', 'Quenta Mamani', 'Jack Alvaro', 3, 'jquentam@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119046', 'Sandoval Santamaria', 'Carlos Jose', 3, 'cjsandovals@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119047', 'Vilcanque Perca', 'Rocio Thalia', 3, 'rvilcanquep@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119048', 'Yana Cayo', 'Elvis Juan', 3, 'ejyanac@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119049', 'Calderon Morales', 'Anghelo Del Piero', 3, 'adcalderonm@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119050', 'Carita Mamani', 'Anil Anthony', 2, 'acaritam@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119051', 'Diaz Chambilla', 'Mayra Nayeli', 3, 'mdiazc@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119052', 'Gomez Salcedo', 'Samuel Alexander', 3, 'sgomezs@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119053', 'Huanca Salcedo', 'Kendra Gwineth', 2, 'khuancas@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119054', 'Mamani Genix', 'Amidwar Jhoel', 3, 'amamanig@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119055', 'Mamani Lima', 'Josue Fernando', 3, 'jfmamanil@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119056', 'Quispe Galarza', 'Alison Paola', 3, 'aquispeg@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119057', 'Sosa Cruz', 'Josue Adrian', 3, 'jasosac@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119058', 'Tapia Paco', 'Maricielo Luz', 3, 'mltapiap@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119059', 'Tonconi Aquino', 'Jhon Bryam', 3, 'jtonconia@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119060', 'Vela Laurente', 'Diesdanderson Dudu', 3, 'dvelal@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119061', 'Caceres Lopez', 'Yaan Patrick', 2, 'ycaceresl@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119033', 'Apaza Choquecota', 'German David', 10, 'gapazac@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119047', 'Mamani Ylasaca', 'César Alexander', 9, 'cesarmy@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119012', 'Chambi Huarachi', 'Josue Christian', 9, 'jcchambih@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119038', 'Laque Cauna', 'Julián Thomy', 9, 'jtlaquec@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119044', 'Cairo Flores', 'Alexander Gabriel', 10, 'agcairof@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119020', 'Arangure Carpio', 'Andree Danilo', 1, 'aarangurec@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119021', 'Condori Vera', 'Joshep Alonso', 1, 'jacondoriv@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119022', 'Falcón Laque', 'Marco Antonio', 1, 'mfalconl@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119023', 'Felix Camacho', 'Mauricio Alex', 1, 'mfelixc@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119024', 'Flores Almonte', 'Imanol Sebastian', 1, 'isfloresa@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119025', 'Laura Velasquez', 'Cristian Erick', 1, 'claurav@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119026', 'Ninaja Hancco', 'Wilson Umesh', 1, 'wninajah@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119027', 'Perlacios Ramos', 'Edinson Yan Sander', 1, 'eperlaciosr@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 2: Dr. Edwin Antonio Hinojosa Ramos
    ('2022-119022', 'Mamani Ancco', 'Jhon Sebastian', 7, 'jmamanianc@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119031', 'Mamani Catari', 'Edison Elar', 5, 'eemcatari@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119032', 'Mamani Chino', 'Fernanda Anahi', 7, 'famchino@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119033', 'Mamani Gonzales', 'Eddy Jeampiere', 4, 'ejmamanig@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119034', 'Mamani Lopez', 'Joel Sebastian', 6, 'jsmamanil@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119035', 'Mamani Peñaloza', 'Eber', 6, 'empenaloza@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119036', 'Mamani Tacora', 'Jhon Alfredo', 6, 'jamamanit@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119037', 'Maquera Laque', 'Jheral Jhosue', 7, 'jjmaqueral@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119038', 'Maquera Mamani', 'Henry Mark', 7, 'hmmmamani@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119039', 'Medina Arohuanca', 'Sergio Helber', 7, 'shmedinaa@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119042', 'Meza Garabito', 'Miguel Alessandro', 7, 'mamezag@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119043', 'Miranda Antezana', 'Roberto Gabriel', 5, 'rgmirandaa@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119044', 'Montoya Holgado', 'David Giraldo', 7, 'dgmontoyah@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119047', 'Navarro Quenta', 'Royfrankly Anthony', 7, 'ranavarroq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2017-130045', 'Obando Huallpa', 'Jorge Enrique', 7, 'jobandoh@unjbg.edu.pe', 2017, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119049', 'Paca Aquino', 'Eduardo Xavier', 7, 'expacaa@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119050', 'Pari Quispe', 'Axel Wilber', 4, 'awpariq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119052', 'Poma Peraza', 'Jose Armando', 6, 'japomap@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119053', 'Puma Ccama', 'Edu Rubinho', 7, 'erpumac@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119054', 'Pumachoqque Chiqui', 'Diego Armando', 7, 'dapumachoqquec@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119056', 'Quispe Condori', 'Sebastian Joshua', 7, 'sjquispec@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119057', 'Quispe Turpo', 'Katherin Neysha', 6, 'knquispet@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119062', 'Tapia Milaveres', 'Abdiel Jean Piere', 6, 'ajtapiam@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119063', 'Ticona Mamani', 'Vladimir Roger', 7, 'vrticonam@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119064', 'Ticona Quispe', 'Victor Rodrigo', 7, 'vrticonaq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119065', 'Vargas Centeno', 'Jarem Manuel', 6, 'jmvargasc@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119066', 'Vargas Chambilla', 'William Yak', 6, 'wyvargasc@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119095', 'Vargas Quispe', 'Fabian Arturo', 7, 'fvargasqui@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119044', 'Gomez Chachaque', 'Joel Joshet', 1, 'jgomezc@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119045', 'Gonzales Alanoca', 'Rodrigo', 1, 'rgonzalesa@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119046', 'Huanca Mamani', 'Adomi Sebastian', 1, 'ashuancam@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119047', 'Huerta Choque', 'Joshua David', 1, 'jdhuertac@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 3: Dr. Erbert Francisco Osco Mamani
    ('2021-119062', 'Anahua Layme', 'Jhon Williams', 9, 'jwanahual@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119003', 'Ancachi Paredes', 'Jeancarlo Rodrigo', 8, 'jancachip@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119006', 'Calderón Calizaya', 'Leticia Lourdes', 10, 'llourdescc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119077', 'Calderón Mamani', 'Dennis Severino', 10, 'dscalderonm@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119009', 'Carrasco Orocollo', 'Sergio Gabriel', 10, 'scarrascoo@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119079', 'Chambi Centeno', 'Diego Emanuel', 9, 'dechambic@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119010', 'Chambi Ururi', 'Diego Ernesto', 10, 'dchambiu@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119104', 'Chambilla Chambilla', 'Hernan Ander', 10, 'hachambillac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119013', 'Chavez Bautista', 'Bryanna Audrey', 10, 'bchavezb@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119049', 'Chicalla Centeno', 'Krisnha Jennyfer', 9, 'kjchicallac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119035', 'Chipana Huarcusi', 'Dann Tito', 10, 'dtchipanah@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119036', 'Chipana Huarcusi', 'Sabay Gonzalo', 10, 'sgchipanah@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119014', 'Choquehuanca Chipana', 'Yahir Sergio', 10, 'ychoquehuancac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119016', 'Cruz Pari', 'Angel Santiago', 10, 'acruzp@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119082', 'Flores Romero', 'Mauricio Daniel', 10, 'mdfloresr@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-121027', 'Chávez Alvarado', 'Pierrette Ahmed Raksel', 4, 'pachaveza@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-177006', 'Copa Romero', 'Gustavo Mario De La Cruz', 5, 'gcopar@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119048', 'Illacutipa Choque', 'Miriam Aydde', 1, 'millacutipac@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119049', 'Mamani Mamani', 'Giovanny Imanol', 1, 'gimamanim@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119050', 'Mamani Paye', 'William Josue', 1, 'wjmamanip@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119051', 'Mamani Quispe', 'Adrian Luis', 1, 'almamaniqu@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119052', 'Mamani Turpo', 'Armando Miguel', 1, 'ammamanit@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119053', 'Orco Huaraya', 'Daniel Kengy', 1, 'dorcoh@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119054', 'Ordoñez Guillermo', 'Johan Jose Jesus', 1, 'jordonezg@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119055', 'Quenta Salluca', 'Jhosselin Rouss', 1, 'jrquentas@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119056', 'Salluca Quispe', 'Alvaro Alejandro', 1, 'asallucaq@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2011-119056', 'Cordova Maquera', 'Jerson Andre', 5, 'jacordovam@unjbg.edu.pe', 2011, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2017-119055', 'Guillermo Mamani', 'Orlando Sergio', 10, 'a_oguillermom@unjbg.edu.pe', 2017, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2018-119036', 'Huanca Huanacune', 'Eddy Elisson', 4, 'ehuancah@unjbg.edu.pe', 2018, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2018-119051', 'Rodriguez Del Carpio', 'Giancarlo', 3, 'grodriguezc@unjbg.edu.pe', 2018, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119006', 'Pino Condori', 'José Luis', 4, 'jlpinoc@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119010', 'Villamonte Yunga', 'Betto Estiwar', 8, 'bevillamontey@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),

    -- Tutor 4: Dr. Hugo Manuel Barraza Vizcarra
    ('2024-119018', 'Aduvire Huanca', 'Patricia Mireya', 5, 'paduvireh@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119039', 'Alvarez Tapia', 'Dante Vicente', 4, 'dalvarezt@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119055', 'Anahua Cahuachia', 'Franklin Cristofier', 4, 'fcanahuac@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119026', 'Apaza Pacompia', 'Jhonel Gerson', 5, 'jgapazap@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119027', 'Arocutipa Mamani', 'Jhosep Rodrigo', 4, 'jarocutipam@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119056', 'Arocutipa Quispe', 'Elvis Ronald', 5, 'earocutipaq@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119001', 'Avalos Mamani', 'David', 2, 'davalosm@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119029', 'Briceño Pihuaycho', 'Fernando Jesus', 3, 'fbricenop@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119011', 'Cachicatari Quito', 'Aron Rene', 5, 'acachicatariq@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119040', 'Calizaya Pariguana', 'River', 4, 'rcalizayapa@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119057', 'Catari Paccoricuna', 'Angel David', 5, 'acatarip@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119041', 'Chambe Mamani', 'Cesar Jimmy', 2, 'cjchambem@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119012', 'Chata Chino', 'Alex Jeanpier', 5, 'achatac@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119042', 'Chicalla Garcia', 'Alexander Fermin Dario', 5, 'achicallag@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119044', 'Choque Onofre', 'Alexandra Valeria', 5, 'achoqueo@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119019', 'Choquehuanca Rafael', 'Ronald', 5, 'rchoquehuancar@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119030', 'Chura Coaquira', 'Luis Fernando', 2, 'lchurac@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119031', 'Condori Caljaro', 'Luis Fernando', 5, 'lfcondoric@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119059', 'Copaja Segura', 'Matias Fabricio', 2, 'mcopajas@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119032', 'Corimaya Chura', 'Stip Leonel Yordy', 5, 'scorimayac@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119060', 'Cruz Llica', 'Luis David', 5, 'lcruzl@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119020', 'Flores Cutipa', 'Alexander Bernabe', 4, 'abfloresc@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119062', 'Flores Hallasi', 'Alison Khiara', 5, 'afloresh@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119033', 'Huaman Huanca', 'Ronald Alexander', 5, 'rhuamanh@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119013', 'Luque Pari', 'Danny Yair', 5, 'dluquep@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119028', 'Pilco Estaña', 'Paul Ismael', 1, 'ppilcoe@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119029', 'Quiñonez Cohaila', 'Josue Alejandro', 1, 'jaquinonezc@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119030', 'Segura Horocollo', 'Roberto Matias', 1, 'rsegurah@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119031', 'Vizcarra Canaza', 'Jair Rodrigo', 1, 'jrvizcarrac@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119032', 'Apaza Huaycani', 'Christopher Sebastian', 1, 'csapazah@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119033', 'Coaquera Ortigozo', 'Kliver George', 1, 'kcoaquerao@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119034', 'Coronado Romero', 'Milagros Vanesa', 1, 'mcoronador@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 5: Dra. Ana Silvia Cori Moron
    ('2023-119001', 'Acero Copaja', 'Carlos Leonel', 7, 'claceroc@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119003', 'Arocutipa Quispe', 'Jhon Alexander', 6, 'jaarocutipaq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119004', 'Arratia Paz', 'Russell Jhean Paul', 7, 'rjarratiap@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119005', 'Böttger Isidro', 'Erik Stephano', 6, 'esbottgeri@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119007', 'Carita Pinchi', 'Nelly Adriana', 7, 'nacaritap@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119008', 'Carta Apaza', 'Pedro Gabriel Pablo', 6, 'pgcartaa@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119009', 'Ccoapaza Quispe', 'Alexander Joel', 7, 'ajccoapazaq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119067', 'Chagua Chique', 'Antony Ronald', 6, 'achuaguac@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119044', 'Choque Alfaro', 'Luis Anthony De Jesus', 6, 'lchoqueal@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119010', 'Choque Palza', 'Oscar Fabian', 4, 'ofchoquep@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119011', 'Chura Mamani', 'Noemí Esther', 7, 'nechuram@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119012', 'Claros Flores', 'Hassan Aramis', 6, 'haclarosf@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119013', 'Condemaita Velasquez', 'Edson Fernando', 7, 'efcondemaitav@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119015', 'Condori Rivera', 'Alexis Erik Ricardo', 6, 'aecondorir@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119016', 'Copaja Huayta', 'Wilbert Raúl', 7, 'wrcopajah@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119017', 'De La Sota Lopez', 'Fabrizzio Steven', 6, 'fsdelasotal@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119018', 'Flores Miranda', 'Cristhian Angel', 6, 'cafloresm@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119019', 'Flores Quispe', 'José Fernando', 4, 'jffloresq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119020', 'González Rivera', 'Pablo Manuel', 7, 'pmgonzalezr@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119021', 'Guerra Quispe', 'Yefersson', 6, 'yguerraq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119022', 'Hancco Calizaya', 'Lizeth', 7, 'lhcalizaya@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119023', 'Huacca Huarzaya', 'Luis Fabrizio', 4, 'lfhuaccah@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119026', 'Huanca Poma', 'Lisbeth Yoselin', 7, 'lyhuancap@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119027', 'Huaracha Bellido', 'Alex Yasmani', 7, 'ayhuarachab@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119028', 'Leyva Garcia', 'Edgar Jampier', 7, 'ejleyvag@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119029', 'Llanos Quispe', 'Dharien Anthony', 5, 'dallanosq@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119037', 'Cervantes Cervantes', 'Luciano Gabriel', 1, 'lgarciac@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119038', 'Layme Quispe', 'Brus Emerson', 1, 'blaymeq@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119039', 'Luque Palomino', 'Alonso Salvador', 1, 'asluquep@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119040', 'Maquera Jilaja', 'Valeria Isabely', 1, 'vmaqueraj@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119042', 'Torres Maquera', 'Fabia Marien', 1, 'ftorresm@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119043', 'Dueñas Mamani', 'Jean Pierre Aymar', 1, 'jduenasm@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 6: Dra. Karin Yanet Supo Gavancho
    ('2024-119014', 'Mamani Casilla', 'Angel Anibal', 5, 'aamamanica@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119015', 'Mamani Ramos', 'Diana Belinda', 4, 'dbmamanir@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119021', 'Mamani Catacora', 'Johan Anibal', 5, 'jamamanica@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119063', 'Mamani Cruz', 'Frank Edson', 5, 'femamanic@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119022', 'Maquera Flores', 'Yhulian Nayeli', 4, 'ynmaqueraf@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119047', 'Maquera Cabrera', 'Ivan', 4, 'imaquerac@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119004', 'Mendoza Flores', 'Jair Mark', 3, 'jmmendozaf@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119005', 'Monroy Fuentes', 'Fabricio Renato', 3, 'fmonroyf@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119034', 'Montalico Llica', 'Arturo Willy', 4, 'amontalicol@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119048', 'Muriel Herencia', 'Dany Ronaldo', 4, 'drmurielh@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119006', 'Nina Estuco', 'William Andre', 5, 'wninae@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119007', 'Ninaja Medina', 'Pedro Pablo', 4, 'pninajam@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119049', 'Ordoño Quispe', 'Hugo Antonio', 4, 'hordonoq@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119035', 'Pacci Perez', 'Giorgini Disalvatore', 4, 'gpaccip@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119008', 'Peñaloza Gutierrez', 'Gabriel Stefano', 3, 'gpenalozag@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119009', 'Pino Rojas', 'Raul Farid Banchello', 5, 'rpinor@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119050', 'Quispe Cama', 'Brayhan Deyvid', 4, 'bdquispec@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119051', 'Quispe Huillca', 'Anette Matiel', 3, 'aquispeh@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119016', 'Ramos Marca', 'Diego Jeancarlos', 5, 'djramosm@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119036', 'Ramos Mamani', 'Alejandra Del Rosario', 4, 'arramosm@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119052', 'Salazar Quispe', 'Willian Arturo', 5, 'wsalazarq@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119023', 'Serrano Yanapa', 'Pedro Czar Paolo', 5, 'pserranoy@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119024', 'Socualaya Feliciano', 'Adrian Eliel', 5, 'asocualayaf@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119038', 'Tellez Mesa', 'Alexander Jesus', 4, 'atellezm@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119064', 'Ticona Fernandez', 'Oscar Alejandro', 5, 'oticonaf@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119025', 'Velez Miranda', 'Luciano Fabricio', 5, 'lvelezm@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119053', 'Vicente Ticona', 'Renzo Julian', 3, 'rvicentet@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119017', 'Vilcanqui Chambi', 'Jose Antonio', 5, 'jvilcanquic@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119054', 'Zegarra Gutierrez', 'Jairo Brayan', 4, 'jzegarrag@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119066', 'Zenteno Sosa', 'Jhon Andrioly', 5, 'jzentenos@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119035', 'Fernandez Ticona', 'Milton Joseph', 1, 'mfernandezt@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119036', 'Foraquita Ingaruca', 'Joseph Anthony', 1, 'jforaquitai@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 7: Dra. Milagros Gleny Cohaila Gonzales
    ('2025-119001', 'Cauna Mamani', 'Cristopher Diego Enrique', 3, 'ccaunam@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119002', 'Chambi Copari', 'Jose Luis', 3, 'jchambic@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119003', 'Contreras Rodriguez', 'Alexander Efrain', 3, 'acontrerasr@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119004', 'Mamani Puma', 'Mathias Rey', 3, 'mrmamanip@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119005', 'Maquera Pilco', 'Josue Santiago', 2, 'jmaquerap@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119006', 'Nina Arocutipa', 'Jose Alonso', 1, 'jninaa@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119007', 'Valdivia Vera', 'Wilfredo', 3, 'wvaldiviav@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119008', 'Vargas Huanca', 'Ever Brayan', 3, 'ebvargash@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119009', 'Arratia Paz', 'Russbell Juan Pablo', 3, 'rjparratiap@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119010', 'Condori Choquecota', 'Javier', 3, 'jcondorich@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119011', 'Huanca Quispe', 'Natalia Lizeth', 2, 'nhuancaq@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119012', 'Mamani Estela', 'Steve Alexander', 3, 'smamanie@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119013', 'Mamani Lopez', 'Felix Yasmani', 3, 'fmamanil@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119014', 'Mamani Mamani', 'Pablo Rodrigo', 3, 'prmamanim@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119017', 'Charaña Jalire', 'Rene David', 3, 'rcharanaj@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119018', 'Chipana Mamani', 'Farid Roy Leo', 3, 'fchipanam@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119019', 'Choque Ruelas', 'Irazema Koraika', 3, 'ichoquer@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119020', 'Estalla Cutipa', 'Rodrigo Branco', 3, 'restallac@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119021', 'Gallardo Sanchez', 'Carlos Aaron', 3, 'cgallardos@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119022', 'Llano Capia', 'Rodrigo Jhoel', 2, 'rllanoc@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2012-36146',  'Maquera Cohaila', 'Jhonatan Jordano', 10, 'jhonatanmc@unjbg.edu.pe', 2012, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2016-119057', 'Lima Pacca', 'Luis Rodolfo', 10, 'llimap@unjbg.edu.pe', 2016, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2017-119007', 'Flores Arratia', 'Cesar Enrique', 9, 'cefloresa@unjbg.edu.pe', 2017, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2018-119061', 'Flores Gómez', 'Mauricio José', 9, 'mfloresg@unjbg.edu.pe', 2018, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119012', 'Torres Quispe', 'Lia Araceli', 1, 'ltorresq@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119013', 'Vilca Pari', 'Carles Antonio', 1, 'cvilcap@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119014', 'Arenas Chura', 'Carlos André', 1, 'carenasc@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119015', 'Calcina Uribe', 'Rodrigo Kenny', 1, 'rcalcinau@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119016', 'Cohaila Fernandez', 'Fabian Guillermo Gabriel', 1, 'fcohailaf@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119017', 'Ramos Quispe', 'Ericka Lizbeth', 1, 'elramosq@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119018', 'Roque Coaquira', 'Zaida Isabel', 1, 'zroquec@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119019', 'Ticona Pilco', 'Erick Anthony', 1, 'eticonap@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 8: Mag. Gianfranco Alexey Málaga Tejada
    ('2022-119011', 'Mamani Astete', 'Snais Ladinson', 9, 'smamaniast@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119078', 'Mamani Murillo', 'Marco Antonio', 4, 'mmamanimur@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119079', 'Mamani Ticona', 'Jair Rodrigo', 8, 'jrmamanitic@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119080', 'Maquera Choque', 'Brayan Nixon', 8, 'bmaqueracho@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119081', 'Maquera Valeriano', 'Joel Abel', 9, 'jmaqueraval@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119082', 'Marin Gonzales', 'Nicolas Arturo', 7, 'nmaringon@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119034', 'Mayta Juli', 'Yerson Manuel', 7, 'ymaytajul@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119012', 'Mena Aguilar', 'Manuel Eduardo', 9, 'mmenaagu@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119023', 'Meneses Medina', 'Norelia Yamile Nayeli', 8, 'nmenesesmed@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119035', 'Nuñez Fuentes', 'Luis Sebastian', 9, 'lnunezfue@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119088', 'Perez Humire', 'Diego Alejandro', 8, 'dperezhum@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119089', 'Pilco Cama', 'Erick Steve', 7, 'epilcocam@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119090', 'Poma Sucso', 'Josue David', 7, 'jpomasuc@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119013', 'Quea Ninaja', 'Lorenz Andres', 9, 'lqueanin@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119051', 'Quispe Lévano', 'Luis Alexander', 4, 'lquispele@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119092', 'Rivero Flores', 'Hayner Joshua', 9, 'hriveroflo@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119014', 'Robles Gonzales', 'Hilder Elvis', 9, 'hroblesgon@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119071', 'Rodriguez Tarqui', 'Luis Enrique', 8, 'lerodriguezt@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119052', 'Roque Huacca', 'Luis Miguel', 9, 'lroquehu@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119093', 'Saira Aguirre', 'Gonzalo Alexis', 8, 'gsairaagu@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119053', 'Sarmiento Mamani', 'Fernando Javier', 8, 'fsarmientoma@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119135', 'Sarmiento Quenta', 'George Anthoni', 8, 'gasarmientoq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119054', 'Sejje Albornoz', 'Mathias Emanuel', 8, 'msejjeal@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119016', 'Ticona Paye', 'Karina Geovana', 9, 'kticonapay@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119030', 'Tito Aparicio', 'Maryori Areli', 5, 'mtitoa@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119036', 'Valdivia Ticona', 'Marco Luis Samuel', 8, 'mvaldiviatic@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119094', 'Valencia Segovia', 'Jonathan Eduardo', 8, 'jvalenciaseg@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119055', 'Vargas Clares', 'Carlos Rodrigo', 8, 'cvargascl@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119037', 'Velasquez Laura', 'Wilberth Mario', 8, 'wvelasquezlau@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119136', 'Velasquez Quenta', 'Christian Baslut', 7, 'cbvelasquezq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119096', 'Vera Espinoza', 'Isaac Alfredo', 8, 'iveraesp@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119097', 'Vicente Bautista', 'Carlos Nulfo', 9, 'cvicentebau@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119038', 'Vilca Quispe', 'Maricielo Angeline', 9, 'mvilcaqui@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119098', 'Vilca Vilca', 'Liset Magaly', 9, 'lvilcavil@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119099', 'Vilca Zurita', 'Reynaldo', 9, 'rvilcazur@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119101', 'Vivanco Laura', 'Angel Eduardo', 9, 'avivancolau@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),

    -- Tutor 9: Mag. Oliver Israel Santana Carbajal
    ('2021-119019', 'Huanca Chambi', 'José Luis', 10, 'jlhuancac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119020', 'Incacoña Ticona', 'Alexander Josué', 10, 'aincaconat@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119086', 'Laura Meza', 'Jose Alejandro', 9, 'jalauram@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119021', 'Llamoca Chura', 'Christopher Liam Piero', 10, 'cllamocac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119018', 'Mamani Condori', 'Jhon William', 9, 'jwmamanic@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119123', 'Mamani Mullo', 'Juan Luis', 8, 'jlmamanim@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119055', 'Meneses Chaupi', 'Grecia Irene', 10, 'gimenesesc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119128', 'Mulluni Jove', 'Jhover Alesandro', 9, 'jamullunij@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2017-119037', 'Paco Suca', 'Erika Judith', 10, 'epacos@unjbg.edu.pe', 2017, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119069', 'Pari Pinto', 'Sven Erick', 10, 'separip@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119088', 'Patricio Callo', 'Eduardo Yack', 8, 'eypatricioc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119059', 'Perez Chique', 'Waldir Ivan', 10, 'wiperezc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2018-119068', 'Ramirez Mamani', 'Jose Carlos', 10, 'joserm@unjbg.edu.pe', 2018, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119133', 'Ramos Quispe', 'David Antony', 10, 'daramosq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119119', 'Lope Apomayta', 'Helber Junior', 4, 'hjlopea@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119129', 'Pacompía Huaycani', 'Josué Bernabé', 3, 'jbpacompiah@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119057', 'Valeriano Mamani', 'Marco Antonio', 1, 'mvalerianom@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119058', 'Viza Quispe', 'Jennifer Elia', 1, 'jvizaq@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119059', 'Guarino Inquilla', 'Matias Emmanuel', 1, 'mguarinoi@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2020-119033', 'Yupanqui Quevedo', 'Fernando Martín', 8, 'fmyupanquiq@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119002', 'Aguilar Mamani', 'Miguel Angel', 4, 'maguilarm@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119022', 'Mamani Huanchi', 'Sandro Bailon', 8, 'sbmamanih@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119024', 'Nina Quispe', 'Rodrigo Freddy', 7, 'rfninaq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119031', 'Yucra Choquecota', 'Antony Fernando', 6, 'afyucrac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119068', 'Paco Maza', 'Gabriel Eddye Alessandro', 6, 'geapacom@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119118', 'Limachi Mamani', 'Dante Rodrigo', 4, 'drlimachim@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119138', 'Zapana Choque', 'Elias Esaú', 6, 'eezapanac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119017', 'Anahua Maydana', 'Albert Daniel', 3, 'aanahuamay@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119047', 'Jimenez Cañi', 'Anthony Zenón', 3, 'ajimenezca@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119058', 'Aro Chacolla', 'David Socrates', 2, 'darocha@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119063', 'Chavez Arango', 'Ramiro Rafael', 2, 'rchavezara@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119067', 'Cruz Aroquipa', 'Marco Artemio', 3, 'mcruzaro@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('INT-2026-001', 'Villegas Huamani', 'María Magdalena', 5, '222196@unamba.edu.pe', 2026, 'INTERCAMBIO', 'REGULAR', @plan_2026),

    -- Tutor 10: Mtro. Arnold Christian Loaiza Fabian
    ('2025-119023', 'Llanque Velasquez', 'Jhon Deyber', 3, 'jllanquev@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119024', 'Palomino Cruz', 'Jheral Angel', 3, 'japalominoc@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119025', 'Angulo Yugra', 'Lucia De Los Angeles', 3, 'languloy@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119026', 'Gutierrez Musaja', 'Mauricio Andree', 3, 'mgutierrezm@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119027', 'Huarcaya Cardoza', 'Jhon Jesus', 3, 'jhuarcayac@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119029', 'Limache Condori', 'Dennis Jhosue', 3, 'djlimachec@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119031', 'Perca Mamani', 'Jonathan Daniel', 2, 'jpercam@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119032', 'Tarqui Pacara', 'Fabian Elias', 3, 'ftarquip@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119033', 'Torres Bazan', 'Diego Alonso', 3, 'datorresb@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119035', 'Vilca Vera', 'Pablo Fernando', 3, 'pfvilcav@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119036', 'Villanueva Del Valle', 'Marco Antonio', 2, 'mvillanuevad@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119037', 'Alania Vizcacho', 'Williams Andree', 1, 'walaniav@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119038', 'Chino Calle', 'Shain Anderson Alir', 2, 'schinoc@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119040', 'Condori Calizaya', 'Paul Stalin', 2, 'pscondoric@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119041', 'Gamarra Paco', 'Jaasiel Jesus', 2, 'jgamarrap@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2012-36178',  'Jorges Medina', 'Rodrigo Daniel', 7, 'rjorgesm@unjbg.edu.pe', 2012, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2015-119066', 'Cervantes Tapia', 'Jesus Jarol', 9, 'jcervantest@unjbg.edu.pe', 2015, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2017-119049', 'Chura Peralta', 'Cristian', 4, 'cchurap@unjbg.edu.pe', 2017, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119049', 'Mogrovejo Hernández', 'Guillermo Junior', 7, 'gmogrovejoh@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119050', 'Yauri Condori', 'Percy Alejandro', 9, 'payauric@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119036', 'Calle Gonzales', 'Kevin Ernesto', 8, 'kecalleg@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2026-119001', 'Apaza Vizcarra', 'Fabrizio Rigio', 1, 'fapazav@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119002', 'Coaquira Ramirez', 'Victor Jesus', 1, 'vcoaquirar@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119003', 'Condori Fora', 'Kael Gonzalo', 1, 'kgcondorif@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119004', 'Marca Capacuti', 'Kevin Xavier', 1, 'kmarcac@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119005', 'Pare Calle', 'Matias Sebastian', 1, 'mparec@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119006', 'Zegarra Huarachi', 'Alvaro Denis', 1, 'azegarrah@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119007', 'Flores Anahua', 'Omar Alejandro', 1, 'ofloresa@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119008', 'Cantuta Cantuta', 'Jeremy Eloy', 1, 'jhuarachic@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119009', 'Mamani Mita', 'Sebastian Davis Yerko', 1, 'sdmamanim@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119010', 'Pacovilca Choque', 'Mikhael Marcos Ernesto', 1, 'mpacovilcac@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),
    ('2026-119011', 'Phatti Santos', 'Marco Antonio', 1, 'mphattis@unjbg.edu.pe', 2026, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2026),

    -- Tutor 11: Mtro. Luis Johnson Paúl Mori Sosa
    ('2022-119041', 'Alanoca Vargas', 'Josue Angelo', 9, 'jalanocava@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119057', 'Alvarado Paredes', 'Diego Armando', 9, 'dalvaradopar@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119042', 'Aquima Ibañez', 'Samuel Pablo', 9, 'saquimaib@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119074', 'Aquino Garcia', 'Pedro Luis', 8, 'plaquinog@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119001', 'Barreda Ccosi', 'Ericks Anthony', 8, 'ebarredacco@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119028', 'Barrios Rivera', 'Alberto', 7, 'abarriosriv@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119059', 'Cala Conde', 'Paolo Nicolas', 8, 'pcalacon@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119003', 'Ccopa Escobar', 'Angel', 8, 'accopaesc@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119018', 'Chambilla Alanoca', 'Grover Romeo', 8, 'gchambillaala@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119062', 'Changana Meza', 'Jhosep Marcel', 9, 'jchanganamez@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119005', 'Choque Surco', 'Christian Alvaro', 8, 'cchoquesur@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119065', 'Coaguila Yugra', 'Max Junior', 8, 'mcoaguilayug@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119066', 'Coaquira Huanca', 'Ilson', 8, 'icoaquirahua@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119029', 'Condori Llanos', 'Diego Alonso', 9, 'dcondorilla@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119006', 'Cusi Murillo', 'Jean Carlos', 9, 'jcusimur@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119060', 'Espinoza Quispe', 'Luis Fernando', 9, 'lespinozaq@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119019', 'Espinoza Yufra', 'Diana Carolina Emily', 9, 'despinozayuf@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119068', 'Farro Huarcaya', 'Zahir Cristopher', 8, 'zfarrohua@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119069', 'Flores Ccalli', 'Alexis Sebastian Del Piero', 8, 'aflorescca@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119072', 'Flores Ticona', 'Alex Javier', 9, 'aflorestic@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119046', 'Gutiérrez Mamani', 'Diego Alonso', 9, 'dgutierrezm@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119074', 'Huanacuni Perca', 'Bryan Antony', 8, 'bhuanacuniper@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119009', 'Huanca Pozo', 'Roger Cristian', 7, 'rhuancapoz@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119031', 'Huayna Cama', 'Marcos Samuel', 8, 'mhuaynacam@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119032', 'Huayta Callisaya', 'Cesar Alberto', 9, 'chuaytacal@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119046', 'Huaytara Choque', 'Omar', 6, 'ohuaytarach@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119020', 'Huertas Condori', 'Luciana Nikole', 9, 'lhuertascon@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119085', 'Huisa Condori', 'Breyan Yerson', 9, 'byhuisac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119048', 'Jimenez Romero', 'Benjhamy Enrri', 9, 'bjimenezro@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119049', 'Lema Alanoca', 'Aracely Fernanda', 9, 'alemaal@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119033', 'Limache Villegas', 'Alexis Daniel', 8, 'alimachevil@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119010', 'Linares Liendo', 'Sebastian Tomás', 9, 'slinareslie@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119021', 'Lipa Mamani', 'Sandro Marcelo', 8, 'slipamam@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119050', 'Mamani Arrazola', 'Jhon Alexander', 8, 'jmamaniar@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),

    -- =========================================================================
    -- COMPLEMENTO PADRÓN 2025 (Tutoría ESIS 2025 — alumnos únicos no presentes en 2026)
    -- =========================================================================
    ('2025-119028', 'Jinchuña Cama', 'Cristhian Gabriel', 2, 'cjinchunac@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119034', 'Vasquez Condori', 'Fernando Alonso', 2, 'fvasquezc@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2025-119039', 'Chino Valeriano', 'Marcos Yamir', 2, 'mchinov@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2015-119048', 'Juanillo Calderon', 'Dennis Mitchell', 10, 'djuanilloc@unjbg.edu.pe', 2015, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2016-119013', 'Mamani Parihuana', 'Jeanpier Jonathan', 10, 'jeanpiermamani0330@gmail.com', 2016, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2013-39051',  'Condori Montoya', 'Victor Hugo', 10, 'vhcondorim@unjbg.edu.pe', 2013, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2016-119065', 'Llanque Llanque', 'Juan Carlos', 10, 'jcllanquel@unjbg.edu.pe', 2016, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2019-119014', 'Pacombia Callata', 'José Carlos', 10, 'jpacombiac@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2019-119018', 'Quispe Sentecala', 'Felix Fernando', 10, 'felixqs@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2025-119045', 'Ramos Rodas', 'Renzo Rodrigo', 2, 'rramosr@unjbg.edu.pe', 2025, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2019-119020', 'Soncco Paye', 'Yino', 10, 'ysonccop@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2019-119024', 'Gutierrez Cutipa', 'Julio Cesar', 10, 'jcgutierrezc@unjbg.edu.pe', 2019, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2020-119003', 'López Mamani', 'Renzo Diego Alexander', 10, 'rdalopezm@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2024-119028', 'Aruhuanca Huanca', 'Dennis Fidel', 4, 'daruhuancah@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119043', 'Chino Valeriano', 'Brayan', 4, 'bchinov@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119061', 'Fernandez Condori', 'Cristian Rene', 4, 'crfernandezc@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119002', 'García Mendoza', 'Piero Gabriel', 4, 'pgarciam@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2024-119046', 'Laura Choquejahua', 'Wesley Rivaldo', 4, 'wrlaurac@unjbg.edu.pe', 2024, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119002', 'Alarcón Luque', 'Néstor André', 6, 'naalarconl@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119025', 'Huanacune Percca', 'Jhosep Emanuel', 6, 'jehuanacunep@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119030', 'Mamani Apaza', 'Franklin Jhonatan', 6, 'fjmamania@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119041', 'Mendoza Espinoza', 'Gym Erick Hugo', 6, 'gemendozae@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119048', 'Nina Arocutipa', 'Jesús André', 6, 'janarocutipa@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119055', 'Quilca Mamani', 'Jose Miguel', 6, 'jmquilcam@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2023-119058', 'Roque Mamani', 'Pablo Francisco', 6, 'pfroquem@unjbg.edu.pe', 2023, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119064', 'Choquehuanca Chambi', 'Cristian', 8, 'cchoquehuancacha@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119007', 'Espejo Cutimbo', 'Jeferson David', 8, 'jespejocut@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2021-119115', 'Gonzales Aguilar', 'Mauricio Benjamin', 10, 'mbgonzalesa@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2022-119060', 'Castro Licota', 'Israel Edgar Mathias', 8, 'icastrolic@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119084', 'Olaguivel Bautista', 'Jhoel Ronaldo', 8, 'jolaguivelbau@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2022-119083', 'Mogrovejo Angulo', 'Carlos Eduardo', 8, 'cmogrovejoang@unjbg.edu.pe', 2022, 'EXAMEN ORDINARIO', 'REGULAR', @plan_2023),
    ('2020-119022', 'Zapana Zapana', 'Duilio Daniel', 10, 'ddzapanaz@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119001', 'Adco Mamani', 'Marina Melissa', 10, 'madcom@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119061', 'Aguilar Candia', 'Katty Noemi', 10, 'knaguilarc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119094', 'Arias Choquecota', 'Daely Emperatriz', 10, 'deariasc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119004', 'Arredondo Vargas', 'Cristian Enrique', 10, 'carredondov@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119048', 'Cabrera Cunurana', 'Miriam Carolina', 10, 'mccabrerac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119007', 'Candia Llica', 'Lizzeth Mercedes', 10, 'lcandial@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119099', 'Carazas Castro', 'Cristian Ruben', 10, 'crcarazasc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119100', 'Cardosa Huarachi', 'Franck Luis', 10, 'flcardosah@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119101', 'Castro Flores', 'Francisco José', 10, 'fjcastrof@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119103', 'Ccoica Quispe', 'Davis Brandon', 10, 'dbccoicaq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119034', 'Chambilla Villaca', 'Jhon William', 10, 'jwchambillav@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119011', 'Chaparro Perca', 'Frank Aldair', 10, 'fchaparrop@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119105', 'Chávez Carrillo', 'Cristhian Fernando', 10, 'cfchavezc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119080', 'Choque Surco', 'Oscar Alejandro', 10, 'oachoques@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119081', 'Coaquira Quispe', 'Alexis David', 10, 'adcoaquiraq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119015', 'Coaquira Romero', 'Diego', 10, 'dcoaquirar@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119037', 'Duarte Coaquera', 'Luis Jesús', 10, 'ljduartec@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119038', 'Flores Aquino', 'Alejandro Junior', 10, 'ajfloresa@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119017', 'Flores Poma', 'Elías Alexander', 10, 'efloresp@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119053', 'Flores Tellez', 'Oscar Alexis', 10, 'oaflorest@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119039', 'Hermoza Gutierrez', 'Juan José', 10, 'jjhermozag@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119041', 'Huallpa Llunco', 'Edson Jesus', 10, 'ejhuallpal@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119042', 'Jove Ticona', 'Alexandra Valeria', 10, 'avjovet@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119043', 'Loayza Medina', 'David Eduardo', 10, 'deloayzam@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119120', 'Loza Anco', 'Jhon Edwar', 10, 'jelozaa@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119121', 'Mamani Araca', 'Juan Luis', 10, 'jlmamania@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119122', 'Mamani Calla', 'Erick Daniel', 10, 'edmcalla@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119087', 'Mamani Maquera', 'Oscar Eduardo', 10, 'oemamanim@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119044', 'Manihuari Trujillo', 'Luis André Augusto', 10, 'laamanihuarit@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119067', 'Maquera Ochoa', 'Sebastián Alberto', 10, 'samaquerao@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119057', 'Morón Maylle', 'Rivaldo Danilo', 10, 'rdmoronm@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119023', 'Mosqueyra Chura', 'Aldair Angel', 10, 'amosqueyrac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119045', 'Oroche Aquino', 'Edith Claudia', 10, 'ecorochea@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119130', 'Paniagua Mariaca', 'Elián Yeltzin', 10, 'eypaniaguam@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119046', 'Pariapaza Barrios', 'Dariana Antonella', 10, 'dapariapazab@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2020-119050', 'Peraza Chambilla', 'Edson Josué', 10, 'ejperazac@unjbg.edu.pe', 2020, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119025', 'Percca Anchapuri', 'Carlos Alfredo', 10, 'cperccaa@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119132', 'Quecaño Castillo', 'Noemi Esmeralda', 10, 'nequecanoc@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119089', 'Quispe Quenaya', 'Yampier Alexander', 10, 'yaquispeq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119027', 'Quispe Quispe', 'Luz Karina', 10, 'lquispeq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119070', 'Razzetto Zavala', 'Giuseppe Giovanni', 10, 'ggrazzettoz@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119060', 'Vera Escobar', 'Jair Mario', 10, 'jmverae@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119064', 'Gómez Quispe', 'Angelo Pierre', 10, 'apgomezq@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119073', 'Abarca Flores', 'Nayheli Lucia', 10, 'nlabarcaf@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119102', 'Cauna Choque', 'Shirley Silvana Mirella', 10, 'sscaunac@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023),
    ('2021-119112', 'Copaja Morales', 'Giolwis Ronald', 10, 'grcopajam@unjbg.edu.pe', 2021, 'EXAMEN ORDINARIO', 'EGRESADO', @plan_2023);

-- Insertar en usuarios (DNIs sintéticos únicos 75000001+)
INSERT IGNORE INTO usuarios (
    codigo_usuario, email_institucional, password_hash, nombres, apellidos, dni, id_rol, estado
)
SELECT
    t.codigo,
    t.email,
    SHA2('Est2026*', 256),
    t.nombres,
    t.apellidos,
    CAST(75000000 + t.ord AS CHAR(8)),
    3,
    'ACTIVO'
FROM tmp_padron_esis t;

-- Insertar expedientes en estudiantes
INSERT IGNORE INTO estudiantes (
    id_usuario, id_escuela, id_plan, codigo_universitario,
    anio_ingreso, modalidad_ingreso, ciclo_actual, estado_academico,
    promedio_ponderado, promedio_semestre_anterior, creditos_aprobados
)
SELECT
    u.id_usuario,
    1,
    t.id_plan,
    t.codigo,
    t.anio_ingreso,
    t.modalidad,
    t.ciclo,
    t.estado_academico,
    IF(t.ciclo = 1, 0.00, 14.00),
    IF(t.ciclo = 1, NULL, 14.00),
    IF(t.ciclo = 1, 0, LEAST((t.ciclo - 1) * 20, 219))
FROM tmp_padron_esis t
INNER JOIN usuarios u ON u.codigo_usuario = t.codigo;

-- Garantizar ficha médica aprobada para todo estudiante que no la tenga aún
INSERT IGNORE INTO ficha_medica (id_estudiante, grupo_sanguineo, apto_medico, fecha_examen)
SELECT e.id_estudiante, 'O+', 1, CURDATE()
FROM estudiantes e
LEFT JOIN ficha_medica fm ON fm.id_estudiante = e.id_estudiante
WHERE fm.id_ficha IS NULL;

DROP TEMPORARY TABLE IF EXISTS tmp_padron_esis;

COMMIT;
