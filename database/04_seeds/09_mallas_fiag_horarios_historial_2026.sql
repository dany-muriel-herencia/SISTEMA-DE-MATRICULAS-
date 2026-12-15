USE bd_matricula_universitaria;
SET NAMES utf8mb4;
SET @app_id_admin = 1;

-- FIAG: ARQ, ARTES, CIVIL y GEOGEOT. No modifica DDL, planes ni ESIS.
-- Fuentes: FUENTES.txt (Artes, Ingeniería Civil, Ingeniería Geológica - Geotecnia)
-- y Portal de Transparencia _ UNJBGdos.html (Arquitectura), carpeta proporcionada.
-- Los créditos fraccionarios de GEOGEOT se redondean al entero más cercano porque
-- cursos.creditos es TINYINT UNSIGNED en el esquema existente.
-- Las secciones electivas incluyen las alternativas publicadas; la matrícula
-- histórica se genera para los cursos de ciclos previos indicados en el requerimiento.

START TRANSACTION;

CREATE TEMPORARY TABLE tmp_fiag_planes (
    codigo_escuela CHAR(8) NOT NULL PRIMARY KEY,
    codigo_plan VARCHAR(20) NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_fiag_planes VALUES
  ('ARQ', 'ARQ-2022'),
  ('ARTES', 'ARTES-2022'),
  ('CIVIL', 'CIV-2022'),
  ('GEOGEOT', 'GEOGEOT-2022');

CREATE TEMPORARY TABLE tmp_fiag_cursos (
    codigo_escuela CHAR(8) NOT NULL,
    codigo_plan VARCHAR(20) NOT NULL,
    codigo_curso VARCHAR(12) NOT NULL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    creditos TINYINT UNSIGNED NOT NULL,
    horas_teoria TINYINT UNSIGNED NOT NULL,
    horas_practica TINYINT UNSIGNED NOT NULL,
    tipo ENUM('OBLIGATORIO','ELECTIVO') NOT NULL,
    ciclo TINYINT UNSIGNED NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_fiag_cursos VALUES
('ARTES', 'ARTES-2022', 'ART-101', 'MATEMÁTICA BÁSICA', 4, 3, 2, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-103', 'INTRODUCCIÓN A LAS HERRAMIENTAS DIGITALES', 3, 2, 2, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-104', 'PSICOLOGÍA GENERAL', 3, 2, 2, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-105', 'EDUCACIÓN INCLUSIVA', 2, 1, 2, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-106', 'FUNDAMENTOS DE TEORÍA DEL COLOR', 3, 1, 4, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-107', 'FUNDAMENTOS Y PROCEDIMIENTOS DEL DIBUJO', 4, 2, 4, 'OBLIGATORIO', 1),
('ARTES', 'ARTES-2022', 'ART-201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-202', 'REALIDAD NACIONAL E INTERNACIONAL', 3, 2, 2, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-203', 'INTRODUCCIÓN A LA FILOSOFÍA', 3, 2, 2, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-204', 'ORATORIA Y ARGUMENTACIÓN', 3, 2, 2, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-205', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 3, 2, 2, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-206', 'TALLER DE PINTURA I', 3, 1, 4, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-207', 'TALLER DE DIBUJO I', 4, 2, 4, 'OBLIGATORIO', 2),
('ARTES', 'ARTES-2022', 'ART-301', 'SEMINARIO: ARTE UNIVERSAL I', 2, 2, 0, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-302', 'SEMIÓTICA', 2, 1, 2, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-303', 'GRABADO: XILOGRAFÍA', 4, 2, 4, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-304', 'ANATOMÍA ARTÍSTICA', 3, 2, 2, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-305', 'TALLER DE PINTURA II', 4, 2, 4, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-306', 'TALLER DE DIBUJO II', 4, 2, 4, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-307', 'COMPOSICIÓN ARTÍSTICA', 3, 2, 2, 'OBLIGATORIO', 3),
('ARTES', 'ARTES-2022', 'ART-401', 'SEMINARIO: ARTE UNIVERSAL II', 2, 2, 0, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-402', 'DISEÑO GRÁFICO', 2, 0, 4, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-403', 'SERIGRAFÍA', 4, 2, 4, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-404', 'MODELADO I', 4, 2, 4, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-405', 'TALLER DE PINTURA III', 4, 2, 4, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-406', 'TALLER DE DIBUJO III', 4, 2, 4, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-407', 'ARTE POPULAR', 2, 2, 0, 'OBLIGATORIO', 4),
('ARTES', 'ARTES-2022', 'ART-501', 'SEMINARIO: ARTE UNIVERSAL III', 2, 2, 0, 'OBLIGATORIO', 5),
('ARTES', 'ARTES-2022', 'ART-502', 'TALLER DE PINTURA IV', 4, 2, 4, 'OBLIGATORIO', 5),
('ARTES', 'ARTES-2022', 'ART-503', 'TALLER DE DIBUJO IV', 4, 2, 4, 'OBLIGATORIO', 5),
('ARTES', 'ARTES-2022', 'ART-504', 'PERFOMANCE DEL ARTÍSTICO', 2, 1, 2, 'OBLIGATORIO', 5),
('ARTES', 'ARTES-2022', 'ART-505', 'MODELADO II', 4, 2, 4, 'OBLIGATORIO', 5),
('ARTES', 'ARTES-2022', 'ART-506', 'FOTOGRAFÍA I', 4, 2, 4, 'OBLIGATORIO', 5),
('ARTES', 'ARTES-2022', 'ART-507', 'RESTAURACIÓN', 2, 0, 4, 'ELECTIVO', 5),
('ARTES', 'ARTES-2022', 'ART-508', 'MARQUETERÍA', 2, 0, 4, 'ELECTIVO', 5),
('ARTES', 'ARTES-2022', 'ART-509', 'ELECTIVO 01', 2, 0, 4, 'ELECTIVO', 5),
('ARTES', 'ARTES-2022', 'ART-601', 'SEMINARIO: ARTE PERUANO', 2, 2, 0, 'OBLIGATORIO', 6),
('ARTES', 'ARTES-2022', 'ART-602', 'FOTOGRAFÍA II', 4, 2, 4, 'OBLIGATORIO', 6),
('ARTES', 'ARTES-2022', 'ART-603', 'MURAL I', 3, 2, 2, 'OBLIGATORIO', 6),
('ARTES', 'ARTES-2022', 'ART-604', 'TALLER DE PINTURA V', 4, 2, 4, 'OBLIGATORIO', 6),
('ARTES', 'ARTES-2022', 'ART-605', 'TALLER DE DIBUJO V', 4, 2, 4, 'OBLIGATORIO', 6),
('ARTES', 'ARTES-2022', 'ART-606', 'CERÁMICA I', 3, 1, 4, 'OBLIGATORIO', 6),
('ARTES', 'ARTES-2022', 'ART-607', 'ILUSTRACIÓN', 2, 0, 4, 'ELECTIVO', 6),
('ARTES', 'ARTES-2022', 'ART-608', 'TECNOLOGÍA DE MATERIALES', 2, 0, 4, 'ELECTIVO', 6),
('ARTES', 'ARTES-2022', 'ART-609', 'ELECTIVO 02', 2, 0, 4, 'ELECTIVO', 6),
('ARTES', 'ARTES-2022', 'ART-701', 'GESTIÓN DE PROYECTOS CULTURALES', 2, 1, 2, 'OBLIGATORIO', 7),
('ARTES', 'ARTES-2022', 'ART-702', 'MURAL II', 3, 1, 4, 'OBLIGATORIO', 7),
('ARTES', 'ARTES-2022', 'ART-703', 'CERÁMICA II', 3, 1, 4, 'OBLIGATORIO', 7),
('ARTES', 'ARTES-2022', 'ART-704', 'TALLER DE PINTURA VI', 4, 2, 4, 'OBLIGATORIO', 7),
('ARTES', 'ARTES-2022', 'ART-705', 'TALLER DE DIBUJO VI', 4, 2, 4, 'OBLIGATORIO', 7),
('ARTES', 'ARTES-2022', 'ART-706', 'TALLER DE ESCULTURA I', 4, 2, 4, 'OBLIGATORIO', 7),
('ARTES', 'ARTES-2022', 'ART-707', 'MITOLOGÍA', 2, 0, 4, 'ELECTIVO', 7),
('ARTES', 'ARTES-2022', 'ART-708', 'MULTIMEDIA', 2, 0, 4, 'ELECTIVO', 7),
('ARTES', 'ARTES-2022', 'ART-709', 'ELECTIVO 03', 2, 0, 4, 'ELECTIVO', 7),
('ARTES', 'ARTES-2022', 'ART-801', 'MARKETING DE ARTE', 3, 2, 2, 'OBLIGATORIO', 8),
('ARTES', 'ARTES-2022', 'ART-802', 'DIDÁCTICA DEL ARTE', 3, 2, 2, 'OBLIGATORIO', 8),
('ARTES', 'ARTES-2022', 'ART-803', 'DECORADOR VISUAL', 3, 2, 2, 'OBLIGATORIO', 8),
('ARTES', 'ARTES-2022', 'ART-804', 'METODOLOGÍA DE LA INVESTIGACIÓN', 3, 2, 2, 'OBLIGATORIO', 8),
('ARTES', 'ARTES-2022', 'ART-805', 'TALLER DE PINTURA EXPERIMENTAL I', 4, 2, 4, 'OBLIGATORIO', 8),
('ARTES', 'ARTES-2022', 'ART-806', 'TALLER DE ESCULTURA II', 4, 2, 4, 'OBLIGATORIO', 8),
('ARTES', 'ARTES-2022', 'ART-807', 'VITRAL', 2, 0, 4, 'ELECTIVO', 8),
('ARTES', 'ARTES-2022', 'ART-808', 'INTAGLIO', 2, 0, 4, 'ELECTIVO', 8),
('ARTES', 'ARTES-2022', 'ART-809', 'ELECTIVO 04', 2, 0, 4, 'ELECTIVO', 8),
('ARTES', 'ARTES-2022', 'ART-901', 'MUSEOLOGÍA DEL ARTE', 2, 2, 0, 'OBLIGATORIO', 9),
('ARTES', 'ARTES-2022', 'ART-902', 'TECNOLOGÍA DEL EMPRENDIMIENTO ARTÍSTICO I', 4, 2, 4, 'OBLIGATORIO', 9),
('ARTES', 'ARTES-2022', 'ART-903', 'PRÁCTICAS PRE-PROFESIONALES I', 4, 2, 4, 'OBLIGATORIO', 9),
('ARTES', 'ARTES-2022', 'ART-904', 'TESIS I', 4, 2, 4, 'OBLIGATORIO', 9),
('ARTES', 'ARTES-2022', 'ART-905', 'TALLER DE PINTURA EXPERIMENTAL II', 4, 2, 4, 'OBLIGATORIO', 9),
('ARTES', 'ARTES-2022', 'ART-906', 'TALLER DE ESCULTURA III', 4, 2, 4, 'OBLIGATORIO', 9),
('ARTES', 'ARTES-2022', 'ART-1001', 'CURADURÍA', 3, 2, 2, 'OBLIGATORIO', 10),
('ARTES', 'ARTES-2022', 'ART-1002', 'TECNOLOGÍA DEL EMPRENDIMIENTO ARTÍSTICO II', 4, 2, 4, 'OBLIGATORIO', 10),
('ARTES', 'ARTES-2022', 'ART-1003', 'PRÁCTICAS PRE PROFESIONALES II', 5, 2, 6, 'OBLIGATORIO', 10),
('ARTES', 'ARTES-2022', 'ART-1004', 'TESIS II', 4, 2, 4, 'OBLIGATORIO', 10),
('ARTES', 'ARTES-2022', 'ART-1005', 'PROYECTO EXPERIMENTAL: ESCULTURA', 4, 2, 4, 'OBLIGATORIO', 10),
('ARTES', 'ARTES-2022', 'ART-1006', 'TRABAJO DE INVESTIGACIÓN', 2, 1, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-101', 'MATEMÁTICA', 3, 2, 2, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-103', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 2, 0, 4, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-104', 'FUNDAMENTOS DE PROGRAMACIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-105', 'QUÍMICA', 3, 2, 2, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-106', 'DIBUJO EN INGENIERÍA', 4, 3, 2, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-107', 'CÁLCULO I', 4, 3, 2, 'OBLIGATORIO', 1),
('CIVIL', 'CIV-2022', 'CIV-201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-202', 'REALIDAD NACIONAL E INTERNACIONAL', 2, 0, 4, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-203', 'FILOSOFÍA, ÉTICA Y SOCIEDAD', 3, 2, 2, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-204', 'MATEMÁTICA I', 3, 2, 2, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-205', 'FÍSICA I', 3, 2, 2, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-206', 'GEOMETRÍA DESCRIPTIVA', 4, 3, 2, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-207', 'CÁLCULO II', 4, 3, 2, 'OBLIGATORIO', 2),
('CIVIL', 'CIV-2022', 'CIV-301', 'CÁLCULO III', 4, 3, 2, 'OBLIGATORIO', 3),
('CIVIL', 'CIV-2022', 'CIV-302', 'FÍSICA II', 4, 3, 2, 'OBLIGATORIO', 3),
('CIVIL', 'CIV-2022', 'CIV-303', 'ESTÁTICA', 5, 4, 2, 'OBLIGATORIO', 3),
('CIVIL', 'CIV-2022', 'CIV-304', 'ESTADÍSTICA Y PROBABILIDADES', 3, 2, 2, 'OBLIGATORIO', 3),
('CIVIL', 'CIV-2022', 'CIV-305', 'GEOLOGÍA GENERAL', 3, 2, 2, 'OBLIGATORIO', 3),
('CIVIL', 'CIV-2022', 'CIV-306', 'TOPOGRAFÍA I', 4, 3, 2, 'OBLIGATORIO', 3),
('CIVIL', 'CIV-2022', 'CIV-401', 'CÁLCULO IV', 4, 3, 2, 'OBLIGATORIO', 4),
('CIVIL', 'CIV-2022', 'CIV-402', 'CÁLCULO NUMÉRICO', 4, 3, 2, 'OBLIGATORIO', 4),
('CIVIL', 'CIV-2022', 'CIV-403', 'DINÁMICA', 4, 3, 2, 'OBLIGATORIO', 4),
('CIVIL', 'CIV-2022', 'CIV-404', 'MATERIALES DE CONSTRUCCIÓN', 3, 2, 2, 'OBLIGATORIO', 4),
('CIVIL', 'CIV-2022', 'CIV-405', 'RESISTENCIA DE MATERIALES I', 4, 3, 2, 'OBLIGATORIO', 4),
('CIVIL', 'CIV-2022', 'CIV-406', 'TOPOGRAFÍA II', 4, 3, 2, 'OBLIGATORIO', 4),
('CIVIL', 'CIV-2022', 'CIV-501', 'RESISTENCIA DE MATERIALES II', 4, 3, 2, 'OBLIGATORIO', 5),
('CIVIL', 'CIV-2022', 'CIV-502', 'MECÁNICA DE FLUIDOS I', 4, 3, 2, 'OBLIGATORIO', 5),
('CIVIL', 'CIV-2022', 'CIV-503', 'CONSTRUCCIÓN I', 4, 3, 2, 'OBLIGATORIO', 5),
('CIVIL', 'CIV-2022', 'CIV-504', 'MECÁNICA DE SUELOS I', 4, 3, 2, 'OBLIGATORIO', 5),
('CIVIL', 'CIV-2022', 'CIV-505', 'TECNOLOGÍA DEL CONCRETO', 4, 3, 2, 'OBLIGATORIO', 5),
('CIVIL', 'CIV-2022', 'CIV-506', 'ECONOMÍA GENERAL', 2, 1, 2, 'OBLIGATORIO', 5),
('CIVIL', 'CIV-2022', 'CIV-601', 'MECÁNICA DE FLUIDOS II', 4, 3, 2, 'OBLIGATORIO', 6),
('CIVIL', 'CIV-2022', 'CIV-602', 'PRÁCTICAS PRE-PROFESIONALES I: CONSTRUCCIÓN II', 4, 3, 2, 'OBLIGATORIO', 6),
('CIVIL', 'CIV-2022', 'CIV-603', 'MECÁNICA DE SUELOS II', 4, 3, 2, 'OBLIGATORIO', 6),
('CIVIL', 'CIV-2022', 'CIV-604', 'ANÁLISIS ESTRUCTURAL I', 5, 4, 2, 'OBLIGATORIO', 6),
('CIVIL', 'CIV-2022', 'CIV-605', 'FOTOGRAMETRÍA', 3, 2, 2, 'OBLIGATORIO', 6),
('CIVIL', 'CIV-2022', 'CIV-606', 'GESTIÓN EMPRESARIAL EN LA CONSTRUCCIÓN', 2, 1, 2, 'OBLIGATORIO', 6),
('CIVIL', 'CIV-2022', 'CIV-701', 'CONCRETO ARMADO I', 5, 4, 2, 'OBLIGATORIO', 7),
('CIVIL', 'CIV-2022', 'CIV-702', 'HIDROLOGÍA', 3, 2, 2, 'OBLIGATORIO', 7),
('CIVIL', 'CIV-2022', 'CIV-703', 'CONSTRUCCIÓN III', 3, 2, 2, 'OBLIGATORIO', 7),
('CIVIL', 'CIV-2022', 'CIV-704', 'CAMINOS I', 4, 3, 2, 'OBLIGATORIO', 7),
('CIVIL', 'CIV-2022', 'CIV-705', 'ABASTECIMIENTO DE AGUA Y ALCANTARILLADO', 4, 3, 2, 'OBLIGATORIO', 7),
('CIVIL', 'CIV-2022', 'CIV-706', 'DISEÑO ARQUITECTÓNICO', 3, 2, 2, 'OBLIGATORIO', 7),
('CIVIL', 'CIV-2022', 'CIV-801', 'IRRIGACIÓN', 3, 2, 2, 'OBLIGATORIO', 8),
('CIVIL', 'CIV-2022', 'CIV-802', 'CAMINOS II', 3, 2, 2, 'OBLIGATORIO', 8),
('CIVIL', 'CIV-2022', 'CIV-803', 'INSTALACIONES INTERIORES', 4, 3, 2, 'OBLIGATORIO', 8),
('CIVIL', 'CIV-2022', 'CIV-804', 'DISEÑO EN ACERO Y MADERA', 4, 3, 2, 'OBLIGATORIO', 8),
('CIVIL', 'CIV-2022', 'CIV-805', 'GEOLOGÍA APLICADA', 3, 2, 2, 'OBLIGATORIO', 8),
('CIVIL', 'CIV-2022', 'CIV-806', 'PLANEAMIENTO URBANO Y REGIONAL', 2, 1, 2, 'OBLIGATORIO', 8),
('CIVIL', 'CIV-2022', 'CIV-807', 'ANÁLISIS ESTRUCTURAL II', 3, 2, 2, 'ELECTIVO', 8),
('CIVIL', 'CIV-2022', 'CIV-808', 'GESTIÓN DE PROYECTOS DE INGENIERIA CIVIL', 3, 2, 2, 'ELECTIVO', 8),
('CIVIL', 'CIV-2022', 'CIV-809', 'MEDICIONES HIDRÁULICAS', 3, 2, 2, 'ELECTIVO', 8),
('CIVIL', 'CIV-2022', 'CIV-810', 'GEODESIA SATELITAL', 3, 2, 2, 'ELECTIVO', 8),
('CIVIL', 'CIV-2022', 'CIV-811', 'ELECTIVO 01', 3, 2, 2, 'ELECTIVO', 8),
('CIVIL', 'CIV-2022', 'CIV-901', 'ESTRUCTURAS HIDRÁULICAS', 3, 2, 2, 'OBLIGATORIO', 9),
('CIVIL', 'CIV-2022', 'CIV-902', 'INGENIERÍA DE CIMENTACIONES', 4, 3, 2, 'OBLIGATORIO', 9),
('CIVIL', 'CIV-2022', 'CIV-903', 'PRÁCTICAS PRE-PROFESIONALES II: COSTOS Y PRESUPUESTOS', 3, 2, 2, 'OBLIGATORIO', 9),
('CIVIL', 'CIV-2022', 'CIV-904', 'PAVIMENTOS', 3, 2, 2, 'OBLIGATORIO', 9),
('CIVIL', 'CIV-2022', 'CIV-905', 'INGENIERÍA DE TRÁNSITO', 3, 2, 2, 'OBLIGATORIO', 9),
('CIVIL', 'CIV-2022', 'CIV-906', 'METODOLOGÍA DE LA INVESTIGACIÓN CIENTÍFICA', 2, 1, 2, 'OBLIGATORIO', 9),
('CIVIL', 'CIV-2022', 'CIV-907', 'CONCRETO ARMADO II', 3, 2, 2, 'ELECTIVO', 9),
('CIVIL', 'CIV-2022', 'CIV-908', 'INGENIERÍA DE SEGURIDAD', 3, 2, 2, 'ELECTIVO', 9),
('CIVIL', 'CIV-2022', 'CIV-909', 'DRENAJE', 3, 2, 2, 'ELECTIVO', 9),
('CIVIL', 'CIV-2022', 'CIV-910', 'MANTENIMIENTO DE CAMINOS', 3, 2, 2, 'ELECTIVO', 9),
('CIVIL', 'CIV-2022', 'CIV-911', 'ELECTIVO 02', 3, 2, 2, 'ELECTIVO', 9),
('CIVIL', 'CIV-2022', 'CIV-1001', 'INGENIERÍA SISMORRESISTENTE', 4, 3, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1002', 'PUENTES Y OBRAS DE ARTE', 4, 3, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1003', 'EVALUACIÓN DE IMPACTO AMBIENTAL EN OBRAS CIVILES', 3, 2, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1004', 'LEGISLACIÓN DE OBRAS', 2, 1, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1005', 'SEMINARIO DE TESIS', 2, 1, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1006', 'INGLÉS TÉCNICO', 3, 2, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1007', 'TRABAJO DE INVESTIGACIÓN', 2, 1, 2, 'OBLIGATORIO', 10),
('CIVIL', 'CIV-2022', 'CIV-1008', 'ALBAÑILERÍA ESTRUCTURAL', 3, 2, 2, 'ELECTIVO', 10),
('CIVIL', 'CIV-2022', 'CIV-1009', 'PROGRAMACIÓN Y CONTROL DE OBRAS', 3, 2, 2, 'ELECTIVO', 10),
('CIVIL', 'CIV-2022', 'CIV-1010', 'INGENIERÍA DE RÍOS Y COSTAS', 3, 2, 2, 'ELECTIVO', 10),
('CIVIL', 'CIV-2022', 'CIV-1011', 'FERROCARRILES, PUERTOS Y AEROPUERTOS', 3, 2, 2, 'ELECTIVO', 10),
('CIVIL', 'CIV-2022', 'CIV-1012', 'ELECTIVO 03', 3, 2, 2, 'ELECTIVO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-101', 'MATEMÁTICA', 3, 2, 2, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-103', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 2, 0, 4, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-104', 'FUNDAMENTOS DE PROGRAMACIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-105', 'QUÍMICA', 3, 2, 2, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-106', 'CÁLCULO I', 4, 3, 2, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-107', 'GEOLOGÍA GENERAL', 4, 2, 4, 'OBLIGATORIO', 1),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-202', 'REALIDAD NACIONAL E INTERNACIONAL', 2, 0, 4, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-203', 'FILOSOFÍA, ÉTICA Y SOCIEDAD', 3, 2, 2, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-204', 'MATEMÁTICA I', 3, 2, 2, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-205', 'FÍSICA I', 3, 2, 2, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-206', 'CÁLCULO II', 4, 3, 2, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-207', 'QUÍMICA INORGÁNICA', 4, 3, 2, 'OBLIGATORIO', 2),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-301', 'CÁLCULO III', 4, 3, 2, 'OBLIGATORIO', 3),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-302', 'FÍSICA II', 3, 2, 2, 'OBLIGATORIO', 3),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-303', 'ESTADÍSTICA', 3, 2, 2, 'OBLIGATORIO', 3),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-304', 'CRISTALOGRAFÍA', 3, 2, 4, 'OBLIGATORIO', 3),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-305', 'DIBUJO Y GEOMETRÍA DESCRIPTIVA', 4, 2, 3, 'OBLIGATORIO', 3),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-306', 'TOPOGRAFÍA', 6, 4, 4, 'OBLIGATORIO', 3),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-401', 'CÁLCULO IV', 4, 3, 2, 'OBLIGATORIO', 4),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-402', 'GEOMORFOLOGÍA', 5, 3, 4, 'OBLIGATORIO', 4),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-403', 'INGENIERÍA ECONÓMICA', 3, 2, 2, 'OBLIGATORIO', 4),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-404', 'MINERALOGÍA DESCRIPTIVA', 4, 2, 4, 'OBLIGATORIO', 4),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-405', 'TERMODINÁMICA', 4, 3, 2, 'OBLIGATORIO', 4),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-501', 'MÉTODOS NUMÉRICOS', 4, 2, 4, 'OBLIGATORIO', 5),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-502', 'DINÁMICA', 3, 2, 2, 'OBLIGATORIO', 5),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-503', 'ESTÁTICA', 3, 2, 2, 'OBLIGATORIO', 5),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-504', 'PETROLOGÍA I', 5, 3, 4, 'OBLIGATORIO', 5),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-505', 'GEOLOGÍA ESTRUCTURAL I', 4, 2, 4, 'OBLIGATORIO', 5),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-506', 'METODOLOGÍA DE LA INVESTIGACIÓN CIENTIFICA', 2, 2, 0, 'OBLIGATORIO', 5),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-601', 'PETROLOGÍA II', 4, 2, 4, 'OBLIGATORIO', 6),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-602', 'MECÁNICA DE FLUIDOS', 3, 2, 2, 'OBLIGATORIO', 6),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-603', 'RESISTENCIA DE MATERIALES', 3, 2, 2, 'OBLIGATORIO', 6),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-604', 'GEOLOGÍA ESTRUCTURAL II', 4, 2, 6, 'OBLIGATORIO', 6),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-605', 'YACIMIENTO DE MINERALES', 5, 3, 5, 'OBLIGATORIO', 6),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-606', 'SEDIMENTOLOGÍA', 4, 2, 3, 'OBLIGATORIO', 6),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-701', 'ESTRATIGRAFÍA', 4, 2, 3, 'OBLIGATORIO', 7),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-702', 'GEOLOGÍA DEL PETRÓLEO Y DESARROLLO DE YACIMIENTOS I', 5, 3, 3, 'OBLIGATORIO', 7),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-703', 'MECÁNICA DE SUELOS I', 5, 3, 3, 'OBLIGATORIO', 7),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-704', 'FOTOGEOLOGÍA Y TELEDETECCIÓN', 4, 2, 4, 'OBLIGATORIO', 7),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-705', 'MECÁNICA DE ROCAS', 5, 3, 3, 'OBLIGATORIO', 7),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-801', 'HIDROLOGÍA', 4, 2, 3, 'OBLIGATORIO', 8),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-802', 'MECÁNICA DE SUELOS II', 4, 2, 3, 'OBLIGATORIO', 8),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-803', 'GEOQUÍMICA', 4, 2, 3, 'OBLIGATORIO', 8),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-804', 'GEOLOGÍA DEL PETRÓLEO Y DESARROLLO DE YACIMIENTOS II', 4, 2, 3, 'OBLIGATORIO', 8),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-805', 'GEOLOGÍA DE CAMPO', 4, 2, 4, 'OBLIGATORIO', 8),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-806', 'MINERALOGÍA ÓPTICA', 3, 2, 2, 'OBLIGATORIO', 8),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-901', 'HIDROGEOLOGÍA', 4, 2, 4, 'OBLIGATORIO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-902', 'PROSPECCIÓN GEOFÍSICA', 4, 2, 14, 'OBLIGATORIO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-903', 'GEOLOGÍA DE MINAS', 5, 3, 3, 'OBLIGATORIO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-904', 'GEOLOGÍA DEL PERÚ', 4, 2, 6, 'OBLIGATORIO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-905', 'MEDIO AMBIENTE Y DESASTRES NATURALES', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-906', 'VULCANOLOGÍA', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-907', 'METALOGENIA Y ALTERACIONES HIDROTERMALES', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-908', 'INTRODUCCIÓN A LA INGENIERÍA DE RESERVORIOS', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-909', 'PROYECTOS DE EXPLORACIÓN MINERA', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-910', 'ELECTIVO 01', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-911', 'ELECTIVO 02', 4, 2, 3, 'ELECTIVO', 9),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1001', 'CARTOGRAFÍA GEOTÉCNICA', 4, 2, 4, 'OBLIGATORIO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1002', 'TALLER DE TESIS', 3, 2, 6, 'OBLIGATORIO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1003', 'GEOESTADÍSTICA', 3, 2, 2, 'OBLIGATORIO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1004', 'SISMOLOGÍA Y SISMORRESISTENCIA', 4, 2, 3, 'OBLIGATORIO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1005', 'TRABAJO DE INVESTIGACIÓN', 2, 1, 2, 'OBLIGATORIO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1006', 'INGENIERÍA DE FUNDACIONES', 4, 2, 3, 'ELECTIVO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1007', 'ESTABILIDAD DE TALUDES', 4, 2, 3, 'ELECTIVO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1008', 'HIDRÁULICA SUBTERRÁNEA', 4, 2, 3, 'ELECTIVO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1009', 'MODELAMIENTO DE FLUJO SUBTERRÁNEO', 4, 2, 3, 'ELECTIVO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1010', 'ELECTIVO 03', 4, 2, 3, 'ELECTIVO', 10),
('GEOGEOT', 'GEOGEOT-2022', 'GEO-1011', 'ELECTIVO 04', 4, 2, 3, 'ELECTIVO', 10),
('ARQ', 'ARQ-2022', 'ARQ-101', 'MATEMÁTICA', 3, 2, 2, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-103', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 3, 2, 2, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-104', 'CULTURA DE PAZ Y SEGURIDAD CIUDADANA', 2, 1, 2, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-105', 'SOCIOLOGÍA', 3, 2, 2, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-106', 'FUNDAMENTOS DEL DIBUJO I', 4, 2, 4, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-107', 'FUNDAMENTOS DEL DISEÑO I', 4, 2, 4, 'OBLIGATORIO', 1),
('ARQ', 'ARQ-2022', 'ARQ-201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-202', 'REALIDAD NACIONAL E INTERNACIONAL', 3, 2, 2, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-203', 'FILOSOFÍA ÉTICA Y SOCIEDAD', 3, 2, 2, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-204', 'FÍSICA I', 3, 2, 2, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-205', 'MATEMÁTICA I', 2, 1, 2, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-206', 'FUNDAMENTOS DE DIBUJO II', 4, 2, 4, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-207', 'FUNDAMENTOS DE DISEÑO II', 4, 2, 4, 'OBLIGATORIO', 2),
('ARQ', 'ARQ-2022', 'ARQ-301', 'GEOMETRÍA DESCRIPTIVA', 3, 2, 2, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-302', 'TECNOLOGÍA DE MATERIALES', 2, 1, 2, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-303', 'ESTÁTICA', 3, 2, 2, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-304', 'TALLER DE DISEÑO I', 6, 2, 8, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-305', 'EXPRESIÓN ARQUITECTÓNICA', 3, 1, 4, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-306', 'HISTORIA DE LA ARQUITECTURA I', 2, 1, 2, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-307', 'ANÁLISIS ARQUITECTÓNICO', 3, 2, 2, 'OBLIGATORIO', 3),
('ARQ', 'ARQ-2022', 'ARQ-401', 'ARQUITECTURA BIOCLIMÁTICA I', 3, 2, 2, 'OBLIGATORIO', 4),
('ARQ', 'ARQ-2022', 'ARQ-402', 'ORIENTACIÓN ESTRUCTURAL', 3, 2, 2, 'OBLIGATORIO', 4),
('ARQ', 'ARQ-2022', 'ARQ-403', 'TALLER DE DISEÑO II', 6, 2, 8, 'OBLIGATORIO', 4),
('ARQ', 'ARQ-2022', 'ARQ-404', 'NUEVAS TÉCNICAS DE EXPRESIÓN', 4, 2, 4, 'OBLIGATORIO', 4),
('ARQ', 'ARQ-2022', 'ARQ-405', 'SISTEMAS CONSTRUCTIVOS', 3, 2, 2, 'OBLIGATORIO', 4),
('ARQ', 'ARQ-2022', 'ARQ-406', 'HISTORIA DE LA ARQUITECTURA II', 2, 1, 2, 'OBLIGATORIO', 4),
('ARQ', 'ARQ-2022', 'ARQ-501', 'ARQUITECTURA BIOCLIMÁTICA II', 3, 2, 2, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-502', 'RESISTENCIA DE MATERIALES', 3, 2, 2, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-503', 'TALLER DE DISEÑO III', 6, 2, 8, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-504', 'INSTALACIONES DE INTERIORES', 3, 2, 2, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-505', 'HISTORIA DE LA ARQUITECTURA PERUANA', 2, 1, 2, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-506', 'ESTADÍSTICA', 2, 1, 2, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-507', 'URBANISMO', 3, 2, 2, 'OBLIGATORIO', 5),
('ARQ', 'ARQ-2022', 'ARQ-601', 'METODOLOGÍA DE LA INVESTIGACIÓN', 3, 2, 2, 'OBLIGATORIO', 6),
('ARQ', 'ARQ-2022', 'ARQ-602', 'GESTIÓN AMBIENTAL', 3, 2, 2, 'OBLIGATORIO', 6),
('ARQ', 'ARQ-2022', 'ARQ-603', 'TALLER DE DISEÑO IV', 6, 2, 8, 'OBLIGATORIO', 6),
('ARQ', 'ARQ-2022', 'ARQ-604', 'COSTOS Y PRESUPUESTOS DE EDIFICACIONES', 3, 2, 2, 'OBLIGATORIO', 6),
('ARQ', 'ARQ-2022', 'ARQ-605', 'PRESERVACIÓN DEL PATRIMONIO ARQUITECTÓNICO', 2, 1, 2, 'OBLIGATORIO', 6),
('ARQ', 'ARQ-2022', 'ARQ-606', 'DISEÑO URBANO', 3, 2, 2, 'OBLIGATORIO', 6),
('ARQ', 'ARQ-2022', 'ARQ-607', 'ELECTIVO 1', 2, 1, 2, 'ELECTIVO', 6),
('ARQ', 'ARQ-2022', 'ARQ-701', 'INVESTIGACIÓN I', 3, 2, 2, 'OBLIGATORIO', 7),
('ARQ', 'ARQ-2022', 'ARQ-702', 'ARQUITECTURA LEGAL I', 3, 2, 2, 'OBLIGATORIO', 7),
('ARQ', 'ARQ-2022', 'ARQ-703', 'DISEÑOS DE ESTRUCTURAS', 3, 2, 2, 'OBLIGATORIO', 7),
('ARQ', 'ARQ-2022', 'ARQ-704', 'TALLER DE DISEÑO V', 6, 2, 8, 'OBLIGATORIO', 7),
('ARQ', 'ARQ-2022', 'ARQ-705', 'PLANEAMIENTO URBANO', 3, 2, 2, 'OBLIGATORIO', 7),
('ARQ', 'ARQ-2022', 'ARQ-706', 'SEMINARIO I', 2, 1, 2, 'OBLIGATORIO', 7),
('ARQ', 'ARQ-2022', 'ARQ-707', 'ELECTIVO 2', 2, 1, 2, 'ELECTIVO', 7),
('ARQ', 'ARQ-2022', 'ARQ-801', 'INVESTIGACIÓN II', 3, 2, 2, 'OBLIGATORIO', 8),
('ARQ', 'ARQ-2022', 'ARQ-802', 'ARQUITECTURA LEGAL II', 3, 2, 2, 'OBLIGATORIO', 8),
('ARQ', 'ARQ-2022', 'ARQ-803', 'TALLER DE DISEÑO VI', 6, 2, 8, 'OBLIGATORIO', 8),
('ARQ', 'ARQ-2022', 'ARQ-804', 'ORDENAMIENTO TERRITORIAL', 3, 2, 2, 'OBLIGATORIO', 8),
('ARQ', 'ARQ-2022', 'ARQ-805', 'SEMINARIO II', 2, 1, 2, 'OBLIGATORIO', 8),
('ARQ', 'ARQ-2022', 'ARQ-806', 'INGLÉS TÉCNICO', 3, 2, 2, 'OBLIGATORIO', 8),
('ARQ', 'ARQ-2022', 'ARQ-807', 'ELECTIVO 3', 2, 1, 2, 'ELECTIVO', 8),
('ARQ', 'ARQ-2022', 'ARQ-901', 'TRABAJO DE INVESTIGACIÓN I', 3, 2, 2, 'OBLIGATORIO', 9),
('ARQ', 'ARQ-2022', 'ARQ-902', 'TALLER DE DISEÑO VII', 6, 2, 8, 'OBLIGATORIO', 9),
('ARQ', 'ARQ-2022', 'ARQ-903', 'GESTIÓN EMPRESARIAL', 3, 2, 2, 'OBLIGATORIO', 9),
('ARQ', 'ARQ-2022', 'ARQ-904', 'PRACTICAS PRE PROFESIONALES I', 5, 2, 6, 'OBLIGATORIO', 9),
('ARQ', 'ARQ-2022', 'ARQ-1001', 'TRABAJO DE INVESTIGACIÓN II', 3, 2, 2, 'OBLIGATORIO', 10),
('ARQ', 'ARQ-2022', 'ARQ-1002', 'TALLER DE DISEÑO VIII', 6, 2, 8, 'OBLIGATORIO', 10),
('ARQ', 'ARQ-2022', 'ARQ-1003', 'MARKETING PARA ARQUITECTOS', 3, 2, 2, 'OBLIGATORIO', 10),
('ARQ', 'ARQ-2022', 'ARQ-1004', 'PRACTICAS PRE PROFESIONALES II', 5, 2, 6, 'OBLIGATORIO', 10),
('ARQ', 'ARQ-2022', 'ARQ-1005', 'TRABAJO DE INVESTIGACIÓN', 3, 2, 2, 'OBLIGATORIO', 10);

CREATE TEMPORARY TABLE tmp_fiag_prerrequisitos (
    codigo_curso VARCHAR(12) NOT NULL,
    codigo_curso_req VARCHAR(12) NOT NULL,
    PRIMARY KEY (codigo_curso, codigo_curso_req)
) ENGINE=InnoDB;
INSERT INTO tmp_fiag_prerrequisitos VALUES
('ART-305', 'ART-206'),
('ART-306', 'ART-207'),
('ART-401', 'ART-301'),
('ART-405', 'ART-305'),
('ART-406', 'ART-306'),
('ART-501', 'ART-401'),
('ART-502', 'ART-405'),
('ART-503', 'ART-406'),
('ART-505', 'ART-404'),
('ART-601', 'ART-501'),
('ART-602', 'ART-506'),
('ART-604', 'ART-502'),
('ART-605', 'ART-503'),
('ART-702', 'ART-603'),
('ART-703', 'ART-606'),
('ART-704', 'ART-604'),
('ART-705', 'ART-605'),
('ART-805', 'ART-704'),
('ART-806', 'ART-706'),
('ART-904', 'ART-804'),
('ART-905', 'ART-805'),
('ART-906', 'ART-806'),
('ART-1002', 'ART-902'),
('ART-1003', 'ART-903'),
('ART-1004', 'ART-904'),
('ART-1005', 'ART-906'),
('CIV-204', 'CIV-101'),
('CIV-205', 'CIV-107'),
('CIV-206', 'CIV-106'),
('CIV-207', 'CIV-107'),
('CIV-301', 'CIV-207'),
('CIV-302', 'CIV-205'),
('CIV-303', 'CIV-205'),
('CIV-304', 'CIV-207'),
('CIV-305', 'CIV-105'),
('CIV-306', 'CIV-206'),
('CIV-401', 'CIV-301'),
('CIV-402', 'CIV-301'),
('CIV-403', 'CIV-303'),
('CIV-404', 'CIV-305'),
('CIV-405', 'CIV-303'),
('CIV-406', 'CIV-306'),
('CIV-501', 'CIV-405'),
('CIV-502', 'CIV-403'),
('CIV-503', 'CIV-404'),
('CIV-504', 'CIV-404'),
('CIV-505', 'CIV-405'),
('CIV-506', 'CIV-304'),
('CIV-601', 'CIV-502'),
('CIV-602', 'CIV-503'),
('CIV-603', 'CIV-504'),
('CIV-604', 'CIV-501'),
('CIV-605', 'CIV-406'),
('CIV-606', 'CIV-506'),
('CIV-701', 'CIV-604'),
('CIV-702', 'CIV-601'),
('CIV-703', 'CIV-602'),
('CIV-704', 'CIV-605'),
('CIV-705', 'CIV-601'),
('CIV-706', 'CIV-602'),
('CIV-801', 'CIV-702'),
('CIV-802', 'CIV-704'),
('CIV-803', 'CIV-705'),
('CIV-804', 'CIV-604'),
('CIV-805', 'CIV-603'),
('CIV-806', 'CIV-706'),
('CIV-807', 'CIV-604'),
('CIV-808', 'CIV-703'),
('CIV-809', 'CIV-702'),
('CIV-810', 'CIV-605'),
('CIV-901', 'CIV-801'),
('CIV-902', 'CIV-805'),
('CIV-903', 'CIV-703'),
('CIV-904', 'CIV-802'),
('CIV-905', 'CIV-806'),
('CIV-907', 'CIV-701'),
('CIV-908', 'CIV-703'),
('CIV-909', 'CIV-801'),
('CIV-910', 'CIV-802'),
('CIV-1001', 'CIV-701'),
('CIV-1002', 'CIV-701'),
('CIV-1003', 'CIV-901'),
('CIV-1004', 'CIV-903'),
('CIV-1005', 'CIV-906'),
('CIV-1008', 'CIV-701'),
('CIV-1009', 'CIV-903'),
('CIV-1010', 'CIV-901'),
('CIV-1011', 'CIV-806'),
('GEO-201', 'GEO-107'),
('GEO-202', 'GEO-103'),
('GEO-203', 'GEO-102'),
('GEO-204', 'GEO-101'),
('GEO-205', 'GEO-101'),
('GEO-206', 'GEO-106'),
('GEO-207', 'GEO-105'),
('GEO-301', 'GEO-206'),
('GEO-302', 'GEO-205'),
('GEO-303', 'GEO-204'),
('GEO-304', 'GEO-207'),
('GEO-305', 'GEO-204'),
('GEO-306', 'GEO-201'),
('GEO-401', 'GEO-301'),
('GEO-402', 'GEO-306'),
('GEO-403', 'GEO-303'),
('GEO-404', 'GEO-304'),
('GEO-405', 'GEO-302'),
('GEO-501', 'GEO-104'),
('GEO-501', 'GEO-401'),
('GEO-502', 'GEO-405'),
('GEO-503', 'GEO-401'),
('GEO-504', 'GEO-404'),
('GEO-505', 'GEO-402'),
('GEO-506', 'GEO-202'),
('GEO-601', 'GEO-504'),
('GEO-602', 'GEO-502'),
('GEO-603', 'GEO-503'),
('GEO-604', 'GEO-505'),
('GEO-605', 'GEO-505'),
('GEO-606', 'GEO-504'),
('GEO-701', 'GEO-605'),
('GEO-702', 'GEO-606'),
('GEO-703', 'GEO-603'),
('GEO-704', 'GEO-604'),
('GEO-705', 'GEO-601'),
('GEO-801', 'GEO-602'),
('GEO-802', 'GEO-703'),
('GEO-803', 'GEO-601'),
('GEO-804', 'GEO-702'),
('GEO-805', 'GEO-701'),
('GEO-806', 'GEO-704'),
('GEO-901', 'GEO-801'),
('GEO-902', 'GEO-805'),
('GEO-903', 'GEO-806'),
('GEO-904', 'GEO-803'),
('GEO-905', 'GEO-805'),
('GEO-906', 'GEO-803'),
('GEO-907', 'GEO-805'),
('GEO-908', 'GEO-804'),
('GEO-909', 'GEO-805'),
('GEO-1001', 'GEO-802'),
('GEO-1001', 'GEO-705'),
('GEO-1002', 'GEO-904'),
('GEO-1003', 'GEO-903'),
('GEO-1004', 'GEO-902'),
('GEO-1005', 'GEO-904'),
('GEO-1006', 'GEO-802'),
('GEO-1007', 'GEO-802'),
('GEO-1008', 'GEO-901'),
('GEO-1009', 'GEO-901'),
('ARQ-205', 'ARQ-101'),
('ARQ-206', 'ARQ-106'),
('ARQ-207', 'ARQ-107'),
('ARQ-301', 'ARQ-206'),
('ARQ-302', 'ARQ-204'),
('ARQ-303', 'ARQ-204'),
('ARQ-304', 'ARQ-207'),
('ARQ-305', 'ARQ-206'),
('ARQ-401', 'ARQ-301'),
('ARQ-402', 'ARQ-303'),
('ARQ-403', 'ARQ-304'),
('ARQ-404', 'ARQ-305'),
('ARQ-405', 'ARQ-302'),
('ARQ-406', 'ARQ-306'),
('ARQ-501', 'ARQ-401'),
('ARQ-502', 'ARQ-402'),
('ARQ-503', 'ARQ-403'),
('ARQ-504', 'ARQ-405'),
('ARQ-505', 'ARQ-406'),
('ARQ-506', 'ARQ-405'),
('ARQ-507', 'ARQ-307'),
('ARQ-602', 'ARQ-501'),
('ARQ-603', 'ARQ-503'),
('ARQ-604', 'ARQ-504'),
('ARQ-605', 'ARQ-505'),
('ARQ-606', 'ARQ-507'),
('ARQ-701', 'ARQ-601'),
('ARQ-703', 'ARQ-502'),
('ARQ-704', 'ARQ-603'),
('ARQ-705', 'ARQ-606'),
('ARQ-707', 'ARQ-607'),
('ARQ-801', 'ARQ-701'),
('ARQ-802', 'ARQ-702'),
('ARQ-803', 'ARQ-704'),
('ARQ-804', 'ARQ-705'),
('ARQ-807', 'ARQ-707'),
('ARQ-901', 'ARQ-801'),
('ARQ-902', 'ARQ-803'),
('ARQ-1001', 'ARQ-901'),
('ARQ-1002', 'ARQ-902'),
('ARQ-1003', 'ARQ-903'),
('ARQ-1004', 'ARQ-904');

CREATE TEMPORARY TABLE tmp_fiag_docentes (
    codigo_escuela CHAR(8) NOT NULL,
    numero_docente TINYINT UNSIGNED NOT NULL,
    codigo_usuario VARCHAR(20) NOT NULL PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    email_institucional VARCHAR(100) NOT NULL,
    dni CHAR(8) NOT NULL,
    UNIQUE KEY uq_tmp_fiag_docente_escuela (codigo_escuela, numero_docente)
) ENGINE=InnoDB;
INSERT INTO tmp_fiag_docentes VALUES
('ARQ', 1, 'DOC-ARQ-01', 'Ana Lucía', 'Díaz Calisaya', 'aldiazcalisaya@unjbg.edu.pe', '48000001'),
('ARQ', 2, 'DOC-ARQ-02', 'José Manuel', 'Quispe Cáceres', 'jmquispecaceres@unjbg.edu.pe', '48000002'),
('ARTES', 1, 'DOC-ART-01', 'Valeria Elena', 'Luna Cutana', 'velunacutana@unjbg.edu.pe', '48000003'),
('ARTES', 2, 'DOC-ART-02', 'Renato Fabián', 'Condori Mamani', 'rfcondorimamani@unjbg.edu.pe', '48000004'),
('CIVIL', 1, 'DOC-CIV-01', 'Rosa Milagros', 'Ramos Pino', 'rmramospino@unjbg.edu.pe', '48000005'),
('CIVIL', 2, 'DOC-CIV-02', 'Fernando Luis', 'Huanca Cutipa', 'flhuancacutipa@unjbg.edu.pe', '48000006'),
('GEOGEOT', 1, 'DOC-GEO-01', 'María Isabel', 'Huanca Poma', 'mihhuancapoma@unjbg.edu.pe', '48000007'),
('GEOGEOT', 2, 'DOC-GEO-02', 'Diego Alonso', 'Valdivia Salas', 'davaldiviasalas@unjbg.edu.pe', '48000008');

CREATE TEMPORARY TABLE tmp_fiag_aulas (
    codigo_escuela CHAR(8) NOT NULL,
    numero_docente TINYINT UNSIGNED NOT NULL,
    codigo_aula VARCHAR(15) NOT NULL PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL,
    tipo ENUM('TEORIA','LABORATORIO') NOT NULL,
    aforo_maximo SMALLINT UNSIGNED NOT NULL,
    equipamiento VARCHAR(200) NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_fiag_aulas VALUES
('ARQ', 1, 'FIAG-ARQ-A01', 'Aula de teoría ARQ 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('ARQ', 1, 'FIAG-ARQ-L01', 'Laboratorio ARQ 01', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('ARQ', 2, 'FIAG-ARQ-A02', 'Aula de teoría ARQ 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('ARQ', 2, 'FIAG-ARQ-L02', 'Laboratorio ARQ 02', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('ARTES', 1, 'FIAG-ART-A01', 'Aula de teoría ART 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('ARTES', 1, 'FIAG-ART-L01', 'Laboratorio ART 01', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('ARTES', 2, 'FIAG-ART-A02', 'Aula de teoría ART 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('ARTES', 2, 'FIAG-ART-L02', 'Laboratorio ART 02', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('CIVIL', 1, 'FIAG-CIV-A01', 'Aula de teoría CIV 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('CIVIL', 1, 'FIAG-CIV-L01', 'Laboratorio CIV 01', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('CIVIL', 2, 'FIAG-CIV-A02', 'Aula de teoría CIV 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('CIVIL', 2, 'FIAG-CIV-L02', 'Laboratorio CIV 02', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('GEOGEOT', 1, 'FIAG-GEO-A01', 'Aula de teoría GEO 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('GEOGEOT', 1, 'FIAG-GEO-L01', 'Laboratorio GEO 01', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado'),
('GEOGEOT', 2, 'FIAG-GEO-A02', 'Aula de teoría GEO 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('GEOGEOT', 2, 'FIAG-GEO-L02', 'Laboratorio GEO 02', 'LABORATORIO', 40, 'Mesas de trabajo, pizarra, proyector y equipamiento especializado');

-- Docentes: 8 cuentas institucionales (2 por escuela), con códigos y DNI únicos.
INSERT IGNORE INTO usuarios (
    codigo_usuario, email_institucional, password_hash, nombres, apellidos, dni, id_rol, estado
)
SELECT d.codigo_usuario, d.email_institucional, SHA2('Doc2026*', 256),
       d.nombres, d.apellidos, d.dni, 2, 'ACTIVO'
FROM tmp_fiag_docentes d;

-- Aulas y laboratorios propios de FIAG, identificados por la facultad y código.
INSERT IGNORE INTO aulas (
    id_facultad, codigo_aula, nombre, tipo, aforo_maximo, equipamiento, estado
)
SELECT f.id_facultad, a.codigo_aula, a.nombre, a.tipo, a.aforo_maximo, a.equipamiento, 'DISPONIBLE'
FROM tmp_fiag_aulas a
JOIN facultades f ON f.codigo_facultad = 'FIAG';

-- Cursos y mallas: todos los identificadores se resuelven por código.
INSERT IGNORE INTO cursos (codigo_curso, nombre, creditos, horas_teoria, horas_practica, tipo, activo)
SELECT c.codigo_curso, c.nombre, c.creditos, c.horas_teoria, c.horas_practica, c.tipo, 1
FROM tmp_fiag_cursos c;

INSERT IGNORE INTO malla_curricular (id_plan, id_curso, ciclo)
SELECT pe.id_plan, c.id_curso, src.ciclo
FROM tmp_fiag_cursos src
JOIN escuelas_profesionales ep ON ep.codigo_escuela = src.codigo_escuela
JOIN planes_estudio pe ON pe.id_escuela = ep.id_escuela AND pe.codigo_plan = src.codigo_plan
JOIN cursos c ON c.codigo_curso = src.codigo_curso;

INSERT IGNORE INTO prerrequisitos (id_curso, id_curso_req)
SELECT c.id_curso, req.id_curso
FROM tmp_fiag_prerrequisitos p
JOIN cursos c ON c.codigo_curso = p.codigo_curso
JOIN cursos req ON req.codigo_curso = p.codigo_curso_req;

-- Sección histórica H para cada curso, periodo 2026-I (aforo 500, sin ocupación).
INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT pa.id_periodo, c.id_curso, a.id_aula, u.id_usuario, 'H', 'MANANA', 500, 0, 0
FROM tmp_fiag_cursos src
JOIN escuelas_profesionales ep ON ep.codigo_escuela = src.codigo_escuela
JOIN planes_estudio pe ON pe.id_escuela = ep.id_escuela AND pe.codigo_plan = src.codigo_plan
JOIN malla_curricular mc ON mc.id_plan = pe.id_plan
JOIN cursos c ON c.id_curso = mc.id_curso AND c.codigo_curso = src.codigo_curso
JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-I'
JOIN tmp_fiag_docentes td ON td.codigo_escuela = src.codigo_escuela AND td.numero_docente = 1
JOIN usuarios u ON u.codigo_usuario = td.codigo_usuario
JOIN tmp_fiag_aulas ta ON ta.codigo_escuela = src.codigo_escuela AND ta.numero_docente = 1 AND ta.tipo = 'TEORIA'
JOIN aulas a ON a.codigo_aula = ta.codigo_aula;

-- Oferta 2026-II para todos los cursos de ciclos pares. A es la sección única.
CREATE TEMPORARY TABLE tmp_fiag_oferta (
    codigo_curso VARCHAR(12) NOT NULL PRIMARY KEY,
    codigo_escuela CHAR(8) NOT NULL,
    codigo_usuario VARCHAR(20) NOT NULL,
    codigo_aula VARCHAR(15) NOT NULL,
    ciclo TINYINT UNSIGNED NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_fiag_oferta (codigo_curso, codigo_escuela, codigo_usuario, codigo_aula, ciclo)
SELECT x.codigo_curso, x.codigo_escuela, d.codigo_usuario, a.codigo_aula, x.ciclo
FROM (
    SELECT c.codigo_curso, c.codigo_escuela, c.ciclo, c.horas_practica,
           ROW_NUMBER() OVER (PARTITION BY c.codigo_escuela ORDER BY c.ciclo, c.codigo_curso) AS orden_escuela
    FROM tmp_fiag_cursos c
    WHERE MOD(c.ciclo, 2) = 0
) x
JOIN tmp_fiag_docentes d
  ON d.codigo_escuela = x.codigo_escuela
 AND d.numero_docente = MOD(x.orden_escuela - 1, 2) + 1
JOIN tmp_fiag_aulas a
  ON a.codigo_escuela = x.codigo_escuela
 AND a.numero_docente = d.numero_docente
 AND a.tipo = IF(x.horas_practica > 0, 'LABORATORIO', 'TEORIA');

INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT pa.id_periodo, c.id_curso, a.id_aula, u.id_usuario, 'A', 'MANANA', 40, 0, 0
FROM tmp_fiag_oferta o
JOIN cursos c ON c.codigo_curso = o.codigo_curso
JOIN aulas a ON a.codigo_aula = o.codigo_aula
JOIN usuarios u ON u.codigo_usuario = o.codigo_usuario
JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-II';

-- Un bloque semanal de 100 minutos (2 horas académicas) por sección; el orden
-- se distribuye por docente en LUNES-SABADO y cuatro franjas dentro de 07:00-13:40.
CREATE TEMPORARY TABLE tmp_fiag_horarios ENGINE=InnoDB AS
SELECT s.id_seccion, s.id_docente,
       ROW_NUMBER() OVER (PARTITION BY s.id_docente ORDER BY c.codigo_curso, s.id_seccion) AS numero_bloque
FROM secciones s
JOIN periodos_academicos pa ON pa.id_periodo = s.id_periodo AND pa.codigo_periodo = '2026-II'
JOIN cursos c ON c.id_curso = s.id_curso
JOIN tmp_fiag_cursos src ON src.codigo_curso = c.codigo_curso AND MOD(src.ciclo, 2) = 0
WHERE s.codigo_seccion = 'A';

INSERT INTO horarios_seccion (id_seccion, dia_semana, hora_inicio, hora_fin)
SELECT h.id_seccion,
       CASE FLOOR((h.numero_bloque - 1) / 4)
           WHEN 0 THEN 'LUNES' WHEN 1 THEN 'MARTES' WHEN 2 THEN 'MIERCOLES'
           WHEN 3 THEN 'JUEVES' WHEN 4 THEN 'VIERNES' ELSE 'SABADO'
       END,
       CASE MOD(h.numero_bloque - 1, 4)
           WHEN 0 THEN '07:00:00' WHEN 1 THEN '08:40:00'
           WHEN 2 THEN '10:20:00' ELSE '12:00:00'
       END,
       CASE MOD(h.numero_bloque - 1, 4)
           WHEN 0 THEN '08:40:00' WHEN 1 THEN '10:20:00'
           WHEN 2 THEN '12:00:00' ELSE '13:40:00'
       END
FROM tmp_fiag_horarios h
WHERE h.numero_bloque <= 24
  AND NOT EXISTS (SELECT 1 FROM horarios_seccion existente WHERE existente.id_seccion = h.id_seccion);

-- Padrón objetivo: solo FIAG, ciclo actual >= 2 y sin matrícula previa en 2026-I.
CREATE TEMPORARY TABLE tmp_fiag_estudiantes ENGINE=InnoDB AS
SELECT base.id_estudiante, base.id_plan, base.ciclo_actual,
       MOD(base.orden_perfil - 1, 20) AS perfil
FROM (
    SELECT e.id_estudiante, e.id_plan, e.ciclo_actual,
           ROW_NUMBER() OVER (ORDER BY e.id_estudiante) AS orden_perfil
    FROM estudiantes e
    JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
    JOIN tmp_fiag_planes pm ON pm.codigo_escuela = ep.codigo_escuela
    JOIN planes_estudio pe ON pe.id_plan = e.id_plan AND pe.codigo_plan = pm.codigo_plan
    JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-I'
    WHERE e.ciclo_actual >= 2
      AND NOT EXISTS (
          SELECT 1 FROM matriculas m
          WHERE m.id_estudiante = e.id_estudiante AND m.id_periodo = pa.id_periodo
      )
) base;

INSERT IGNORE INTO matriculas (
    id_estudiante, id_periodo, tipo_matricula, estado, total_creditos,
    creditos_adicionales, fecha_matricula, nro_constancia
)
SELECT t.id_estudiante, pa.id_periodo, 'REGULAR', 'CONFIRMADA', 0, 0,
       '2026-04-01 09:00:00', CONCAT('HIST-2026I-', CAST(t.id_estudiante AS CHAR))
FROM tmp_fiag_estudiantes t
JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-I'
WHERE NOT EXISTS (
    SELECT 1 FROM matriculas m
    WHERE m.id_estudiante = t.id_estudiante AND m.id_periodo = pa.id_periodo
);

-- Todos los cursos del plan con ciclo menor al actual reciben una nota. Entre
-- los elegibles: 30% mérito, 45% regulares y 25% con uno o dos desaprobados.
CREATE TEMPORARY TABLE tmp_fiag_hist_candidatos ENGINE=InnoDB AS
SELECT t.id_estudiante, t.id_plan, t.ciclo_actual, t.perfil, mc.ciclo,
       c.id_curso, c.codigo_curso,
       ROW_NUMBER() OVER (
           PARTITION BY t.id_estudiante
           ORDER BY CASE
               WHEN t.perfil BETWEEN 15 AND 19 AND MOD(mc.ciclo, 2) = 0 THEN 0
               ELSE 1
           END,
           mc.ciclo DESC, c.codigo_curso
       ) AS orden_nota
FROM tmp_fiag_estudiantes t
JOIN malla_curricular mc ON mc.id_plan = t.id_plan AND mc.ciclo < t.ciclo_actual
JOIN cursos c ON c.id_curso = mc.id_curso;

CREATE TEMPORARY TABLE tmp_fiag_hist_notas ENGINE=InnoDB AS
SELECT h.*,
       CASE
           WHEN h.perfil BETWEEN 0 AND 5
               THEN 14.50 + MOD(CRC32(CONCAT(h.id_estudiante, ':', h.codigo_curso)), 7) * 0.50
           WHEN h.perfil BETWEEN 6 AND 14
               THEN 11.50 + MOD(CRC32(CONCAT(h.id_estudiante, ':', h.codigo_curso)), 5) * 0.50
           WHEN h.perfil BETWEEN 15 AND 19
                AND h.orden_nota <= 1 + MOD(h.id_estudiante, 2)
               THEN 8.00 + MOD(CRC32(CONCAT(h.id_estudiante, ':', h.codigo_curso)), 5) * 0.50
           ELSE 11.50 + MOD(CRC32(CONCAT(h.id_estudiante, ':', h.codigo_curso)), 4) * 0.50
       END AS nota_final
FROM tmp_fiag_hist_candidatos h;

INSERT IGNORE INTO detalle_matricula (
    id_matricula, id_seccion, estado, nota_final, nota_teoria, nota_practica, origen
)
SELECT m.id_matricula, s.id_seccion, 'INSCRITO', n.nota_final,
       IF(src.horas_teoria > 0, ROUND(n.nota_final + 0.50, 2), NULL),
       IF(src.horas_practica > 0, ROUND(GREATEST(n.nota_final - 0.50, 0.00), 2), NULL),
       'PRIMERA_VEZ'
FROM tmp_fiag_hist_notas n
JOIN tmp_fiag_cursos src ON src.codigo_curso = n.codigo_curso
JOIN matriculas m ON m.id_estudiante = n.id_estudiante
JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo AND pa.codigo_periodo = '2026-I'
JOIN secciones s ON s.id_periodo = pa.id_periodo AND s.id_curso = n.id_curso AND s.codigo_seccion = 'H'
WHERE NOT EXISTS (
    SELECT 1 FROM detalle_matricula dm
    WHERE dm.id_matricula = m.id_matricula AND dm.id_seccion = s.id_seccion
);

-- Recalcula totales, créditos aprobados y promedios a partir del historial insertado.
CREATE TEMPORARY TABLE tmp_fiag_metricas ENGINE=InnoDB AS
SELECT t.id_estudiante,
       LEAST(COALESCE(SUM(c.creditos), 0), 255) AS total_creditos,
       COALESCE(SUM(CASE WHEN dm.nota_final >= 10.50 THEN c.creditos ELSE 0 END), 0) AS creditos_aprobados,
       ROUND(SUM(dm.nota_final * c.creditos) / NULLIF(SUM(c.creditos), 0), 2) AS promedio_ponderado,
       ROUND(
           SUM(CASE WHEN mc.ciclo = t.ciclo_actual - 1 THEN dm.nota_final * c.creditos ELSE 0 END)
           / NULLIF(SUM(CASE WHEN mc.ciclo = t.ciclo_actual - 1 THEN c.creditos ELSE 0 END), 0),
           2
       ) AS promedio_semestre_anterior
FROM tmp_fiag_estudiantes t
JOIN matriculas m ON m.id_estudiante = t.id_estudiante
JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo AND pa.codigo_periodo = '2026-I'
JOIN detalle_matricula dm ON dm.id_matricula = m.id_matricula
JOIN secciones s ON s.id_seccion = dm.id_seccion
JOIN cursos c ON c.id_curso = s.id_curso
JOIN malla_curricular mc ON mc.id_plan = t.id_plan AND mc.id_curso = c.id_curso
GROUP BY t.id_estudiante, t.ciclo_actual;

UPDATE matriculas m
JOIN tmp_fiag_metricas x ON x.id_estudiante = m.id_estudiante
JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo AND pa.codigo_periodo = '2026-I'
SET m.total_creditos = x.total_creditos;

UPDATE estudiantes e
JOIN tmp_fiag_metricas x ON x.id_estudiante = e.id_estudiante
SET e.creditos_aprobados = x.creditos_aprobados,
    e.promedio_ponderado = COALESCE(x.promedio_ponderado, 0.00),
    e.promedio_semestre_anterior = x.promedio_semestre_anterior,
    e.estado_academico = IF(x.promedio_semestre_anterior < 11.50, 'OBSERVADO', 'REGULAR');

DROP TEMPORARY TABLE IF EXISTS tmp_fiag_metricas;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_hist_notas;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_hist_candidatos;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_estudiantes;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_horarios;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_oferta;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_aulas;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_docentes;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_prerrequisitos;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_cursos;
DROP TEMPORARY TABLE IF EXISTS tmp_fiag_planes;

COMMIT;
SET @app_id_admin = NULL;
