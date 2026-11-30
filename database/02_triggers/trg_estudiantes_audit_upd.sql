USE bd_matricula_universitaria;

-- =============================================================================
-- TRIGGER 02: trg_estudiantes_audit_upd
-- Issue: ISSUE-03 (M03: Expediente de Estudiantes)
-- Detecta cambios en estado_academico, id_plan, promedio_ponderado o
-- creditos_aprobados sobre `estudiantes` e inserta automáticamente en `auditoria`
-- los valores OLD -> NEW dentro de la misma transacción del UPDATE.
-- =============================================================================

DELIMITER $$

DROP TRIGGER IF EXISTS trg_estudiantes_audit_upd$$
CREATE TRIGGER trg_estudiantes_audit_upd
AFTER UPDATE ON estudiantes
FOR EACH ROW
BEGIN
    DECLARE v_detalle VARCHAR(500);

    IF NOT (OLD.estado_academico <=> NEW.estado_academico)
       OR NOT (OLD.id_plan <=> NEW.id_plan)
       OR NOT (OLD.promedio_ponderado <=> NEW.promedio_ponderado)
       OR NOT (OLD.creditos_aprobados <=> NEW.creditos_aprobados) THEN

        SET v_detalle = LEFT(
            CONCAT(
                'Est ', NEW.codigo_universitario,
                IF(
                    NOT (OLD.estado_academico <=> NEW.estado_academico),
                    CONCAT(' | Estado: ', OLD.estado_academico, ' -> ', NEW.estado_academico),
                    ''
                ),
                IF(
                    NOT (OLD.id_plan <=> NEW.id_plan),
                    CONCAT(' | Plan: ', OLD.id_plan, ' -> ', NEW.id_plan),
                    ''
                ),
                IF(
                    NOT (OLD.promedio_ponderado <=> NEW.promedio_ponderado),
                    CONCAT(' | PPA: ', OLD.promedio_ponderado, ' -> ', NEW.promedio_ponderado),
                    ''
                ),
                IF(
                    NOT (OLD.creditos_aprobados <=> NEW.creditos_aprobados),
                    CONCAT(' | Créditos: ', OLD.creditos_aprobados, ' -> ', NEW.creditos_aprobados),
                    ''
                )
            ),
            500
        );

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (
            COALESCE(@app_id_admin, NEW.id_usuario),
            'ESTUDIANTES',
            'ACTUALIZAR_ESTUDIANTE_AUDIT',
            'estudiantes',
            NEW.id_estudiante,
            v_detalle
        );
    END IF;
END$$

DELIMITER ;
