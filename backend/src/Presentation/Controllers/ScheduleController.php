<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\ScheduleUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLScheduleRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class ScheduleController
{
    private ?ScheduleUseCase $useCase;

    public function __construct(?ScheduleUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): ScheduleUseCase
    {
        return $this->useCase ??= new ScheduleUseCase(new MySQLScheduleRepository());
    }

    public function consultarVacantes(string $idPeriodo): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $ciclo = isset($_GET['ciclo']) ? (int)$_GET['ciclo'] : null;
        ApiResponse::success($this->useCase()->consultarVacantes((int)$idPeriodo, $ciclo));
    }

    public function listarSeccionesPorCurso(string $idCurso): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $idPeriodo = isset($_GET['idPeriodo']) ? (int)$_GET['idPeriodo'] : null;
        ApiResponse::success($this->useCase()->listarSeccionesPorCurso((int)$idCurso, $idPeriodo));
    }

    public function listarAulas(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $estado = isset($_GET['estado']) ? (string)$_GET['estado'] : null;
        ApiResponse::success($this->useCase()->listarAulas($estado));
    }

    public function listarBloquesHorario(string $idPeriodo): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $idAula = isset($_GET['idAula']) && (int)$_GET['idAula'] > 0 ? (int)$_GET['idAula'] : null;
        $idSeccion = isset($_GET['idSeccion']) && (int)$_GET['idSeccion'] > 0 ? (int)$_GET['idSeccion'] : null;
        $ciclo = isset($_GET['ciclo']) && (int)$_GET['ciclo'] > 0 ? (int)$_GET['ciclo'] : null;
        ApiResponse::success($this->useCase()->listarBloquesHorario((int)$idPeriodo, $idAula, $idSeccion, $ciclo));
    }

    public function listarDocentes(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        ApiResponse::success($this->useCase()->listarDocentes());
    }

    public function validarCruceHorario(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $body = Router::getJsonBody();
        $idMatricula = RequestValidator::positiveInt($body, 'idMatricula');
        $idSeccion = RequestValidator::positiveInt($body, 'idSeccion');

        if ($idMatricula <= 0 || $idSeccion <= 0) {
            ApiResponse::error('idMatricula e idSeccion son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $cruce = $this->useCase()->validarCruceHorario($idMatricula, $idSeccion);
        ApiResponse::success([
            'idMatricula' => $idMatricula,
            'idSeccion' => $idSeccion,
            'tieneCruce' => $cruce,
        ], $cruce ? 'Se detectó cruce de horario.' : 'Sin cruce de horario.');
    }

    public function validarCruceAulaDocente(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $body = Router::getJsonBody();
        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');
        $dia = RequestValidator::nonEmptyString($body, 'diaSemana') ?: RequestValidator::nonEmptyString($body, 'dia');
        $ini = RequestValidator::nonEmptyString($body, 'horaInicio');
        $fin = RequestValidator::nonEmptyString($body, 'horaFin');

        if ($idPeriodo <= 0 || $dia === '' || $ini === '' || $fin === '') {
            ApiResponse::error('idPeriodo, diaSemana, horaInicio y horaFin son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $res = $this->useCase()->validarCruceAulaDocente(
            $idPeriodo,
            RequestValidator::optionalInt($body, 'idAula'),
            RequestValidator::optionalInt($body, 'idDocente'),
            $dia,
            $ini,
            $fin,
            RequestValidator::positiveInt($body, 'idSeccionIgnorar')
        );

        ApiResponse::success($res, (string)$res['mensaje']);
    }

    public function guardarAula(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->guardarAula($body, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }

    public function guardarSeccionHorario(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->guardarSeccionHorario($body, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }
}
