USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 14: sp_generar_cuotas_o_concepto (TX + CURSOR #1)
-- Issue: ISSUE-09 (M08: Pagos y Tesorería) — CU-43, CU-44
-- Unifica Catálogo TUPA + Generación Masiva de Cuotas mediante CURSOR explícito:
--   * 'GUARDAR_CONCEPTO' : crea o actualiza conceptos de pago en `conceptos_pago`.
--   * 'GENERAR_CUOTAS'   : abre `cur_estudiantes_cuotas` sobre todos los alumnos
--                          activos (REGULAR u OBSERVADO) y emite su deuda en lote
--                          en `deudas_estudiante` evitando duplicados en el período.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_generar_cuotas_o_concepto$$
CREATE PROCEDURE sp_generar_cuotas_o_concepto(
    IN  p_accion            VARCHAR(20),
    IN  p_id_concepto       SMALLINT UNSIGNED,
    IN  p_codigo_tupa       VARCHAR(15),
    IN  p_nombre            VARCHAR(150),
    IN  p_monto             DECIMAL(8,2),
    IN  p_tipo              VARCHAR(20),
    IN  p_vigente           TINYINT(1),
    IN  p_id_periodo        SMALLINT UNSIGNED,
    IN  p_fecha_vencimiento DATE,
    IN  p_id_admin          INT UNSIGNED,
    OUT p_total_afectados   INT,
    OUT p_codigo_resp       VARCHAR(25),
    OUT p_mensaje           VARCHAR(255)
)
proc_cuotas: BEGIN
    DECLARE v_act          VARCHAR(20);
    DECLARE v_tipo         VARCHAR(20);
    DECLARE v_monto_cpto   DECIMAL(8,2);
    DECLARE v_vigente      TINYINT(1);
    DECLARE v_id_est       INT UNSIGNED;
    DECLARE v_fin_cursor   TINYINT DEFAULT 0;
    DECLARE v_creadas      INT DEFAULT 0;
    DECLARE v_fecha_vto    DATE;
    DECLARE v_errno        INT;
    DECLARE v_msg          TEXT;

    -- CURSOR #1: recorre estudiantes REGULAR u OBSERVADO para generar cuotas del semestre
    DECLARE cur_estudiantes_cuotas CURSOR FOR
        SELECT id_estudiante
        FROM estudiantes
        WHERE estado_academico IN ('REGULAR', 'OBSERVADO')
        ORDER BY id_estudiante ASC;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fin_cursor = 1;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_total_afectados = 0;
        SET p_codigo_resp     = 'ERROR_SQL';
        SET p_mensaje         = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_total_afectados = 0;
    SET v_act = UPPER(TRIM(COALESCE(p_accion, '')));

    IF v_act NOT IN ('GUARDAR_CONCEPTO', 'GENERAR_CUOTAS') THEN
        SET p_codigo_resp = 'ACCION_INVALIDA';
        SET p_mensaje     = 'p_accion debe ser GUARDAR_CONCEPTO o GENERAR_CUOTAS.';
        LEAVE proc_cuotas;
    END IF;

    START TRANSACTION;

    IF v_act = 'GUARDAR_CONCEPTO' THEN
        SET v_tipo = UPPER(TRIM(COALESCE(p_tipo, 'MATRICULA')));
        IF v_tipo NOT IN ('MATRICULA', 'TRAMITE', 'PENALIDAD', 'CONSTANCIA') THEN
            ROLLBACK;
            SET p_codigo_resp = 'TIPO_INVALIDO';
            SET p_mensaje     = 'El tipo debe ser MATRICULA, TRAMITE, PENALIDAD o CONSTANCIA.';
            LEAVE proc_cuotas;
        END IF;

        IF p_monto IS NOT NULL AND p_monto <= 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'MONTO_INVALIDO';
            SET p_mensaje     = 'El monto del concepto TUPA debe ser mayor a 0.';
            LEAVE proc_cuotas;
        END IF;

        IF COALESCE(p_id_concepto, 0) = 0 THEN
            IF CHAR_LENGTH(TRIM(COALESCE(p_codigo_tupa, ''))) = 0
               OR CHAR_LENGTH(TRIM(COALESCE(p_nombre, ''))) = 0
               OR p_monto IS NULL THEN
                ROLLBACK;
                SET p_codigo_resp = 'DATOS_INCOMPLETOS';
                SET p_mensaje     = 'Código TUPA, nombre y monto son obligatorios.';
                LEAVE proc_cuotas;
            END IF;

            IF EXISTS (SELECT 1 FROM conceptos_pago WHERE codigo_tupa = TRIM(p_codigo_tupa)) THEN
                ROLLBACK;
                SET p_codigo_resp = 'CODIGO_DUPLICADO';
                SET p_mensaje     = 'Ya existe un concepto con ese código TUPA.';
                LEAVE proc_cuotas;
            END IF;

            INSERT INTO conceptos_pago (codigo_tupa, nombre, monto, tipo, vigente)
            VALUES (TRIM(p_codigo_tupa), TRIM(p_nombre), p_monto, v_tipo, COALESCE(p_vigente, 1));
            SET p_total_afectados = LAST_INSERT_ID();
        ELSE
            IF NOT EXISTS (SELECT 1 FROM conceptos_pago WHERE id_concepto = p_id_concepto) THEN
                ROLLBACK;
                SET p_codigo_resp = 'CONCEPTO_NO_EXISTE';
                SET p_mensaje     = 'El concepto de pago indicado no existe.';
                LEAVE proc_cuotas;
            END IF;

            IF NULLIF(TRIM(p_codigo_tupa), '') IS NOT NULL AND EXISTS (
                SELECT 1 FROM conceptos_pago WHERE codigo_tupa = TRIM(p_codigo_tupa) AND id_concepto <> p_id_concepto
            ) THEN
                ROLLBACK;
                SET p_codigo_resp = 'CODIGO_DUPLICADO';
                SET p_mensaje     = 'El código TUPA ya pertenece a otro concepto.';
                LEAVE proc_cuotas;
            END IF;

            UPDATE conceptos_pago
            SET codigo_tupa = COALESCE(NULLIF(TRIM(p_codigo_tupa), ''), codigo_tupa),
                nombre      = COALESCE(NULLIF(TRIM(p_nombre), ''), nombre),
                monto       = COALESCE(p_monto, monto),
                tipo        = COALESCE(NULLIF(UPPER(TRIM(p_tipo)), ''), tipo),
                vigente     = COALESCE(p_vigente, vigente)
            WHERE id_concepto = p_id_concepto;
            SET p_total_afectados = p_id_concepto;
        END IF;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (p_id_admin, 'FINANZAS', 'GUARDAR_CONCEPTO', 'conceptos_pago', p_total_afectados,
                CONCAT('TUPA: ', COALESCE(p_codigo_tupa, 'EDICION'), ' | Monto: ', COALESCE(p_monto, 0)));

        COMMIT;
        SET p_codigo_resp = 'EXITO';
        SET p_mensaje     = 'Concepto de pago guardado correctamente.';
    ELSE
        -- GENERAR_CUOTAS con CURSOR explícito
        SELECT monto, vigente INTO v_monto_cpto, v_vigente
        FROM conceptos_pago WHERE id_concepto = p_id_concepto;

        IF v_monto_cpto IS NULL OR v_vigente = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'CONCEPTO_NO_VALIDO';
            SET p_mensaje     = 'El concepto de pago no existe o no está vigente.';
            LEAVE proc_cuotas;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM periodos_academicos WHERE id_periodo = p_id_periodo) THEN
            ROLLBACK;
            SET p_codigo_resp = 'PERIODO_NO_EXISTE';
            SET p_mensaje     = 'El período académico indicado no existe.';
            LEAVE proc_cuotas;
        END IF;

        SET v_fecha_vto = COALESCE(p_fecha_vencimiento, CURDATE() + INTERVAL 15 DAY);
        SET v_fin_cursor = 0;

        OPEN cur_estudiantes_cuotas;
        bucle_cuotas: LOOP
            FETCH cur_estudiantes_cuotas INTO v_id_est;
            IF v_fin_cursor = 1 THEN
                LEAVE bucle_cuotas;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM deudas_estudiante
                WHERE id_estudiante = v_id_est
                  AND id_concepto   = p_id_concepto
                  AND id_periodo    = p_id_periodo
                  AND estado       <> 'ANULADO'
            ) THEN
                INSERT INTO deudas_estudiante (id_estudiante, id_concepto, id_periodo, monto, estado, fecha_vencimiento)
                VALUES (v_id_est, p_id_concepto, p_id_periodo, v_monto_cpto, 'PENDIENTE', v_fecha_vto);
                SET v_creadas = v_creadas + 1;
            END IF;
        END LOOP bucle_cuotas;
        CLOSE cur_estudiantes_cuotas;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (
            p_id_admin, 'FINANZAS', 'GENERAR_CUOTAS_LOTE', 'deudas_estudiante', p_id_periodo,
            CONCAT('Concepto ', p_id_concepto, ' | Período ', p_id_periodo, ' | Cuotas generadas: ', v_creadas)
        );

        COMMIT;
        SET p_total_afectados = v_creadas;
        SET p_codigo_resp     = 'EXITO';
        SET p_mensaje         = CONCAT('Generación masiva completada. Cuotas emitidas: ', v_creadas);
    END IF;
END proc_cuotas$$

DELIMITER ;

-- Prueba rápida (Seed v4.0 - Est 8, 9 y 10 aún no tenían cuota del concepto 1 en período 2):
-- CALL sp_generar_cuotas_o_concepto('GENERAR_CUOTAS', 1, NULL, NULL, NULL, NULL, NULL, 2, NULL, 1, @tot, @cod, @msg);
-- SELECT @tot, @cod, @msg;
