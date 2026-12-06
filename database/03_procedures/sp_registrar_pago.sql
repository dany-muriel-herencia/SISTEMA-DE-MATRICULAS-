USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 15: sp_registrar_pago (TX-03)
-- Issue: ISSUE-09 (M08: Pagos y Tesorería) — CU-29, CU-45
-- Cobra una deuda en ventanilla/banco/tarjeta/transferencia:
--   * Bloquea `deudas_estudiante` con FOR UPDATE para serializar abonos.
--   * Calcula saldo antes y después mediante `fn_calcular_saldo_deuda`.
--   * Actualiza estado a PAGADO o FRACCIONADO y emite boleta serie B001.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_registrar_pago$$
CREATE PROCEDURE sp_registrar_pago(
    IN  p_id_deuda      INT UNSIGNED,
    IN  p_id_admin      INT UNSIGNED,
    IN  p_monto         DECIMAL(8,2),
    IN  p_metodo        VARCHAR(20),
    IN  p_nro_operacion VARCHAR(60),
    OUT p_codigo_resp   VARCHAR(25),
    OUT p_mensaje       VARCHAR(255)
)
proc_reg_pago: BEGIN
    DECLARE v_id_estudiante INT UNSIGNED;
    DECLARE v_estado_deuda  VARCHAR(20);
    DECLARE v_saldo_actual  DECIMAL(8,2);
    DECLARE v_nuevo_saldo   DECIMAL(8,2);
    DECLARE v_id_pago       INT UNSIGNED;
    DECLARE v_correlativo   INT UNSIGNED;
    DECLARE v_nuevo_estado  VARCHAR(20);
    DECLARE v_errno         INT;
    DECLARE v_msg           TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_codigo_resp = 'ERROR_SQL';
        SET p_mensaje     = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    IF p_monto IS NULL OR p_monto <= 0 THEN
        SET p_codigo_resp = 'MONTO_INVALIDO';
        SET p_mensaje     = 'El monto del pago debe ser estrictamente mayor a 0.';
        LEAVE proc_reg_pago;
    END IF;

    IF p_metodo NOT IN ('VENTANILLA', 'BANCO', 'TARJETA', 'TRANSFERENCIA') THEN
        SET p_codigo_resp = 'METODO_INVALIDO';
        SET p_mensaje     = 'El método de pago debe ser VENTANILLA, BANCO, TARJETA o TRANSFERENCIA.';
        LEAVE proc_reg_pago;
    END IF;

    IF CHAR_LENGTH(TRIM(COALESCE(p_nro_operacion, ''))) = 0 THEN
        SET p_codigo_resp = 'DATOS_INCOMPLETOS';
        SET p_mensaje     = 'Debe indicar el número de operación del pago.';
        LEAVE proc_reg_pago;
    END IF;

    IF EXISTS (SELECT 1 FROM pagos WHERE nro_operacion = TRIM(p_nro_operacion)) THEN
        SET p_codigo_resp = 'OPERACION_EXISTE';
        SET p_mensaje     = 'El número de operación ya fue registrado previamente.';
        LEAVE proc_reg_pago;
    END IF;

    START TRANSACTION;

    SELECT id_estudiante, estado
    INTO   v_id_estudiante, v_estado_deuda
    FROM   deudas_estudiante
    WHERE  id_deuda = p_id_deuda
    FOR UPDATE;

    IF v_id_estudiante IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'DEUDA_NO_EXISTE';
        SET p_mensaje     = 'La deuda indicada no existe en el sistema.';
        LEAVE proc_reg_pago;
    END IF;

    IF v_estado_deuda = 'PAGADO' THEN
        ROLLBACK;
        SET p_codigo_resp = 'DEUDA_YA_PAGADA';
        SET p_mensaje     = 'La deuda ya se encuentra cancelada en su totalidad.';
        LEAVE proc_reg_pago;
    END IF;

    IF v_estado_deuda = 'ANULADO' THEN
        ROLLBACK;
        SET p_codigo_resp = 'DEUDA_ANULADA';
        SET p_mensaje     = 'La deuda está anulada y no admite pagos.';
        LEAVE proc_reg_pago;
    END IF;

    SET v_saldo_actual = fn_calcular_saldo_deuda(p_id_deuda);

    IF p_monto > v_saldo_actual THEN
        ROLLBACK;
        SET p_codigo_resp = 'MONTO_EXCEDE_SALDO';
        SET p_mensaje     = CONCAT('El monto (S/ ', p_monto, ') excede el saldo pendiente (S/ ', v_saldo_actual, ').');
        LEAVE proc_reg_pago;
    END IF;

    INSERT INTO pagos (id_deuda, id_estudiante, id_admin, monto_pagado, metodo_pago, nro_operacion, fecha_pago)
    VALUES (p_id_deuda, v_id_estudiante, p_id_admin, p_monto, p_metodo, TRIM(p_nro_operacion), NOW());

    SET v_id_pago = LAST_INSERT_ID();
    SET v_nuevo_saldo = fn_calcular_saldo_deuda(p_id_deuda);
    SET v_nuevo_estado = IF(v_nuevo_saldo <= 0.00, 'PAGADO', 'FRACCIONADO');

    UPDATE deudas_estudiante SET estado = v_nuevo_estado WHERE id_deuda = p_id_deuda;

    SELECT COALESCE(MAX(correlativo), 100) + 1
    INTO   v_correlativo
    FROM   comprobantes
    WHERE  serie = 'B001'
    FOR UPDATE;

    INSERT INTO comprobantes (id_pago, serie, correlativo, tipo_comprobante, monto_total, fecha_emision)
    VALUES (v_id_pago, 'B001', v_correlativo, 'BOLETA', p_monto, NOW());

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (
        COALESCE(p_id_admin, (SELECT id_usuario FROM estudiantes WHERE id_estudiante = v_id_estudiante)),
        'FINANZAS', 'REGISTRAR_PAGO', 'pagos', v_id_pago,
        CONCAT('Pago S/ ', p_monto, ' | Op: ', TRIM(p_nro_operacion),
               ' | B001-', LPAD(v_correlativo, 6, '0'), ' | Estado: ', v_nuevo_estado)
    );

    COMMIT;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = CONCAT('Pago registrado. Comprobante: B001-', LPAD(v_correlativo, 6, '0'),
                               ' (Saldo restante: S/ ', v_nuevo_saldo, ')');
END proc_reg_pago$$

DELIMITER ;

-- Prueba rápida (Seed v4.0 - Deuda 6 del Est 6 está PENDIENTE por S/ 35.00):
-- CALL sp_registrar_pago(6, 1, 35.00, 'VENTANILLA', 'OP-VT-2026-TEST', @cod, @msg);
-- SELECT @cod, @msg;
