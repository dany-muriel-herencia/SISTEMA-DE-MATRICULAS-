USE bd_matricula_universitaria;

-- =============================================================================
-- VISTA 06: v_padron_y_kardex_estudiantes
-- Issues: ISSUE-03 / ISSUE-10 (Directorio M03 + Reporte Padrón CU-49 + Kárdex CU-10)
-- Unifica el padrón general de estudiantes, su avance porcentual curricular,
-- resumen de cursos aprobados/desaprobados, aptitud médica y saldo deudor.
-- =============================================================================

CREATE OR REPLACE VIEW v_padron_y_kardex_estudiantes AS
SELECT
    e.id_estudiante,
    e.id_usuario,
    e.codigo_universitario,
    u.dni,
    u.email_institucional,
    u.nombres,
    u.apellidos,
    CONCAT(u.apellidos, ', ', u.nombres) AS estudiante,
    u.estado AS estado_usuario,
    f.id_facultad,
    f.codigo_facultad,
    f.nombre AS facultad,
    ep.id_escuela,
    ep.codigo_escuela,
    ep.nombre AS escuela,
    pe.id_plan,
    pe.codigo_plan,
    pe.nombre_plan,
    pe.creditos_totales AS creditos_plan,
    e.anio_ingreso,
    e.modalidad_ingreso,
    e.ciclo_actual,
    e.estado_academico,
    e.promedio_ponderado,
    e.promedio_semestre_anterior,
    e.creditos_aprobados,
    ROUND((e.creditos_aprobados / NULLIF(pe.creditos_totales, 0)) * 100, 2) AS avance_porcentual,
    COALESCE(fm.apto_medico, 0) AS apto_medico,
    fm.grupo_sanguineo,
    fm.fecha_examen,
    (
        SELECT COUNT(*)
        FROM detalle_matricula dm
        INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula
        WHERE m.id_estudiante = e.id_estudiante
          AND m.estado <> 'ANULADA'
          AND ((dm.estado = 'INSCRITO' AND dm.nota_final >= 10.50) OR dm.estado = 'CONVALIDADO')
    ) AS cursos_aprobados,
    (
        SELECT COUNT(*)
        FROM detalle_matricula dm
        INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula
        WHERE m.id_estudiante = e.id_estudiante
          AND m.estado <> 'ANULADA'
          AND dm.estado = 'INSCRITO'
          AND dm.nota_final IS NOT NULL
          AND dm.nota_final < 10.50
    ) AS cursos_desaprobados,
    (
        SELECT COALESCE(
            SUM(
                GREATEST(
                    d.monto - COALESCE((SELECT SUM(pg.monto_pagado) FROM pagos pg WHERE pg.id_deuda = d.id_deuda), 0.00),
                    0.00
                )
            ),
            0.00
        )
        FROM deudas_estudiante d
        WHERE d.id_estudiante = e.id_estudiante
          AND d.estado IN ('PENDIENTE', 'FRACCIONADO')
    ) AS saldo_deuda_pendiente
FROM estudiantes e
INNER JOIN usuarios u               ON u.id_usuario = e.id_usuario
INNER JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
INNER JOIN facultades f             ON f.id_facultad = ep.id_facultad
INNER JOIN planes_estudio pe        ON pe.id_plan = e.id_plan
LEFT JOIN ficha_medica fm           ON fm.id_estudiante = e.id_estudiante;

-- Prueba rápida (Seed v4.0):
-- SELECT codigo_universitario, estudiante, estado_academico, promedio_ponderado, avance_porcentual, saldo_deuda_pendiente
-- FROM v_padron_y_kardex_estudiantes ORDER BY codigo_universitario;
