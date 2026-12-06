USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 13: sp_guardar_seccion_horario
-- Issues: ISSUE-07 / ISSUE-08 (M07: Horarios, Vacantes y Aulas) — CU-33, CU-43
-- Unifica Programación de Horarios + Gestión de Vacantes Extra según p_accion:
--   * 'GUARDAR_SECCION'  : crea o edita sección validando aforo del aula.
--   * 'AGREGAR_HORARIO'  : agrega bloque en `horarios_seccion` validando cruces
--                          de aula y docente con `fn_detectar_cruce_aula_docente`.
--   * 'ELIMINAR_HORARIO' : elimina un bloque horario por `p_id_horario`.
--   * 'AMPLIAR_VACANTES' : suma `p_vacantes_extra` y promueve lista de espera.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_guardar_seccion_horario$$
CREATE PROCEDURE sp_guardar_seccion_horario(
    IN  p_accion         VARCHAR(20),
    IN  p_id_seccion     INT UNSIGNED,
    IN  p_id_periodo     SMALLINT UNSIGNED,
    IN  p_id_curso       SMALLINT UNSIGNED,
    IN  p_id_aula        SMALLINT UNSIGNED,
    IN  p_id_docente     INT UNSIGNED,
    IN  p_codigo_seccion VARCHAR(5),
    IN  p_turno          VARCHAR(10),
    IN  p_vacantes_total SMALLINT UNSIGNED,
    IN  p_vacantes_extra SMALLINT UNSIGNED,
    IN  p_id_horario     INT UNSIGNED,
    IN  p_dia_semana     VARCHAR(15),
    IN  p_hora_inicio    TIME,
    IN  p_hora_fin       TIME,
    IN  p_id_admin       INT UNSIGNED,
    OUT p_id_resultado   INT UNSIGNED,
    OUT p_codigo_resp    VARCHAR(25),
    OUT p_mensaje        VARCHAR(255)
)
proc_sec_hor: BEGIN
    DECLARE v_act       VARCHAR(20);
    DECLARE v_turno     VARCHAR(10);
    DECLARE v_dia       VARCHAR(15);
    DECLARE v_aforo     SMALLINT UNSIGNED DEFAULT NULL;
    DECLARE v_vac_ocup  SMALLINT UNSIGNED DEFAULT 0;
    DECLARE v_vac_tot   SMALLINT UNSIGNED DEFAULT 0;
    DECLARE v_vac_ext   SMALLINT UNSIGNED DEFAULT 0;
    DECLARE v_per_sec   SMALLINT UNSIGNED;
    DECLARE v_aula_sec  SMALLINT UNSIGNED;
    DECLARE v_doc_sec   INT UNSIGNED;
    DECLARE v_sec_orig  INT UNSIGNED DEFAULT NULL;
    DECLARE v_sec_dest  INT UNSIGNED DEFAULT NULL;
    DECLARE v_cruce     TINYINT(1) DEFAULT 0;
    DECLARE v_errno     INT;
    DECLARE v_msg       TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_id_resultado = NULL;
        SET p_codigo_resp  = 'ERROR_SQL';
        SET p_mensaje      = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_id_resultado = NULL;
    SET v_act = UPPER(TRIM(COALESCE(p_accion, '')));

    IF v_act NOT IN ('GUARDAR_SECCION', 'AGREGAR_HORARIO', 'EDITAR_HORARIO', 'ELIMINAR_HORARIO', 'AMPLIAR_VACANTES') THEN
        SET p_codigo_resp = 'ACCION_INVALIDA';
        SET p_mensaje     = 'p_accion debe ser GUARDAR_SECCION, AGREGAR_HORARIO, EDITAR_HORARIO, ELIMINAR_HORARIO o AMPLIAR_VACANTES.';
        LEAVE proc_sec_hor;
    END IF;

    START TRANSACTION;

    IF v_act = 'GUARDAR_SECCION' THEN
        SET v_turno = UPPER(TRIM(COALESCE(p_turno, 'MANANA')));
        IF v_turno NOT IN ('MANANA', 'TARDE', 'NOCHE') THEN
            ROLLBACK;
            SET p_codigo_resp = 'TURNO_INVALIDO';
            SET p_mensaje     = 'El turno debe ser MANANA, TARDE o NOCHE.';
            LEAVE proc_sec_hor;
        END IF;

        IF COALESCE(p_id_seccion, 0) = 0 THEN
            IF COALESCE(p_id_periodo, 0) = 0
               OR COALESCE(p_id_curso, 0) = 0
               OR COALESCE(p_id_aula, 0) = 0
               OR COALESCE(p_id_docente, 0) = 0
               OR CHAR_LENGTH(TRIM(COALESCE(p_codigo_seccion, ''))) = 0
               OR COALESCE(p_vacantes_total, 0) = 0 THEN
                ROLLBACK;
                SET p_codigo_resp = 'DATOS_INCOMPLETOS';
                SET p_mensaje     = 'Periodo, curso, aula, docente, código de sección y vacantes son obligatorios.';
                LEAVE proc_sec_hor;
            END IF;

            SELECT aforo_maximo INTO v_aforo
            FROM aulas WHERE id_aula = p_id_aula AND estado = 'DISPONIBLE';

            IF v_aforo IS NULL THEN
                ROLLBACK;
                SET p_codigo_resp = 'AULA_NO_DISPONIBLE';
                SET p_mensaje     = 'El aula indicada no existe o no está disponible.';
                LEAVE proc_sec_hor;
            END IF;

            IF p_vacantes_total > v_aforo THEN
                ROLLBACK;
                SET p_codigo_resp = 'EXCEDE_AFORO';
                SET p_mensaje     = CONCAT('Las vacantes (', p_vacantes_total, ') superan el aforo máximo del aula (', v_aforo, ').');
                LEAVE proc_sec_hor;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM usuarios u
                INNER JOIN roles r ON r.id_rol = u.id_rol
                WHERE u.id_usuario = p_id_docente AND r.nombre_rol = 'DOCENTE' AND u.estado = 'ACTIVO'
            ) THEN
                ROLLBACK;
                SET p_codigo_resp = 'DOCENTE_NO_VALIDO';
                SET p_mensaje     = 'El docente indicado no existe, no tiene rol DOCENTE o está inactivo.';
                LEAVE proc_sec_hor;
            END IF;

            INSERT INTO secciones (
                id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno,
                vacantes_total, vacantes_ocupadas, vacantes_extra
            ) VALUES (
                p_id_periodo, p_id_curso, p_id_aula, p_id_docente,
                UPPER(TRIM(p_codigo_seccion)), v_turno,
                p_vacantes_total, 0, COALESCE(p_vacantes_extra, 0)
            );
            SET p_id_resultado = LAST_INSERT_ID();
        ELSE
            SELECT id_periodo, id_aula, id_docente, vacantes_total, vacantes_ocupadas, vacantes_extra
            INTO   v_per_sec, v_aula_sec, v_doc_sec, v_vac_tot, v_vac_ocup, v_vac_ext
            FROM   secciones
            WHERE  id_seccion = p_id_seccion
            FOR UPDATE;

            IF v_aula_sec IS NULL THEN
                ROLLBACK;
                SET p_codigo_resp = 'SECCION_NO_EXISTE';
                SET p_mensaje     = 'La sección indicada no existe.';
                LEAVE proc_sec_hor;
            END IF;

            SET v_aula_sec = COALESCE(NULLIF(p_id_aula, 0), v_aula_sec);
            SET v_doc_sec  = COALESCE(NULLIF(p_id_docente, 0), v_doc_sec);
            SET v_vac_tot  = COALESCE(p_vacantes_total, v_vac_tot);
            SET v_vac_ext  = COALESCE(p_vacantes_extra, v_vac_ext);

            SELECT aforo_maximo INTO v_aforo
            FROM aulas WHERE id_aula = v_aula_sec AND estado = 'DISPONIBLE';
            IF v_aforo IS NULL THEN
                ROLLBACK;
                SET p_codigo_resp = 'AULA_NO_DISPONIBLE';
                SET p_mensaje     = 'El aula indicada no existe o no está disponible.';
                LEAVE proc_sec_hor;
            END IF;

            IF v_vac_tot > v_aforo THEN
                ROLLBACK;
                SET p_codigo_resp = 'EXCEDE_AFORO';
                SET p_mensaje     = CONCAT('Las vacantes (', v_vac_tot, ') superan el aforo del aula (', v_aforo, ').');
                LEAVE proc_sec_hor;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM usuarios u
                INNER JOIN roles r ON r.id_rol = u.id_rol
                WHERE u.id_usuario = v_doc_sec AND r.nombre_rol = 'DOCENTE' AND u.estado = 'ACTIVO'
            ) THEN
                ROLLBACK;
                SET p_codigo_resp = 'DOCENTE_NO_VALIDO';
                SET p_mensaje     = 'El docente indicado no existe, no tiene rol DOCENTE o está inactivo.';
                LEAVE proc_sec_hor;
            END IF;

            IF (CAST(v_vac_tot AS SIGNED) + CAST(v_vac_ext AS SIGNED)) < CAST(v_vac_ocup AS SIGNED) THEN
                ROLLBACK;
                SET p_codigo_resp = 'VACANTES_MENOR_OCUPADAS';
                SET p_mensaje     = 'No puede reducir vacantes por debajo de los alumnos ya inscritos.';
                LEAVE proc_sec_hor;
            END IF;

            IF EXISTS (
                SELECT 1
                FROM horarios_seccion h1
                INNER JOIN horarios_seccion h2 ON h2.dia_semana = h1.dia_semana
                INNER JOIN secciones s2 ON s2.id_seccion = h2.id_seccion
                WHERE h1.id_seccion = p_id_seccion
                  AND s2.id_periodo = v_per_sec
                  AND s2.id_seccion <> p_id_seccion
                  AND s2.id_aula = v_aula_sec
                  AND h1.hora_inicio < h2.hora_fin
                  AND h1.hora_fin > h2.hora_inicio
            ) THEN
                ROLLBACK;
                SET p_codigo_resp = 'CRUCE_AULA';
                SET p_mensaje     = 'El nuevo aula presenta cruce horario con otra sección en uno de los bloques existentes.';
                LEAVE proc_sec_hor;
            END IF;

            IF EXISTS (
                SELECT 1
                FROM horarios_seccion h1
                INNER JOIN horarios_seccion h2 ON h2.dia_semana = h1.dia_semana
                INNER JOIN secciones s2 ON s2.id_seccion = h2.id_seccion
                WHERE h1.id_seccion = p_id_seccion
                  AND s2.id_periodo = v_per_sec
                  AND s2.id_seccion <> p_id_seccion
                  AND s2.id_docente = v_doc_sec
                  AND h1.hora_inicio < h2.hora_fin
                  AND h1.hora_fin > h2.hora_inicio
            ) THEN
                ROLLBACK;
                SET p_codigo_resp = 'CRUCE_DOCENTE';
                SET p_mensaje     = 'El nuevo docente presenta cruce horario con otra sección en uno de los bloques existentes.';
                LEAVE proc_sec_hor;
            END IF;

            UPDATE secciones
            SET id_aula        = v_aula_sec,
                id_docente     = v_doc_sec,
                codigo_seccion = COALESCE(NULLIF(UPPER(TRIM(p_codigo_seccion)), ''), codigo_seccion),
                turno          = COALESCE(NULLIF(UPPER(TRIM(p_turno)), ''), turno),
                vacantes_total = v_vac_tot,
                vacantes_extra = v_vac_ext
            WHERE id_seccion = p_id_seccion;
            SET p_id_resultado = p_id_seccion;
        END IF;

    ELSEIF v_act = 'AGREGAR_HORARIO' THEN
        SET v_dia = UPPER(TRIM(COALESCE(p_dia_semana, '')));
        IF v_dia NOT IN ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO') THEN
            ROLLBACK;
            SET p_codigo_resp = 'DIA_INVALIDO';
            SET p_mensaje     = 'El día debe estar entre LUNES y SABADO.';
            LEAVE proc_sec_hor;
        END IF;

        IF p_hora_inicio IS NULL OR p_hora_fin IS NULL OR p_hora_fin <= p_hora_inicio THEN
            ROLLBACK;
            SET p_codigo_resp = 'HORARIO_INVALIDO';
            SET p_mensaje     = 'La hora de fin debe ser posterior a la hora de inicio.';
            LEAVE proc_sec_hor;
        END IF;

        SELECT id_periodo, id_aula, id_docente
        INTO   v_per_sec, v_aula_sec, v_doc_sec
        FROM   secciones
        WHERE  id_seccion = p_id_seccion
        FOR UPDATE;

        IF v_per_sec IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'SECCION_NO_EXISTE';
            SET p_mensaje     = 'La sección indicada no existe.';
            LEAVE proc_sec_hor;
        END IF;

        SET v_cruce = fn_detectar_cruce_aula_docente(
            v_per_sec, v_aula_sec, v_doc_sec, v_dia, p_hora_inicio, p_hora_fin, p_id_seccion
        );

        IF v_cruce = 1 THEN
            ROLLBACK;
            SET p_codigo_resp = 'CRUCE_AULA';
            SET p_mensaje     = CONCAT('El aula ya está ocupada el ', v_dia, ' en ese horario.');
            LEAVE proc_sec_hor;
        ELSEIF v_cruce = 2 THEN
            ROLLBACK;
            SET p_codigo_resp = 'CRUCE_DOCENTE';
            SET p_mensaje     = CONCAT('El docente ya dicta otra sección el ', v_dia, ' en ese horario.');
            LEAVE proc_sec_hor;
        END IF;

        INSERT INTO horarios_seccion (id_seccion, dia_semana, hora_inicio, hora_fin)
        VALUES (p_id_seccion, v_dia, p_hora_inicio, p_hora_fin);
        SET p_id_resultado = LAST_INSERT_ID();

    ELSEIF v_act = 'EDITAR_HORARIO' THEN
        IF COALESCE(p_id_horario, 0) = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'DATOS_INCOMPLETOS';
            SET p_mensaje     = 'Debe indicar el bloque horario a editar.';
            LEAVE proc_sec_hor;
        END IF;

        SET v_dia = UPPER(TRIM(COALESCE(p_dia_semana, '')));
        IF v_dia NOT IN ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO') THEN
            ROLLBACK;
            SET p_codigo_resp = 'DIA_INVALIDO';
            SET p_mensaje     = 'El día debe estar entre LUNES y SABADO.';
            LEAVE proc_sec_hor;
        END IF;

        IF p_hora_inicio IS NULL OR p_hora_fin IS NULL OR p_hora_fin <= p_hora_inicio THEN
            ROLLBACK;
            SET p_codigo_resp = 'HORARIO_INVALIDO';
            SET p_mensaje     = 'La hora de fin debe ser posterior a la hora de inicio.';
            LEAVE proc_sec_hor;
        END IF;

        SELECT id_seccion INTO v_sec_orig
        FROM horarios_seccion
        WHERE id_horario = p_id_horario
        FOR UPDATE;

        IF v_sec_orig IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'HORARIO_NO_EXISTE';
            SET p_mensaje     = 'No se encontró el bloque horario indicado.';
            LEAVE proc_sec_hor;
        END IF;

        SET v_sec_dest = COALESCE(NULLIF(p_id_seccion, 0), v_sec_orig);

        SELECT id_periodo, id_aula, id_docente
        INTO   v_per_sec, v_aula_sec, v_doc_sec
        FROM   secciones
        WHERE  id_seccion = v_sec_dest
        FOR UPDATE;

        IF v_per_sec IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'SECCION_NO_EXISTE';
            SET p_mensaje     = 'La sección indicada no existe.';
            LEAVE proc_sec_hor;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM horarios_seccion h2
            INNER JOIN secciones s2 ON s2.id_seccion = h2.id_seccion
            WHERE s2.id_periodo = v_per_sec
              AND h2.id_horario <> p_id_horario
              AND h2.dia_semana = v_dia
              AND h2.hora_inicio < p_hora_fin
              AND h2.hora_fin > p_hora_inicio
              AND s2.id_aula = v_aula_sec
        ) THEN
            ROLLBACK;
            SET p_codigo_resp = 'CRUCE_AULA';
            SET p_mensaje     = CONCAT('El aula ya está ocupada el ', v_dia, ' en ese horario.');
            LEAVE proc_sec_hor;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM horarios_seccion h2
            INNER JOIN secciones s2 ON s2.id_seccion = h2.id_seccion
            WHERE s2.id_periodo = v_per_sec
              AND h2.id_horario <> p_id_horario
              AND h2.dia_semana = v_dia
              AND h2.hora_inicio < p_hora_fin
              AND h2.hora_fin > p_hora_inicio
              AND s2.id_docente = v_doc_sec
        ) THEN
            ROLLBACK;
            SET p_codigo_resp = 'CRUCE_DOCENTE';
            SET p_mensaje     = CONCAT('El docente ya dicta otra sección el ', v_dia, ' en ese horario.');
            LEAVE proc_sec_hor;
        END IF;

        UPDATE horarios_seccion
        SET id_seccion  = v_sec_dest,
            dia_semana  = v_dia,
            hora_inicio = p_hora_inicio,
            hora_fin    = p_hora_fin
        WHERE id_horario = p_id_horario;
        SET p_id_resultado = p_id_horario;

    ELSEIF v_act = 'ELIMINAR_HORARIO' THEN
        DELETE FROM horarios_seccion WHERE id_horario = p_id_horario;
        IF ROW_COUNT() = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'HORARIO_NO_EXISTE';
            SET p_mensaje     = 'No se encontró el bloque horario indicado.';
            LEAVE proc_sec_hor;
        END IF;
        SET p_id_resultado = p_id_horario;

    ELSE -- AMPLIAR_VACANTES
        IF COALESCE(p_vacantes_extra, 0) = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'DATOS_INCOMPLETOS';
            SET p_mensaje     = 'Indique la cantidad de vacantes extra a incrementar (> 0).';
            LEAVE proc_sec_hor;
        END IF;

        SELECT id_periodo INTO v_per_sec
        FROM secciones WHERE id_seccion = p_id_seccion FOR UPDATE;

        IF v_per_sec IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'SECCION_NO_EXISTE';
            SET p_mensaje     = 'La sección indicada no existe.';
            LEAVE proc_sec_hor;
        END IF;

        UPDATE secciones
        SET vacantes_extra = vacantes_extra + p_vacantes_extra
        WHERE id_seccion = p_id_seccion;

        -- Al abrir nuevos cupos, promueve automáticamente a quienes esperan en Cola 2
        CALL sp_i_espera_promover(p_id_seccion);
        SET p_id_resultado = p_id_seccion;
    END IF;

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (
        p_id_admin, 'HORARIOS', v_act,
        IF(v_act IN ('AGREGAR_HORARIO', 'EDITAR_HORARIO', 'ELIMINAR_HORARIO'), 'horarios_seccion', 'secciones'),
        p_id_resultado,
        CONCAT('Acción: ', v_act, ' | Sección: ', COALESCE(p_id_seccion, p_id_resultado))
    );

    COMMIT;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = CONCAT('Operación ', v_act, ' ejecutada correctamente.');
END proc_sec_hor$$

DELIMITER ;

-- Prueba rápida (Seed v4.0 - debe detectar cruce de aula LAB-301 el LUNES 08:30-09:30):
-- CALL sp_guardar_seccion_horario('AGREGAR_HORARIO', 5, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'LUNES', '08:30:00', '09:30:00', 1, @id_r, @cod, @msg);
-- SELECT @id_r, @cod, @msg;
