USE bd_matricula_universitaria;

-- =============================================================================
-- FUNCIÓN 06: fn_detectar_cruce_aula_docente
-- Issue: ISSUE-08 (M07: Horarios y Aulas)
-- Fusiona cruce de aula física + cruce de docente en 1 función para un período:
--   * Retorna 1 si el aula ya está ocupada en esa franja horaria.
--   * Retorna 2 si el docente ya dicta otra sección en esa franja horaria.
--   * Retorna 0 si ambos están disponibles.
-- =============================================================================

DELIMITER $$

DROP FUNCTION IF EXISTS fn_detectar_cruce_aula_docente$$
CREATE FUNCTION fn_detectar_cruce_aula_docente(
    p_id_periodo    SMALLINT UNSIGNED,
    p_id_aula       SMALLINT UNSIGNED,
    p_id_docente    INT UNSIGNED,
    p_dia           VARCHAR(15),
    p_ini           TIME,
    p_fin           TIME,
    p_id_sec_ignorar INT UNSIGNED
)
RETURNS TINYINT(1)
NOT DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_cruce_aula    INT DEFAULT 0;
    DECLARE v_cruce_docente INT DEFAULT 0;
    DECLARE v_sec_ignorar   INT UNSIGNED;

    IF p_id_periodo IS NULL OR p_dia IS NULL OR p_ini IS NULL OR p_fin IS NULL OR p_fin <= p_ini THEN
        RETURN 0;
    END IF;

    SET v_sec_ignorar = COALESCE(p_id_sec_ignorar, 0);

    IF p_id_aula IS NOT NULL THEN
        SELECT COUNT(*) INTO v_cruce_aula
        FROM secciones s
        INNER JOIN horarios_seccion h ON h.id_seccion = s.id_seccion
        WHERE s.id_periodo = p_id_periodo
          AND s.id_aula    = p_id_aula
          AND s.id_seccion <> v_sec_ignorar
          AND h.dia_semana = UPPER(TRIM(p_dia))
          AND h.hora_inicio < p_fin
          AND h.hora_fin    > p_ini;

        IF v_cruce_aula > 0 THEN
            RETURN 1;
        END IF;
    END IF;

    IF p_id_docente IS NOT NULL THEN
        SELECT COUNT(*) INTO v_cruce_docente
        FROM secciones s
        INNER JOIN horarios_seccion h ON h.id_seccion = s.id_seccion
        WHERE s.id_periodo = p_id_periodo
          AND s.id_docente = p_id_docente
          AND s.id_seccion <> v_sec_ignorar
          AND h.dia_semana = UPPER(TRIM(p_dia))
          AND h.hora_inicio < p_fin
          AND h.hora_fin    > p_ini;

        IF v_cruce_docente > 0 THEN
            RETURN 2;
        END IF;
    END IF;

    RETURN 0;
END$$

DELIMITER ;

-- Prueba rápida (Seed v4.0 - Sección 1 ocupa LAB-301 y docente 4 el LUNES 08:00-10:00):
-- SELECT fn_detectar_cruce_aula_docente(2, 1, 5, 'LUNES', '09:00:00', '11:00:00', 0) AS cruce_esperado_1;
