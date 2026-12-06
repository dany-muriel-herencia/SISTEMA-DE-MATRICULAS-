USE bd_matricula_universitaria;

-- =============================================================================
-- VISTA 08: v_nomina_actas_y_finanzas
-- Issues: ISSUE-09 / ISSUE-10 (Nómina CU-50 + Actas QR CU-51 + Rendimiento + Caja)
-- Vista oficial de Reportes y Tesorería: alimenta Nómina de Asistencia por
-- sección (Regular/Repitente), Acta Oficial de Notas con hash SHA-256,
-- rendimiento académico (CU-54) y estado de pagos/morosidad del período (CU-55).
-- =============================================================================

CREATE OR REPLACE VIEW v_nomina_actas_y_finanzas AS
SELECT
    dm.id_detalle,
    m.id_matricula,
    m.nro_constancia,
    m.estado AS estado_matricula,
    p.id_periodo,
    p.codigo_periodo,
    s.id_seccion,
    s.codigo_seccion,
    s.turno,
    a.codigo_aula,
    c.id_curso,
    c.codigo_curso,
    c.nombre AS curso,
    c.creditos,
    CONCAT(ud.apellidos, ', ', ud.nombres) AS docente,
    e.id_estudiante,
    e.codigo_universitario,
    u.dni,
    CONCAT(u.apellidos, ', ', u.nombres) AS estudiante,
    ep.codigo_escuela,
    ep.nombre AS escuela,
    dm.estado AS estado_inscripcion,
    dm.origen,
    IF(dm.origen = 'PRIMERA_VEZ', 'REGULAR', 'REPITENTE') AS condicion_asistencia,
    dm.nota_teoria,
    dm.nota_practica,
    dm.nota_final,
    CASE
        WHEN dm.nota_final IS NULL   THEN 'EN_CURSO'
        WHEN dm.nota_final >= 10.50  THEN 'APROBADO'
        ELSE 'DESAPROBADO'
    END AS condicion_rendimiento,
    SHA2(
        CONCAT_WS('|', 'UNJBG-ACTA', p.codigo_periodo, s.id_seccion, c.codigo_curso, s.codigo_seccion, e.codigo_universitario, COALESCE(dm.nota_final, -1)),
        256
    ) AS hash_acta_sha256,
    (
        SELECT COALESCE(SUM(d.monto), 0.00)
        FROM deudas_estudiante d
        WHERE d.id_estudiante = e.id_estudiante
          AND d.id_periodo    = p.id_periodo
          AND d.estado       <> 'ANULADO'
    ) AS monto_deuda_periodo,
    (
        SELECT COALESCE(SUM(pg.monto_pagado), 0.00)
        FROM pagos pg
        INNER JOIN deudas_estudiante d2 ON d2.id_deuda = pg.id_deuda
        WHERE d2.id_estudiante = e.id_estudiante
          AND d2.id_periodo    = p.id_periodo
          AND d2.estado       <> 'ANULADO'
    ) AS monto_pagado_periodo,
    GREATEST(
        (
            SELECT COALESCE(SUM(d.monto), 0.00)
            FROM deudas_estudiante d
            WHERE d.id_estudiante = e.id_estudiante
              AND d.id_periodo    = p.id_periodo
              AND d.estado       <> 'ANULADO'
        ) - (
            SELECT COALESCE(SUM(pg.monto_pagado), 0.00)
            FROM pagos pg
            INNER JOIN deudas_estudiante d2 ON d2.id_deuda = pg.id_deuda
            WHERE d2.id_estudiante = e.id_estudiante
              AND d2.id_periodo    = p.id_periodo
              AND d2.estado       <> 'ANULADO'
        ),
        0.00
    ) AS saldo_pendiente_periodo,
    EXISTS (
        SELECT 1
        FROM deudas_estudiante dv
        WHERE dv.id_estudiante = e.id_estudiante
          AND dv.id_periodo    = p.id_periodo
          AND dv.estado IN ('PENDIENTE', 'FRACCIONADO')
          AND dv.fecha_vencimiento <= CURDATE()
    ) AS tiene_deuda_vencida,
    CASE
        WHEN EXISTS (
            SELECT 1
            FROM deudas_estudiante dv
            WHERE dv.id_estudiante = e.id_estudiante
              AND dv.id_periodo    = p.id_periodo
              AND dv.estado IN ('PENDIENTE', 'FRACCIONADO')
              AND dv.fecha_vencimiento <= CURDATE()
        ) THEN 'MOROSO'
        WHEN EXISTS (
            SELECT 1
            FROM deudas_estudiante dp
            WHERE dp.id_estudiante = e.id_estudiante
              AND dp.id_periodo    = p.id_periodo
              AND dp.estado IN ('PENDIENTE', 'FRACCIONADO')
        ) THEN 'PENDIENTE'
        ELSE 'AL_DIA'
    END AS estado_financiero
FROM detalle_matricula dm
INNER JOIN matriculas m              ON m.id_matricula = dm.id_matricula
INNER JOIN periodos_academicos p     ON p.id_periodo = m.id_periodo
INNER JOIN estudiantes e             ON e.id_estudiante = m.id_estudiante
INNER JOIN usuarios u                ON u.id_usuario = e.id_usuario
INNER JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
INNER JOIN secciones s               ON s.id_seccion = dm.id_seccion
INNER JOIN cursos c                  ON c.id_curso = s.id_curso
INNER JOIN aulas a                   ON a.id_aula = s.id_aula
INNER JOIN usuarios ud               ON ud.id_usuario = s.id_docente;

-- Prueba rápida (Seed v4.0):
-- SELECT codigo_curso, codigo_seccion, codigo_universitario, estudiante, nota_final, condicion_rendimiento, estado_financiero
-- FROM v_nomina_actas_y_finanzas WHERE id_seccion = 91 ORDER BY estudiante;
