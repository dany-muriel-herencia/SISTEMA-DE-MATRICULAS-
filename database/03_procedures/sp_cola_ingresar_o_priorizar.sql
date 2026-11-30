USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 10: sp_cola_ingresar_o_priorizar (TX-04)
-- Issue: ISSUE-07 (M06: Cola de Turnos de Matrícula) — CU-38, CU-40
-- Unifica Ingreso a Cola + Botón "Priorizar Turno":
--   * Si p_id_admin IS NOT NULL y el estudiante ya está EN_ESPERA -> cambia
--     `priorizado = 1` para atención preferencial en Cola 1.
--   * Si no está en cola (o abandonó antes) -> asigna nueva posición FIFO y
--     prioriza automáticamente si `promedio_semestre_anterior >= 14.00` o si lo
--     ingresa un administrador.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_cola_ingresar_o_priorizar$$
CREATE PROCEDURE sp_cola_ingresar_o_priorizar(
    IN  p_id_estudiante INT UNSIGNED,
    IN  p_id_periodo    SMALLINT UNSIGNED,
    IN  p_id_admin      INT UNSIGNED,
    OUT p_posicion      SMALLINT UNSIGNED,
    OUT p_codigo_resp   VARCHAR(25),
    OUT p_mensaje       VARCHAR(255)
)
proc_cola_in_pr: BEGIN
    DECLARE v_lock        SMALLINT UNSIGNED;
    DECLARE v_periodo_ok  INT DEFAULT 0;
    DECLARE v_id_usuario  INT UNSIGNED;
    DECLARE v_estado_acad VARCHAR(20);
    DECLARE v_prom_ant    DECIMAL(4,2);
    DECLARE v_id_cola     INT UNSIGNED;
    DECLARE v_estado_cola VARCHAR(20);
    DECLARE v_pos_actual  SMALLINT UNSIGNED;
    DECLARE v_prior_act   TINYINT(1) DEFAULT 0;
    DECLARE v_prioridad   TINYINT(1) DEFAULT 0;
    DECLARE v_nueva_pos   SMALLINT UNSIGNED;
    DECLARE v_errno       INT;
    DECLARE v_msg         TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_posicion    = NULL;
        SET p_codigo_resp = 'ERROR_SQL';
        SET p_mensaje     = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_posicion = NULL;
    START TRANSACTION;

    -- Mutex de la cola del período
    SELECT id_periodo INTO v_lock
    FROM periodos_academicos
    WHERE id_periodo = p_id_periodo
    FOR UPDATE;

    IF v_lock IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'PERIODO_NO_EXISTE';
        SET p_mensaje     = 'El período académico indicado no existe.';
        LEAVE proc_cola_in_pr;
    END IF;

    SELECT COUNT(*) INTO v_periodo_ok
    FROM periodos_academicos
    WHERE id_periodo = p_id_periodo
      AND estado = 'ACTIVO'
      AND (p_id_admin IS NOT NULL OR NOW() BETWEEN inicio_matricula AND fin_matricula);

    IF v_periodo_ok = 0 THEN
        ROLLBACK;
        SET p_codigo_resp = 'PERIODO_INACTIVO';
        SET p_mensaje     = 'El período no está activo o está fuera de fechas de matrícula.';
        LEAVE proc_cola_in_pr;
    END IF;

    SELECT id_usuario, estado_academico, promedio_semestre_anterior
    INTO   v_id_usuario, v_estado_acad, v_prom_ant
    FROM   estudiantes
    WHERE  id_estudiante = p_id_estudiante;

    IF v_estado_acad IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'ESTUDIANTE_NO_EXISTE';
        SET p_mensaje     = 'El estudiante no existe en el sistema.';
        LEAVE proc_cola_in_pr;
    END IF;

    IF v_estado_acad IN ('EGRESADO', 'RETIRADO') THEN
        ROLLBACK;
        SET p_codigo_resp = 'ESTUDIANTE_NO_HABIL';
        SET p_mensaje     = CONCAT('El estudiante tiene estado "', v_estado_acad, '" y no puede ingresar a la cola.');
        LEAVE proc_cola_in_pr;
    END IF;

    IF EXISTS (SELECT 1 FROM matriculas WHERE id_estudiante = p_id_estudiante AND id_periodo = p_id_periodo) THEN
        ROLLBACK;
        SET p_codigo_resp = 'YA_MATRICULADO';
        SET p_mensaje     = 'El estudiante ya cuenta con matrícula registrada en este período.';
        LEAVE proc_cola_in_pr;
    END IF;

    SELECT id_cola, estado_cola, posicion, priorizado
    INTO   v_id_cola, v_estado_cola, v_pos_actual, v_prior_act
    FROM   cola_matricula
    WHERE  id_estudiante = p_id_estudiante AND id_periodo = p_id_periodo
    FOR UPDATE;

    -- Si un admin invoca sobre un alumno que ya espera, activa prioridad
    IF v_estado_cola = 'EN_ESPERA' AND p_id_admin IS NOT NULL THEN
        UPDATE cola_matricula
        SET priorizado = 1
        WHERE id_cola = v_id_cola;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (p_id_admin, 'COLA', 'PRIORIZAR_TURNO', 'cola_matricula', v_id_cola,
                CONCAT('Estudiante ', p_id_estudiante, ' priorizado en cola (pos ', v_pos_actual, ')'));

        COMMIT;
        SET p_posicion    = v_pos_actual;
        SET p_codigo_resp = 'EXITO';
        SET p_mensaje     = IF(v_prior_act = 1, 'El turno ya tenía prioridad activa.', 'Turno priorizado correctamente.');
        LEAVE proc_cola_in_pr;
    END IF;

    IF v_estado_cola IN ('EN_ESPERA', 'EN_TURNO') THEN
        ROLLBACK;
        SET p_posicion    = v_pos_actual;
        SET p_codigo_resp = IF(v_estado_cola = 'EN_TURNO', 'EN_TURNO', 'YA_EN_COLA');
        SET p_mensaje     = CONCAT('El estudiante ya está en la cola (estado ', v_estado_cola, ', turno N° ', v_pos_actual, ').');
        LEAVE proc_cola_in_pr;
    END IF;

    IF v_estado_cola = 'FINALIZADO' THEN
        ROLLBACK;
        SET p_codigo_resp = 'TURNO_FINALIZADO';
        SET p_mensaje     = 'El proceso de matrícula de este estudiante ya concluyó en este período.';
        LEAVE proc_cola_in_pr;
    END IF;

    IF p_id_admin IS NOT NULL OR (v_prom_ant IS NOT NULL AND v_prom_ant >= 14.00) THEN
        SET v_prioridad = 1;
    END IF;

    SELECT COALESCE(MAX(posicion), 0) + 1 INTO v_nueva_pos
    FROM cola_matricula WHERE id_periodo = p_id_periodo;

    IF v_id_cola IS NULL THEN
        INSERT INTO cola_matricula (id_estudiante, id_periodo, posicion, estado_cola, priorizado)
        VALUES (p_id_estudiante, p_id_periodo, v_nueva_pos, 'EN_ESPERA', v_prioridad);
        SET v_id_cola = LAST_INSERT_ID();
    ELSE
        UPDATE cola_matricula
        SET posicion     = v_nueva_pos,
            estado_cola  = 'EN_ESPERA',
            priorizado   = v_prioridad,
            hora_ingreso = NOW(),
            hora_turno   = NULL,
            hora_fin     = NULL
        WHERE id_cola = v_id_cola;
    END IF;

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (
        COALESCE(p_id_admin, v_id_usuario), 'COLA', 'INGRESO_COLA', 'cola_matricula', v_id_cola,
        CONCAT('Posición ', v_nueva_pos, ' | Priorizado: ', v_prioridad)
    );

    COMMIT;
    SET p_posicion    = v_nueva_pos;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = CONCAT(
        'Ingreso exitoso a la cola con turno N° ', v_nueva_pos,
        IF(v_prioridad = 1, ' (con prioridad).', '.')
    );
END proc_cola_in_pr$$

DELIMITER ;

-- Prueba rápida (Seed v4.0 - Est 9 tiene promedio_semestre_anterior 17.00):
-- CALL sp_cola_ingresar_o_priorizar(9, 2, NULL, @pos, @cod, @msg);
-- SELECT @pos, @cod, @msg;
