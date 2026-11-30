USE bd_matricula_universitaria;

-- =============================================================================
-- VISTA 07: v_horarios_y_demanda_secciones
-- Issues: ISSUE-08 / ISSUE-10 (Horarios M07 + Vacantes M06 + Ranking Demanda CU-53)
-- Unifica la Grilla Horaria Semanal, ocupación de aulas, semáforo de vacantes
-- y ranking de sobredemanda incluyendo alumnos en lista de espera.
-- =============================================================================

CREATE OR REPLACE VIEW v_horarios_y_demanda_secciones AS
SELECT
    s.id_seccion,
    s.id_periodo,
    p.codigo_periodo,
    c.id_curso,
    c.codigo_curso,
    c.nombre AS curso,
    c.creditos,
    MIN(mc.ciclo) AS ciclo,
    s.codigo_seccion,
    s.turno,
    a.id_aula,
    a.codigo_aula,
    a.nombre AS aula,
    a.tipo AS tipo_aula,
    a.aforo_maximo,
    f.codigo_facultad,
    s.id_docente,
    CONCAT(ud.apellidos, ', ', ud.nombres) AS docente,
    COALESCE(
        GROUP_CONCAT(
            DISTINCT CONCAT(h.dia_semana, ' ', TIME_FORMAT(h.hora_inicio, '%H:%i'), '-', TIME_FORMAT(h.hora_fin, '%H:%i'))
            ORDER BY FIELD(h.dia_semana, 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'), h.hora_inicio
            SEPARATOR ' | '
        ),
        'Sin horario'
    ) AS horario_semanal,
    s.vacantes_total,
    s.vacantes_extra,
    (s.vacantes_total + s.vacantes_extra) AS capacidad_total,
    s.vacantes_ocupadas,
    GREATEST(
        (CAST(s.vacantes_total AS SIGNED) + CAST(s.vacantes_extra AS SIGNED)) - CAST(s.vacantes_ocupadas AS SIGNED),
        0
    ) AS vacantes_disponibles,
    COUNT(DISTINCT le.id_espera) AS en_lista_espera,
    ROUND((s.vacantes_ocupadas / NULLIF(s.vacantes_total + s.vacantes_extra, 0)) * 100, 2) AS porcentaje_ocupacion,
    ROUND(((s.vacantes_ocupadas + COUNT(DISTINCT le.id_espera)) / NULLIF(s.vacantes_total + s.vacantes_extra, 0)) * 100, 2) AS porcentaje_demanda_total,
    CASE
        WHEN ((CAST(s.vacantes_total AS SIGNED) + CAST(s.vacantes_extra AS SIGNED)) - CAST(s.vacantes_ocupadas AS SIGNED)) <= 0 THEN 'LLENA'
        WHEN (s.vacantes_ocupadas / NULLIF(s.vacantes_total + s.vacantes_extra, 0)) >= 0.80 THEN 'CRITICO'
        ELSE 'DISPONIBLE'
    END AS semaforo_vacantes
FROM secciones s
INNER JOIN periodos_academicos p  ON p.id_periodo = s.id_periodo
INNER JOIN cursos c               ON c.id_curso = s.id_curso
INNER JOIN aulas a                ON a.id_aula = s.id_aula
INNER JOIN facultades f           ON f.id_facultad = a.id_facultad
INNER JOIN usuarios ud            ON ud.id_usuario = s.id_docente
LEFT JOIN malla_curricular mc     ON mc.id_curso = c.id_curso
LEFT JOIN horarios_seccion h      ON h.id_seccion = s.id_seccion
LEFT JOIN lista_espera_seccion le ON le.id_seccion = s.id_seccion AND le.estado = 'EN_ESPERA'
GROUP BY
    s.id_seccion,
    s.id_periodo,
    p.codigo_periodo,
    c.id_curso,
    c.codigo_curso,
    c.nombre,
    c.creditos,
    s.codigo_seccion,
    s.turno,
    a.id_aula,
    a.codigo_aula,
    a.nombre,
    a.tipo,
    a.aforo_maximo,
    f.codigo_facultad,
    s.id_docente,
    ud.apellidos,
    ud.nombres,
    s.vacantes_total,
    s.vacantes_extra,
    s.vacantes_ocupadas;

-- Prueba rápida (Seed v4.0):
-- SELECT codigo_curso, codigo_seccion, horario_semanal, vacantes_ocupadas, capacidad_total, semaforo_vacantes
-- FROM v_horarios_y_demanda_secciones WHERE id_periodo = 2 ORDER BY porcentaje_demanda_total DESC;
