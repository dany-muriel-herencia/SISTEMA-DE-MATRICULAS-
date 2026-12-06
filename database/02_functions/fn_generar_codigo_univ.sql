USE bd_matricula_universitaria;

-- =============================================================================
-- FUNCIÓN 05: fn_generar_codigo_univ
-- Issue: ISSUE-03 (M03: Expediente de Estudiantes)
-- Calcula el siguiente correlativo numérico del año de ingreso en `estudiantes`
-- y retorna el código universitario oficial con formato YYYY-NNNNNN.
-- =============================================================================

DELIMITER $$

DROP FUNCTION IF EXISTS fn_generar_codigo_univ$$
CREATE FUNCTION fn_generar_codigo_univ(
    p_anio_ingreso YEAR
)
RETURNS VARCHAR(15)
NOT DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_anio      SMALLINT UNSIGNED;
    DECLARE v_max_corr  INT UNSIGNED DEFAULT 119000;
    DECLARE v_siguiente INT UNSIGNED;

    SET v_anio = COALESCE(p_anio_ingreso, YEAR(CURDATE()));

    SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(codigo_universitario, '-', -1) AS UNSIGNED)), 119000)
    INTO   v_max_corr
    FROM   estudiantes
    WHERE  codigo_universitario LIKE CONCAT(v_anio, '-%');

    SET v_siguiente = IF(v_max_corr < 119000, 119001, v_max_corr + 1);

    RETURN CONCAT(v_anio, '-', LPAD(v_siguiente, 6, '0'));
END$$

DELIMITER ;

-- Prueba rápida:
-- SELECT fn_generar_codigo_univ(2024) AS siguiente_2024, fn_generar_codigo_univ(2026) AS siguiente_2026;
