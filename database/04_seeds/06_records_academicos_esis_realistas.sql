USE bd_matricula_universitaria;

-- =============================================================================
-- SEED 06: Récords Académicos Realistas por Ciclo y Perfil (ESIS 2023 y 2026)
-- =============================================================================
-- Reemplaza la semilla uniforme (CONVALIDADO + 14.00 para todos) por un historial
-- académico variado y consistente en id_periodo = 1 (2026-I, CERRADO) para los
-- estudiantes activos de ESIS (id_plan IN (3, 4), estado_academico <> 'EGRESADO',
-- id_estudiante > 10), respetando a los estudiantes demo (id_estudiante <= 10)
-- y a los egresados.
--
-- Perfiles generados (MOD(id_estudiante, 20)):
--   * Perfil A (~30%): Invicto con mérito (promedio anterior 14.50..17.50 >= 14)
--     -> Obtiene bono de +4 créditos sobre los créditos base de su ciclo.
--   * Perfil B (~35%): Regular sin bono (promedio anterior 11.50..13.50 < 14,
--     o NULL en un subgrupo de ingresantes ESIS-2026 con ciclo 1 convalidado)
--     -> Tiene exactamente los créditos planificados de su ciclo (23/22/21/20/24).
--   * Perfil C (~25%): Con 1-2 cursos jalados (8.50..9.00) de ciclos previos
--     (incluyendo cursos ofrecidos en 2026-II para mostrar "Jalado · 2da vez"
--     y bloqueo por prerrequisitos; algunos < 10.50 en estado OBSERVADO).
--   * Perfil D (~10%): Irregular con 1 curso par previo dejado sin llevar
--     ("Pendiente · Ciclo X") y promedio >= 14.00 (+4 créditos).
-- =============================================================================

SET @app_id_admin = 1;

-- -----------------------------------------------------------------------------
-- 1. Asegurar secciones históricas ('H') en id_periodo = 1 (2026-I)
--    para ESIS-2023 (ciclos 1..9) y ESIS-2026 (ciclos 1..5).
-- -----------------------------------------------------------------------------
SET @v_doc_hist = (
    SELECT COALESCE(
        (SELECT s.id_docente FROM secciones s WHERE s.id_periodo = 1 AND s.codigo_seccion = 'H' LIMIT 1),
        (SELECT u.id_usuario FROM usuarios u WHERE u.id_rol = 2 ORDER BY u.id_usuario LIMIT 1)
    )
);
SET @v_aula_hist = (
    SELECT COALESCE(
        (SELECT s.id_aula FROM secciones s WHERE s.id_periodo = 1 AND s.codigo_seccion = 'H' LIMIT 1),
        (SELECT MIN(a.id_aula) FROM aulas a)
    )
);

INSERT IGNORE INTO secciones (
    id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
    vacantes_total, vacantes_ocupadas, vacantes_extra
)
SELECT DISTINCT
    1,
    mc.id_curso,
    @v_aula_hist,
    @v_doc_hist,
    'H',
    'MANANA',
    500,
    0,
    0
FROM malla_curricular mc
WHERE (mc.id_plan = 3 AND mc.ciclo <= 9)
   OR (mc.id_plan = 4 AND mc.ciclo <= 5);

