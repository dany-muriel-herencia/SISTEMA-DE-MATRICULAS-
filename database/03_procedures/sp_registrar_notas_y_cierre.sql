USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 19: sp_registrar_notas_y_cierre (TX-05 + CURSOR #2)
-- Issue: ISSUE-10 (M09: Actas de Evaluación y Cierre de Semestre) — CU-51
-- Unifica Subida de Notas de Actas + Cierre de Semestre según p_accion:
--   * 'SUBIR_NOTA'      : actualiza `nota_teoria`, `nota_practica` y `nota_final`
--                         sobre `detalle_matricula` validando rango 0.00..20.00.
--   * 'CERRAR_SEMESTRE' : abre CURSOR explícito `cur_cierre_estudiantes` para
--                         recalcular PPS, PPA, créditos aprobados, ciclo_actual y
--                         estado_academico (REGULAR/OBSERVADO/EGRESADO); cierra
--                         colas del período y marca `periodos_academicos` CERRADO.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_registrar_notas_y_cierre$$
CREATE PROCEDURE sp_registrar_notas_y_cierre(
    IN  p_accion             VARCHAR(20),
    IN  p_id_periodo         SMALLINT UNSIGNED,
    IN  p_id_detalle         INT UNSIGNED,
    IN  p_nota_teoria        DECIMAL(4,2),
    IN  p_nota_practica      DECIMAL(4,2),
    IN  p_nota_final         DECIMAL(4,2),
    IN  p_id_admin           INT UNSIGNED,
    OUT p_total_actualizados INT,
    OUT p_codigo_resp        VARCHAR(25),
    OUT p_mensaje            VARCHAR(255)
)
proc_notas_cierre: BEGIN
    DECLARE v_act             VARCHAR(20);
    DECLARE v_estado_per      VARCHAR(20);
    DECLARE v_estado_det      VARCHAR(20);
    DECLARE v_per_det         SMALLINT UNSIGNED;
    DECLARE v_final_calc      DECIMAL(4,2);
    DECLARE v_id_est          INT UNSIGNED;
    DECLARE v_pps             DECIMAL(4,2);
    DECLARE v_ppa             DECIMAL(4,2);
    DECLARE v_cred_ciclo      SMALLINT UNSIGNED;
    DECLARE v_cred_tot_aprob  SMALLINT UNSIGNED;
    DECLARE v_cred_plan       SMALLINT UNSIGNED;
    DECLARE v_ciclo_act       TINYINT UNSIGNED;
    DECLARE v_nuevo_ciclo     TINYINT UNSIGNED;
    DECLARE v_nuevo_estado    VARCHAR(20);
    DECLARE v_total           INT DEFAULT 0;
    DECLARE v_fin_cursor      TINYINT DEFAULT 0;
    DECLARE v_errno           INT;
    DECLARE v_msg             TEXT;

    -- CURSOR #2: recorre los estudiantes matriculados en el período que se cierra
    DECLARE cur_cierre_estudiantes CURSOR FOR
        SELECT DISTINCT m.id_estudiante
        FROM matriculas m
        WHERE m.id_periodo = p_id_periodo
          AND m.estado <> 'ANULADA'
        ORDER BY m.id_estudiante ASC;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fin_cursor = 1;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_total_actualizados = 0;
        SET p_codigo_resp        = 'ERROR_SQL';
        SET p_mensaje            = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_total_actualizados = 0;
    SET v_act = UPPER(TRIM(COALESCE(p_accion, '')));

    IF v_act NOT IN ('SUBIR_NOTA', 'CERRAR_SEMESTRE') THEN
        SET p_codigo_resp = 'ACCION_INVALIDA';
        SET p_mensaje     = 'p_accion debe ser SUBIR_NOTA o CERRAR_SEMESTRE.';
        LEAVE proc_notas_cierre;
    END IF;

    START TRANSACTION;

    IF v_act = 'SUBIR_NOTA' THEN
        IF COALESCE(p_id_detalle, 0) = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'DATOS_INCOMPLETOS';
            SET p_mensaje     = 'Debe indicar p_id_detalle para registrar notas.';
            LEAVE proc_notas_cierre;
        END IF;

        IF (p_nota_teoria IS NOT NULL AND (p_nota_teoria < 0.00 OR p_nota_teoria > 20.00))
           OR (p_nota_practica IS NOT NULL AND (p_nota_practica < 0.00 OR p_nota_practica > 20.00))
           OR (p_nota_final IS NOT NULL AND (p_nota_final < 0.00 OR p_nota_final > 20.00)) THEN
            ROLLBACK;
            SET p_codigo_resp = 'NOTA_FUERA_RANGO';
            SET p_mensaje     = 'Las notas deben estar en el rango vigesimal de 0.00 a 20.00.';
            LEAVE proc_notas_cierre;
        END IF;

        SELECT dm.estado, m.id_periodo, p.estado
        INTO   v_estado_det, v_per_det, v_estado_per
        FROM   detalle_matricula dm
        INNER JOIN matriculas m          ON m.id_matricula = dm.id_matricula
        INNER JOIN periodos_academicos p ON p.id_periodo = m.id_periodo
        WHERE  dm.id_detalle = p_id_detalle
        FOR UPDATE;

        IF v_estado_det IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'DETALLE_NO_EXISTE';
            SET p_mensaje     = 'No se encontró la inscripción indicada en detalle_matricula.';
            LEAVE proc_notas_cierre;
        END IF;

        IF v_estado_det <> 'INSCRITO' THEN
            ROLLBACK;
            SET p_codigo_resp = 'ESTADO_INVALIDO';
            SET p_mensaje     = CONCAT('Solo se califican cursos INSCRITO (actual: ', v_estado_det, ').');
            LEAVE proc_notas_cierre;
        END IF;

        IF v_estado_per <> 'ACTIVO' THEN
            ROLLBACK;
            SET p_codigo_resp = 'PERIODO_NO_ACTIVO';
            SET p_mensaje     = 'Solo se pueden registrar notas en un período académico ACTIVO.';
            LEAVE proc_notas_cierre;
        END IF;

        SET v_final_calc = COALESCE(
            p_nota_final,
            ROUND((COALESCE(p_nota_teoria, 0.00) + COALESCE(p_nota_practica, 0.00)) / 2, 2)
        );

        UPDATE detalle_matricula
        SET nota_teoria   = COALESCE(p_nota_teoria, nota_teoria),
            nota_practica = COALESCE(p_nota_practica, nota_practica),
            nota_final    = v_final_calc
        WHERE id_detalle = p_id_detalle;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (p_id_admin, 'ACTAS', 'REGISTRAR_NOTA', 'detalle_matricula', p_id_detalle,
                CONCAT('Nota final registrada: ', v_final_calc, ' (Período ', v_per_det, ')'));

        COMMIT;
        SET p_total_actualizados = 1;
        SET p_codigo_resp        = 'EXITO';
        SET p_mensaje            = CONCAT('Calificación guardada correctamente (Nota final: ', v_final_calc, ').');

    ELSE
        -- CERRAR_SEMESTRE con CURSOR explícito
        SELECT estado INTO v_estado_per
        FROM periodos_academicos
        WHERE id_periodo = p_id_periodo
        FOR UPDATE;

        IF v_estado_per IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'PERIODO_NO_EXISTE';
            SET p_mensaje     = 'El período académico indicado no existe.';
            LEAVE proc_notas_cierre;
        END IF;

        IF v_estado_per = 'CERRADO' THEN
            ROLLBACK;
            SET p_codigo_resp = 'PERIODO_YA_CERRADO';
            SET p_mensaje     = 'El período académico ya se encuentra cerrado.';
            LEAVE proc_notas_cierre;
        END IF;

        IF v_estado_per <> 'ACTIVO' THEN
            ROLLBACK;
            SET p_codigo_resp = 'PERIODO_NO_ACTIVO';
            SET p_mensaje     = 'Solo se puede cerrar un período académico en estado ACTIVO.';
            LEAVE proc_notas_cierre;
        END IF;

        SET v_fin_cursor = 0;
        OPEN cur_cierre_estudiantes;
        bucle_cierre: LOOP
            FETCH cur_cierre_estudiantes INTO v_id_est;
            IF v_fin_cursor = 1 THEN
                LEAVE bucle_cierre;
            END IF;

            SELECT e.ciclo_actual, pe.creditos_totales
            INTO   v_ciclo_act, v_cred_plan
            FROM   estudiantes e
            INNER JOIN planes_estudio pe ON pe.id_plan = e.id_plan
            WHERE  e.id_estudiante = v_id_est
            FOR UPDATE;

            -- PPS y créditos aprobados en este período
            SELECT
                ROUND(SUM(dm.nota_final * c.creditos) / NULLIF(SUM(c.creditos), 0), 2),
                COALESCE(SUM(IF(dm.nota_final >= 10.50, c.creditos, 0)), 0)
            INTO v_pps, v_cred_ciclo
            FROM matriculas m
            INNER JOIN detalle_matricula dm ON dm.id_matricula = m.id_matricula
            INNER JOIN secciones s          ON s.id_seccion = dm.id_seccion
            INNER JOIN cursos c             ON c.id_curso = s.id_curso
            WHERE m.id_estudiante = v_id_est
              AND m.id_periodo    = p_id_periodo
              AND m.estado       <> 'ANULADA'
              AND dm.estado       = 'INSCRITO'
              AND dm.nota_final IS NOT NULL;

            -- PPA y total histórico de créditos aprobados
            SELECT
                ROUND(SUM(dm.nota_final * c.creditos) / NULLIF(SUM(c.creditos), 0), 2),
                COALESCE(SUM(IF(dm.nota_final >= 10.50 OR dm.estado = 'CONVALIDADO', c.creditos, 0)), 0)
            INTO v_ppa, v_cred_tot_aprob
            FROM matriculas m
            INNER JOIN detalle_matricula dm ON dm.id_matricula = m.id_matricula
            INNER JOIN secciones s          ON s.id_seccion = dm.id_seccion
            INNER JOIN cursos c             ON c.id_curso = s.id_curso
            WHERE m.id_estudiante = v_id_est
              AND m.estado       <> 'ANULADA'
              AND (
                    (dm.estado = 'INSCRITO' AND dm.nota_final IS NOT NULL)
                    OR dm.estado = 'CONVALIDADO'
                  );

            SET v_nuevo_ciclo = IF(v_cred_ciclo > 0 AND v_ciclo_act < 10, v_ciclo_act + 1, v_ciclo_act);

            SET v_nuevo_estado = CASE
                WHEN v_cred_tot_aprob >= COALESCE(v_cred_plan, 210) THEN 'EGRESADO'
                WHEN COALESCE(v_pps, 0.00) < 10.50 OR COALESCE(v_ppa, 0.00) < 10.50 THEN 'OBSERVADO'
                ELSE 'REGULAR'
            END;

            UPDATE estudiantes
            SET promedio_semestre_anterior = COALESCE(v_pps, promedio_semestre_anterior),
                promedio_ponderado         = COALESCE(v_ppa, promedio_ponderado),
                creditos_aprobados         = v_cred_tot_aprob,
                ciclo_actual               = v_nuevo_ciclo,
                estado_academico           = v_nuevo_estado
            WHERE id_estudiante = v_id_est;

            SET v_total = v_total + 1;
        END LOOP bucle_cierre;
        CLOSE cur_cierre_estudiantes;

        -- Cierre formal de las colas del período
        UPDATE cola_matricula
        SET estado_cola = 'ABANDONADO', hora_fin = NOW()
        WHERE id_periodo = p_id_periodo AND estado_cola IN ('EN_ESPERA', 'EN_TURNO');

        UPDATE lista_espera_seccion le
        INNER JOIN secciones s ON s.id_seccion = le.id_seccion
        SET le.estado = 'EXPIRADO', le.fecha_atencion = NOW()
        WHERE s.id_periodo = p_id_periodo AND le.estado = 'EN_ESPERA';

        UPDATE periodos_academicos
        SET estado = 'CERRADO'
        WHERE id_periodo = p_id_periodo;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (p_id_admin, 'ACADEMICO', 'CIERRE_SEMESTRE', 'periodos_academicos', p_id_periodo,
                CONCAT('Cierre período ', p_id_periodo, ' | Estudiantes procesados por cursor: ', v_total));

        COMMIT;
        SET p_total_actualizados = v_total;
        SET p_codigo_resp        = 'EXITO';
        SET p_mensaje            = CONCAT('Semestre cerrado exitosamente. Estudiantes actualizados: ', v_total);
    END IF;
END proc_notas_cierre$$

DELIMITER ;
