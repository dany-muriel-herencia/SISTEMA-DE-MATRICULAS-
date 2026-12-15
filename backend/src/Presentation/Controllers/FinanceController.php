<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\FinanceUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLFinanceRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class FinanceController
{
    private ?FinanceUseCase $useCase;

    public function __construct(?FinanceUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): FinanceUseCase
    {
        return $this->useCase ??= new FinanceUseCase(new MySQLFinanceRepository());
    }

    public function listarConceptos(): void
    {
        $soloVigentes = !isset($_GET['todos']) || $_GET['todos'] !== '1';
        ApiResponse::success($this->useCase()->listarConceptos($soloVigentes));
    }

    public function listarDeudasEstudiante(string $idEstudiante): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $id = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $id !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Solo puede consultar sus propias deudas.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success($this->useCase()->listarDeudasEstudiante($id));
    }

    public function listarComprobantesEstudiante(string $idEstudiante): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $id = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $id !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Solo puede consultar sus propios comprobantes.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success($this->useCase()->listarComprobantesEstudiante($id));
    }

    public function listarMorosos(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $idPeriodo = isset($_GET['idPeriodo']) ? (int)$_GET['idPeriodo'] : null;
        ApiResponse::success($this->useCase()->listarMorosos($idPeriodo));
    }

    public function listarSeguimiento(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $idPeriodo = isset($_GET['idPeriodo']) && (int)$_GET['idPeriodo'] > 0 ? (int)$_GET['idPeriodo'] : null;
        $idFacultad = isset($_GET['idFacultad']) && (int)$_GET['idFacultad'] > 0 ? (int)$_GET['idFacultad'] : null;
        $idEscuela = isset($_GET['idEscuela']) && (int)$_GET['idEscuela'] > 0 ? (int)$_GET['idEscuela'] : null;
        $estado = isset($_GET['estado']) && trim((string)$_GET['estado']) !== '' ? (string)$_GET['estado'] : null;
        $busqueda = isset($_GET['q']) && trim((string)$_GET['q']) !== '' ? (string)$_GET['q'] : null;

        ApiResponse::success($this->useCase()->listarSeguimiento($idPeriodo, $idEscuela, $estado, $busqueda, $idFacultad));
    }

    public function obtenerResumen(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $idPeriodo = isset($_GET['idPeriodo']) && (int)$_GET['idPeriodo'] > 0 ? (int)$_GET['idPeriodo'] : null;
        $idFacultad = isset($_GET['idFacultad']) && (int)$_GET['idFacultad'] > 0 ? (int)$_GET['idFacultad'] : null;
        $idEscuela = isset($_GET['idEscuela']) && (int)$_GET['idEscuela'] > 0 ? (int)$_GET['idEscuela'] : null;
        ApiResponse::success($this->useCase()->obtenerResumen($idPeriodo, $idFacultad, $idEscuela));
    }

    public function guardarConcepto(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        ApiResponse::fromSpResult($this->useCase()->guardarConcepto($body, (int)$auth['idUsuario']));
    }

    // CURSOR #1: Generación masiva de cuotas del semestre
    public function generarCuotas(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idConcepto = RequestValidator::positiveInt($body, 'idConcepto');
        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');
        if ($idConcepto <= 0 || $idPeriodo <= 0) {
            ApiResponse::error('idConcepto e idPeriodo son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->generarCuotasMasivas(
            $idConcepto,
            $idPeriodo,
            RequestValidator::optionalString($body, 'fechaVencimiento'),
            (int)$auth['idUsuario']
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function emitirDeudaIndividual(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idEstudiante = RequestValidator::positiveInt($body, 'idEstudiante');
        $idConcepto = RequestValidator::positiveInt($body, 'idConcepto');
        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');
        if ($idEstudiante <= 0 || $idConcepto <= 0 || $idPeriodo <= 0) {
            ApiResponse::error('idEstudiante, idConcepto e idPeriodo son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->emitirDeudaIndividual(
            $idEstudiante,
            $idConcepto,
            $idPeriodo,
            RequestValidator::optionalString($body, 'fechaVencimiento'),
            (int)$auth['idUsuario']
        );
        ApiResponse::fromSpResult($spRes);
    }

    // TX-03: Registro transaccional de pago + boleta con hash_qr
    public function registrarPago(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idDeuda = RequestValidator::positiveInt($body, 'idDeuda');
        $monto = (float)($body['monto'] ?? 0);
        $metodo = strtoupper((string)($body['metodo'] ?? 'VENTANILLA'));
        $nroOperacion = RequestValidator::nonEmptyString($body, 'nroOperacion') ?: ('OP-' . date('YmdHis') . '-' . random_int(100, 999));

        if ($idDeuda <= 0 || $monto <= 0) {
            ApiResponse::error('idDeuda y monto mayor a 0 son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->registrarPago($idDeuda, (int)$auth['idUsuario'], $monto, $metodo, $nroOperacion);
        ApiResponse::fromSpResult($spRes);
    }
}
