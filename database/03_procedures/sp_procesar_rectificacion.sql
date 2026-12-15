USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 17: sp_procesar_rectificacion (TX-02)
-- Issue: ISSUE-11 (M10: Rectificación de Matrícula) — CU-69 a CU-73
-- Unifica Aprobar + Rechazar una solicitud de la Cola 3 según p_decision:
--   * 'RECHAZAR' : marca RECHAZADO con observaciones administrativas.
--   * 'APROBAR'  : ejecuta atómicamente RETIRO, AGREGAR o CAMBIO_SECCION
--                  (con pre-bloqueo LEAST/GREATEST y ROLLBACK total si falla).
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_procesar_rectificacion$$
CREATE PROCEDURE sp_procesar_rectificacion(
    IN  p_id_rectificacion INT UNSIGNED,
    IN  p_id_admin         INT UNSIGNED,
    IN  p_decision         VARCHAR(15),
    IN  p_observaciones    VARCHAR(500),
    OUT p_codigo_resp      VARCHAR(25),
    OUT p_mensaje          VARCHAR(255)
)
proc_proc_rec: BEGIN
    DECLARE v_dec          VARCHAR(15);
    DECLARE v_id_matricula INT UNSIGNED;
    DECLARE v_estado       VARCHAR(20);
    DECLARE v_acta         VARCHAR(35);
    DECLARE v_tipo         VARCHAR(20);
    DECLARE v_origen       INT UNSIGNED;
    DECLARE v_destino      INT UNSIGNED;
    DECLARE v_dummy        INT UNSIGNED;
    DECLARE v_per_estado   VARCHAR(20);
    DECLARE v_ini_rec      DATETIME;
    DECLARE v_fin_rec      DATETIME;
    DECLARE v_cnt_aprob    INT DEFAULT 0;
    DECLARE v_resp         VARCHAR(25) DEFAULT 'EXITO';
    DECLARE v_msg_aux      VARCHAR(255) DEFAULT '';
    DECLARE v_errno        INT;
    DECLARE v_msg          TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_codigo_resp = 'ERROR_SQL';
        SET p_mensaje     = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET v_dec = UPPER(TRIM(COALESCE(p_decision, '')));

    IF p_id_admin IS NULL THEN
        SET p_codigo_resp = 'ADMIN_REQUERIDO';
        SET p_mensaje     = 'Solo un administrador puede procesar rectificaciones.';
        LEAVE proc_proc_rec;
    END IF;

    IF v_dec NOT IN ('APROBAR', 'RECHAZAR') THEN
        SET p_codigo_resp = 'DECISION_INVALIDA';
        SET p_mensaje     = 'p_decision debe ser APROBAR o RECHAZAR.';
        LEAVE proc_proc_rec;
    END IF;

    START TRANSACTION;

    SELECT id_matricula, estado, nro_acta
    INTO   v_id_matricula, v_estado, v_acta
    FROM   rectificaciones
    WHERE  id_rectificacion = p_id_rectificacion
    FOR UPDATE;

    IF v_id_matricula IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'NO_ENCONTRADA';
        SET p_mensaje     = 'La solicitud de rectificación no existe.';
        LEAVE proc_proc_rec;
    END IF;

    IF v_estado <> 'SOLICITADO' THEN
        ROLLBACK;
        SET p_codigo_resp = 'YA_RESUELTA';
        SET p_mensaje     = CONCAT('La solicitud ya fue atendida (estado ', v_estado, ').');
        LEAVE proc_proc_rec;
    END IF;

    IF v_dec = 'RECHAZAR' THEN
        UPDATE rectificaciones
        SET estado             = 'RECHAZADO',
            id_admin           = p_id_admin,
            fecha_confirmacion = NOW(),
            observaciones      = COALESCE(NULLIF(TRIM(p_observaciones), ''), 'Rechazada por la administración')
        WHERE id_rectificacion = p_id_rectificacion;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (p_id_admin, 'RECTIFICACION', 'RECHAZAR', 'rectificaciones', p_id_rectificacion, v_acta);

        COMMIT;
        SET p_codigo_resp = 'EXITO';
        SET p_mensaje     = CONCAT('Solicitud rechazada. Acta: ', v_acta);
        LEAVE proc_proc_rec;
    END IF;

    -- Decisión: APROBAR (revalidar ventana vigente del período y tope de 4 rectificaciones)
    SELECT p.estado, p.inicio_rectificacion, p.fin_rectificacion
    INTO   v_per_estado, v_ini_rec, v_fin_rec
    FROM   matriculas m
    INNER JOIN periodos_academicos p ON p.id_periodo = m.id_periodo
    WHERE  m.id_matricula = v_id_matricula;

    IF v_per_estado <> 'ACTIVO' OR NOW() < v_ini_rec OR NOW() > v_fin_rec THEN
        ROLLBACK;
        SET p_codigo_resp = 'FUERA_DE_PLAZO';
        SET p_mensaje     = 'La ventana de rectificación del período no está activa actualmente.';
        LEAVE proc_proc_rec;
    END IF;

    SELECT COUNT(*) INTO v_cnt_aprob
    FROM   rectificaciones
    WHERE  id_matricula = v_id_matricula AND estado = 'APROBADO';

    IF v_cnt_aprob >= 4 THEN
        ROLLBACK;
        SET p_codigo_resp = 'LIMITE_RECTIFICACIONES';
        SET p_mensaje     = 'El estudiante ya alcanzó el máximo de 4 rectificaciones aprobadas en el período.';
        LEAVE proc_proc_rec;
    END IF;

    SELECT tipo_movimiento, id_seccion, seccion_destino
    INTO   v_tipo, v_origen, v_destino
    FROM   detalle_rectificacion
    WHERE  id_rectificacion = p_id_rectificacion
    LIMIT  1;

    IF v_tipo = 'RETIRO' THEN
        CALL sp_i_retirar_curso(v_id_matricula, v_origen, v_resp, v_msg_aux);
    ELSEIF v_tipo = 'AGREGAR' THEN
        CALL sp_i_inscribir_curso(v_id_matricula, v_destino, 'INTERNO', v_resp, v_msg_aux);
    ELSE
        -- CAMBIO_SECCION: pre-bloqueo en orden ascendente para prevenir deadlocks cruzados
        SELECT id_seccion INTO v_dummy FROM secciones WHERE id_seccion = LEAST(v_origen, v_destino) FOR UPDATE;
        SELECT id_seccion INTO v_dummy FROM secciones WHERE id_seccion = GREATEST(v_origen, v_destino) FOR UPDATE;

        CALL sp_i_retirar_curso(v_id_matricula, v_origen, v_resp, v_msg_aux);
        IF v_resp = 'EXITO' THEN
            CALL sp_i_inscribir_curso(v_id_matricula, v_destino, 'INTERNO', v_resp, v_msg_aux);
        END IF;
    END IF;

    IF v_resp <> 'EXITO' THEN
        ROLLBACK;
        SET p_codigo_resp = v_resp;
        SET p_mensaje     = CONCAT('No se pudo aprobar (ROLLBACK aplicado): ', v_msg_aux);
        LEAVE proc_proc_rec;
    END IF;

    UPDATE rectificaciones
    SET estado             = 'APROBADO',
        id_admin           = p_id_admin,
        fecha_confirmacion = NOW(),
        observaciones      = COALESCE(NULLIF(TRIM(p_observaciones), ''), observaciones)
    WHERE id_rectificacion = p_id_rectificacion;

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (p_id_admin, 'RECTIFICACION', 'APROBAR', 'rectificaciones', p_id_rectificacion,
            CONCAT(v_acta, ' | ', v_tipo));

    COMMIT;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = CONCAT('Rectificación aprobada y ejecutada. Acta: ', v_acta);
END proc_proc_rec$$

DELIMITER ;
