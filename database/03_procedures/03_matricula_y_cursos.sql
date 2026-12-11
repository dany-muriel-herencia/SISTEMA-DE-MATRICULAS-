USE bd_matricula_universitaria;

DELIMITER $$

-- =============================================================================
-- PARTE 6: INSCRIPCIÓN INDIVIDUAL EN MATRÍCULA EXISTENTE
-- =============================================================================

-- -----------------------------------------------------------------------------
-- sp_inscribir_curso_matricula (público, transaccional)
-- Agrega un curso a una matrícula ya existente (dentro de la ventana de matrícula).
-- -----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_inscribir_curso_matricula$$
CREATE PROCEDURE sp_inscribir_curso_matricula(
    IN  p_id_matricula INT UNSIGNED,
    IN  p_id_seccion   INT UNSIGNED,
    OUT p_codigo_resp  VARCHAR(25),
    OUT p_mensaje      VARCHAR(255)
)
BEGIN
    DECLARE v_errno INT;
    DECLARE v_msg   TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_codigo_resp = 'ERROR_SQL';
        SET p_mensaje     = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    START TRANSACTION;
    CALL sp_i_inscribir_curso(p_id_matricula, p_id_seccion, 'MATRICULA', p_codigo_resp, p_mensaje);
    IF p_codigo_resp = 'EXITO' THEN
        COMMIT;
    ELSE
        ROLLBACK;
    END IF;
END$$

DELIMITER ;
