USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 11: sp_cola_atender_o_finalizar (TX-04)
-- Issue: ISSUE-07 (M06: Centro de Control de Cola en Vivo)
-- Unifica Atención, Pase Directo, Finalización, Abandono y Expiración de turnos:
--   * 'ATENDER'   : pasa al siguiente EN_ESPERA (priorizado DESC, posicion ASC) a EN_TURNO.
--   * 'DAR_PASE'  : pasa un turno específico EN_ESPERA (p_id_cola) a EN_TURNO.
--   * 'FINALIZAR' : cierra un turno EN_TURNO como FINALIZADO.
--   * 'ABANDONAR' : marca EN_ESPERA/EN_TURNO del alumno como ABANDONADO.
--   * 'EXPIRAR'   : libera turnos EN_TURNO que excedieron p_param_num minutos (def. 15).
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_cola_atender_o_finalizar$$
CREATE PROCEDURE sp_cola_atender_o_finalizar(
    IN  p_accion        VARCHAR(15),
    IN  p_id_periodo    SMALLINT UNSIGNED,
    IN  p_id_cola       INT UNSIGNED,
    IN  p_id_estudiante INT UNSIGNED,
    IN  p_param_num     SMALLINT UNSIGNED,
    OUT p_id_resultado  INT UNSIGNED,
    OUT p_id_est_out    INT UNSIGNED,
    OUT p_codigo_resp   VARCHAR(25),
    OUT p_mensaje       VARCHAR(255)
)
proc_cola_ops: BEGIN
    DECLARE v_act      VARCHAR(15);
    DECLARE v_lock     SMALLINT UNSIGNED;
    DECLARE v_max      SMALLINT UNSIGNED;
    DECLARE v_en_turno INT DEFAULT 0;
    DECLARE v_id_cola  INT UNSIGNED DEFAULT NULL;
    DECLARE v_id_est   INT UNSIGNED DEFAULT NULL;
    DECLARE v_pos      SMALLINT UNSIGNED;
    DECLARE v_estado   VARCHAR(20);
    DECLARE v_minutos  SMALLINT UNSIGNED;
    DECLARE v_errno    INT;
    DECLARE v_msg      TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_id_resultado = NULL;
        SET p_id_est_out   = NULL;
        SET p_codigo_resp  = 'ERROR_SQL';
        SET p_mensaje      = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_id_resultado = NULL;
    SET p_id_est_out   = NULL;
    SET v_act = UPPER(TRIM(COALESCE(p_accion, '')));

    IF v_act NOT IN ('ATENDER', 'DAR_PASE', 'FINALIZAR', 'ABANDONAR', 'EXPIRAR') THEN
        SET p_codigo_resp = 'ACCION_INVALIDA';
        SET p_mensaje     = 'p_accion debe ser ATENDER, DAR_PASE, FINALIZAR, ABANDONAR o EXPIRAR.';
        LEAVE proc_cola_ops;
    END IF;

    START TRANSACTION;

    IF v_act = 'ATENDER' THEN
        SET v_max = COALESCE(NULLIF(p_param_num, 0), 1);

        SELECT id_periodo INTO v_lock
        FROM periodos_academicos
        WHERE id_periodo = p_id_periodo
        FOR UPDATE;

        IF v_lock IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'PERIODO_NO_EXISTE';
            SET p_mensaje     = 'El período académico indicado no existe.';
            LEAVE proc_cola_ops;
        END IF;

        SELECT COUNT(*) INTO v_en_turno
        FROM cola_matricula
        WHERE id_periodo = p_id_periodo AND estado_cola = 'EN_TURNO';

        IF v_en_turno >= v_max THEN
            ROLLBACK;
            SET p_codigo_resp = 'TURNOS_OCUPADOS';
            SET p_mensaje     = CONCAT('Ya hay ', v_en_turno, ' estudiante(s) en turno. Máximo permitido: ', v_max, '.');
            LEAVE proc_cola_ops;
        END IF;

        SELECT id_cola, id_estudiante, posicion
        INTO   v_id_cola, v_id_est, v_pos
        FROM   cola_matricula
        WHERE  id_periodo = p_id_periodo AND estado_cola = 'EN_ESPERA'
        ORDER BY priorizado DESC, posicion ASC
        LIMIT  1
        FOR UPDATE;

        IF v_id_cola IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'COLA_VACIA';
            SET p_mensaje     = 'No hay estudiantes en espera en la cola de matrícula.';
            LEAVE proc_cola_ops;
        END IF;

        UPDATE cola_matricula
        SET estado_cola = 'EN_TURNO', hora_turno = NOW()
        WHERE id_cola = v_id_cola;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (NULL, 'COLA', 'LLAMAR_TURNO', 'cola_matricula', v_id_cola,
                CONCAT('Estudiante ', v_id_est, ' pasa a EN_TURNO (posición ', v_pos, ')'));

        COMMIT;
        SET p_id_resultado = v_id_cola;
        SET p_id_est_out   = v_id_est;
        SET p_codigo_resp  = 'EXITO';
        SET p_mensaje      = CONCAT('Turno asignado al estudiante ', v_id_est, '.');

    ELSEIF v_act = 'DAR_PASE' THEN
        SELECT id_estudiante, estado_cola
        INTO   v_id_est, v_estado
        FROM   cola_matricula
        WHERE  id_cola = p_id_cola
        FOR UPDATE;

        IF v_estado IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'TURNO_NO_EXISTE';
            SET p_mensaje     = 'El registro de cola no existe.';
            LEAVE proc_cola_ops;
        END IF;

        IF v_estado <> 'EN_ESPERA' THEN
            ROLLBACK;
            SET p_codigo_resp = 'ESTADO_INVALIDO';
            SET p_mensaje     = CONCAT('Solo se puede dar pase a turnos EN_ESPERA (actual: ', v_estado, ').');
            LEAVE proc_cola_ops;
        END IF;

        UPDATE cola_matricula
        SET estado_cola = 'EN_TURNO', hora_turno = NOW()
        WHERE id_cola = p_id_cola;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (NULL, 'COLA', 'DAR_PASE', 'cola_matricula', p_id_cola,
                CONCAT('Pase otorgado al estudiante ', v_id_est));

        COMMIT;
        SET p_id_resultado = p_id_cola;
        SET p_id_est_out   = v_id_est;
        SET p_codigo_resp  = 'EXITO';
        SET p_mensaje      = CONCAT('Pase otorgado al estudiante ', v_id_est, '.');

    ELSEIF v_act = 'FINALIZAR' THEN
        UPDATE cola_matricula
        SET estado_cola = 'FINALIZADO', hora_fin = NOW()
        WHERE id_cola = p_id_cola AND estado_cola = 'EN_TURNO';

        IF ROW_COUNT() = 0 THEN
            SELECT estado_cola INTO v_estado FROM cola_matricula WHERE id_cola = p_id_cola;
            ROLLBACK;
            SET p_codigo_resp = IF(v_estado IS NULL, 'TURNO_NO_EXISTE', 'ESTADO_INVALIDO');
            SET p_mensaje     = IF(v_estado IS NULL, 'El registro de cola no existe.',
                                   CONCAT('El registro no estaba EN_TURNO (actual: ', v_estado, ').'));
            LEAVE proc_cola_ops;
        END IF;

        COMMIT;
        SET p_id_resultado = p_id_cola;
        SET p_codigo_resp  = 'EXITO';
        SET p_mensaje      = 'Turno finalizado exitosamente.';

    ELSEIF v_act = 'ABANDONAR' THEN
        UPDATE cola_matricula
        SET estado_cola = 'ABANDONADO', hora_fin = NOW()
        WHERE id_estudiante = p_id_estudiante
          AND id_periodo    = p_id_periodo
          AND estado_cola IN ('EN_ESPERA', 'EN_TURNO');

        IF ROW_COUNT() = 0 THEN
            SELECT estado_cola INTO v_estado
            FROM cola_matricula
            WHERE id_estudiante = p_id_estudiante AND id_periodo = p_id_periodo;
            ROLLBACK;
            SET p_codigo_resp = IF(v_estado IS NULL, 'NO_EN_COLA', 'ESTADO_NO_ABANDONABLE');
            SET p_mensaje     = IF(v_estado IS NULL, 'El estudiante no está registrado en la cola.',
                                   CONCAT('No puede abandonar en estado ', v_estado, '.'));
            LEAVE proc_cola_ops;
        END IF;

        COMMIT;
        SET p_id_est_out  = p_id_estudiante;
        SET p_codigo_resp = 'EXITO';
        SET p_mensaje     = 'Turno retirado de la cola de matrícula.';

    ELSE -- EXPIRAR
        SET v_minutos = COALESCE(NULLIF(p_param_num, 0), 15);

        UPDATE cola_matricula
        SET estado_cola = 'ABANDONADO', hora_fin = NOW()
        WHERE id_periodo  = p_id_periodo
          AND estado_cola = 'EN_TURNO'
          AND hora_turno IS NOT NULL
          AND hora_turno <= NOW() - INTERVAL v_minutos MINUTE;

        SET p_id_resultado = ROW_COUNT();

        COMMIT;
        SET p_codigo_resp = 'EXITO';
        SET p_mensaje     = CONCAT('Turnos expirados liberados: ', p_id_resultado);
    END IF;
END proc_cola_ops$$

DELIMITER ;