-- -----------------------------------------------------------------------------
-- 2. Tabla temporal de trabajo para estudiantes activos ESIS (id_estudiante > 10)
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_esis_activos;
CREATE TEMPORARY TABLE tmp_esis_activos (
    id_estudiante     INT UNSIGNED NOT NULL PRIMARY KEY,
    id_plan           SMALLINT UNSIGNED NOT NULL,
    ciclo_actual      TINYINT UNSIGNED NOT NULL,
    ciclo_objetivo    TINYINT UNSIGNED NOT NULL,
    perfil            CHAR(1) NOT NULL,
    mod20             TINYINT UNSIGNED NOT NULL,
    id_matricula_hist INT UNSIGNED NULL,
    curso_jalado_1    SMALLINT UNSIGNED NULL,
    curso_jalado_2    SMALLINT UNSIGNED NULL,
    curso_pendiente   SMALLINT UNSIGNED NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO tmp_esis_activos (
    id_estudiante, id_plan, ciclo_actual, ciclo_objetivo, perfil, mod20,
    curso_jalado_1, curso_jalado_2, curso_pendiente
)
SELECT
    e.id_estudiante,
    e.id_plan,
    e.ciclo_actual,
    IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) AS ciclo_objetivo,
    CASE
        WHEN MOD(e.id_estudiante, 20) IN (0, 3, 6, 9, 12, 15) THEN 'A'
        WHEN MOD(e.id_estudiante, 20) IN (1, 4, 7, 10, 13, 16, 18) THEN 'B'
        WHEN MOD(e.id_estudiante, 20) IN (2, 5, 8, 11, 14) THEN 'C'
        ELSE 'D'
    END AS perfil,
    MOD(e.id_estudiante, 20) AS mod20,
    -- Curso jalado principal (ofrecido en 2026-II para ciclos pares >= 4, o de ciclo 1 para c2)
    CASE
        WHEN MOD(e.id_estudiante, 20) NOT IN (2, 5, 8, 11, 14) THEN NULL
        WHEN e.id_plan = 4 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 2
            THEN IF(MOD(e.id_estudiante, 2) = 0, 86, 91) -- 86: Matemática Básica | 91: Fundamentos de Programación
        WHEN e.id_plan = 4 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 6
            THEN 107 -- 107: Sistemas Digitales (c4)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 2
            THEN IF(MOD(e.id_estudiante, 2) = 0, 18, 21) -- 18: Matemática | 21: Fundamentos de Programación
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 4
            THEN IF(MOD(e.id_estudiante, 2) = 0, 28, 31) -- 28: Matemática I | 31: Programación Avanzada
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 6
            THEN IF(MOD(e.id_estudiante, 2) = 0, 42, 39) -- 42: Matemática III | 39: Sistemas Digitales
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 8
            THEN IF(MOD(e.id_estudiante, 2) = 0, 52, 51) -- 52: Base de Datos II | 51: Sistemas Operativos
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 10
            THEN IF(MOD(e.id_estudiante, 2) = 0, 65, 63) -- 65: Seguridad Informática | 63: Simulación de Sistemas
        ELSE NULL
    END AS curso_jalado_1,
    -- Segundo curso jalado (para ~1 de cada 5 en Perfil C)
    CASE
        WHEN MOD(e.id_estudiante, 20) <> 14 THEN NULL
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 4 THEN 29 -- Física I (c2)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 6 THEN 41 -- Contabilidad (c4)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 8 THEN 50 -- Redes I (c6)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 10 THEN 62 -- Taller de Emprendimiento (c8)
        ELSE NULL
    END AS curso_jalado_2,
    -- Curso par dejado sin llevar (Perfil D en ciclos >= 4, ESIS-2023)
    CASE
        WHEN MOD(e.id_estudiante, 20) NOT IN (17, 19) THEN NULL
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 4 THEN 29  -- Física I (c2)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 6 THEN 41  -- Contabilidad (c4)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 8 THEN 54  -- Legislación Industrial (c6)
        WHEN e.id_plan = 3 AND IF((e.ciclo_actual % 2) = 0, e.ciclo_actual, LEAST(e.ciclo_actual + 1, 10)) = 10 THEN 62 -- Taller de Emprendimiento (c8)
        ELSE NULL
    END AS curso_pendiente
FROM estudiantes e
WHERE e.id_plan IN (3, 4)
  AND e.estado_academico <> 'EGRESADO'
  AND e.id_estudiante > 10;

-- -----------------------------------------------------------------------------
-- 3. Asegurar cabecera de matrícula histórica (id_periodo = 1) y limpiar detalle
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO matriculas (
    id_estudiante, id_periodo, tipo_matricula, estado,
    total_creditos, creditos_adicionales, fecha_matricula, nro_constancia
)
SELECT
    t.id_estudiante,
    1,
    'REGULAR',
    'CONFIRMADA',
    0,
    0,
    '2026-04-01 09:00:00',
    CONCAT('HIST-2026-I-', LPAD(t.id_estudiante, 5, '0'))
FROM tmp_esis_activos t;

UPDATE tmp_esis_activos t
INNER JOIN matriculas m
    ON m.id_estudiante = t.id_estudiante
   AND m.id_periodo = 1
SET t.id_matricula_hist = m.id_matricula;

