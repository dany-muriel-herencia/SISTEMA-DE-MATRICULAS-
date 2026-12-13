<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\AcademicUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLAcademicRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class AcademicController
{
    private ?AcademicUseCase $useCase;

    public function __construct(?AcademicUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): AcademicUseCase
    {
        return $this->useCase ??= new AcademicUseCase(new MySQLAcademicRepository());
    }

    public function listarFacultades(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $incluirInactivas = isset($_GET['incluirInactivas']) && (string)$_GET['incluirInactivas'] === '1';
        ApiResponse::success($this->useCase()->listarFacultades($incluirInactivas));
    }

    public function listarPlanes(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $idEscuela = isset($_GET['idEscuela']) ? (int)$_GET['idEscuela'] : null;
        ApiResponse::success($this->useCase()->listarPlanes($idEscuela));
    }

    public function listarPeriodos(): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        ApiResponse::success($this->useCase()->listarPeriodos());
    }

    public function obtenerMalla(string $idPlan): void
    {
        if (AuthMiddleware::requireAuth() === null) {
            return;
        }
        $ciclo = isset($_GET['ciclo']) ? (int)$_GET['ciclo'] : null;
        ApiResponse::success($this->useCase()->obtenerMalla((int)$idPlan, $ciclo));
    }

    public function obtenerPeriodoActivo(): void
    {
        ApiResponse::success($this->useCase()->obtenerPeriodoActivo());
    }

    public function validarPrerrequisitos(): void
    {
        $body = Router::getJsonBody();
        $idEstudiante = RequestValidator::positiveInt($body, 'idEstudiante');
        $idCurso = RequestValidator::positiveInt($body, 'idCurso');

        if ($idEstudiante <= 0 || $idCurso <= 0) {
            ApiResponse::error('idEstudiante e idCurso son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        ApiResponse::success($this->useCase()->validarPrerrequisitos($idEstudiante, $idCurso));
    }

    public function guardarEstructura(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->guardarEstructura($body, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }
}
