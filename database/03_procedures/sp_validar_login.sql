USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 07: sp_validar_login
-- Issue: ISSUE-01 (M01: Autenticación y Cuentas) — CU-01
-- Bloquea fila en `usuarios` con FOR UPDATE:
--   * Rechaza cuentas BLOQUEADO o INACTIVO.
--   * Si falla clave, incrementa `intentos_fallidos` y bloquea al 3er intento.
--   * Si acierta (`p_password_ok = 1` o SHA-256 coincidente), reinicia intentos,
--     actualiza `ultimo_acceso`, audita y devuelve los datos de sesión.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_validar_login$$
CREATE PROCEDURE sp_validar_login(
    IN  p_identificador  VARCHAR(100),
    IN  p_password_plano VARCHAR(100),
    IN  p_password_ok    TINYINT(1),
    OUT p_id_usuario     INT UNSIGNED,
    OUT p_codigo_resp    VARCHAR(25),
    OUT p_mensaje        VARCHAR(255)
)
proc_login: BEGIN
    DECLARE v_id_usuario INT UNSIGNED DEFAULT NULL;
    DECLARE v_hash       VARCHAR(255);
    DECLARE v_estado     VARCHAR(20);
    DECLARE v_intentos   TINYINT UNSIGNED DEFAULT 0;
    DECLARE v_nuevo_est  VARCHAR(20);
    DECLARE v_valido     TINYINT(1) DEFAULT 0;
    DECLARE v_ident      VARCHAR(100);
    DECLARE v_errno      INT;
    DECLARE v_msg        TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_errno = MYSQL_ERRNO, v_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_id_usuario  = NULL;
        SET p_codigo_resp = 'ERROR_SQL';
        SET p_mensaje     = CONCAT('Error SQL ', v_errno, ': ', LEFT(v_msg, 200));
    END;

    SET p_id_usuario = NULL;
    SET v_ident = TRIM(COALESCE(p_identificador, ''));

    IF v_ident = '' THEN
        SET p_codigo_resp = 'DATOS_INCOMPLETOS';
        SET p_mensaje     = 'Debe ingresar su correo o código institucional.';
        LEAVE proc_login;
    END IF;

    START TRANSACTION;

    SELECT id_usuario, password_hash, estado, intentos_fallidos
    INTO   v_id_usuario, v_hash, v_estado, v_intentos
    FROM   usuarios
    WHERE  email_institucional = v_ident OR codigo_usuario = v_ident
    LIMIT  1
    FOR UPDATE;

    IF v_id_usuario IS NULL THEN
        ROLLBACK;
        SET p_codigo_resp = 'CREDENCIALES_INVALIDAS';
        SET p_mensaje     = 'Credenciales inválidas.';
        LEAVE proc_login;
    END IF;

    IF v_estado = 'BLOQUEADO' THEN
        ROLLBACK;
        SET p_id_usuario  = v_id_usuario;
        SET p_codigo_resp = 'CUENTA_BLOQUEADA';
        SET p_mensaje     = 'Cuenta bloqueada por superar 3 intentos fallidos. Contacte a OTI.';
        LEAVE proc_login;
    END IF;

    IF v_estado = 'INACTIVO' THEN
        ROLLBACK;
        SET p_id_usuario  = v_id_usuario;
        SET p_codigo_resp = 'CUENTA_INACTIVA';
        SET p_mensaje     = 'La cuenta se encuentra inactiva. Contacte a OTI.';
        LEAVE proc_login;
    END IF;

    IF COALESCE(p_password_ok, 0) = 1 THEN
        SET v_valido = 1;
    ELSEIF p_password_plano IS NOT NULL AND CHAR_LENGTH(p_password_plano) > 0 THEN
        IF v_hash = SHA2(p_password_plano, 256) OR v_hash = p_password_plano THEN
            SET v_valido = 1;
        END IF;
    END IF;

    IF v_valido = 0 THEN
        SET v_intentos = v_intentos + 1;
        SET v_nuevo_est = IF(v_intentos >= 3, 'BLOQUEADO', 'ACTIVO');

        UPDATE usuarios
        SET intentos_fallidos = v_intentos,
            estado            = v_nuevo_est
        WHERE id_usuario = v_id_usuario;

        INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
        VALUES (
            v_id_usuario, 'AUTH', 'LOGIN_FALLIDO', 'usuarios', v_id_usuario,
            CONCAT('Intento ', v_intentos, '/3 | Estado: ', v_nuevo_est)
        );

        COMMIT;
        SET p_id_usuario  = v_id_usuario;
        SET p_codigo_resp = IF(v_nuevo_est = 'BLOQUEADO', 'CUENTA_BLOQUEADA', 'CREDENCIALES_INVALIDAS');
        SET p_mensaje     = IF(
            v_nuevo_est = 'BLOQUEADO',
            'Cuenta bloqueada tras 3 intentos fallidos.',
            'Contraseña incorrecta.'
        );
        LEAVE proc_login;
    END IF;

    UPDATE usuarios
    SET intentos_fallidos = 0,
        ultimo_acceso     = NOW()
    WHERE id_usuario = v_id_usuario;

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (v_id_usuario, 'AUTH', 'LOGIN_EXITOSO', 'usuarios', v_id_usuario, 'Inicio de sesión validado por SP');

    COMMIT;

    SET p_id_usuario  = v_id_usuario;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = 'Autenticación exitosa.';

    SELECT
        u.id_usuario, u.codigo_usuario, u.email_institucional,
        u.nombres, u.apellidos, u.dni, u.id_rol, r.nombre_rol,
        u.estado, u.ultimo_acceso,
        e.id_estudiante, e.codigo_universitario, e.id_escuela, e.id_plan, e.estado_academico
    FROM usuarios u
    INNER JOIN roles r ON r.id_rol = u.id_rol
    LEFT JOIN estudiantes e ON e.id_usuario = u.id_usuario
    WHERE u.id_usuario = v_id_usuario;
END proc_login$$

DELIMITER ;

-- Prueba rápida (Seed v4.0):
-- CALL sp_validar_login('admin.siga@unjbg.edu.pe', 'Admin123*', 0, @id_u, @cod, @msg);
-- SELECT @id_u, @cod, @msg;
