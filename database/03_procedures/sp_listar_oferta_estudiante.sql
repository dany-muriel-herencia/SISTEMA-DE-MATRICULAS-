USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 18: sp_listar_oferta_estudiante
-- Issues: ISSUE-12 / ISSUE-06 (Portal Estudiante y Constancia QR)
-- Consulta maestra para el Portal Estudiante:
--   * Result Set 1: Matrícula activa del alumno en el período + créditos
--                   permitidos y hash SHA-256 verificador para Constancia QR.
--   * Result Set 2: Catálogo de secciones de su plan en el período con horarios,
--                   vacantes libres, prerrequisitos y marca de ya inscrito.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_listar_oferta_estudiante$$
CREATE PROCEDURE sp_listar_oferta_estudiante(
    IN p_id_estudiante INT UNSIGNED,
    IN p_id_periodo    SMALLINT UNSIGNED
)
BEGIN
    DECLARE v_id_plan SMALLINT UNSIGNED DEFAULT NULL;

    SELECT id_plan INTO v_id_plan
    FROM estudiantes
    WHERE id_estudiante = p_id_estudiante;

    -- Result Set 1: Cabecera de matrícula y datos del alumno para Constancia QR
    SELECT
        e.id_estudiante,
        e.codigo_universitario,
        CONCAT(u.apellidos, ', ', u.nombres) AS estudiante,
        f.id_facultad,
        f.nombre AS facultad,
        ep.nombre AS escuela,
        e.id_plan,
        pe.codigo_plan,
        pe.nombre_plan,
        e.ciclo_actual,
        e.estado_academico,
        e.promedio_semestre_anterior,
        pa.codigo_periodo,
        pa.anio,
        pa.semestre,
        fn_creditos_permitidos(e.id_estudiante, p_id_periodo) AS creditos_permitidos,
        m.id_matricula,
        m.nro_constancia,
        m.estado AS estado_matricula,
        m.tipo_matricula,
        COALESCE(m.total_creditos, 0) AS total_creditos,
        m.fecha_matricula,
        IF(
            m.id_matricula IS NOT NULL,
            SHA2(CONCAT_WS('|', m.id_matricula, m.nro_constancia, e.codigo_universitario, m.total_creditos), 256),
            NULL
        ) AS hash_qr_constancia
    FROM estudiantes e
    INNER JOIN usuarios u              ON u.id_usuario = e.id_usuario
    INNER JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
    INNER JOIN facultades f            ON f.id_facultad = ep.id_facultad
    INNER JOIN planes_estudio pe       ON pe.id_plan = e.id_plan
    INNER JOIN periodos_academicos pa  ON pa.id_periodo = p_id_periodo
    LEFT JOIN matriculas m
        ON m.id_estudiante = e.id_estudiante
       AND m.id_periodo    = p_id_periodo
    WHERE e.id_estudiante = p_id_estudiante;

    -- Result Set 2: Oferta académica del período según la malla curricular del estudiante
    SELECT
        s.id_seccion,
        s.id_periodo,
        mc.ciclo,
        c.id_curso,
        c.codigo_curso,
        c.nombre AS curso,
        c.creditos,
        c.tipo,
        s.codigo_seccion,
        s.turno,
        a.codigo_aula,
        a.nombre AS aula,
        CONCAT(ud.apellidos, ', ', ud.nombres) AS docente,
        COALESCE(
            GROUP_CONCAT(
                DISTINCT CONCAT(h.dia_semana, ' ', TIME_FORMAT(h.hora_inicio, '%H:%i'), '-', TIME_FORMAT(h.hora_fin, '%H:%i'))
                ORDER BY FIELD(h.dia_semana, 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'), h.hora_inicio
                SEPARATOR ' | '
            ),
            'Por definir'
        ) AS horario_resumen,
        s.vacantes_total,
        s.vacantes_extra,
        s.vacantes_ocupadas,
        fn_vacantes_disponibles(s.id_seccion) AS vacantes_libres,
        fn_validar_prerrequisitos(p_id_estudiante, c.id_curso) AS cumple_prerrequisitos,
        IF(
            EXISTS (
                SELECT 1
                FROM detalle_matricula dm
                INNER JOIN matriculas mat ON mat.id_matricula = dm.id_matricula
                WHERE mat.id_estudiante = p_id_estudiante
                  AND mat.id_periodo    = p_id_periodo
                  AND dm.id_seccion     = s.id_seccion
                  AND dm.estado         = 'INSCRITO'
            ),
            1,
            0
        ) AS ya_inscrito,
        IF(
            EXISTS (
                SELECT 1
                FROM detalle_matricula dm
                INNER JOIN matriculas mat       ON mat.id_matricula = dm.id_matricula
                INNER JOIN secciones sec        ON sec.id_seccion = dm.id_seccion
                INNER JOIN periodos_academicos pa ON pa.id_periodo = mat.id_periodo
                WHERE mat.id_estudiante = p_id_estudiante
                  AND sec.id_curso      = c.id_curso
                  AND mat.estado       <> 'ANULADA'
                  AND (
                        (dm.estado = 'INSCRITO' AND dm.nota_final IS NOT NULL AND dm.nota_final >= 10.50 AND pa.estado = 'CERRADO')
                        OR dm.estado = 'CONVALIDADO'
                      )
            ),
            1,
            0
        ) AS ya_aprobado,
        (
            SELECT COUNT(*)
            FROM detalle_matricula dm
            INNER JOIN matriculas mat ON mat.id_matricula = dm.id_matricula
            INNER JOIN secciones sec  ON sec.id_seccion = dm.id_seccion
            WHERE mat.id_estudiante = p_id_estudiante
              AND sec.id_curso      = c.id_curso
              AND mat.estado       <> 'ANULADA'
              AND dm.estado         = 'INSCRITO'
              AND dm.nota_final IS NOT NULL
              AND dm.nota_final     < 10.50
        ) AS veces_desaprobado
    FROM secciones s
    INNER JOIN cursos c             ON c.id_curso = s.id_curso
    INNER JOIN malla_curricular mc  ON mc.id_curso = c.id_curso AND mc.id_plan = v_id_plan
    INNER JOIN aulas a              ON a.id_aula = s.id_aula
    INNER JOIN usuarios ud          ON ud.id_usuario = s.id_docente
    LEFT JOIN horarios_seccion h    ON h.id_seccion = s.id_seccion
    WHERE s.id_periodo = p_id_periodo
      AND c.activo = 1
    GROUP BY
        s.id_seccion,
        s.id_periodo,
        mc.ciclo,
        c.id_curso,
        c.codigo_curso,
        c.nombre,
        c.creditos,
        c.tipo,
        s.codigo_seccion,
        s.turno,
        a.codigo_aula,
        a.nombre,
        ud.apellidos,
        ud.nombres,
        s.vacantes_total,
        s.vacantes_extra,
        s.vacantes_ocupadas
    ORDER BY mc.ciclo ASC, c.codigo_curso ASC, s.codigo_seccion ASC;
END$$

DELIMITER ;

-- Prueba rápida (Seed v4.0):
-- CALL sp_listar_oferta_estudiante(1, 2);
