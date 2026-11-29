<?php

declare(strict_types=1);

namespace App\Modules\Matricula;

use App\Core\ApiResponse;
use App\Core\AuthMiddleware;
use App\Core\Router;

final class EnrollmentController
{
    private ?EnrollmentRepository $repo = null;

    private function repo(): EnrollmentRepository
    {
        return $this->repo ??= new EnrollmentRepository();
    }

    private function responderSegunSp(array $out): void
    {
        $codigo = (string)($out['codigo'] ?? 'EXITO');
        $mensaje = (string)($out['mensaje'] ?? 'Operación completada.');
        if ($codigo === 'EXITO') {
            ApiResponse::success($out, $mensaje);
            return;
        }
        ApiResponse::error($mensaje, 400, $codigo, $out);
    }

    // TX-01: Matrícula transaccional completa (sp_registrar_matricula_completa)
    public function registrarMatriculaCompleta(): void
    {
        $auth = AuthMiddleware::requireAuth();
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $rol = strtoupper((string)($auth['rol'] ?? ''));
        $idEstudiante = (int)($body['idEstudiante'] ?? 0);
        $idPeriodo = (int)($body['idPeriodo'] ?? 0);
        $secciones = $body['secciones'] ?? $body['listaSecciones'] ?? '';

        if (is_array($secciones)) {
            $secciones = implode(',', array_map('intval', $secciones));
        }

        if ($rol === 'ADMINISTRADOR') {
            $idAdmin = (int)$auth['idUsuario'];
            $numeroRd = isset($body['numeroRd']) ? (string)$body['numeroRd'] : null;
            $autorizarSobrepaso = !empty($body['autorizarSobrepaso']) ? 1 : 0;
            $autorizarCruce = !empty($body['autorizarCruce']) ? 1 : 0;
        } elseif ($rol === 'ESTUDIANTE') {
            $estToken = (int)($auth['idEstudiante'] ?? 0);
            if ($idEstudiante <= 0) {
                $idEstudiante = $estToken;
            }
            if ($estToken <= 0 || $idEstudiante !== $estToken) {
                ApiResponse::error('Un estudiante solo puede registrar su propia matrícula.', 403, 'ACCESO_DENEGADO');
                return;
            }
            $idAdmin = null;
            $numeroRd = null;
            $autorizarSobrepaso = 0;
            $autorizarCruce = 0;
        } else {
            ApiResponse::error('Rol no autorizado para registrar matrícula.', 403, 'ACCESO_DENEGADO');
            return;
        }

        if ($idEstudiante <= 0 || $idPeriodo <= 0 || trim((string)$secciones) === '') {
            ApiResponse::error('idEstudiante, idPeriodo y secciones son obligatorios.', 400);
            return;
        }

        $out = $this->repo()->registrarMatriculaCompleta(
            $idEstudiante,
            $idPeriodo,
            $idAdmin,
            $numeroRd,
            $autorizarSobrepaso,
            $autorizarCruce,
            (string)$secciones
        );
        $this->responderSegunSp($out);
    }

