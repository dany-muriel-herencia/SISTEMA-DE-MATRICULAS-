<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\RectificationUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLRectificationRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class RectificationController
{
    private ?RectificationUseCase $useCase;

    public function __construct(?RectificationUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): RectificationUseCase
    {
        return $this->useCase ??= new RectificationUseCase(new MySQLRectificationRepository());
    }

    public function listarPendientes(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $idPeriodo = isset($_GET['idPeriodo']) ? (int)$_GET['idPeriodo'] : null;
        ApiResponse::success($this->useCase()->listarPendientes($idPeriodo));
    }

    public function solicitar(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idMatricula = RequestValidator::positiveInt($body, 'idMatricula');
        $spRes = $this->useCase()->solicitar(
            $idMatricula,
            RequestValidator::nonEmptyString($body, 'tipoMovimiento'),
            RequestValidator::optionalInt($body, 'idSeccionOrigen'),
            RequestValidator::optionalInt($body, 'idSeccionDestino')
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function aprobar(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->procesar(
            RequestValidator::positiveInt($body, 'idRectificacion'),
            (int)$auth['idUsuario'],
            'APROBAR',
            RequestValidator::optionalString($body, 'observaciones')
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function rechazar(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->procesar(
            RequestValidator::positiveInt($body, 'idRectificacion'),
            (int)$auth['idUsuario'],
            'RECHAZAR',
            RequestValidator::optionalString($body, 'observaciones') ?? 'Rechazado por administración'
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function procesar(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->procesar(
            RequestValidator::positiveInt($body, 'idRectificacion'),
            (int)$auth['idUsuario'],
            RequestValidator::nonEmptyString($body, 'decision'),
            RequestValidator::optionalString($body, 'observaciones')
        );
        ApiResponse::fromSpResult($spRes);
    }
}
