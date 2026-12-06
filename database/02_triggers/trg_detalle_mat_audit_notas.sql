USE bd_matricula_universitaria;

-- =============================================================================
-- TRIGGER 04: trg_detalle_mat_audit_notas
-- Issue: ISSUE-10 (M09: Actas de Evaluación)
-- Detecta cualquier modificación en nota_teoria, nota_practica o nota_final
-- sobre `detalle_matricula` e inserta en `auditoria` la traza OLD -> NEW.
-- =============================================================================

DELIMITER $$

DROP TRIGGER IF EXISTS trg_detalle_mat_audit_notas$$
CREATE TRIGGER trg_detalle_mat_audit_notas
AFTER UPDATE ON detalle_matricula
FOR EACH ROW
BEGIN
    DECLARE v_detalle VARCHAR(500);

    IF NOT (OLD.nota_teoria <=> NEW.nota_teoria)
       OR NOT (OLD.nota_practica <=> NEW.nota_practica)
       OR NOT (OLD.nota_final <=> NEW.nota_final) THEN

        SET v_detalle = LEFT(
            CONCAT(
                'Detalle ', NEW.id_detalle, ' (Mat ', NEW.id_matricula, ', Sec ', NEW.id_seccion, ')',
                IF(
                    NOT (OLD.nota_teoria <=> NEW.nota_teoria),
                    CONCAT(' | Teoría: ', COALESCE(CAST(OLD.nota_teoria AS CHAR), 'NULL'), ' -> ', COALESCE(CAST(NEW.nota_teoria AS CHAR), 'NULL')),
                    ''
                ),
                IF(
                    NOT (OLD.nota_practica <=> NEW.nota_practica),
                    CONCAT(' | Práctica: ', COALESCE(CAST(OLD.nota_practica AS CHAR), 'NULL'), ' -> ', COALESCE(CAST(NEW.nota_practica AS CHAR), 'NULL')),
                    ''
                ),
                IF(
                    NOT (OLD.nota_final <=> NEW.nota_final),
                    CONCAT(' | Final: ', COALESCE(CAST(OLD.nota_final AS CHAR), 'NULL'), ' -> ', COALESCE(CAST(NEW.nota_final AS CHAR), 'NULL')),
                    ''
                )
            ),
            500
        );

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (
            @app_id_admin,
            'ACTAS',
            'MODIFICAR_NOTA',
            'detalle_matricula',
            NEW.id_detalle,
            v_detalle
        );
    END IF;
END$$

DELIMITER ;
