USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 08: sp_guardar_estudiante_ficha
-- Issue: ISSUE-03 (M03: Expediente de Estudiantes y Ficha Médica) — CU-08, CU-16
-- Unifica Alta y Edición de Estudiante + Ficha Médica:
--   * Si p_id_estudiante IS NULL/0: genera código con `fn_generar_codigo_univ`,
--     crea usuario (rol ESTUDIANTE=3), expediente en `estudiantes` y `ficha_medica`.
--   * Si p_id_estudiante > 0: actualiza cuenta, datos académicos y ficha médica.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_guardar_estudiante_ficha$$
CREATE PROCEDURE sp_guardar_estudiante_ficha(
    IN  p_id_estudiante   INT UNSIGNED,
    IN  p_email           VARCHAR(100),
    IN  p_password_hash   VARCHAR(255),
    IN  p_nombres         VARCHAR(100),
    IN  p_apellidos       VARCHAR(100),
    IN  p_dni             CHAR(8),
    IN  p_id_escuela      SMALLINT UNSIGNED,
    IN  p_id_plan         SMALLINT UNSIGNED,
    IN  p_anio_ingreso    YEAR,
    IN  p_modalidad       VARCHAR(80),
    IN  p_ciclo_actual    TINYINT UNSIGNED,
    IN  p_grupo_sanguineo VARCHAR(5),
    IN  p_peso_kg         DECIMAL(5,2),
    IN  p_talla_m         DECIMAL(3,2),
    IN  p_alergias                    TEXT,
    IN  p_antecedentes_medicos        TEXT,
    IN  p_contacto_emergencia_nombre  VARCHAR(100),
    IN  p_contacto_emergencia_telefono VARCHAR(20),
    IN  p_apto_medico                 TINYINT(1),
    IN  p_fecha_examen    DATE,
    IN  p_id_admin        INT UNSIGNED,
    OUT p_id_resultado    INT UNSIGNED,
    OUT p_codigo_univ     VARCHAR(15),
    OUT p_codigo_resp     VARCHAR(25),
    OUT p_mensaje         VARCHAR(255)
)
proc_est: BEGIN
    DECLARE v_id_usuario   INT UNSIGNED DEFAULT NULL;
    DECLARE v_esc_act      SMALLINT UNSIGNED;
    DECLARE v_plan_act     SMALLINT UNSIGNED;
    DECLARE v_esc_dest     SMALLINT UNSIGNED;
    DECLARE v_plan_dest    SMALLINT UNSIGNED;
    DECLARE v_anio         YEAR;
    DECLARE v_cod_univ     VARCHAR(15);
    DECLARE v_plan_ok      INT DEFAULT 0;
    DECLARE v_id_rol_est   TINYINT UNSIGNED DEFAULT 3;
    DECLARE v_errno        INT;
    DECLARE v_msg          TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_id_resultado = NULL;
        SET p_codigo_univ  = NULL;
        SET p_codigo_resp  = 'ERROR_SQL';
        SET p_mensaje      = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_id_resultado = NULL;
    SET p_codigo_univ  = NULL;

    SELECT COALESCE(MIN(id_rol), 3) INTO v_id_rol_est
    FROM roles WHERE nombre_rol = 'ESTUDIANTE';

    START TRANSACTION;

    IF COALESCE(p_id_estudiante, 0) = 0 THEN
        IF CHAR_LENGTH(TRIM(COALESCE(p_email, ''))) = 0
           OR CHAR_LENGTH(TRIM(COALESCE(p_password_hash, ''))) = 0
           OR CHAR_LENGTH(TRIM(COALESCE(p_nombres, ''))) = 0
           OR CHAR_LENGTH(TRIM(COALESCE(p_apellidos, ''))) = 0
           OR CHAR_LENGTH(TRIM(COALESCE(p_dni, ''))) <> 8
           OR COALESCE(p_id_escuela, 0) = 0
           OR COALESCE(p_id_plan, 0) = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'DATOS_INCOMPLETOS';
            SET p_mensaje     = 'Correo, clave, nombres, apellidos, DNI (8 dígitos), escuela y plan son obligatorios.';
            LEAVE proc_est;
        END IF;

        SELECT COUNT(*) INTO v_plan_ok
        FROM planes_estudio
        WHERE id_plan = p_id_plan AND id_escuela = p_id_escuela;

        IF v_plan_ok = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'PLAN_NO_VALIDO';
            SET p_mensaje     = 'El plan de estudios no pertenece a la escuela indicada.';
            LEAVE proc_est;
        END IF;

        IF EXISTS (SELECT 1 FROM usuarios WHERE email_institucional = TRIM(p_email)) THEN
            ROLLBACK;
            SET p_codigo_resp = 'EMAIL_DUPLICADO';
            SET p_mensaje     = 'El correo institucional ya está registrado.';
            LEAVE proc_est;
        END IF;

        IF EXISTS (SELECT 1 FROM usuarios WHERE dni = TRIM(p_dni)) THEN
            ROLLBACK;
            SET p_codigo_resp = 'DNI_DUPLICADO';
            SET p_mensaje     = 'El DNI ya pertenece a otro usuario.';
            LEAVE proc_est;
        END IF;

        SET v_anio     = COALESCE(p_anio_ingreso, YEAR(CURDATE()));
        SET v_cod_univ = fn_generar_codigo_univ(v_anio);

        INSERT INTO usuarios (
            codigo_usuario, email_institucional, password_hash,
            nombres, apellidos, dni, id_rol, estado
        ) VALUES (
            v_cod_univ, TRIM(p_email), p_password_hash,
            TRIM(p_nombres), TRIM(p_apellidos), TRIM(p_dni), v_id_rol_est, 'ACTIVO'
        );

        SET v_id_usuario = LAST_INSERT_ID();

        INSERT INTO estudiantes (
            id_usuario, id_escuela, id_plan, codigo_universitario,
            anio_ingreso, modalidad_ingreso, ciclo_actual, estado_academico
        ) VALUES (
            v_id_usuario, p_id_escuela, p_id_plan, v_cod_univ,
            v_anio, COALESCE(NULLIF(TRIM(p_modalidad), ''), 'EXAMEN ORDINARIO'),
            COALESCE(NULLIF(p_ciclo_actual, 0), 1), 'REGULAR'
        );

        SET p_id_resultado = LAST_INSERT_ID();
        SET p_codigo_univ  = v_cod_univ;

        INSERT INTO ficha_medica (
            id_estudiante, grupo_sanguineo, peso_kg, talla_m, alergias,
            antecedentes_medicos, contacto_emergencia_nombre, contacto_emergencia_telefono,
            apto_medico, fecha_examen
        ) VALUES (
            p_id_resultado,
            NULLIF(TRIM(p_grupo_sanguineo), ''),
            p_peso_kg,
            p_talla_m,
            NULLIF(TRIM(p_alergias), ''),
            NULLIF(TRIM(p_antecedentes_medicos), ''),
            NULLIF(TRIM(p_contacto_emergencia_nombre), ''),
            NULLIF(TRIM(p_contacto_emergencia_telefono), ''),
            COALESCE(p_apto_medico, 0),
            COALESCE(p_fecha_examen, CURDATE())
        );

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (
            p_id_admin, 'ESTUDIANTES', 'ALTA_ESTUDIANTE', 'estudiantes', p_id_resultado,
            CONCAT('Código: ', v_cod_univ, ' | Plan: ', p_id_plan, ' | Apto: ', COALESCE(p_apto_medico, 0))
        );

        COMMIT;
        SET p_codigo_resp = 'EXITO';
        SET p_mensaje     = CONCAT('Estudiante registrado con código universitario ', v_cod_univ, '.');
    ELSE
        SELECT id_usuario, codigo_universitario, id_escuela, id_plan
        INTO   v_id_usuario, v_cod_univ, v_esc_act, v_plan_act
        FROM   estudiantes
        WHERE  id_estudiante = p_id_estudiante
        FOR UPDATE;

        IF v_id_usuario IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'ESTUDIANTE_NO_EXISTE';
            SET p_mensaje     = 'El estudiante indicado no existe.';
            LEAVE proc_est;
        END IF;

        IF NULLIF(TRIM(p_email), '') IS NOT NULL AND EXISTS (
            SELECT 1 FROM usuarios WHERE email_institucional = TRIM(p_email) AND id_usuario <> v_id_usuario
        ) THEN
            ROLLBACK;
            SET p_codigo_resp = 'EMAIL_DUPLICADO';
            SET p_mensaje     = 'El correo ya pertenece a otra cuenta.';
            LEAVE proc_est;
        END IF;

        IF NULLIF(TRIM(p_dni), '') IS NOT NULL THEN
            IF CHAR_LENGTH(TRIM(p_dni)) <> 8 THEN
                ROLLBACK;
                SET p_codigo_resp = 'DNI_INVALIDO';
                SET p_mensaje     = 'El DNI debe contener exactamente 8 dígitos.';
                LEAVE proc_est;
            END IF;

            IF EXISTS (SELECT 1 FROM usuarios WHERE dni = TRIM(p_dni) AND id_usuario <> v_id_usuario) THEN
                ROLLBACK;
                SET p_codigo_resp = 'DNI_DUPLICADO';
                SET p_mensaje     = 'El DNI ya pertenece a otra cuenta.';
                LEAVE proc_est;
            END IF;
        END IF;

        SET v_esc_dest  = COALESCE(NULLIF(p_id_escuela, 0), v_esc_act);
        SET v_plan_dest = COALESCE(NULLIF(p_id_plan, 0), v_plan_act);

        IF v_esc_dest <> v_esc_act OR v_plan_dest <> v_plan_act THEN
            SELECT COUNT(*) INTO v_plan_ok
            FROM planes_estudio
            WHERE id_plan = v_plan_dest AND id_escuela = v_esc_dest;

            IF v_plan_ok = 0 THEN
                ROLLBACK;
                SET p_codigo_resp = 'PLAN_NO_VALIDO';
                SET p_mensaje     = 'El plan de estudios no pertenece a la escuela indicada.';
                LEAVE proc_est;
            END IF;

            IF EXISTS (
                SELECT 1
                FROM matriculas m
                INNER JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo
                WHERE m.id_estudiante = p_id_estudiante
                  AND pa.estado = 'ACTIVO'
                  AND m.estado <> 'ANULADA'
            ) THEN
                ROLLBACK;
                SET p_codigo_resp = 'MATRICULA_ACTIVA_EXISTENTE';
                SET p_mensaje     = 'No se puede cambiar escuela o plan mientras el estudiante tenga matrícula vigente en el período activo.';
                LEAVE proc_est;
            END IF;
        END IF;

        UPDATE usuarios
        SET email_institucional = COALESCE(NULLIF(TRIM(p_email), ''), email_institucional),
            nombres             = COALESCE(NULLIF(TRIM(p_nombres), ''), nombres),
            apellidos           = COALESCE(NULLIF(TRIM(p_apellidos), ''), apellidos),
            dni                 = COALESCE(NULLIF(TRIM(p_dni), ''), dni),
            password_hash       = COALESCE(NULLIF(TRIM(p_password_hash), ''), password_hash)
        WHERE id_usuario = v_id_usuario;

        UPDATE estudiantes
        SET id_escuela        = COALESCE(NULLIF(p_id_escuela, 0), id_escuela),
            id_plan           = COALESCE(NULLIF(p_id_plan, 0), id_plan),
            modalidad_ingreso = COALESCE(NULLIF(TRIM(p_modalidad), ''), modalidad_ingreso),
            ciclo_actual      = COALESCE(NULLIF(p_ciclo_actual, 0), ciclo_actual)
        WHERE id_estudiante = p_id_estudiante;

        IF EXISTS (SELECT 1 FROM ficha_medica WHERE id_estudiante = p_id_estudiante) THEN
            UPDATE ficha_medica
            SET grupo_sanguineo                = COALESCE(NULLIF(TRIM(p_grupo_sanguineo), ''), grupo_sanguineo),
                peso_kg                        = COALESCE(p_peso_kg, peso_kg),
                talla_m                        = COALESCE(p_talla_m, talla_m),
                alergias                       = CASE WHEN p_alergias IS NULL THEN alergias ELSE NULLIF(TRIM(p_alergias), '') END,
                antecedentes_medicos           = CASE WHEN p_antecedentes_medicos IS NULL THEN antecedentes_medicos ELSE NULLIF(TRIM(p_antecedentes_medicos), '') END,
                contacto_emergencia_nombre     = CASE WHEN p_contacto_emergencia_nombre IS NULL THEN contacto_emergencia_nombre ELSE NULLIF(TRIM(p_contacto_emergencia_nombre), '') END,
                contacto_emergencia_telefono   = CASE WHEN p_contacto_emergencia_telefono IS NULL THEN contacto_emergencia_telefono ELSE NULLIF(TRIM(p_contacto_emergencia_telefono), '') END,
                apto_medico                    = COALESCE(p_apto_medico, apto_medico),
                fecha_examen                   = COALESCE(p_fecha_examen, fecha_examen)
            WHERE id_estudiante = p_id_estudiante;
        ELSE
            INSERT INTO ficha_medica (
                id_estudiante, grupo_sanguineo, peso_kg, talla_m, alergias,
                antecedentes_medicos, contacto_emergencia_nombre, contacto_emergencia_telefono,
                apto_medico, fecha_examen
            ) VALUES (
                p_id_estudiante,
                NULLIF(TRIM(p_grupo_sanguineo), ''),
                p_peso_kg,
                p_talla_m,
                NULLIF(TRIM(p_alergias), ''),
                NULLIF(TRIM(p_antecedentes_medicos), ''),
                NULLIF(TRIM(p_contacto_emergencia_nombre), ''),
                NULLIF(TRIM(p_contacto_emergencia_telefono), ''),
                COALESCE(p_apto_medico, 0),
                COALESCE(p_fecha_examen, CURDATE())
            );
        END IF;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (
            p_id_admin, 'ESTUDIANTES', 'ACTUALIZAR_EXPEDIENTE', 'estudiantes', p_id_estudiante,
            CONCAT('Actualización de datos/ficha médica | Código: ', v_cod_univ)
        );

        COMMIT;
        SET p_id_resultado = p_id_estudiante;
        SET p_codigo_univ  = v_cod_univ;
        SET p_codigo_resp  = 'EXITO';
        SET p_mensaje      = 'Expediente y ficha médica actualizados correctamente.';
    END IF;
END proc_est$$

DELIMITER ;

-- Prueba rápida (Seed v4.0 - actualizar ficha médica del Est 7):
-- CALL sp_guardar_estudiante_ficha(7, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'O-', 64.00, 1.66, 'Ninguna', NULL, NULL, NULL, 1, CURDATE(), 1, @id_r, @cod_u, @cod, @msg);
-- SELECT @id_r, @cod_u, @cod, @msg;