    public function preValidar(): void
    {
        $auth = AuthMiddleware::requireAuth();
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idEstudiante = (int)($body['idEstudiante'] ?? ($auth['idEstudiante'] ?? 0));
        $idPeriodo = (int)($body['idPeriodo'] ?? 0);
        $idMatricula = isset($body['idMatricula']) ? (int)$body['idMatricula'] : null;
        $idSeccion = isset($body['idSeccion']) ? (int)$body['idSeccion'] : null;
        $idCurso = isset($body['idCurso']) ? (int)$body['idCurso'] : null;

        if ($idEstudiante <= 0 || $idPeriodo <= 0) {
            ApiResponse::error('idEstudiante e idPeriodo son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $idEstudiante !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Acceso denegado.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success(
            $this->repo()->preValidarMatricula($idEstudiante, $idPeriodo, $idMatricula, $idSeccion, $idCurso)
        );
    }

    public function crearPendiente(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->crearMatriculaPendiente(
            (int)($body['idEstudiante'] ?? 0),
            (int)($body['idPeriodo'] ?? 0),
            isset($body['idAdmin']) ? (int)$body['idAdmin'] : null,
            isset($body['numeroRd']) ? (string)$body['numeroRd'] : null
        );
        $this->responderSegunSp($out);
    }

    public function confirmar(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->confirmarMatricula(
            (int)($body['idMatricula'] ?? 0),
            isset($body['idAdmin']) ? (int)$body['idAdmin'] : null
        );
        $this->responderSegunSp($out);
    }

    public function inscribirCurso(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->inscribirCurso((int)($body['idMatricula'] ?? 0), (int)($body['idSeccion'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function retirarCurso(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idAdmin = strtoupper((string)($auth['rol'] ?? '')) === 'ADMINISTRADOR' ? (int)$auth['idUsuario'] : null;
        $motivo = isset($body['motivo']) ? (string)$body['motivo'] : null;

        $out = $this->repo()->retirarCurso(
            (int)($body['idMatricula'] ?? 0),
            (int)($body['idSeccion'] ?? 0),
            $idAdmin,
            $motivo
        );
        $this->responderSegunSp($out);
    }

    public function anular(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $out = $this->repo()->anularMatricula(
            (int)($body['idMatricula'] ?? 0),
            (int)$auth['idUsuario'],
            (string)($body['motivo'] ?? 'Anulación administrativa')
        );
        $this->responderSegunSp($out);
    }

    public function aplicarExcepcion(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $out = $this->repo()->aplicarExcepcion(
            (int)($body['idMatricula'] ?? 0),
            (int)$auth['idUsuario'],
            (string)($body['tipoExcepcion'] ?? ''),
            (string)($body['numeroRd'] ?? ''),
            (string)($body['descripcion'] ?? ''),
            (int)($body['creditosExtra'] ?? 0)
        );
        $this->responderSegunSp($out);
    }

    public function consultarMatricula(string $idEstudiante, string $idPeriodo): void
    {
        ApiResponse::success($this->repo()->consultarMatricula((int)$idEstudiante, (int)$idPeriodo));
    }

    public function ingresarCola(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->ingresarCola((int)($body['idEstudiante'] ?? 0), (int)($body['idPeriodo'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function atenderSiguienteCola(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->atenderSiguienteCola(
            (int)($body['idPeriodo'] ?? 0),
            (int)($body['maxEnTurno'] ?? 30)
        );
        $this->responderSegunSp($out);
    }

    public function finalizarTurnoCola(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->finalizarTurnoCola((int)($body['idCola'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function abandonarCola(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->abandonarCola((int)($body['idEstudiante'] ?? 0), (int)($body['idPeriodo'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function consultarPosicionCola(string $idEstudiante, string $idPeriodo): void
    {
        ApiResponse::success($this->repo()->consultarPosicionCola((int)$idEstudiante, (int)$idPeriodo));
    }

    public function gestionarListaEspera(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $accion = strtoupper(trim((string)($body['accion'] ?? '')));
        $idMatricula = (int)($body['idMatricula'] ?? 0);
        $idSeccion = (int)($body['idSeccion'] ?? 0);

        if ($accion === '' || $idMatricula <= 0 || $idSeccion <= 0) {
            ApiResponse::error('accion, idMatricula e idSeccion son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $out = $this->repo()->gestionarListaEspera($accion, $idMatricula, $idSeccion);
        $this->responderSegunSp($out);
    }

    public function inscribirListaEspera(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $out = $this->repo()->inscribirListaEspera((int)($body['idMatricula'] ?? 0), (int)($body['idSeccion'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function cancelarListaEspera(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $out = $this->repo()->cancelarListaEspera((int)($body['idMatricula'] ?? 0), (int)($body['idSeccion'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function promoverListaEspera(): void
    {
        $body = Router::getJsonBody();
        $out = $this->repo()->promoverListaEspera((int)($body['idSeccion'] ?? 0));
        $this->responderSegunSp($out);
    }

    public function consultarListaEspera(string $idMatricula): void
    {
        ApiResponse::success($this->repo()->consultarListaEspera((int)$idMatricula));
    }
}
