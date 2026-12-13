<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\EnrollmentRepositoryInterface;

/**
 * Casos de Uso del Motor Transaccional de Matrícula y Lista de Espera (M05 / M06).
 */
final class EnrollmentUseCase
{
    public function __construct(
        private readonly EnrollmentRepositoryInterface $repo
    ) {
    }

    public function registrarMatriculaCompleta(array $body, array $auth): array
    {
        $rol = strtoupper((string)($auth['rol'] ?? ''));
        $idEstudiante = (int)($body['idEstudiante'] ?? 0);
        $idPeriodo = (int)($body['idPeriodo'] ?? 0);
        $secciones = $body['secciones'] ?? $body['listaSecciones'] ?? '';

        if (is_array($secciones)) {
            $secciones = implode(',', array_map('intval', $secciones));
        }

        if ($rol === 'ADMINISTRADOR') {
            $idAdmin = (int)($auth['idUsuario'] ?? 0);
            $numeroRd = isset($body['numeroRd']) ? (string)$body['numeroRd'] : null;
            $autorizarSobrepaso = !empty($body['autorizarSobrepaso']) ? 1 : 0;
            $autorizarCruce = !empty($body['autorizarCruce']) ? 1 : 0;
        } elseif ($rol === 'ESTUDIANTE') {
            $estToken = (int)($auth['idEstudiante'] ?? 0);
            if ($idEstudiante <= 0) {
                $idEstudiante = $estToken;
            }
            if ($estToken <= 0 || $idEstudiante !== $estToken) {
                return [
                    'status' => 403,
                    'result' => new SpResult(false, 'ACCESO_DENEGADO', 'Un estudiante solo puede registrar su propia matrícula.'),
                ];
            }
            $idAdmin = null;
            $numeroRd = null;
            $autorizarSobrepaso = 0;
            $autorizarCruce = 0;
        } else {
            return [
                'status' => 403,
                'result' => new SpResult(false, 'ACCESO_DENEGADO', 'Rol no autorizado para registrar matrícula.'),
            ];
        }

        if ($idEstudiante <= 0 || $idPeriodo <= 0 || trim((string)$secciones) === '') {
            return [
                'status' => 400,
                'result' => new SpResult(false, 'DATOS_INCOMPLETOS', 'idEstudiante, idPeriodo y secciones son obligatorios.'),
            ];
        }

        $out = $this->repo->registrarMatriculaCompleta(
            $idEstudiante,
            $idPeriodo,
            $idAdmin,
            $numeroRd,
            $autorizarSobrepaso,
            $autorizarCruce,
            (string)$secciones
        );

        $spRes = SpResult::fromOut($out, 'No se pudo completar la matrícula.');
        return [
            'status' => $spRes->ok ? 200 : 400,
            'result' => $spRes,
        ];
    }

    public function preValidar(
        int $idEstudiante,
        int $idPeriodo,
        ?int $idMatricula = null,
        ?int $idSeccion = null,
        ?int $idCurso = null
    ): array {
        return $this->repo->preValidarMatricula($idEstudiante, $idPeriodo, $idMatricula, $idSeccion, $idCurso);
    }

    public function crearPendiente(int $idEstudiante, int $idPeriodo, ?int $idAdmin, ?string $numeroRd): SpResult
    {
        return SpResult::fromOut($this->repo->crearMatriculaPendiente($idEstudiante, $idPeriodo, $idAdmin, $numeroRd));
    }

    public function confirmar(int $idMatricula, ?int $idAdmin): SpResult
    {
        return SpResult::fromOut($this->repo->confirmarMatricula($idMatricula, $idAdmin));
    }

    public function inscribirCurso(int $idMatricula, int $idSeccion): SpResult
    {
        return SpResult::fromOut($this->repo->inscribirCurso($idMatricula, $idSeccion));
    }

    public function retirarCurso(int $idMatricula, int $idSeccion, ?int $idAdmin = null, ?string $motivo = null): SpResult
    {
        return SpResult::fromOut($this->repo->retirarCurso($idMatricula, $idSeccion, $idAdmin, $motivo));
    }

    public function anularMatricula(int $idMatricula, int $idAdmin, string $motivo): SpResult
    {
        return SpResult::fromOut($this->repo->anularMatricula($idMatricula, $idAdmin, $motivo));
    }

    public function aplicarExcepcion(
        int $idMatricula,
        int $idAdmin,
        string $tipoExcepcion,
        string $numeroRd,
        string $descripcion,
        int $creditosExtra
    ): SpResult {
        return SpResult::fromOut(
            $this->repo->aplicarExcepcion($idMatricula, $idAdmin, $tipoExcepcion, $numeroRd, $descripcion, $creditosExtra)
        );
    }

    public function consultarMatricula(int $idEstudiante, int $idPeriodo): array
    {
        return $this->repo->consultarMatricula($idEstudiante, $idPeriodo);
    }

    public function listarOfertaEstudiante(int $idEstudiante, int $idPeriodo): array
    {
        return $this->repo->listarOfertaEstudiante($idEstudiante, $idPeriodo);
    }

    public function listarColaPeriodo(int $idPeriodo): array
    {
        return $this->repo->listarColaPeriodo($idPeriodo);
    }

    public function ingresarOPriorizarCola(int $idEstudiante, int $idPeriodo, ?int $idAdmin = null): SpResult
    {
        return SpResult::fromOut($this->repo->ingresarOPriorizarCola($idEstudiante, $idPeriodo, $idAdmin));
    }

    public function atenderSiguienteCola(int $idPeriodo, int $maxEnTurno = 30): SpResult
    {
        return SpResult::fromOut($this->repo->gestionarTurnoCola('ATENDER', $idPeriodo, null, null, $maxEnTurno));
    }

    public function darPaseCola(int $idCola): SpResult
    {
        return SpResult::fromOut($this->repo->gestionarTurnoCola('DAR_PASE', null, $idCola, null, null));
    }

    public function finalizarTurnoCola(int $idCola): SpResult
    {
        return SpResult::fromOut($this->repo->gestionarTurnoCola('FINALIZAR', null, $idCola, null, null));
    }

    public function abandonarCola(int $idEstudiante, int $idPeriodo): SpResult
    {
        return SpResult::fromOut($this->repo->gestionarTurnoCola('ABANDONAR', $idPeriodo, null, $idEstudiante, null));
    }

    public function expirarTurnosCola(int $idPeriodo, int $minutos = 15): SpResult
    {
        return SpResult::fromOut($this->repo->gestionarTurnoCola('EXPIRAR', $idPeriodo, null, null, $minutos));
    }

    public function consultarPosicionCola(int $idEstudiante, int $idPeriodo): ?array
    {
        return $this->repo->consultarPosicionCola($idEstudiante, $idPeriodo);
    }

    public function gestionarListaEspera(string $accion, int $idMatricula, int $idSeccion): SpResult
    {
        return SpResult::fromOut($this->repo->gestionarListaEspera($accion, $idMatricula, $idSeccion));
    }

    public function promoverListaEspera(int $idSeccion): SpResult
    {
        return SpResult::fromOut($this->repo->promoverListaEspera($idSeccion));
    }

    public function consultarListaEspera(int $idMatricula): array
    {
        return $this->repo->consultarListaEspera($idMatricula);
    }

    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool
    {
        return $this->repo->matriculaPerteneceAEstudiante($idMatricula, $idEstudiante);
    }
}
