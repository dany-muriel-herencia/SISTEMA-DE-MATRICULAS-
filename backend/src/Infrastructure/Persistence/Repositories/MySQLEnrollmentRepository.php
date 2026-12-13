<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\EnrollmentRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M05 & M06.
 * Invoca sp_registrar_matricula_completa, sp_retirar_curso_o_anular, sp_aplicar_excepcion_matricula,
 * sp_espera_gestionar, sp_listar_oferta_estudiante y v_lista_espera.
 */
final class MySQLEnrollmentRepository implements EnrollmentRepositoryInterface
{
    public function registrarMatriculaCompleta(
        int $idEstudiante,
        int $idPeriodo,
        ?int $idAdmin,
        ?string $numeroRd,
        int $autorizarSobrepaso,
        int $autorizarCruce,
        string $listaSeccionesCsv
    ): array {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_registrar_matricula_completa(?, ?, ?, ?, ?, ?, ?, @p_id_matricula, @p_codigo_resp, @p_mensaje)',
            [
                $idEstudiante,
                $idPeriodo,
                $idAdmin,
                $numeroRd,
                $autorizarSobrepaso,
                $autorizarCruce,
                $listaSeccionesCsv,
            ],
            [
                'idMatricula' => '@p_id_matricula',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function crearMatriculaPendiente(int $idEstudiante, int $idPeriodo, ?int $idAdmin, ?string $numeroRd): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_crear_matricula_pendiente(?, ?, ?, ?, @p_id_matricula, @p_nro_constancia, @p_codigo_resp, @p_mensaje)',
            [$idEstudiante, $idPeriodo, $idAdmin, $numeroRd],
            [
                'idMatricula' => '@p_id_matricula',
                'nroConstancia' => '@p_nro_constancia',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function confirmarMatricula(int $idMatricula, ?int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_confirmar_matricula(?, ?, @p_codigo_resp, @p_mensaje)',
            [$idMatricula, $idAdmin],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function inscribirCurso(int $idMatricula, int $idSeccion): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_inscribir_curso_matricula(?, ?, @p_codigo_resp, @p_mensaje)',
            [$idMatricula, $idSeccion],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function retirarCurso(int $idMatricula, int $idSeccion, ?int $idAdmin = null, ?string $motivo = null): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_retirar_curso_o_anular(?, ?, ?, ?, @p_codigo_resp, @p_mensaje)',
            [$idMatricula, $idSeccion, $idAdmin, $motivo],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function anularMatricula(int $idMatricula, int $idAdmin, string $motivo): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_retirar_curso_o_anular(?, ?, ?, ?, @p_codigo_resp, @p_mensaje)',
            [$idMatricula, null, $idAdmin, $motivo],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function aplicarExcepcion(
        int $idMatricula,
        int $idAdmin,
        string $tipoExcepcion,
        string $numeroRd,
        string $descripcion,
        int $creditosExtra
    ): array {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_aplicar_excepcion_matricula(?, ?, ?, ?, ?, ?, @p_codigo_resp, @p_mensaje)',
            [$idMatricula, $idAdmin, $tipoExcepcion, $numeroRd, $descripcion, $creditosExtra],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function preValidarMatricula(
        int $idEstudiante,
        int $idPeriodo,
        ?int $idMatricula = null,
        ?int $idSeccion = null,
        ?int $idCurso = null
    ): array {
        $pdo = MySQLConnection::getConnection();

        $stmtCred = $pdo->prepare('SELECT fn_creditos_permitidos(?, ?) AS creditos_permitidos');
        $stmtCred->execute([$idEstudiante, $idPeriodo]);
        $creditosPermitidos = (int)($stmtCred->fetchColumn() ?: 22);

        $creditosActuales = 0;
        if ($idMatricula !== null && $idMatricula > 0) {
            $stmtAct = $pdo->prepare('SELECT fn_calcular_creditos_matricula(?) AS creditos_actuales');
            $stmtAct->execute([$idMatricula]);
            $creditosActuales = (int)($stmtAct->fetchColumn() ?: 0);
        }

        $cumplePrerrequisitos = null;
        if ($idCurso !== null && $idCurso > 0) {
            $stmtPre = $pdo->prepare('SELECT fn_validar_prerrequisitos(?, ?) AS cumple');
            $stmtPre->execute([$idEstudiante, $idCurso]);
            $cumplePrerrequisitos = ((int)$stmtPre->fetchColumn()) === 1;
        }

        $tieneCruce = null;
        if ($idMatricula !== null && $idMatricula > 0 && $idSeccion !== null && $idSeccion > 0) {
            $stmtCruce = $pdo->prepare('SELECT fn_detectar_cruce_horario(?, ?) AS cruce');
            $stmtCruce->execute([$idMatricula, $idSeccion]);
            $tieneCruce = ((int)$stmtCruce->fetchColumn()) === 1;
        }

        return [
            'creditosPermitidos' => $creditosPermitidos,
            'creditosActuales' => $creditosActuales,
            'creditosDisponibles' => max($creditosPermitidos - $creditosActuales, 0),
            'cumplePrerrequisitos' => $cumplePrerrequisitos,
            'tieneCruce' => $tieneCruce,
        ];
    }

    public function consultarMatricula(int $idEstudiante, int $idPeriodo): array
    {
        $res = MySQLConnection::callStoredProcedure('CALL sp_consultar_matricula(?, ?)', [$idEstudiante, $idPeriodo]);
        return [
            'cabecera' => $res['result_sets'][0][0] ?? null,
            'cursos' => $res['result_sets'][1] ?? [],
        ];
    }

    public function listarOfertaEstudiante(int $idEstudiante, int $idPeriodo): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_listar_oferta_estudiante(?, ?)',
            [$idEstudiante, $idPeriodo]
        );
        return [
            'estudiante' => $res['result_sets'][0][0] ?? null,
            'oferta' => $res['result_sets'][1] ?? [],
        ];
    }

    public function listarColaPeriodo(int $idPeriodo): array
    {
        $stmt = MySQLConnection::getConnection()->prepare(
            'SELECT * FROM v_cola_matricula WHERE id_periodo = :id_periodo ORDER BY FIELD(estado_cola, \'EN_TURNO\', \'EN_ESPERA\', \'FINALIZADO\', \'ABANDONADO\'), priorizado DESC, posicion ASC'
        );
        $stmt->execute([':id_periodo' => $idPeriodo]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function ingresarOPriorizarCola(int $idEstudiante, int $idPeriodo, ?int $idAdmin = null): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_cola_ingresar_o_priorizar(?, ?, ?, @p_posicion, @p_codigo_resp, @p_mensaje)',
            [$idEstudiante, $idPeriodo, $idAdmin],
            [
                'posicion' => '@p_posicion',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function gestionarTurnoCola(
        string $accion,
        ?int $idPeriodo,
        ?int $idCola = null,
        ?int $idEstudiante = null,
        ?int $paramNum = null
    ): array {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_cola_atender_o_finalizar(?, ?, ?, ?, ?, @p_id_resultado, @p_id_est_out, @p_codigo_resp, @p_mensaje)',
            [strtoupper(trim($accion)), $idPeriodo, $idCola, $idEstudiante, $paramNum],
            [
                'idResultado' => '@p_id_resultado',
                'idEstudiante' => '@p_id_est_out',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function consultarPosicionCola(int $idEstudiante, int $idPeriodo): ?array
    {
        $res = MySQLConnection::callStoredProcedure('CALL sp_consultar_posicion_cola(?, ?)', [$idEstudiante, $idPeriodo]);
        return $res['rows'][0] ?? null;
    }

    public function gestionarListaEspera(string $accion, int $idMatricula, int $idSeccion): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_espera_gestionar(?, ?, ?, @p_posicion, @p_codigo_resp, @p_mensaje)',
            [strtoupper(trim($accion)), $idMatricula, $idSeccion],
            [
                'posicion' => '@p_posicion',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function promoverListaEspera(int $idSeccion): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_espera_promover(?, @p_procesados, @p_codigo_resp, @p_mensaje)',
            [$idSeccion],
            [
                'procesados' => '@p_procesados',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function consultarListaEspera(int $idMatricula): array
    {
        $stmt = MySQLConnection::getConnection()->prepare(
            'SELECT * FROM v_lista_espera WHERE id_matricula = :id_matricula ORDER BY fecha_registro DESC'
        );
        $stmt->execute([':id_matricula' => $idMatricula]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool
    {
        $stmt = MySQLConnection::getConnection()->prepare(
            'SELECT 1 FROM matriculas WHERE id_matricula = :id_mat AND id_estudiante = :id_est LIMIT 1'
        );
        $stmt->execute([
            ':id_mat' => $idMatricula,
            ':id_est' => $idEstudiante,
        ]);
        return (bool)$stmt->fetchColumn();
    }
}
