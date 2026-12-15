USE bd_matricula_universitaria;
SET NAMES utf8mb4;
SET @app_id_admin = 1;

-- FACI: BIOMICRO, FISAP y MAT, según las mallas publicadas en FUENTES.txt.
-- Se agregan dos electivos terminales a BIOMICRO porque la fuente no presenta
-- electivos en los ciclos 9 y 10.

START TRANSACTION;

CREATE TEMPORARY TABLE tmp_faci_planes (
    codigo_escuela CHAR(8) NOT NULL PRIMARY KEY,
    codigo_plan VARCHAR(20) NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_faci_planes VALUES
('BIOMICRO', 'BIOMICRO-2022'),
('FISAP', 'FISAP-2022'),
('MAT', 'MAT-2022');

CREATE TEMPORARY TABLE tmp_faci_cursos (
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
INSERT INTO tmp_faci_cursos VALUES
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0101', 'MATEMÁTICA BÁSICA', 4, 3, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0103', 'INTRODUCCIÓN A LAS HERRAMIENTAS DIGITALES', 3, 2, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0104', 'BIOLOGÍA GENERAL', 3, 2, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0105', 'EDUCACIÓN INCLUSIVA', 2, 1, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0106', 'FUNDAMENTOS FÍSICOS DE LOS PROCESOS BIOLÓGICOS', 4, 3, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0107', 'QUÍMICA GENERAL', 3, 2, 2, 'OBLIGATORIO', 1),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0202', 'REALIDAD NACIONAL E INTERNACIONAL', 3, 2, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0203', 'INTRODUCCIÓN A LA FILOSOFÍA', 3, 2, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0204', 'PSICOLOGÍA GENERAL', 3, 2, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0205', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 3, 2, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0206', 'RECURSOS NATURALES', 3, 2, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0207', 'BIOLOGÍA CELULAR', 4, 3, 2, 'OBLIGATORIO', 2),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0301', 'CÁLCULOS Y ECUACIONES DIFERENCIALES', 4, 3, 2, 'OBLIGATORIO', 3),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0302', 'BOTÁNICA CRIPTOGÁMICA', 4, 3, 2, 'OBLIGATORIO', 3),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0303', 'ANÁLISIS QUÍMICO E INSTRUMENTAL', 3, 2, 2, 'OBLIGATORIO', 3),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0304', 'BIOQUÍMICA ESTRUCTURAL', 4, 3, 2, 'OBLIGATORIO', 3),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0305', 'ZOOLOGÍA DE INVERTEBRADOS', 4, 3, 2, 'OBLIGATORIO', 3),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0306', 'FISICOQUÍMICA', 3, 2, 2, 'OBLIGATORIO', 3),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0401', 'BOTÁNICA FANEROGÁMICA', 4, 3, 2, 'OBLIGATORIO', 4),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0402', 'METODOLOGÍA DE LA INVESTIGACIÓN', 3, 2, 2, 'OBLIGATORIO', 4),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0403', 'HISTOLOGÍA', 4, 3, 2, 'OBLIGATORIO', 4),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0404', 'ZOOLOGÍA DE VERTEBRADOS', 4, 3, 2, 'OBLIGATORIO', 4),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0405', 'BIOESTADÍSTICA', 3, 1, 4, 'OBLIGATORIO', 4),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0406', 'BIOQUÍMICA METABÓLICA', 4, 3, 2, 'OBLIGATORIO', 4),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0501', 'MICROBIOLOGÍA', 5, 3, 4, 'OBLIGATORIO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0502', 'FISIOLOGÍA ANIMAL', 3, 2, 2, 'OBLIGATORIO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0503', 'GENÉTICA', 4, 3, 2, 'OBLIGATORIO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0504', 'DISEÑOS EXPERIMENTALES', 3, 2, 2, 'OBLIGATORIO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0505', 'ANATOMÍA', 4, 3, 2, 'OBLIGATORIO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0506', 'ESTADÍSTICA PARA LA INVESTIGACIÓN EN CIENCIAS BIOLÓGICAS', 3, 2, 2, 'ELECTIVO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0507', 'ECO MORFOLOGÍA', 3, 2, 2, 'ELECTIVO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0508', 'BIOLOGÍA DEL DESARROLLO', 3, 2, 2, 'ELECTIVO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0509', 'ELECTIVO I', 3, 2, 2, 'ELECTIVO', 5),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0601', 'BACTERIOLOGÍA', 4, 2, 4, 'OBLIGATORIO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0602', 'VIROLOGÍA', 3, 2, 2, 'OBLIGATORIO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0603', 'FISIOLOGÍA VEGETAL', 4, 2, 4, 'OBLIGATORIO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0604', 'ECOLOGÍA', 4, 3, 2, 'OBLIGATORIO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0605', 'PARASITOLOGÍA I', 4, 2, 4, 'OBLIGATORIO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0606', 'ECOLOGÍA MICROBIANA', 3, 2, 2, 'ELECTIVO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0607', 'ANÁLISIS DE DATOS BIOLÓGICOS', 3, 2, 2, 'ELECTIVO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0608', 'TOXICOLOGÍA AMBIENTAL', 3, 2, 2, 'ELECTIVO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0609', 'ELECTIVO II', 3, 2, 2, 'ELECTIVO', 6),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0701', 'INMUNOLOGÍA', 3, 2, 2, 'OBLIGATORIO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0702', 'MICOLOGÍA', 4, 3, 2, 'OBLIGATORIO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0703', 'BIOLOGÍA MOLECULAR', 4, 3, 2, 'OBLIGATORIO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0704', 'MICROBIOLOGÍA DE SUELOS', 4, 3, 2, 'OBLIGATORIO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0705', 'PARASITOLOGÍA II', 4, 2, 4, 'OBLIGATORIO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0706', 'CALIDAD AMBIENTAL', 3, 2, 2, 'ELECTIVO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0707', 'SALUD PÚBLICA Y EPIDEMIOLOGÍA', 3, 2, 2, 'ELECTIVO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0708', 'GENÉTICA MICROBIANA', 3, 2, 2, 'ELECTIVO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0709', 'ELECTIVO III', 3, 2, 2, 'ELECTIVO', 7),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0801', 'BIOINFORMÁTICA', 3, 2, 2, 'OBLIGATORIO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0802', 'MICROBIOLOGÍA DE ALIMENTOS', 4, 2, 4, 'OBLIGATORIO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0803', 'MICROBIOLOGÍA INDUSTRIAL', 4, 3, 2, 'OBLIGATORIO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0804', 'FITOPATOLOGÍA', 4, 3, 2, 'OBLIGATORIO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0805', 'ANÁLISIS CLÍNICO', 4, 2, 4, 'OBLIGATORIO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0806', 'TALLER DE INVESTIGACIÓN', 3, 2, 2, 'ELECTIVO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0807', 'TÉCNICAS MOLECULARES DE LABORATORIO', 3, 2, 2, 'ELECTIVO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0808', 'GESTIÓN AMBIENTAL', 3, 2, 2, 'ELECTIVO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0809', 'ELECTIVO IV', 3, 2, 2, 'ELECTIVO', 8),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0901', 'BIOTECNOLOGÍA', 4, 3, 2, 'OBLIGATORIO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0902', 'MICROBIOLOGÍA AMBIENTAL', 4, 2, 4, 'OBLIGATORIO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0903', 'TRABAJO DE INVESTIGACIÓN', 3, 1, 4, 'OBLIGATORIO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0904', 'MICROBIOLOGÍA CLÍNICA', 4, 2, 4, 'OBLIGATORIO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0905', 'CONTROL DE CALIDAD', 4, 2, 4, 'OBLIGATORIO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0906', 'ANÁLISIS GENÓMICO MICROBIANO', 3, 2, 2, 'OBLIGATORIO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-1001', 'PRÁCTICAS PRE PROFESIONALES', 22, 0, 44, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-0101', 'MATEMÁTICA', 3, 2, 2, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0103', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 2, 1, 3, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0104', 'FUNDAMENTOS DE PROGRAMACIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0105', 'QUÍMICA', 4, 3, 6, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0106', 'CÁLCULO I', 4, 3, 2, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0107', 'INTRODUCCIÓN A LA FÍSICA', 3, 2, 2, 'OBLIGATORIO', 1),
('FISAP', 'FISAP-2022', 'FIS-0201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('FISAP', 'FISAP-2022', 'FIS-0202', 'REALIDAD NACIONAL E INTERNACIONAL', 3, 2, 2, 'OBLIGATORIO', 2),
('FISAP', 'FISAP-2022', 'FIS-0203', 'FILOSOFÍA, ÉTICA Y SOCIEDAD', 2, 2, 3, 'OBLIGATORIO', 2),
('FISAP', 'FISAP-2022', 'FIS-0204', 'MATEMÁTICA I', 4, 3, 2, 'OBLIGATORIO', 2),
('FISAP', 'FISAP-2022', 'FIS-0205', 'FÍSICA I', 5, 4, 2, 'OBLIGATORIO', 2),
('FISAP', 'FISAP-2022', 'FIS-0206', 'CÁLCULO II', 5, 4, 2, 'OBLIGATORIO', 2),
('FISAP', 'FISAP-2022', 'FIS-0301', 'CÁLCULO III', 5, 4, 2, 'OBLIGATORIO', 3),
('FISAP', 'FISAP-2022', 'FIS-0302', 'FÍSICA II', 6, 4, 4, 'OBLIGATORIO', 3),
('FISAP', 'FISAP-2022', 'FIS-0303', 'ESTADÍSTICA Y PROBABILIDAD', 5, 4, 2, 'OBLIGATORIO', 3),
('FISAP', 'FISAP-2022', 'FIS-0304', 'ASTRONOMÍA', 3, 2, 2, 'OBLIGATORIO', 3),
('FISAP', 'FISAP-2022', 'FIS-0305', 'ENERGÍA Y DESARROLLO SOSTENIBLE', 3, 2, 2, 'OBLIGATORIO', 3),
('FISAP', 'FISAP-2022', 'FIS-0401', 'CAMPOS VECTORIALES', 4, 2, 4, 'OBLIGATORIO', 4),
('FISAP', 'FISAP-2022', 'FIS-0402', 'TERMODINÁMICA', 4, 2, 4, 'OBLIGATORIO', 4),
('FISAP', 'FISAP-2022', 'FIS-0403', 'MÉTODOS MATEMÁTICOS DE LA FÍSICA', 5, 4, 2, 'OBLIGATORIO', 4),
('FISAP', 'FISAP-2022', 'FIS-0404', 'FÍSICA III', 6, 4, 4, 'OBLIGATORIO', 4),
('FISAP', 'FISAP-2022', 'FIS-0405', 'METEOROLOGÍA', 3, 2, 2, 'OBLIGATORIO', 4),
('FISAP', 'FISAP-2022', 'FIS-0501', 'FÍSICA MATEMÁTICA I', 5, 4, 2, 'OBLIGATORIO', 5),
('FISAP', 'FISAP-2022', 'FIS-0502', 'MECÁNICA CLÁSICA', 5, 4, 2, 'OBLIGATORIO', 5),
('FISAP', 'FISAP-2022', 'FIS-0503', 'FÍSICA MODERNA', 4, 2, 4, 'OBLIGATORIO', 5),
('FISAP', 'FISAP-2022', 'FIS-0504', 'CIRCUITOS ELÉCTRICOS', 4, 2, 4, 'OBLIGATORIO', 5),
('FISAP', 'FISAP-2022', 'FIS-0505', 'FÍSICA COMPUTACIONAL', 4, 2, 4, 'OBLIGATORIO', 5),
('FISAP', 'FISAP-2022', 'FIS-0601', 'FISICA MATEMATICA II', 5, 4, 2, 'OBLIGATORIO', 6),
('FISAP', 'FISAP-2022', 'FIS-0602', 'MECÁNICA CUÁNTICA I', 5, 4, 2, 'OBLIGATORIO', 6),
('FISAP', 'FISAP-2022', 'FIS-0603', 'ELECTROMAGNETISMO I', 5, 4, 2, 'OBLIGATORIO', 6),
('FISAP', 'FISAP-2022', 'FIS-0604', 'ELECTRÓNICA I', 4, 2, 4, 'OBLIGATORIO', 6),
('FISAP', 'FISAP-2022', 'FIS-0605', 'TRANSFERENCIA DE CALOR Y MASA', 3, 2, 2, 'ELECTIVO', 6),
('FISAP', 'FISAP-2022', 'FIS-0606', 'PROCESAMIENTO DE SEÑALES', 3, 2, 2, 'ELECTIVO', 6),
('FISAP', 'FISAP-2022', 'FIS-0607', 'QUÍMICA DE LA ATMOSFÉRICA', 3, 2, 2, 'ELECTIVO', 6),
('FISAP', 'FISAP-2022', 'FIS-0608', 'ELECTIVO 01', 3, 2, 2, 'ELECTIVO', 6),
('FISAP', 'FISAP-2022', 'FIS-0701', 'MECÁNICA CUÁNTICA II', 5, 4, 2, 'OBLIGATORIO', 7),
('FISAP', 'FISAP-2022', 'FIS-0702', 'ELECTROMAGNETISMO II', 5, 4, 2, 'OBLIGATORIO', 7),
('FISAP', 'FISAP-2022', 'FIS-0703', 'ENERGIAS RENOVABLES I', 4, 3, 2, 'OBLIGATORIO', 7),
('FISAP', 'FISAP-2022', 'FIS-0704', 'FÍSICA DE LA ATMÓSFERA', 5, 4, 2, 'OBLIGATORIO', 7),
('FISAP', 'FISAP-2022', 'FIS-0705', 'ELECTRÓNICA II', 3, 2, 2, 'ELECTIVO', 7),
('FISAP', 'FISAP-2022', 'FIS-0706', 'ANÁLISIS Y PROCESAMIENTO DE INTERFACES COMPUTARIZADAS', 3, 2, 2, 'ELECTIVO', 7),
('FISAP', 'FISAP-2022', 'FIS-0707', 'PARTÍCULAS ATMOSFÉRICAS', 3, 2, 2, 'ELECTIVO', 7),
('FISAP', 'FISAP-2022', 'FIS-0708', 'SEMINARIO DE INVESTIGACIÓN', 3, 2, 2, 'ELECTIVO', 7),
('FISAP', 'FISAP-2022', 'FIS-0709', 'ELECTIVO 02', 3, 2, 2, 'ELECTIVO', 7),
('FISAP', 'FISAP-2022', 'FIS-0801', 'MECÁNICA ESTADÍSTICA', 5, 4, 2, 'OBLIGATORIO', 8),
('FISAP', 'FISAP-2022', 'FIS-0802', 'FÍSICA NUCLEAR', 5, 4, 2, 'OBLIGATORIO', 8),
('FISAP', 'FISAP-2022', 'FIS-0803', 'ÓPTICA', 4, 2, 4, 'OBLIGATORIO', 8),
('FISAP', 'FISAP-2022', 'FIS-0804', 'METODOLOGÍA DE LA INVESTIGACIÓN CIENTÍFICA', 3, 2, 2, 'OBLIGATORIO', 8),
('FISAP', 'FISAP-2022', 'FIS-0805', 'FILOSOFÍA DE LA CIENCIA', 2, 2, 0, 'OBLIGATORIO', 8),
('FISAP', 'FISAP-2022', 'FIS-0806', 'PROCESAMIENTO DE IMÁGENES', 3, 2, 2, 'ELECTIVO', 8),
('FISAP', 'FISAP-2022', 'FIS-0807', 'SEMINARIO DE LA INVESTIGACIÓN', 3, 2, 2, 'ELECTIVO', 8),
('FISAP', 'FISAP-2022', 'FIS-0808', 'ENERGIAS RENOVABLES II', 3, 2, 2, 'ELECTIVO', 8),
('FISAP', 'FISAP-2022', 'FIS-0809', 'MÉTODOS DE LA ESTRUCTURA ELECTRÓNICA', 3, 2, 2, 'ELECTIVO', 8),
('FISAP', 'FISAP-2022', 'FIS-0810', 'ELECTIVO 03', 3, 2, 2, 'ELECTIVO', 8),
('FISAP', 'FISAP-2022', 'FIS-0901', 'FÍSICA DEL ESTADO SÓLIDO I', 5, 4, 2, 'OBLIGATORIO', 9),
('FISAP', 'FISAP-2022', 'FIS-0902', 'CIENCIA DE MATERIALES', 3, 2, 2, 'OBLIGATORIO', 9),
('FISAP', 'FISAP-2022', 'FIS-0903', 'ESPECTROSCOPÍA', 3, 2, 2, 'OBLIGATORIO', 9),
('FISAP', 'FISAP-2022', 'FIS-0904', 'SEMINARIO DE TESIS I', 5, 4, 2, 'OBLIGATORIO', 9),
('FISAP', 'FISAP-2022', 'FIS-0905', 'FÍSICA MÉDICA', 3, 2, 2, 'OBLIGATORIO', 9),
('FISAP', 'FISAP-2022', 'FIS-0906', 'ENERGIAS RENOVABLES III', 3, 2, 2, 'ELECTIVO', 9),
('FISAP', 'FISAP-2022', 'FIS-0907', 'NANOMATERIALES', 3, 2, 2, 'ELECTIVO', 9),
('FISAP', 'FISAP-2022', 'FIS-0908', 'PELÍCULAS DELGADAS Y CARACTERIZACIÓN', 3, 2, 2, 'ELECTIVO', 9),
('FISAP', 'FISAP-2022', 'FIS-0909', 'SEMINARIO DE INVESTIGACIÓN', 3, 2, 2, 'ELECTIVO', 9),
('FISAP', 'FISAP-2022', 'FIS-0910', 'ELECTIVO 04', 3, 2, 2, 'ELECTIVO', 9),
('FISAP', 'FISAP-2022', 'FIS-1001', 'FÍSICA DEL ESTADO SÓLIDO II', 5, 4, 2, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-1002', 'DINÁMICA NO LINEAL', 5, 4, 2, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-1003', 'SEMINARIO DE TESIS II', 4, 2, 4, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-1004', 'INSTRUMENTACIÓN CIENTÍFICA', 4, 2, 4, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-1005', 'PRÁCTICAS PRE-PROFESIONALES', 1, 0, 2, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-1006', 'TRABAJO DE INVESTIGACIÓN', 2, 1, 2, 'OBLIGATORIO', 10),
('FISAP', 'FISAP-2022', 'FIS-1007', 'ROBÓTICA', 3, 2, 2, 'ELECTIVO', 10),
('FISAP', 'FISAP-2022', 'FIS-1008', 'ÓPTICA DE NO IMAGEN', 3, 2, 2, 'ELECTIVO', 10),
('FISAP', 'FISAP-2022', 'FIS-1009', 'HERRAMIENTAS DE LA REDACCIÓN CIENTÍFICA', 3, 2, 2, 'ELECTIVO', 10),
('FISAP', 'FISAP-2022', 'FIS-1010', 'SEMINARIO DE INVESTIGACIÓN', 3, 2, 2, 'ELECTIVO', 10),
('FISAP', 'FISAP-2022', 'FIS-1011', 'ELECTIVO 05', 3, 2, 2, 'ELECTIVO', 10),
('MAT', 'MAT-2022', 'MAT-0101', 'MATEMÁTICA', 3, 2, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0102', 'COMUNICACIÓN Y REDACCIÓN', 3, 2, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0103', 'METODOLOGÍA DEL TRABAJO UNIVERSITARIO', 3, 2, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0104', 'QUÍMICA', 3, 2, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0105', 'FUNDAMENTOS DE PROGRAMACIÓN', 2, 1, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0106', 'CÁLCULO I', 4, 3, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0107', 'GEOMETRÍA ANALÍTICA PLANA', 4, 3, 2, 'OBLIGATORIO', 1),
('MAT', 'MAT-2022', 'MAT-0201', 'ECOLOGÍA Y AMBIENTE', 3, 2, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0202', 'REALIDAD NACIONAL E INTERNACIONAL', 3, 2, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0203', 'FILOSOFÍA, ÉTICA Y SOCIEDAD', 3, 2, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0204', 'GEOMETRÍA ANALÍTICA DEL ESPACIO', 3, 2, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0205', 'FÍSICA I', 2, 1, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0206', 'CÁLCULO II', 4, 3, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0207', 'FUNDAMENTOS DE ÁLGEBRA', 4, 3, 2, 'OBLIGATORIO', 2),
('MAT', 'MAT-2022', 'MAT-0301', 'LÓGICA MATEMÁTICA', 5, 4, 2, 'OBLIGATORIO', 3),
('MAT', 'MAT-2022', 'MAT-0302', 'ÁLGEBRA LINEAL I', 5, 4, 2, 'OBLIGATORIO', 3),
('MAT', 'MAT-2022', 'MAT-0303', 'CÁLCULO III', 4, 3, 2, 'OBLIGATORIO', 3),
('MAT', 'MAT-2022', 'MAT-0304', 'ESTADÍSTICA DESCRIPTIVA', 4, 3, 2, 'OBLIGATORIO', 3),
('MAT', 'MAT-2022', 'MAT-0305', 'FÍSICA II', 4, 3, 2, 'OBLIGATORIO', 3),
('MAT', 'MAT-2022', 'MAT-0401', 'CÁLCULO VECTORIAL I', 5, 4, 2, 'OBLIGATORIO', 4),
('MAT', 'MAT-2022', 'MAT-0402', 'ECUACIONES DIFERENCIALES ORDINARIAS', 5, 4, 2, 'OBLIGATORIO', 4),
('MAT', 'MAT-2022', 'MAT-0403', 'ÁLGEBRA LINEAL II', 4, 3, 2, 'OBLIGATORIO', 4),
('MAT', 'MAT-2022', 'MAT-0404', 'COMPUTACIÓN MATEMÁTICA', 4, 3, 2, 'OBLIGATORIO', 4),
('MAT', 'MAT-2022', 'MAT-0405', 'CÁLCULO DE PROBABILIDADES Y ESTADÍSTICA INFERENCIAL', 4, 3, 2, 'OBLIGATORIO', 4),
('MAT', 'MAT-2022', 'MAT-0501', 'ANÁLISIS REAL I', 5, 4, 2, 'OBLIGATORIO', 5),
('MAT', 'MAT-2022', 'MAT-0502', 'CÁLCULO VECTORIAL II', 5, 4, 2, 'OBLIGATORIO', 5),
('MAT', 'MAT-2022', 'MAT-0503', 'ECUACIONES DIFERENCIALES PARCIALES', 5, 4, 2, 'OBLIGATORIO', 5),
('MAT', 'MAT-2022', 'MAT-0504', 'ANÁLISIS NUMÉRICO I', 5, 4, 2, 'OBLIGATORIO', 5),
('MAT', 'MAT-2022', 'MAT-0505', 'FUNDAMENTOS DE INVESTIGACIÓN EN MATEMÁTICA', 2, 1, 2, 'OBLIGATORIO', 5),
('MAT', 'MAT-2022', 'MAT-0601', 'MATEMÁTICA DISCRETA', 5, 4, 2, 'OBLIGATORIO', 6),
('MAT', 'MAT-2022', 'MAT-0602', 'ÁLGEBRA I', 4, 3, 2, 'OBLIGATORIO', 6),
('MAT', 'MAT-2022', 'MAT-0603', 'ANÁLISIS REAL II', 5, 4, 2, 'OBLIGATORIO', 6),
('MAT', 'MAT-2022', 'MAT-0604', 'ANÁLISIS NUMÉRICO II', 5, 4, 2, 'OBLIGATORIO', 6),
('MAT', 'MAT-2022', 'MAT-0605', 'DISEÑOS EXPERIMENTALES', 3, 2, 2, 'OBLIGATORIO', 6),
('MAT', 'MAT-2022', 'MAT-0701', 'ANÁLISIS EN VARIAS VARIABLES', 5, 4, 2, 'OBLIGATORIO', 7),
('MAT', 'MAT-2022', 'MAT-0702', 'VARIABLE COMPLEJA', 5, 4, 2, 'OBLIGATORIO', 7),
('MAT', 'MAT-2022', 'MAT-0703', 'DIDÁCTICA DE LA MATEMÁTICA UNIVERSITARIA', 3, 2, 2, 'OBLIGATORIO', 7),
('MAT', 'MAT-2022', 'MAT-0704', 'PROGRAMACIÓN LINEAL', 5, 4, 2, 'OBLIGATORIO', 7),
('MAT', 'MAT-2022', 'MAT-0705', 'MODELACIÓN Y ANÁLISIS ESTADÍSTICO DE DATOS', 4, 3, 2, 'OBLIGATORIO', 7),
('MAT', 'MAT-2022', 'MAT-0801', 'ÁLGEBRA II', 5, 4, 2, 'OBLIGATORIO', 8),
('MAT', 'MAT-2022', 'MAT-0802', 'TOPOLOGÍA', 5, 4, 2, 'OBLIGATORIO', 8),
('MAT', 'MAT-2022', 'MAT-0803', 'PROGRAMACIÓN NO LINEAL', 4, 3, 2, 'OBLIGATORIO', 8),
('MAT', 'MAT-2022', 'MAT-0804', 'HISTORIA DE LA MATEMÁTICA', 3, 2, 2, 'OBLIGATORIO', 8),
('MAT', 'MAT-2022', 'MAT-0805', 'TEORÍA DE LA MEDIDA', 5, 4, 2, 'ELECTIVO', 8),
('MAT', 'MAT-2022', 'MAT-0806', 'CÁLCULO VARIACIONAL', 5, 4, 2, 'ELECTIVO', 8),
('MAT', 'MAT-2022', 'MAT-0807', 'ÁLGEBRA III', 5, 4, 2, 'ELECTIVO', 8),
('MAT', 'MAT-2022', 'MAT-0808', 'INTRODUCCIÓN A LA GEOMETRÍA ALGEBRAICA O TÓPICOS ESPECIALES EN ESTADÍSTICA Y PROBABILIDADES', 5, 4, 2, 'ELECTIVO', 8),
('MAT', 'MAT-2022', 'MAT-0809', 'ELECTIVO I', 5, 4, 2, 'ELECTIVO', 8),
('MAT', 'MAT-2022', 'MAT-0901', 'GEOMETRÍA DIFERENCIAL', 5, 4, 2, 'OBLIGATORIO', 9),
('MAT', 'MAT-2022', 'MAT-0902', 'SEMINARIO DE TESIS I', 7, 6, 2, 'OBLIGATORIO', 9),
('MAT', 'MAT-2022', 'MAT-0903', 'PRÁCTICAS PREPROFESIONALES I', 5, 0, 10, 'OBLIGATORIO', 9),
('MAT', 'MAT-2022', 'MAT-0904', 'ANÁLISIS FUNCIONAL', 5, 4, 2, 'ELECTIVO', 9),
('MAT', 'MAT-2022', 'MAT-0905', 'INTRODUCCIÓN A LA TOPOLOGÍA ALGEBRAICA', 5, 4, 2, 'ELECTIVO', 9),
('MAT', 'MAT-2022', 'MAT-0906', 'TÓPICOS ESPECIALES EN ÁLGEBRA', 5, 4, 2, 'ELECTIVO', 9),
('MAT', 'MAT-2022', 'MAT-0907', 'TÓPICOS ESPECIALES EN TOPOLOGÍA O TÓPICOS ESPECIALES EN MATEMÁTICA APLICADA', 5, 4, 2, 'ELECTIVO', 9),
('MAT', 'MAT-2022', 'MAT-0908', 'ELECTIVO II', 5, 4, 2, 'ELECTIVO', 9),
('MAT', 'MAT-2022', 'MAT-1001', 'SEMINARIO DE TESIS II', 7, 6, 2, 'OBLIGATORIO', 10),
('MAT', 'MAT-2022', 'MAT-1002', 'PRÁCTICAS PREPROFESIONALES II', 10, 0, 20, 'OBLIGATORIO', 10),
('MAT', 'MAT-2022', 'MAT-1003', 'TRABAJO DE INVESTIGACIÓN', 2, 1, 2, 'OBLIGATORIO', 10),
('MAT', 'MAT-2022', 'MAT-1004', 'TÓPICOS ESPECIALES EN GEOMETRÍA', 5, 4, 2, 'ELECTIVO', 10),
('MAT', 'MAT-2022', 'MAT-1005', 'TÓPICOS ESPECIALES EN ANÁLISIS', 5, 4, 2, 'ELECTIVO', 10),
('MAT', 'MAT-2022', 'MAT-1006', 'TÓPICOS ESPECIALES EN GEOMETRÍA DIFERENCIAL O TÓPICOS ESPECIALES EN FÍSICA MATEMÁTICA', 5, 4, 2, 'ELECTIVO', 10),
('MAT', 'MAT-2022', 'MAT-1007', 'VARIEDADES DIFERENCIALES', 5, 4, 2, 'ELECTIVO', 10),
('MAT', 'MAT-2022', 'MAT-1008', 'ELECTIVO III', 5, 4, 2, 'ELECTIVO', 10),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-0907', 'ELECTIVO: BIOLOGÍA DE SISTEMAS Y GENÓMICA', 3, 2, 2, 'ELECTIVO', 9),
('BIOMICRO', 'BIOMICRO-2022', 'BIO-1002', 'ELECTIVO: BIOTECNOLOGÍA APLICADA', 3, 2, 2, 'ELECTIVO', 10);

CREATE TEMPORARY TABLE tmp_faci_prerrequisitos (
    codigo_curso VARCHAR(12) NOT NULL,
    codigo_curso_req VARCHAR(12) NOT NULL,
    PRIMARY KEY (codigo_curso, codigo_curso_req)
) ENGINE=InnoDB;
INSERT INTO tmp_faci_prerrequisitos VALUES
('BIO-0401', 'BIO-0302'),
('BIO-0406', 'BIO-0304'),
('BIO-0502', 'BIO-0404'),
('BIO-0504', 'BIO-0405'),
('BIO-0505', 'BIO-0403'),
('BIO-0601', 'BIO-0501'),
('BIO-0603', 'BIO-0401'),
('BIO-0604', 'BIO-0504'),
('BIO-0605', 'BIO-0305'),
('BIO-0701', 'BIO-0406'),
('BIO-0703', 'BIO-0503'),
('BIO-0704', 'BIO-0603'),
('BIO-0705', 'BIO-0605'),
('BIO-0801', 'BIO-0703'),
('BIO-0802', 'BIO-0601'),
('BIO-0804', 'BIO-0702'),
('BIO-0805', 'BIO-0505'),
('BIO-0901', 'BIO-0803'),
('BIO-0902', 'BIO-0704'),
('BIO-0903', 'BIO-0402'),
('BIO-0904', 'BIO-0805'),
('BIO-0905', 'BIO-0802'),
('BIO-0906', 'BIO-0801'),
('FIS-0206', 'FIS-0106'),
('FIS-0301', 'FIS-0206'),
('FIS-0302', 'FIS-0205'),
('FIS-0404', 'FIS-0302'),
('FIS-0601', 'FIS-0501'),
('FIS-0701', 'FIS-0602'),
('FIS-0702', 'FIS-0603'),
('FIS-0801', 'FIS-0402'),
('FIS-1001', 'FIS-0901'),
('FIS-1003', 'FIS-0904'),
('MAT-0206', 'MAT-0106'),
('MAT-0302', 'MAT-0204'),
('MAT-0303', 'MAT-0206'),
('MAT-0305', 'MAT-0205'),
('MAT-0401', 'MAT-0206'),
('MAT-0402', 'MAT-0206'),
('MAT-0403', 'MAT-0302'),
('MAT-0404', 'MAT-0303'),
('MAT-0405', 'MAT-0304'),
('MAT-0501', 'MAT-0301'),
('MAT-0501', 'MAT-0106'),
('MAT-0502', 'MAT-0401'),
('MAT-0503', 'MAT-0402'),
('MAT-0504', 'MAT-0404'),
('MAT-0504', 'MAT-0302'),
('MAT-0505', 'MAT-0404'),
('MAT-0601', 'MAT-0302'),
('MAT-0602', 'MAT-0301'),
('MAT-0603', 'MAT-0501'),
('MAT-0604', 'MAT-0504'),
('MAT-0605', 'MAT-0405'),
('MAT-0701', 'MAT-0603'),
('MAT-0702', 'MAT-0503'),
('MAT-0702', 'MAT-0502'),
('MAT-0702', 'MAT-0603'),
('MAT-0704', 'MAT-0605'),
('MAT-0704', 'MAT-0504'),
('MAT-0705', 'MAT-0605'),
('MAT-0801', 'MAT-0602'),
('MAT-0802', 'MAT-0501'),
('MAT-0803', 'MAT-0704'),
('MAT-0901', 'MAT-0502'),
('MAT-0901', 'MAT-0501'),
('MAT-1001', 'MAT-0902'),
('MAT-1002', 'MAT-0903');

CREATE TEMPORARY TABLE tmp_faci_docentes (
    codigo_escuela CHAR(8) NOT NULL,
    numero_docente TINYINT UNSIGNED NOT NULL,
    codigo_usuario VARCHAR(20) NOT NULL PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    email_institucional VARCHAR(100) NOT NULL,
    dni CHAR(8) NOT NULL,
    UNIQUE KEY uq_tmp_faci_docente_escuela (codigo_escuela, numero_docente)
) ENGINE=InnoDB;
INSERT INTO tmp_faci_docentes VALUES
('BIOMICRO', 1, 'DOC-BIO-01', 'Ana Lucía', 'Cárdenas Salas', 'alcardenassalas@unjbg.edu.pe', '48000049'),
('BIOMICRO', 2, 'DOC-BIO-02', 'Miguel Ángel', 'Soto Quispe', 'masotoquispe@unjbg.edu.pe', '48000050'),
('FISAP', 1, 'DOC-FIS-01', 'Ingrid Paola', 'Cahuana Yucra', 'ipcahuanayucra@unjbg.edu.pe', '48000051'),
('FISAP', 2, 'DOC-FIS-02', 'Ronald Javier', 'Lazo Paredes', 'rjlazoparedes@unjbg.edu.pe', '48000052'),
('MAT', 1, 'DOC-MAT-01', 'Mariela Soledad', 'Cruz Huanca', 'mscruzhuanca@unjbg.edu.pe', '48000053'),
('MAT', 2, 'DOC-MAT-02', 'Pablo Enrique', 'Quispe Rojas', 'pequisperojas@unjbg.edu.pe', '48000054');

CREATE TEMPORARY TABLE tmp_faci_aulas (
    codigo_escuela CHAR(8) NOT NULL,
    numero_docente TINYINT UNSIGNED NOT NULL,
    codigo_aula VARCHAR(15) NOT NULL PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL,
    tipo ENUM('TEORIA','LABORATORIO') NOT NULL,
    aforo_maximo SMALLINT UNSIGNED NOT NULL,
    equipamiento VARCHAR(200) NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_faci_aulas VALUES
('BIOMICRO', 1, 'FACI-BIO-A01', 'Aula de teoría BIO 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('BIOMICRO', 1, 'FACI-BIO-L01', 'Laboratorio BIO 01', 'LABORATORIO', 40, 'Microscopía, instrumentación científica y mobiliario especializado'),
('BIOMICRO', 2, 'FACI-BIO-A02', 'Aula de teoría BIO 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('BIOMICRO', 2, 'FACI-BIO-L02', 'Laboratorio BIO 02', 'LABORATORIO', 40, 'Microscopía, instrumentación científica y mobiliario especializado'),
('FISAP', 1, 'FACI-FIS-A01', 'Aula de teoría FIS 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('FISAP', 1, 'FACI-FIS-L01', 'Laboratorio FIS 01', 'LABORATORIO', 40, 'Microscopía, instrumentación científica y mobiliario especializado'),
('FISAP', 2, 'FACI-FIS-A02', 'Aula de teoría FIS 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('FISAP', 2, 'FACI-FIS-L02', 'Laboratorio FIS 02', 'LABORATORIO', 40, 'Microscopía, instrumentación científica y mobiliario especializado'),
('MAT', 1, 'FACI-MAT-A01', 'Aula de teoría MAT 01', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('MAT', 1, 'FACI-MAT-L01', 'Laboratorio MAT 01', 'LABORATORIO', 40, 'Microscopía, instrumentación científica y mobiliario especializado'),
('MAT', 2, 'FACI-MAT-A02', 'Aula de teoría MAT 02', 'TEORIA', 40, 'Pizarra acrílica, proyector y mobiliario universitario'),
('MAT', 2, 'FACI-MAT-L02', 'Laboratorio MAT 02', 'LABORATORIO', 40, 'Microscopía, instrumentación científica y mobiliario especializado');

-- Seis docentes institucionales, dos por escuela, con DNI exclusivos en rango libre.
INSERT IGNORE INTO usuarios (
    codigo_usuario, email_institucional, password_hash, nombres, apellidos, dni, id_rol, estado
)
SELECT d.codigo_usuario, d.email_institucional, SHA2('Doc2026*', 256),
       d.nombres, d.apellidos, d.dni, 2, 'ACTIVO'
FROM tmp_faci_docentes d;

-- Aulas y laboratorios propios para las tres escuelas de FACI.
-- Los códigos FACI-BIO/FIS/MAT identifican esos ambientes.
INSERT IGNORE INTO aulas (
    id_facultad, codigo_aula, nombre, tipo, aforo_maximo, equipamiento, estado
)
SELECT f.id_facultad, a.codigo_aula, a.nombre, a.tipo, a.aforo_maximo, a.equipamiento, 'DISPONIBLE'
FROM tmp_faci_aulas a
JOIN facultades f ON f.codigo_facultad = 'FACI';

INSERT IGNORE INTO cursos (codigo_curso, nombre, creditos, horas_teoria, horas_practica, tipo, activo)
SELECT c.codigo_curso, c.nombre, c.creditos, c.horas_teoria, c.horas_practica, c.tipo, 1
FROM tmp_faci_cursos c;

INSERT IGNORE INTO malla_curricular (id_plan, id_curso, ciclo)
SELECT pe.id_plan, c.id_curso, src.ciclo
FROM tmp_faci_cursos src
JOIN escuelas_profesionales ep ON ep.codigo_escuela = src.codigo_escuela
JOIN planes_estudio pe ON pe.id_escuela = ep.id_escuela AND pe.codigo_plan = src.codigo_plan
JOIN cursos c ON c.codigo_curso = src.codigo_curso;

INSERT IGNORE INTO prerrequisitos (id_curso, id_curso_req)
SELECT c.id_curso, req.id_curso
FROM tmp_faci_prerrequisitos p
JOIN cursos c ON c.codigo_curso = p.codigo_curso
JOIN cursos req ON req.codigo_curso = p.codigo_curso_req;

-- Secciones históricas H en 2026-I, una por cada curso y plan.
INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT pa.id_periodo, c.id_curso, a.id_aula, u.id_usuario, 'H', 'MANANA', 500, 0, 0
FROM tmp_faci_cursos src
JOIN escuelas_profesionales ep ON ep.codigo_escuela = src.codigo_escuela
JOIN planes_estudio pe ON pe.id_escuela = ep.id_escuela AND pe.codigo_plan = src.codigo_plan
JOIN malla_curricular mc ON mc.id_plan = pe.id_plan
JOIN cursos c ON c.id_curso = mc.id_curso AND c.codigo_curso = src.codigo_curso
JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-I'
JOIN tmp_faci_docentes td ON td.codigo_escuela = src.codigo_escuela AND td.numero_docente = 1
JOIN usuarios u ON u.codigo_usuario = td.codigo_usuario
JOIN tmp_faci_aulas ta ON ta.codigo_escuela = src.codigo_escuela AND ta.numero_docente = 1 AND ta.tipo = 'TEORIA'
JOIN aulas a ON a.codigo_aula = ta.codigo_aula;

-- Oferta activa 2026-II para todos los cursos de ciclos pares, con sección A de mañana.
-- Cada docente rota por cuatro franjas diarias durante seis días.
CREATE TEMPORARY TABLE tmp_faci_oferta (
    codigo_curso VARCHAR(12) NOT NULL PRIMARY KEY,
    codigo_escuela CHAR(8) NOT NULL,
    codigo_usuario VARCHAR(20) NOT NULL,
    codigo_aula VARCHAR(15) NOT NULL,
    ciclo TINYINT UNSIGNED NOT NULL,
    numero_bloque_docente SMALLINT UNSIGNED NOT NULL,
    turno ENUM('MANANA','TARDE') NOT NULL
) ENGINE=InnoDB;
INSERT INTO tmp_faci_oferta (codigo_curso, codigo_escuela, codigo_usuario, codigo_aula, ciclo, numero_bloque_docente, turno)
SELECT ranked.codigo_curso, ranked.codigo_escuela, ranked.codigo_usuario, ranked.codigo_aula,
       ranked.ciclo, ranked.numero_bloque_docente, 'MANANA'
FROM (
    SELECT assigned.*,
           ROW_NUMBER() OVER (PARTITION BY assigned.codigo_usuario ORDER BY assigned.codigo_curso) AS numero_bloque_docente
    FROM (
        SELECT x.codigo_curso, x.codigo_escuela, d.codigo_usuario, a.codigo_aula, x.ciclo
        FROM (
            SELECT c.codigo_curso, c.codigo_escuela, c.ciclo, c.horas_practica,
                   ROW_NUMBER() OVER (PARTITION BY c.codigo_escuela ORDER BY c.codigo_curso) AS orden_escuela
            FROM tmp_faci_cursos c
            WHERE MOD(c.ciclo, 2) = 0
        ) x
        JOIN (SELECT codigo_escuela, COUNT(*) AS docentes_por_escuela
              FROM tmp_faci_docentes GROUP BY codigo_escuela) dc ON dc.codigo_escuela = x.codigo_escuela
        JOIN tmp_faci_docentes d
          ON d.codigo_escuela = x.codigo_escuela
         AND d.numero_docente = MOD(x.orden_escuela - 1, dc.docentes_por_escuela) + 1
        JOIN tmp_faci_aulas a
          ON a.codigo_escuela = x.codigo_escuela
         AND a.numero_docente = d.numero_docente
         AND a.tipo = IF(x.horas_practica > 0, 'LABORATORIO', 'TEORIA')
    ) assigned
) ranked;

INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT pa.id_periodo, c.id_curso, a.id_aula, u.id_usuario, 'A', o.turno, 40, 0, 0
FROM tmp_faci_oferta o
JOIN cursos c ON c.codigo_curso = o.codigo_curso
JOIN aulas a ON a.codigo_aula = o.codigo_aula
JOIN usuarios u ON u.codigo_usuario = o.codigo_usuario
JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-II';

-- Bloques de 100 minutos entre 07:00 y 13:40, distribuidos sin cruce por docente.
CREATE TEMPORARY TABLE tmp_faci_horarios ENGINE=InnoDB AS
SELECT s.id_seccion, s.id_docente, o.numero_bloque_docente
FROM secciones s
JOIN periodos_academicos pa ON pa.id_periodo = s.id_periodo AND pa.codigo_periodo = '2026-II'
JOIN cursos c ON c.id_curso = s.id_curso
JOIN usuarios u ON u.id_usuario = s.id_docente
JOIN tmp_faci_oferta o ON o.codigo_curso = c.codigo_curso AND o.codigo_usuario = u.codigo_usuario
WHERE s.codigo_seccion = 'A';

INSERT INTO horarios_seccion (id_seccion, dia_semana, hora_inicio, hora_fin)
SELECT h.id_seccion,
       CASE FLOOR((h.numero_bloque_docente - 1) / 4)
           WHEN 0 THEN 'LUNES' WHEN 1 THEN 'MARTES' WHEN 2 THEN 'MIERCOLES'
           WHEN 3 THEN 'JUEVES' WHEN 4 THEN 'VIERNES' ELSE 'SABADO'
       END,
       CASE MOD(h.numero_bloque_docente - 1, 4)
           WHEN 0 THEN '07:00:00' WHEN 1 THEN '08:40:00' WHEN 2 THEN '10:20:00' ELSE '12:00:00'
       END,
       CASE MOD(h.numero_bloque_docente - 1, 4)
           WHEN 0 THEN '08:40:00' WHEN 1 THEN '10:20:00' WHEN 2 THEN '12:00:00' ELSE '13:40:00'
       END
FROM tmp_faci_horarios h
WHERE h.numero_bloque_docente <= 24
  AND NOT EXISTS (SELECT 1 FROM horarios_seccion existente WHERE existente.id_seccion = h.id_seccion);

-- Estudiantes de las tres escuelas de FACI, ciclo >= 2 y sin matrícula 2026-I.
CREATE TEMPORARY TABLE tmp_faci_estudiantes ENGINE=InnoDB AS
SELECT base.id_estudiante, base.id_plan, base.ciclo_actual,
       MOD(base.orden_perfil - 1, 20) AS perfil
FROM (
    SELECT e.id_estudiante, e.id_plan, e.ciclo_actual,
           ROW_NUMBER() OVER (ORDER BY e.id_estudiante) AS orden_perfil
    FROM estudiantes e
    JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
    JOIN tmp_faci_planes pm ON pm.codigo_escuela = ep.codigo_escuela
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
FROM tmp_faci_estudiantes t
JOIN periodos_academicos pa ON pa.codigo_periodo = '2026-I'
WHERE NOT EXISTS (
    SELECT 1 FROM matriculas m
    WHERE m.id_estudiante = t.id_estudiante AND m.id_periodo = pa.id_periodo
);

-- Distribución por padrón elegible: 30% mérito, 45% regulares y 25% con 1-2 jalados.
CREATE TEMPORARY TABLE tmp_faci_hist_candidatos ENGINE=InnoDB AS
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
FROM tmp_faci_estudiantes t
JOIN malla_curricular mc ON mc.id_plan = t.id_plan AND mc.ciclo < t.ciclo_actual
JOIN cursos c ON c.id_curso = mc.id_curso;

CREATE TEMPORARY TABLE tmp_faci_hist_notas ENGINE=InnoDB AS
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
FROM tmp_faci_hist_candidatos h;

INSERT IGNORE INTO detalle_matricula (
    id_matricula, id_seccion, estado, nota_final, nota_teoria, nota_practica, origen
)
SELECT m.id_matricula, s.id_seccion, 'INSCRITO', n.nota_final,
       IF(src.horas_teoria > 0, ROUND(n.nota_final + 0.50, 2), NULL),
       IF(src.horas_practica > 0, ROUND(GREATEST(n.nota_final - 0.50, 0.00), 2), NULL),
       'PRIMERA_VEZ'
FROM tmp_faci_hist_notas n
JOIN tmp_faci_cursos src ON src.codigo_curso = n.codigo_curso
JOIN matriculas m ON m.id_estudiante = n.id_estudiante
JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo AND pa.codigo_periodo = '2026-I'
JOIN secciones s ON s.id_periodo = pa.id_periodo AND s.id_curso = n.id_curso AND s.codigo_seccion = 'H'
WHERE NOT EXISTS (
    SELECT 1 FROM detalle_matricula dm
    WHERE dm.id_matricula = m.id_matricula AND dm.id_seccion = s.id_seccion
);

CREATE TEMPORARY TABLE tmp_faci_metricas ENGINE=InnoDB AS
SELECT t.id_estudiante,
       LEAST(COALESCE(SUM(c.creditos), 0), 255) AS total_creditos,
       COALESCE(SUM(CASE WHEN dm.nota_final >= 10.50 THEN c.creditos ELSE 0 END), 0) AS creditos_aprobados,
       ROUND(SUM(dm.nota_final * c.creditos) / NULLIF(SUM(c.creditos), 0), 2) AS promedio_ponderado,
       ROUND(
           SUM(CASE WHEN mc.ciclo = t.ciclo_actual - 1 THEN dm.nota_final * c.creditos ELSE 0 END)
           / NULLIF(SUM(CASE WHEN mc.ciclo = t.ciclo_actual - 1 THEN c.creditos ELSE 0 END), 0),
           2
       ) AS promedio_semestre_anterior
FROM tmp_faci_estudiantes t
JOIN matriculas m ON m.id_estudiante = t.id_estudiante
JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo AND pa.codigo_periodo = '2026-I'
JOIN detalle_matricula dm ON dm.id_matricula = m.id_matricula
JOIN secciones s ON s.id_seccion = dm.id_seccion
JOIN cursos c ON c.id_curso = s.id_curso
JOIN malla_curricular mc ON mc.id_plan = t.id_plan AND mc.id_curso = c.id_curso
GROUP BY t.id_estudiante, t.ciclo_actual;

UPDATE matriculas m
JOIN tmp_faci_metricas x ON x.id_estudiante = m.id_estudiante
JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo AND pa.codigo_periodo = '2026-I'
SET m.total_creditos = x.total_creditos;

UPDATE estudiantes e
JOIN tmp_faci_metricas x ON x.id_estudiante = e.id_estudiante
SET e.creditos_aprobados = x.creditos_aprobados,
    e.promedio_ponderado = COALESCE(x.promedio_ponderado, 0.00),
    e.promedio_semestre_anterior = x.promedio_semestre_anterior,
    e.estado_academico = IF(x.promedio_semestre_anterior < 11.50, 'OBSERVADO', 'REGULAR');

DROP TEMPORARY TABLE IF EXISTS tmp_faci_metricas;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_hist_notas;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_hist_candidatos;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_estudiantes;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_horarios;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_oferta;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_aulas;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_docentes;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_prerrequisitos;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_cursos;
DROP TEMPORARY TABLE IF EXISTS tmp_faci_planes;

COMMIT;
SET @app_id_admin = NULL;
