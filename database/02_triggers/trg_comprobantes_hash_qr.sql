USE bd_matricula_universitaria;

-- =============================================================================
-- TRIGGER 03: trg_comprobantes_hash_qr
-- Issues: ISSUE-06 / ISSUE-09 (Boletas y Constancias QR con Hash SHA-256)
-- Calcula y asigna automáticamente el hash criptográfico SHA2(..., 256) en
-- `NEW.hash_qr` antes de insertar cada comprobante de pago.
-- =============================================================================

DELIMITER $$

DROP TRIGGER IF EXISTS trg_comprobantes_hash_qr$$
CREATE TRIGGER trg_comprobantes_hash_qr
BEFORE INSERT ON comprobantes
FOR EACH ROW
BEGIN
    IF NEW.hash_qr IS NULL OR CHAR_LENGTH(TRIM(NEW.hash_qr)) = 0 THEN
        SET NEW.hash_qr = SHA2(
            CONCAT_WS(
                '|',
                'UNJBG-SGAU',
                NEW.serie,
                LPAD(NEW.correlativo, 6, '0'),
                NEW.tipo_comprobante,
                NEW.id_pago,
                FORMAT(NEW.monto_total, 2),
                DATE_FORMAT(COALESCE(NEW.fecha_emision, NOW()), '%Y-%m-%d %H:%i:%s')
            ),
            256
        );
    END IF;
END$$

DELIMITER ;
