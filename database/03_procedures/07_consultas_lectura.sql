USE bd_matricula_universitaria;

DELIMITER $$

-- =============================================================================
-- PARTE 10: PROCEDIMIENTOS DE CONSULTA (solo lectura)
-- =============================================================================

DROP PROCEDURE IF EXISTS sp_consultar_matricula$$
CREATE PROCEDURE sp_consultar_matricula(
    IN p_id_estudiante INT UNSIGNED,
    IN p_id_periodo    SMALLINT UNSIGNED
)
BEGIN
    SELECT 
        m.id_matricula, m.nro_constancia, m.estado AS estado_matricula,
        m.total_creditos, m.creditos_adicionales, m.tipo_matricula, m.fecha_matricula,
        p.codigo_periodo,
        CONCAT(u.apellidos, ', ', u.nombres) AS estudiante,
        e.codigo_universitario, e.estado_academico, e.promedio_semestre_anterior
    FROM matriculas m
    JOIN periodos_academicos p ON p.id_periodo = m.id_periodo
    JOIN estudiantes e ON e.id_estudiante = m.id_estudiante
    JOIN usuarios u ON u.id_usuario = e.id_usuario
    WHERE m.id_estudiante = p_id_estudiante
      AND m.id_periodo = p_id_periodo;

    SELECT 
        dm.id_detalle, s.id_seccion, c.codigo_curso, c.nombre AS nombre_curso, c.creditos,
        s.codigo_seccion, s.turno, a.codigo_aula,
        dm.estado AS estado_curso, dm.origen, dm.nota_final
    FROM matriculas m
    JOIN detalle_matricula dm ON dm.id_matricula = m.id_matricula
    JOIN secciones s ON s.id_seccion = dm.id_seccion
    JOIN cursos c ON c.id_curso = s.id_curso
    JOIN aulas a ON a.id_aula = s.id_aula
    WHERE m.id_estudiante = p_id_estudiante
      AND m.id_periodo = p_id_periodo
    ORDER BY c.codigo_curso;
END$$

DELIMITER ;
