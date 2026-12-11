<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\StudentUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLStudentRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class StudentController
{
    private ?StudentUseCase $useCase;

    public function __construct(?StudentUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): StudentUseCase
    {
        return $this->useCase ??= new StudentUseCase(new MySQLStudentRepository());
    }

    public function listar(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $estado = isset($_GET['estado']) ? (string)$_GET['estado'] : null;
        $idEscuela = isset($_GET['idEscuela']) ? (int)$_GET['idEscuela'] : null;
        $busqueda = isset($_GET['q']) ? (string)$_GET['q'] : null;

        ApiResponse::success($this->useCase()->listar($estado, $idEscuela, $busqueda));
    }

    public function obtenerKardex(string $idEstudiante): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $id = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $id !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Solo puede consultar su propio kárdex.', 403, 'ACCESO_DENEGADO');
            return;
        }

        $data = $this->useCase()->obtenerKardex($id);
        if (!$data) {
            ApiResponse::error('Estudiante no encontrado.', 404, 'ESTUDIANTE_NO_ENCONTRADO');
            return;
        }
        ApiResponse::success($data);
    }

    public function obtenerFichaMedica(string $idEstudiante): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $id = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $id !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Solo puede consultar su propia ficha médica.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success($this->useCase()->obtenerFichaMedica($id));
    }

    public function guardar(?string $idEstudianteParam = null): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        if ($idEstudianteParam !== null && (int)$idEstudianteParam > 0) {
            $body['idEstudiante'] = (int)$idEstudianteParam;
        }

        $spRes = $this->useCase()->guardarEstudianteFicha($body, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }

    public function aplicarResolucion(string $idEstudiante): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->aplicarResolucion((int)$idEstudiante, $body, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }

    public function registrarHistorialCurso(string $idEstudiante): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $body['idCurso'] = RequestValidator::positiveInt($body, 'idCurso');
        $body['estado'] = RequestValidator::nonEmptyString($body, 'estado');

        $spRes = $this->useCase()->registrarHistorialCurso((int)$idEstudiante, $body, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }
}
