USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 09: sp_aplicar_resolucion_estudiante
-- Issue: ISSUE-03 (M03: Movilidad y Estado Académico)
-- Registra una resolución en `resoluciones_estudiante` y aplica en una sola
-- transacción ACID el cambio de carrera/plan, suspensión/retiro o pase a egresado.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_aplicar_resolucion_estudiante$$
CREATE PROCEDURE sp_aplicar_resolucion_estudiante(
    IN  p_id_estudiante   INT UNSIGNED,
    IN  p_tipo_resolucion VARCHAR(30),
    IN  p_numero_doc      VARCHAR(60),
    IN  p_descripcion     TEXT,
    IN  p_fecha_efecto    DATE,
    IN  p_nuevo_estado    VARCHAR(20),
    IN  p_nueva_escuela   SMALLINT UNSIGNED,
    IN  p_nuevo_plan      SMALLINT UNSIGNED,
    IN  p_id_admin        INT UNSIGNED,
    OUT p_id_resolucion   INT UNSIGNED,
    OUT p_codigo_resp     VARCHAR(25),
    OUT p_mensaje         VARCHAR(255)
)
proc_res_est: BEGIN
    DECLARE v_esc_act   SMALLINT UNSIGNED;
    DECLARE v_plan_act  SMALLINT UNSIGNED;
    DECLARE v_est_act   VARCHAR(20);
    DECLARE v_esc_dest  SMALLINT UNSIGNED;
    DECLARE v_plan_dest SMALLINT UNSIGNED;
    DECLARE v_est_dest  VARCHAR(20);
    DECLARE v_plan_ok   INT DEFAULT 0;
    DECLARE v_tipo      VARCHAR(30);
    DECLARE v_doc       VARCHAR(60);
    DECLARE v_errno     INT;
    DECLARE v_msg       TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_id_resolucion = NULL;
        SET p_codigo_resp   = 'ERROR_SQL';
        SET p_mensaje       = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_id_resolucion = NULL;
    SET v_tipo = UPPER(TRIM(COALESCE(p_tipo_resolucion, '')));
    SET v_doc  = NULLIF(TRIM(p_numero_doc), '');

    IF p_id_admin IS NULL OR v_doc IS NULL THEN
        SET p_codigo_resp = 'REQUIERE_RESOLUCION';
        SET p_mensaje     = 'Debe indicar el administrador y el número de documento de la resolución.';
        LEAVE proc_res_est;
    END IF;

    IF v_tipo NOT IN ('AMPLIACION_CREDITOS', 'CONVALIDACION', 'TRASLADO', 'REINCORPORACION', 'EXCEPCION_MATRICULA') THEN
        SET p_codigo_resp = 'TIPO_INVALIDO';
        SET p_mensaje     = 'Tipo de resolución no válido.';
        LEAVE proc_res_est;
    END IF;

    IF NULLIF(TRIM(p_nuevo_estado), '') IS NOT NULL
       AND UPPER(TRIM(p_nuevo_estado)) NOT IN ('REGULAR', 'OBSERVADO', 'EGRESADO', 'RETIRADO') THEN
        SET p_codigo_resp = 'ESTADO_INVALIDO';
        SET p_mensaje     = 'El estado académico debe ser REGULAR, OBSERVADO, EGRESADO o RETIRADO.';
        LEAVE proc_res_est;
    END IF;

    START TRANSACTION;

    SELECT id_escuela, id_plan, estado_academico
    INTO   v_esc_act, v_plan_act, v_est_act
    FROM   estudiantes
    WHERE  id_estudiante = p_id_estudiante
    FOR UPDATE;

    IF v_est_act IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'ESTUDIANTE_NO_EXISTE';
        SET p_mensaje     = 'El estudiante indicado no existe.';
        LEAVE proc_res_est;
    END IF;

    IF EXISTS (SELECT 1 FROM resoluciones_estudiante WHERE numero_doc = v_doc) THEN
        ROLLBACK;
        SET p_codigo_resp = 'DOCUMENTO_DUPLICADO';
        SET p_mensaje     = 'El número de resolución ya fue registrado anteriormente.';
        LEAVE proc_res_est;
    END IF;

    SET v_esc_dest  = COALESCE(NULLIF(p_nueva_escuela, 0), v_esc_act);
    SET v_plan_dest = COALESCE(NULLIF(p_nuevo_plan, 0), v_plan_act);
    SET v_est_dest  = COALESCE(NULLIF(UPPER(TRIM(p_nuevo_estado)), ''), v_est_act);

    IF v_esc_dest <> v_esc_act OR v_plan_dest <> v_plan_act THEN
        SELECT COUNT(*) INTO v_plan_ok
        FROM planes_estudio
        WHERE id_plan = v_plan_dest AND id_escuela = v_esc_dest;

        IF v_plan_ok = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'PLAN_NO_VALIDO';
            SET p_mensaje     = 'El nuevo plan de estudios no corresponde a la escuela destino.';
            LEAVE proc_res_est;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM matriculas m
            INNER JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo
            WHERE m.id_estudiante = p_id_estudiante
              AND pa.estado = 'ACTIVO'
              AND m.estado <> 'ANULADA'
        ) THEN
            ROLLBACK;
            SET p_codigo_resp = 'MATRICULA_ACTIVA_EXISTENTE';
            SET p_mensaje     = 'No se puede cambiar escuela o plan mientras exista una matrícula activa en el período actual.';
            LEAVE proc_res_est;
        END IF;
    END IF;

    INSERT INTO resoluciones_estudiante (
        id_estudiante, tipo_resolucion, numero_doc, descripcion, fecha_efecto, id_admin
    ) VALUES (
        p_id_estudiante, v_tipo, v_doc,
        COALESCE(NULLIF(TRIM(p_descripcion), ''), CONCAT('Resolución ', v_tipo)),
        COALESCE(p_fecha_efecto, CURDATE()),
        p_id_admin
    );

    SET p_id_resolucion = LAST_INSERT_ID();

    UPDATE estudiantes
    SET id_escuela       = v_esc_dest,
        id_plan          = v_plan_dest,
        estado_academico = v_est_dest
    WHERE id_estudiante = p_id_estudiante;

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (
        p_id_admin, 'ESTUDIANTES', 'APLICAR_RESOLUCION', 'estudiantes', p_id_estudiante,
        CONCAT(v_tipo, ' | Doc: ', v_doc, ' | Estado: ', v_est_act, ' -> ', v_est_dest)
    );

    COMMIT;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = CONCAT('Resolución ', v_doc, ' registrada y aplicada correctamente.');
END proc_res_est$$

DELIMITER ;

-- Prueba rápida:
-- CALL sp_aplicar_resolucion_estudiante(4, 'REINCORPORACION', 'R-CU-099-2026', 'Reincorporación aprobada', CURDATE(), 'REGULAR', NULL, NULL, 1, @id_res, @cod, @msg);
-- SELECT @id_res, @cod, @msg;
