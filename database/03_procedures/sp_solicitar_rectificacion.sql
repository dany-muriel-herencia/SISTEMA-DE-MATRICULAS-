USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 16: sp_solicitar_rectificacion (Cola 3 FIFO)
-- Issue: ISSUE-11 (M10: Rectificación de Matrícula) — CU-64 a CU-68
-- Registra la solicitud de rectificación (RETIRO, AGREGAR o CAMBIO_SECCION)
-- validando ventana de fechas y límite normativo de 4 oportunidades por semestre.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_solicitar_rectificacion$$
CREATE PROCEDURE sp_solicitar_rectificacion(
    IN  p_id_matricula       INT UNSIGNED,
    IN  p_tipo_movimiento    VARCHAR(20),
    IN  p_id_seccion_origen  INT UNSIGNED,
    IN  p_id_seccion_destino INT UNSIGNED,
    OUT p_id_rectificacion   INT UNSIGNED,
    OUT p_codigo_resp        VARCHAR(25),
    OUT p_mensaje            VARCHAR(255)
)
proc_sol_rec: BEGIN
    DECLARE v_id_periodo     SMALLINT UNSIGNED;
    DECLARE v_id_est         INT UNSIGNED DEFAULT NULL;
    DECLARE v_id_plan        SMALLINT UNSIGNED DEFAULT NULL;
    DECLARE v_ciclo_actual   TINYINT UNSIGNED DEFAULT 1;
    DECLARE v_semestre_per   TINYINT UNSIGNED DEFAULT 1;
    DECLARE v_ciclo_objetivo TINYINT UNSIGNED DEFAULT 1;
    DECLARE v_ciclo_max      TINYINT UNSIGNED DEFAULT 3;
    DECLARE v_ciclo_curso    TINYINT UNSIGNED DEFAULT NULL;
    DECLARE v_estado_mat     VARCHAR(20);
    DECLARE v_estado_per  VARCHAR(20);
    DECLARE v_ini         DATETIME;
    DECLARE v_fin         DATETIME;
    DECLARE v_curso_orig  SMALLINT UNSIGNED;
    DECLARE v_curso_dest  SMALLINT UNSIGNED;
    DECLARE v_cant_rectif INT DEFAULT 0;
    DECLARE v_errno       INT;
    DECLARE v_msg         TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_id_rectificacion = NULL;
        SET p_codigo_resp      = 'ERROR_SQL';
        SET p_mensaje          = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_id_rectificacion = NULL;

    IF p_tipo_movimiento NOT IN ('RETIRO', 'AGREGAR', 'CAMBIO_SECCION') THEN
        SET p_codigo_resp = 'MOVIMIENTO_INVALIDO';
        SET p_mensaje     = 'Tipo de movimiento inválido. Debe ser RETIRO, AGREGAR o CAMBIO_SECCION.';
        LEAVE proc_sol_rec;
    END IF;

    IF (p_tipo_movimiento IN ('RETIRO', 'CAMBIO_SECCION') AND p_id_seccion_origen IS NULL)
       OR (p_tipo_movimiento IN ('AGREGAR', 'CAMBIO_SECCION') AND p_id_seccion_destino IS NULL) THEN
        SET p_codigo_resp = 'PARAMETRO_FALTANTE';
        SET p_mensaje     = 'Falta la sección de origen o de destino para el movimiento indicado.';
        LEAVE proc_sol_rec;
    END IF;

    IF p_tipo_movimiento = 'CAMBIO_SECCION' AND p_id_seccion_origen = p_id_seccion_destino THEN
        SET p_codigo_resp = 'SECCIONES_IGUALES';
        SET p_mensaje     = 'La sección de origen y destino no pueden ser la misma.';
        LEAVE proc_sol_rec;
    END IF;

    START TRANSACTION;

    SELECT id_estudiante, id_periodo, estado INTO v_id_est, v_id_periodo, v_estado_mat
    FROM matriculas
    WHERE id_matricula = p_id_matricula
    FOR UPDATE;

    IF v_id_periodo IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'MATRICULA_INEXISTENTE';
        SET p_mensaje     = 'No se encontró la matrícula indicada.';
        LEAVE proc_sol_rec;
    END IF;

    IF v_estado_mat NOT IN ('PENDIENTE', 'CONFIRMADA') THEN
        ROLLBACK;
        SET p_codigo_resp = 'ESTADO_INVALIDO';
        SET p_mensaje     = CONCAT('La matrícula está en estado "', v_estado_mat, '" y no admite rectificaciones.');
        LEAVE proc_sol_rec;
    END IF;

    SELECT inicio_rectificacion, fin_rectificacion, estado, COALESCE(semestre, 1)
    INTO   v_ini, v_fin, v_estado_per, v_semestre_per
    FROM   periodos_academicos
    WHERE  id_periodo = v_id_periodo;

    IF v_estado_per <> 'ACTIVO' OR NOW() < v_ini OR NOW() > v_fin THEN
        ROLLBACK;
        SET p_codigo_resp = 'FUERA_DE_FECHA';
        SET p_mensaje     = 'El proceso de rectificación no está activo para este período.';
        LEAVE proc_sol_rec;
    END IF;

    -- Límite normativo: máximo 4 oportunidades de rectificación por semestre
    SELECT COUNT(*) INTO v_cant_rectif
    FROM rectificaciones
    WHERE id_matricula = p_id_matricula
      AND estado <> 'RECHAZADO';

    IF v_cant_rectif >= 4 THEN
        ROLLBACK;
        SET p_codigo_resp = 'LIMITE_RECTIFICACIONES';
        SET p_mensaje     = 'Superó el límite normativo de 4 rectificaciones permitidas en el semestre.';
        LEAVE proc_sol_rec;
    END IF;

    IF p_tipo_movimiento IN ('RETIRO', 'CAMBIO_SECCION') AND NOT EXISTS (
        SELECT 1 FROM detalle_matricula
        WHERE id_matricula = p_id_matricula AND id_seccion = p_id_seccion_origen AND estado = 'INSCRITO'
    ) THEN
        ROLLBACK;
        SET p_codigo_resp = 'NO_INSCRITO';
        SET p_mensaje     = 'El estudiante no está inscrito en la sección de origen.';
        LEAVE proc_sol_rec;
    END IF;

    IF p_tipo_movimiento IN ('AGREGAR', 'CAMBIO_SECCION') AND NOT EXISTS (
        SELECT 1 FROM secciones WHERE id_seccion = p_id_seccion_destino AND id_periodo = v_id_periodo
    ) THEN
        ROLLBACK;
        SET p_codigo_resp = 'SECCION_NO_VALIDA';
        SET p_mensaje     = 'La sección de destino no existe o pertenece a otro período.';
        LEAVE proc_sol_rec;
    END IF;

    IF p_tipo_movimiento = 'AGREGAR' THEN
        SELECT id_plan, ciclo_actual INTO v_id_plan, v_ciclo_actual
        FROM estudiantes
        WHERE id_estudiante = v_id_est;

        SET v_ciclo_objetivo = IF((v_ciclo_actual % 2) = (v_semestre_per % 2), v_ciclo_actual, LEAST(v_ciclo_actual + 1, 10));
        SET v_ciclo_max      = LEAST(v_ciclo_objetivo + 2, 10);

        SELECT MIN(mc.ciclo) INTO v_ciclo_curso
        FROM secciones s
        INNER JOIN malla_curricular mc ON mc.id_curso = s.id_curso AND mc.id_plan = v_id_plan
        WHERE s.id_seccion = p_id_seccion_destino;

        IF v_ciclo_curso IS NOT NULL AND v_ciclo_curso > v_ciclo_max THEN
            ROLLBACK;
            SET p_codigo_resp = 'CICLO_NO_PERMITIDO';
            SET p_mensaje     = CONCAT('Solo puede adelantar cursos hasta el ciclo ', v_ciclo_max, ' en este período (el curso pertenece al ciclo ', v_ciclo_curso, ').');
            LEAVE proc_sol_rec;
        END IF;

        SELECT id_curso INTO v_curso_dest FROM secciones WHERE id_seccion = p_id_seccion_destino;

        IF v_curso_dest IS NOT NULL AND EXISTS (
            SELECT 1
            FROM detalle_matricula dm
            INNER JOIN matriculas mat         ON mat.id_matricula = dm.id_matricula
            INNER JOIN secciones sec          ON sec.id_seccion = dm.id_seccion
            INNER JOIN periodos_academicos pa ON pa.id_periodo = mat.id_periodo
            WHERE mat.id_estudiante = v_id_est
              AND sec.id_curso      = v_curso_dest
              AND mat.estado       <> 'ANULADA'
              AND (
                    (dm.estado = 'INSCRITO' AND dm.nota_final IS NOT NULL AND dm.nota_final >= 10.50 AND pa.estado = 'CERRADO')
                    OR dm.estado = 'CONVALIDADO'
                  )
        ) THEN
            ROLLBACK;
            SET p_codigo_resp = 'CURSO_YA_APROBADO';
            SET p_mensaje     = 'El estudiante ya aprobó o convalidó previamente esta asignatura.';
            LEAVE proc_sol_rec;
        END IF;
    END IF;

    IF p_tipo_movimiento = 'CAMBIO_SECCION' THEN
        SELECT id_curso INTO v_curso_orig FROM secciones WHERE id_seccion = p_id_seccion_origen;
        SELECT id_curso INTO v_curso_dest FROM secciones WHERE id_seccion = p_id_seccion_destino;
        IF v_curso_orig <> v_curso_dest THEN
            ROLLBACK;
            SET p_codigo_resp = 'CURSOS_DISTINTOS';
            SET p_mensaje     = 'El cambio de sección debe ser dentro del mismo curso.';
            LEAVE proc_sol_rec;
        END IF;
    END IF;

    INSERT INTO rectificaciones (id_matricula, id_admin, nro_acta, estado, observaciones)
    VALUES (
        p_id_matricula, NULL, SUBSTRING(REPLACE(UUID(), '-', ''), 1, 32),
        'SOLICITADO', CONCAT('Solicitud de ', p_tipo_movimiento)
    );

    SET p_id_rectificacion = LAST_INSERT_ID();

    UPDATE rectificaciones
    SET nro_acta = CONCAT('ACTA-REC-', LPAD(p_id_rectificacion, 7, '0'))
    WHERE id_rectificacion = p_id_rectificacion;

    INSERT INTO detalle_rectificacion (id_rectificacion, id_seccion, tipo_movimiento, seccion_destino)
    VALUES (
        p_id_rectificacion,
        COALESCE(p_id_seccion_origen, p_id_seccion_destino),
        p_tipo_movimiento,
        p_id_seccion_destino
    );

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (NULL, 'RECTIFICACION', 'SOLICITAR', 'rectificaciones', p_id_rectificacion,
            CONCAT('Matrícula ', p_id_matricula, ' | ', p_tipo_movimiento));

    COMMIT;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = 'Solicitud de rectificación registrada y en cola FIFO de atención.';
END proc_sol_rec$$

DELIMITER ;