DELETE dm
FROM detalle_matricula dm
INNER JOIN tmp_esis_activos t ON t.id_matricula_hist = dm.id_matricula;

-- -----------------------------------------------------------------------------
-- 4. Insertar detalle de cursos previos (mc.ciclo < t.ciclo_objetivo)
--    Reglas:
--      * Todos los OBLIGATORIO + el primer ELECTIVO de cada ciclo previo (8 y 9).
--      * Omite curso_pendiente (Perfil D).
--      * Para Perfil C, también omite cursos posteriores cuyo prerrequisito
--        haya sido marcado como curso_jalado_1 para mantener coherencia total.
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_sec_hist_map;
CREATE TEMPORARY TABLE tmp_sec_hist_map (
    id_curso   SMALLINT UNSIGNED NOT NULL PRIMARY KEY,
    id_seccion INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

INSERT INTO tmp_sec_hist_map (id_curso, id_seccion)
SELECT s.id_curso, MIN(s.id_seccion)
FROM secciones s
WHERE s.id_periodo = 1
  AND s.codigo_seccion = 'H'
GROUP BY s.id_curso;

INSERT INTO detalle_matricula (
    id_matricula, id_seccion, estado, nota_final, nota_teoria, nota_practica, origen
)
SELECT
    t.id_matricula_hist,
    shm.id_seccion,
    CASE
        -- Subgrupo de ingresantes ESIS-2026 sin promedio previo (ciclo 1 convalidado)
        WHEN t.perfil = 'B' AND t.id_plan = 4 AND t.ciclo_actual = 1 AND t.mod20 IN (1, 10)
            THEN 'CONVALIDADO'
        ELSE 'INSCRITO'
    END AS estado,
    CASE
        WHEN t.perfil = 'B' AND t.id_plan = 4 AND t.ciclo_actual = 1 AND t.mod20 IN (1, 10)
            THEN NULL
        -- Cursos jalados explícitos
        WHEN c.id_curso = t.curso_jalado_1
            THEN 8.50
        WHEN c.id_curso = t.curso_jalado_2
            THEN 9.00
        -- Perfil A: Invicto con mérito (14.50 .. 17.50)
        WHEN t.perfil = 'A'
            THEN 14.50 + MOD(t.id_estudiante * 3 + c.id_curso * 7, 7) * 0.50
        -- Perfil D: Buen promedio (14.50 .. 17.00) aunque dejó 1 curso pendiente
        WHEN t.perfil = 'D'
            THEN 14.50 + MOD(t.id_estudiante * 3 + c.id_curso * 5, 6) * 0.50
        -- Perfil B: Regular sin bono (11.50 .. 13.50 -> promedio < 14.00)
        WHEN t.perfil = 'B'
            THEN 11.50 + MOD(t.id_estudiante * 5 + c.id_curso * 3, 5) * 0.50
        -- Perfil C (MOD = 14): notas bajas (9.50 .. 11.50) para generar casos OBSERVADO
        WHEN t.perfil = 'C' AND t.mod20 = 14 AND mc.ciclo = t.ciclo_objetivo - 1
            THEN 9.50 + MOD(t.id_estudiante + c.id_curso * 3, 4) * 0.50
        -- Perfil C (resto): notas regulares bajas (11.00 .. 13.00) en cursos aprobados
        ELSE 11.00 + MOD(t.id_estudiante * 7 + c.id_curso * 3, 5) * 0.50
    END AS nota_final,
    NULL,
    NULL,
    'PRIMERA_VEZ'
FROM tmp_esis_activos t
INNER JOIN malla_curricular mc
    ON mc.id_plan = t.id_plan
   AND mc.ciclo   < t.ciclo_objetivo
INNER JOIN cursos c
    ON c.id_curso = mc.id_curso
INNER JOIN tmp_sec_hist_map shm
    ON shm.id_curso = c.id_curso
WHERE (
        c.tipo = 'OBLIGATORIO'
        OR c.id_curso = (
            SELECT MIN(mc2.id_curso)
            FROM malla_curricular mc2
            INNER JOIN cursos c2 ON c2.id_curso = mc2.id_curso
            WHERE mc2.id_plan = t.id_plan
              AND mc2.ciclo   = mc.ciclo
              AND c2.tipo     = 'ELECTIVO'
        )
    )
  -- Omitir el curso dejado pendiente en Perfil D
  AND (t.curso_pendiente IS NULL OR c.id_curso <> t.curso_pendiente)
  -- En Perfil C, no marcar como aprobado un curso posterior cuyo prerrequisito fue jalado
  AND NOT EXISTS (
      SELECT 1
      FROM prerrequisitos p
      WHERE p.id_curso = c.id_curso
        AND p.id_curso_req IN (t.curso_jalado_1, t.curso_jalado_2)
  );

-- -----------------------------------------------------------------------------
-- 5. Recalcular métricas reales en matriculas (2026-I) y estudiantes
-- -----------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_esis_metricas;
CREATE TEMPORARY TABLE tmp_esis_metricas (
    id_estudiante              INT UNSIGNED NOT NULL PRIMARY KEY,
    total_creditos_hist        TINYINT UNSIGNED NOT NULL,
    creditos_aprobados_calc    SMALLINT UNSIGNED NOT NULL,
    promedio_ponderado_calc    DECIMAL(4,2) NULL,
    promedio_sem_anterior_calc DECIMAL(4,2) NULL
) ENGINE=InnoDB;

INSERT INTO tmp_esis_metricas (
    id_estudiante,
    total_creditos_hist,
    creditos_aprobados_calc,
    promedio_ponderado_calc,
    promedio_sem_anterior_calc
)
SELECT
    t.id_estudiante,
    LEAST(COALESCE(SUM(c.creditos), 0), 255) AS total_creditos_hist,
    COALESCE(SUM(
        CASE
            WHEN dm.estado = 'CONVALIDADO' OR (dm.estado = 'INSCRITO' AND dm.nota_final >= 10.50)
                THEN c.creditos
            ELSE 0
        END
    ), 0) AS creditos_aprobados_calc,
    ROUND(
        SUM(CASE WHEN dm.nota_final IS NOT NULL THEN dm.nota_final * c.creditos ELSE 0 END)
        / NULLIF(SUM(CASE WHEN dm.nota_final IS NOT NULL THEN c.creditos ELSE 0 END), 0),
        2
    ) AS promedio_ponderado_calc,
    ROUND(
        SUM(CASE WHEN mc.ciclo = (t.ciclo_objetivo - 1) AND dm.nota_final IS NOT NULL THEN dm.nota_final * c.creditos ELSE 0 END)
        / NULLIF(SUM(CASE WHEN mc.ciclo = (t.ciclo_objetivo - 1) AND dm.nota_final IS NOT NULL THEN c.creditos ELSE 0 END), 0),
        2
    ) AS promedio_sem_anterior_calc
FROM tmp_esis_activos t
INNER JOIN detalle_matricula dm ON dm.id_matricula = t.id_matricula_hist
INNER JOIN secciones s          ON s.id_seccion = dm.id_seccion
INNER JOIN cursos c             ON c.id_curso = s.id_curso
INNER JOIN malla_curricular mc  ON mc.id_plan = t.id_plan AND mc.id_curso = c.id_curso
GROUP BY t.id_estudiante;

UPDATE matriculas m
INNER JOIN tmp_esis_activos t   ON t.id_matricula_hist = m.id_matricula
INNER JOIN tmp_esis_metricas tm ON tm.id_estudiante = t.id_estudiante
SET m.total_creditos = tm.total_creditos_hist;

UPDATE estudiantes e
INNER JOIN tmp_esis_metricas tm ON tm.id_estudiante = e.id_estudiante
SET e.creditos_aprobados         = tm.creditos_aprobados_calc,
    e.promedio_ponderado         = tm.promedio_ponderado_calc,
    e.promedio_semestre_anterior = tm.promedio_sem_anterior_calc,
    e.estado_academico           = IF(
        tm.promedio_sem_anterior_calc IS NOT NULL AND tm.promedio_sem_anterior_calc < 10.50,
        'OBSERVADO',
        'REGULAR'
    );

DROP TEMPORARY TABLE IF EXISTS tmp_esis_metricas;
DROP TEMPORARY TABLE IF EXISTS tmp_sec_hist_map;
DROP TEMPORARY TABLE IF EXISTS tmp_esis_activos;

SET @app_id_admin = NULL;
