<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\ReportUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLReportRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class ReportController
{
    private ?ReportUseCase $useCase;

    public function __construct(?ReportUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): ReportUseCase
    {
        return $this->useCase ??= new ReportUseCase(new MySQLReportRepository());
    }

    // CU-31: Constancia de matrícula con QR y Hash SHA-256
    public function emitirConstanciaQr(string $idMatricula): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $data = $this->useCase()->emitirConstanciaQr((int)$idMatricula);
        if (!$data) {
            ApiResponse::error('Matrícula confirmada no encontrada.', 404, 'MATRICULA_NO_ENCONTRADA');
            return;
        }
        if (
            strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE'
            && (int)($data['constancia']['id_estudiante'] ?? 0) !== (int)($auth['idEstudiante'] ?? 0)
        ) {
            ApiResponse::error('Solo puede consultar la constancia de su propia matrícula.', 403, 'ACCESO_DENEGADO');
            return;
        }
        ApiResponse::success($data, 'Constancia oficial con código QR y firma SHA-256 generada.');
    }

    // CU-49: Padrón general de estudiantes
    public function obtenerPadron(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'DOCENTE']) === null) {
            return;
        }

        $estado = isset($_GET['estado']) ? (string)$_GET['estado'] : null;
        $idEscuela = isset($_GET['idEscuela']) ? (int)$_GET['idEscuela'] : null;
        ApiResponse::success($this->useCase()->obtenerPadron($estado, $idEscuela));
    }

    // CU-53: Ranking de sobredemanda por sección
    public function obtenerDemanda(string $idPeriodo): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'DOCENTE']) === null) {
            return;
        }

        ApiResponse::success($this->useCase()->obtenerDemanda((int)$idPeriodo));
    }

    // CU-50: Nómina oficial por sección
    public function obtenerNominaSeccion(string $idSeccion): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'DOCENTE']) === null) {
            return;
        }

        $nomina = $this->useCase()->obtenerNominaSeccion((int)$idSeccion);
        ApiResponse::success([
            'idSeccion' => (int)$idSeccion,
            'totalMatriculados' => count($nomina),
            'estudiantes' => $nomina,
        ]);
    }

    // CU-51: Acta oficial de evaluación con Hash SHA-256
    public function emitirActaEvaluacion(string $idSeccion): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'DOCENTE']) === null) {
            return;
        }

        ApiResponse::success(
            $this->useCase()->emitirActaEvaluacion((int)$idSeccion),
            'Acta oficial sellada criptográficamente.'
        );
    }

    // CU-54: Rendimiento por asignatura en el período
    public function obtenerRendimiento(string $idPeriodo): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'DOCENTE']) === null) {
            return;
        }

        ApiResponse::success($this->useCase()->obtenerRendimiento((int)$idPeriodo));
    }

    // CU-55: Morosidad y deudas del período
    public function obtenerMorosos(string $idPeriodo): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        ApiResponse::success($this->useCase()->obtenerMorosos((int)$idPeriodo));
    }

    // CU-51: Subida de notas de acta (dispara trg_detalle_mat_audit_notas)
    public function registrarNota(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'DOCENTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idDetalle = RequestValidator::positiveInt($body, 'idDetalle');
        if ($idDetalle <= 0) {
            ApiResponse::error('idDetalle es obligatorio.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->registrarNota(
            $idDetalle,
            isset($body['notaTeoria']) && $body['notaTeoria'] !== '' ? (float)$body['notaTeoria'] : null,
            isset($body['notaPractica']) && $body['notaPractica'] !== '' ? (float)$body['notaPractica'] : null,
            isset($body['notaFinal']) && $body['notaFinal'] !== '' ? (float)$body['notaFinal'] : null,
            (int)$auth['idUsuario']
        );
        ApiResponse::fromSpResult($spRes);
    }

    // TX-05 + CURSOR #2: Cierre formal de semestre académico
    public function cerrarSemestre(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');
        if ($idPeriodo <= 0) {
            ApiResponse::error('idPeriodo es obligatorio.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->cerrarSemestre($idPeriodo, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }
}
