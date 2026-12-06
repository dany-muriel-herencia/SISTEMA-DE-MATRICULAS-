USE bd_matricula_universitaria;

-- =============================================================================
-- FUNCIÓN 03: fn_creditos_ciclo_base & fn_creditos_permitidos
-- Autor: Dany Ronaldo Muriel Herencia
-- Issue: ISSUE-05 (Motor de Matrícula)
-- Calcula el límite base de créditos según los créditos planificados del
-- ciclo objetivo en la malla curricular del estudiante (OBLIGATORIO + 1 ELECTIVO),
-- con fallback a fn_limite_creditos_base() (22) para mallas parciales/demo,
-- y suma fn_creditos_adicionales() (+4 por promedio >= 14.00 o resolución).
-- =============================================================================

DELIMITER $$

DROP FUNCTION IF EXISTS fn_creditos_ciclo_base$$
CREATE FUNCTION fn_creditos_ciclo_base(
    p_id_estudiante INT UNSIGNED,
    p_id_periodo    SMALLINT UNSIGNED
)
RETURNS TINYINT UNSIGNED
NOT DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_id_plan        SMALLINT UNSIGNED DEFAULT NULL;
    DECLARE v_ciclo_actual   TINYINT UNSIGNED DEFAULT 1;
    DECLARE v_semestre       TINYINT UNSIGNED DEFAULT 1;
    DECLARE v_ciclo_objetivo TINYINT UNSIGNED DEFAULT 1;
    DECLARE v_cred_base      INT DEFAULT NULL;

    SELECT id_plan, ciclo_actual
    INTO v_id_plan, v_ciclo_actual
    FROM estudiantes
    WHERE id_estudiante = p_id_estudiante;

    IF v_id_plan IS NULL THEN
        RETURN fn_limite_creditos_base();
    END IF;

    SELECT COALESCE(MAX(semestre), 1)
    INTO v_semestre
    FROM periodos_academicos
    WHERE id_periodo = p_id_periodo;

    SET v_ciclo_objetivo = IF((v_ciclo_actual % 2) = (v_semestre % 2), v_ciclo_actual, LEAST(v_ciclo_actual + 1, 10));

    SELECT COALESCE(SUM(CASE WHEN c.tipo = 'OBLIGATORIO' THEN c.creditos ELSE 0 END), 0)
         + COALESCE(MAX(CASE WHEN c.tipo = 'ELECTIVO'    THEN c.creditos ELSE 0 END), 0)
    INTO v_cred_base
    FROM malla_curricular mc
    INNER JOIN cursos c ON c.id_curso = mc.id_curso
    WHERE mc.id_plan = v_id_plan
      AND mc.ciclo   = v_ciclo_objetivo;

    IF v_cred_base IS NULL OR v_cred_base < 20 THEN
        RETURN fn_limite_creditos_base();
    END IF;

    RETURN CAST(v_cred_base AS UNSIGNED);
END$$

DROP FUNCTION IF EXISTS fn_creditos_permitidos$$
CREATE FUNCTION fn_creditos_permitidos(
    p_id_estudiante INT UNSIGNED,
    p_id_periodo    SMALLINT UNSIGNED
)
RETURNS TINYINT UNSIGNED
NOT DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_existe INT DEFAULT 0;

    SELECT COUNT(*)
    INTO v_existe
    FROM estudiantes
    WHERE id_estudiante = p_id_estudiante;

    IF v_existe = 0 THEN
        RETURN 0;
    END IF;

    RETURN CAST(fn_creditos_ciclo_base(p_id_estudiante, p_id_periodo) AS UNSIGNED)
         + CAST(fn_creditos_adicionales(p_id_estudiante, p_id_periodo) AS UNSIGNED);
END$$

DELIMITER ;

-- Prueba rápida:
-- SELECT fn_creditos_permitidos(1, 2) AS cred_est1_merito; -- Esperado: 26 (promedio anterior 16.20 >= 14.00)
-- SELECT fn_creditos_permitidos(3, 2) AS cred_est3_normal; -- Esperado: 22 (promedio anterior 12.80 < 14.00)
