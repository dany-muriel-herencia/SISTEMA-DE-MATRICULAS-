USE bd_matricula_universitaria;

-- =============================================================================
-- PROCEDIMIENTO 12: sp_guardar_aula
-- Issue: ISSUE-08 (M07: Horarios y Aulas) — CU-32
-- Crea o edita aulas físicas y laboratorios configurando tipo (TEORIA,
-- LABORATORIO, VIRTUAL), aforo_maximo (RN-07), equipamiento y estado operativo.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_guardar_aula$$
CREATE PROCEDURE sp_guardar_aula(
    IN  p_id_aula      SMALLINT UNSIGNED,
    IN  p_id_facultad  TINYINT UNSIGNED,
    IN  p_codigo_aula  VARCHAR(15),
    IN  p_nombre       VARCHAR(80),
    IN  p_tipo         VARCHAR(20),
    IN  p_aforo_maximo SMALLINT UNSIGNED,
    IN  p_equipamiento VARCHAR(200),
    IN  p_estado       VARCHAR(20),
    IN  p_id_admin     INT UNSIGNED,
    OUT p_id_resultado SMALLINT UNSIGNED,
    OUT p_codigo_resp  VARCHAR(25),
    OUT p_mensaje      VARCHAR(255)
)
proc_aula: BEGIN
    DECLARE v_tipo_dest VARCHAR(20);
    DECLARE v_est_dest  VARCHAR(20);
    DECLARE v_existe    SMALLINT UNSIGNED DEFAULT NULL;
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
    SET v_tipo_dest = UPPER(TRIM(COALESCE(p_tipo, 'TEORIA')));
    SET v_est_dest  = UPPER(TRIM(COALESCE(p_estado, 'DISPONIBLE')));

    IF v_tipo_dest NOT IN ('TEORIA', 'LABORATORIO', 'VIRTUAL') THEN
        SET p_codigo_resp = 'TIPO_INVALIDO';
        SET p_mensaje     = 'El tipo de aula debe ser TEORIA, LABORATORIO o VIRTUAL.';
        LEAVE proc_aula;
    END IF;

    IF v_est_dest NOT IN ('DISPONIBLE', 'MANTENIMIENTO', 'CLAUSURADO') THEN
        SET p_codigo_resp = 'ESTADO_INVALIDO';
        SET p_mensaje     = 'El estado del aula debe ser DISPONIBLE, MANTENIMIENTO o CLAUSURADO.';
        LEAVE proc_aula;
    END IF;

    IF p_aforo_maximo IS NOT NULL AND p_aforo_maximo = 0 THEN
        SET p_codigo_resp = 'AFORO_INVALIDO';
        SET p_mensaje     = 'El aforo máximo del aula debe ser mayor a 0.';
        LEAVE proc_aula;
    END IF;

    START TRANSACTION;

    IF COALESCE(p_id_aula, 0) = 0 THEN
        IF COALESCE(p_id_facultad, 0) = 0
           OR CHAR_LENGTH(TRIM(COALESCE(p_codigo_aula, ''))) = 0
           OR CHAR_LENGTH(TRIM(COALESCE(p_nombre, ''))) = 0
           OR COALESCE(p_aforo_maximo, 0) = 0 THEN
            ROLLBACK;
            SET p_codigo_resp = 'DATOS_INCOMPLETOS';
            SET p_mensaje     = 'Facultad, código de aula, nombre y aforo máximo son obligatorios.';
            LEAVE proc_aula;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM facultades WHERE id_facultad = p_id_facultad AND activo = 1) THEN
            ROLLBACK;
            SET p_codigo_resp = 'FACULTAD_NO_VALIDA';
            SET p_mensaje     = 'La facultad indicada no existe o está inactiva.';
            LEAVE proc_aula;
        END IF;

        IF EXISTS (SELECT 1 FROM aulas WHERE codigo_aula = TRIM(p_codigo_aula)) THEN
            ROLLBACK;
            SET p_codigo_resp = 'CODIGO_DUPLICADO';
            SET p_mensaje     = 'Ya existe un aula con ese código.';
            LEAVE proc_aula;
        END IF;

        INSERT INTO aulas (id_facultad, codigo_aula, nombre, tipo, aforo_maximo, equipamiento, estado)
        VALUES (
            p_id_facultad, TRIM(p_codigo_aula), TRIM(p_nombre), v_tipo_dest,
            p_aforo_maximo, NULLIF(TRIM(p_equipamiento), ''), v_est_dest
        );

        SET p_id_resultado = LAST_INSERT_ID();
    ELSE
        SELECT id_aula INTO v_existe
        FROM aulas
        WHERE id_aula = p_id_aula
        FOR UPDATE;

        IF v_existe IS NULL THEN
            ROLLBACK;
            SET p_codigo_resp = 'AULA_NO_EXISTE';
            SET p_mensaje     = 'El aula indicada no existe.';
            LEAVE proc_aula;
        END IF;

        IF NULLIF(TRIM(p_codigo_aula), '') IS NOT NULL AND EXISTS (
            SELECT 1 FROM aulas WHERE codigo_aula = TRIM(p_codigo_aula) AND id_aula <> p_id_aula
        ) THEN
            ROLLBACK;
            SET p_codigo_resp = 'CODIGO_DUPLICADO';
            SET p_mensaje     = 'El código de aula ya pertenece a otra aula.';
            LEAVE proc_aula;
        END IF;

        UPDATE aulas
        SET id_facultad  = COALESCE(NULLIF(p_id_facultad, 0), id_facultad),
            codigo_aula  = COALESCE(NULLIF(TRIM(p_codigo_aula), ''), codigo_aula),
            nombre       = COALESCE(NULLIF(TRIM(p_nombre), ''), nombre),
            tipo         = COALESCE(NULLIF(UPPER(TRIM(p_tipo)), ''), tipo),
            aforo_maximo = COALESCE(p_aforo_maximo, aforo_maximo),
            equipamiento = COALESCE(NULLIF(TRIM(p_equipamiento), ''), equipamiento),
            estado       = COALESCE(NULLIF(UPPER(TRIM(p_estado)), ''), estado)
        WHERE id_aula = p_id_aula;

        SET p_id_resultado = p_id_aula;
    END IF;

    INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
    VALUES (
        p_id_admin, 'HORARIOS', 'GUARDAR_AULA', 'aulas', p_id_resultado,
        CONCAT('Aula ID ', p_id_resultado, ' | ', COALESCE(TRIM(p_codigo_aula), 'ACTUALIZADA'), ' | Estado: ', v_est_dest)
    );

    COMMIT;
    SET p_codigo_resp = 'EXITO';
    SET p_mensaje     = 'Aula guardada correctamente.';
END proc_aula$$

DELIMITER ;

-- Prueba rápida:
-- CALL sp_guardar_aula(3, NULL, NULL, NULL, NULL, 48, NULL, 'DISPONIBLE', 1, @id_a, @cod, @msg);
-- SELECT @id_a, @cod, @msg;
