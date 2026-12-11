USE bd_matricula_universitaria;

DELIMITER $$

-- =============================================================================
-- PARTE 7: LISTA DE ESPERA POR SECCIÓN LLENA (PROMOCIÓN ADMINISTRATIVA)
-- =============================================================================

-- Administrador: reprocesar la lista (p. ej. tras aumentar vacantes_extra)
DROP PROCEDURE IF EXISTS sp_espera_promover$$
CREATE PROCEDURE sp_espera_promover(
    IN  p_id_seccion  INT UNSIGNED,
    OUT p_procesados  INT,
    OUT p_codigo_resp VARCHAR(25),
    OUT p_mensaje     VARCHAR(255)
)
proc_prom: BEGIN
    DECLARE v_antes   INT DEFAULT 0;
    DECLARE v_despues INT DEFAULT 0;
    DECLARE v_dummy   INT UNSIGNED;
    DECLARE v_errno   INT;
    DECLARE v_msg     TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_procesados  = 0;
        SET p_codigo_resp = 'ERROR_SQL';
        SET p_mensaje     = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_procesados = 0;
    START TRANSACTION;

    SELECT id_seccion INTO v_dummy FROM secciones WHERE id_seccion = p_id_seccion FOR UPDATE;

    IF v_dummy IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'SECCION_NO_EXISTE';
        SET p_mensaje     = 'La sección indicada no existe.';
        LEAVE proc_prom;
    END IF;

    SELECT COUNT(*) INTO v_antes FROM lista_espera_seccion
    WHERE id_seccion = p_id_seccion AND estado = 'EN_ESPERA';

    CALL sp_i_espera_promover(p_id_seccion);

    SELECT COUNT(*) INTO v_despues FROM lista_espera_seccion
    WHERE id_seccion = p_id_seccion AND estado = 'EN_ESPERA';

    COMMIT;
    SET p_procesados  = v_antes - v_despues;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = CONCAT('Solicitudes procesadas de la lista de espera: ', p_procesados);
END proc_prom$$

DELIMITER ;
