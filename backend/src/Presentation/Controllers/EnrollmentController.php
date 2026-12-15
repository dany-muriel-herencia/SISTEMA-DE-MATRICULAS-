<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\EnrollmentUseCase;
use App\Infrastructure\Config\ColaConfigStore;
use App\Infrastructure\Persistence\Repositories\MySQLEnrollmentRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class EnrollmentController
{
    private ?EnrollmentUseCase $useCase;

    public function __construct(?EnrollmentUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): EnrollmentUseCase
    {
        return $this->useCase ??= new EnrollmentUseCase(new MySQLEnrollmentRepository());
    }

    private function sincronizarColaAutomatica(int $idPeriodo): void
    {
        if ($idPeriodo <= 0) {
            return;
        }

        $cfg = ColaConfigStore::get();
        if ($cfg['modo'] !== 'AUTOMATICO') {
            return;
        }

        $this->useCase()->expirarTurnosCola($idPeriodo, (int)$cfg['minutosTurno']);
        $cupos = max(1, (int)$cfg['maxSimultaneos']);
        for ($i = 0; $i < $cupos; $i++) {
            $res = $this->useCase()->atenderSiguienteCola($idPeriodo, $cupos);
            if (!$res->ok) {
                break;
            }
        }
    }

    // TX-01: Matrícula transaccional completa (sp_registrar_matricula_completa)
    public function registrarMatriculaCompleta(): void
    {
        $auth = AuthMiddleware::requireAuth();
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idPeriodo = (int)($body['idPeriodo'] ?? 0);
        $rol = strtoupper((string)($auth['rol'] ?? ''));

        if ($idPeriodo > 0 && $rol === 'ESTUDIANTE') {
            $this->sincronizarColaAutomatica($idPeriodo);
        }

        $out = $this->useCase()->registrarMatriculaCompleta($body, $auth);
        if ($out['result']->ok && $idPeriodo > 0) {
            $this->sincronizarColaAutomatica($idPeriodo);
        }

        ApiResponse::fromSpResult($out['result'], (int)$out['status']);
    }

    public function preValidar(): void
    {
        $auth = AuthMiddleware::requireAuth();
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idEstudiante = RequestValidator::positiveInt($body, 'idEstudiante') ?: (int)($auth['idEstudiante'] ?? 0);
        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');

        if ($idEstudiante <= 0 || $idPeriodo <= 0) {
            ApiResponse::error('idEstudiante e idPeriodo son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $idEstudiante !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Acceso denegado.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success(
            $this->useCase()->preValidar(
                $idEstudiante,
                $idPeriodo,
                RequestValidator::optionalInt($body, 'idMatricula'),
                RequestValidator::optionalInt($body, 'idSeccion'),
                RequestValidator::optionalInt($body, 'idCurso')
            )
        );
    }

    public function crearPendiente(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idAdmin = strtoupper((string)($auth['rol'] ?? '')) === 'ADMINISTRADOR' ? (int)$auth['idUsuario'] : null;
        $spRes = $this->useCase()->crearPendiente(
            RequestValidator::positiveInt($body, 'idEstudiante'),
            RequestValidator::positiveInt($body, 'idPeriodo'),
            $idAdmin,
            RequestValidator::optionalString($body, 'numeroRd')
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function confirmar(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->confirmar(RequestValidator::positiveInt($body, 'idMatricula'), (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }

    public function inscribirCurso(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->inscribirCurso(
            RequestValidator::positiveInt($body, 'idMatricula'),
            RequestValidator::positiveInt($body, 'idSeccion')
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function retirarCurso(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->retirarCurso(
            RequestValidator::positiveInt($body, 'idMatricula'),
            RequestValidator::positiveInt($body, 'idSeccion'),
            (int)$auth['idUsuario'],
            RequestValidator::optionalString($body, 'motivo')
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function anular(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->anularMatricula(
            RequestValidator::positiveInt($body, 'idMatricula'),
            (int)$auth['idUsuario'],
            RequestValidator::nonEmptyString($body, 'motivo') ?: 'Anulación administrativa'
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function aplicarExcepcion(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->aplicarExcepcion(
            RequestValidator::positiveInt($body, 'idMatricula'),
            (int)$auth['idUsuario'],
            RequestValidator::nonEmptyString($body, 'tipoExcepcion'),
            RequestValidator::nonEmptyString($body, 'numeroRd'),
            RequestValidator::nonEmptyString($body, 'descripcion'),
            (int)($body['creditosExtra'] ?? 0)
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function consultarMatricula(string $idEstudiante, string $idPeriodo): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $idEst = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $idEst !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Solo puede consultar su propia matrícula.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success($this->useCase()->consultarMatricula($idEst, (int)$idPeriodo));
    }

    public function listarOfertaEstudiante(string $idEstudiante, string $idPeriodo): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $idEst = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $idEst !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Acceso denegado.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success($this->useCase()->listarOfertaEstudiante($idEst, (int)$idPeriodo));
    }

    public function obtenerConfigCola(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']) === null) {
            return;
        }

        ApiResponse::success(ColaConfigStore::get());
    }

    public function guardarConfigCola(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $cfg = ColaConfigStore::save($body);
        $idPeriodo = RequestValidator::optionalInt($body, 'idPeriodo') ?? 0;

        if ($cfg['modo'] === 'AUTOMATICO' && $idPeriodo > 0) {
            $this->sincronizarColaAutomatica($idPeriodo);
        }

        ApiResponse::success($cfg, 'Configuración de Cola 1 actualizada.');
    }

    public function listarColaPeriodo(string $idPeriodo): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $idPer = (int)$idPeriodo;
        $this->sincronizarColaAutomatica($idPer);
        ApiResponse::success($this->useCase()->listarColaPeriodo($idPer));
    }

    public function ingresarCola(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $rol = strtoupper((string)($auth['rol'] ?? ''));
        $idEst = RequestValidator::positiveInt($body, 'idEstudiante') ?: (int)($auth['idEstudiante'] ?? 0);
        if ($rol === 'ESTUDIANTE' && $idEst !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Solo puede ingresar a la cola con su propio código.', 403, 'ACCESO_DENEGADO');
            return;
        }

        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');
        $idAdmin = $rol === 'ADMINISTRADOR' ? (int)$auth['idUsuario'] : null;
        $spRes = $this->useCase()->ingresarOPriorizarCola($idEst, $idPeriodo, $idAdmin);

        if ($idPeriodo > 0 && ($spRes->ok || $spRes->codigo === 'YA_EN_COLA')) {
            $this->sincronizarColaAutomatica($idPeriodo);
        }

        ApiResponse::fromSpResult($spRes);
    }

    public function priorizarCola(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->ingresarOPriorizarCola(
            RequestValidator::positiveInt($body, 'idEstudiante'),
            RequestValidator::positiveInt($body, 'idPeriodo'),
            (int)$auth['idUsuario']
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function atenderSiguienteCola(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->atenderSiguienteCola(
            RequestValidator::positiveInt($body, 'idPeriodo'),
            (int)($body['maxEnTurno'] ?? 30)
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function darPaseCola(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->darPaseCola(RequestValidator::positiveInt($body, 'idCola'));
        ApiResponse::fromSpResult($spRes);
    }

    public function finalizarTurnoCola(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idPeriodo = RequestValidator::optionalInt($body, 'idPeriodo') ?? 0;
        $spRes = $this->useCase()->finalizarTurnoCola(RequestValidator::positiveInt($body, 'idCola'));
        if ($spRes->ok && $idPeriodo > 0) {
            $this->sincronizarColaAutomatica($idPeriodo);
        }
        ApiResponse::fromSpResult($spRes);
    }

    public function abandonarCola(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idEst = RequestValidator::positiveInt($body, 'idEstudiante') ?: (int)($auth['idEstudiante'] ?? 0);
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $idEst !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Acceso denegado.', 403, 'ACCESO_DENEGADO');
            return;
        }

        $idPeriodo = RequestValidator::positiveInt($body, 'idPeriodo');
        $spRes = $this->useCase()->abandonarCola($idEst, $idPeriodo);
        if ($spRes->ok && $idPeriodo > 0) {
            $this->sincronizarColaAutomatica($idPeriodo);
        }
        ApiResponse::fromSpResult($spRes);
    }

    public function expirarTurnosCola(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $spRes = $this->useCase()->expirarTurnosCola(
            RequestValidator::positiveInt($body, 'idPeriodo'),
            (int)($body['minutos'] ?? 15)
        );
        ApiResponse::fromSpResult($spRes);
    }

    public function consultarPosicionCola(string $idEstudiante, string $idPeriodo): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $idEst = (int)$idEstudiante;
        if (strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE' && $idEst !== (int)($auth['idEstudiante'] ?? 0)) {
            ApiResponse::error('Acceso denegado.', 403, 'ACCESO_DENEGADO');
            return;
        }

        $idPer = (int)$idPeriodo;
        $this->sincronizarColaAutomatica($idPer);

        $pos = $this->useCase()->consultarPosicionCola($idEst, $idPer);
        $cfg = ColaConfigStore::get();
        if ($pos !== null) {
            $pos['modo_cola'] = $cfg['modo'];
            $pos['minutos_turno'] = (int)$cfg['minutosTurno'];
            $pos['max_simultaneos'] = (int)$cfg['maxSimultaneos'];
            $pos['segundos_restantes'] = ($cfg['modo'] === 'AUTOMATICO' && ($pos['estado_cola'] ?? '') === 'EN_TURNO')
                ? max(0, ((int)$cfg['minutosTurno'] * 60) - (int)($pos['segundos_en_turno'] ?? 0))
                : null;
        }

        ApiResponse::success($pos);
    }

    public function gestionarListaEspera(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        $accion = strtoupper(RequestValidator::nonEmptyString($body, 'accion'));
        $idMatricula = RequestValidator::positiveInt($body, 'idMatricula');
        $idSeccion = RequestValidator::positiveInt($body, 'idSeccion');

        if ($accion === '' || $idMatricula <= 0 || $idSeccion <= 0) {
            ApiResponse::error('accion, idMatricula e idSeccion son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        ApiResponse::fromSpResult($this->useCase()->gestionarListaEspera($accion, $idMatricula, $idSeccion));
    }

    public function inscribirListaEspera(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idMat = RequestValidator::positiveInt($body, 'idMatricula');
        if (
            strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE'
            && !$this->useCase()->matriculaPerteneceAEstudiante($idMat, (int)($auth['idEstudiante'] ?? 0))
        ) {
            ApiResponse::error('Solo puede inscribir en lista de espera sobre su propia matrícula.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::fromSpResult(
            $this->useCase()->gestionarListaEspera(
                'INSCRIBIR',
                $idMat,
                RequestValidator::positiveInt($body, 'idSeccion')
            )
        );
    }

    public function cancelarListaEspera(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idMat = RequestValidator::positiveInt($body, 'idMatricula');
        if (
            strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE'
            && !$this->useCase()->matriculaPerteneceAEstudiante($idMat, (int)($auth['idEstudiante'] ?? 0))
        ) {
            ApiResponse::error('Solo puede cancelar su propia lista de espera.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::fromSpResult(
            $this->useCase()->gestionarListaEspera(
                'CANCELAR',
                $idMat,
                RequestValidator::positiveInt($body, 'idSeccion')
            )
        );
    }

    public function promoverListaEspera(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $body = Router::getJsonBody();
        ApiResponse::fromSpResult($this->useCase()->promoverListaEspera(RequestValidator::positiveInt($body, 'idSeccion')));
    }

    public function consultarListaEspera(string $idMatricula): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR', 'ESTUDIANTE']);
        if ($auth === null) {
            return;
        }

        $idMat = (int)$idMatricula;
        if (
            strtoupper((string)($auth['rol'] ?? '')) === 'ESTUDIANTE'
            && !$this->useCase()->matriculaPerteneceAEstudiante($idMat, (int)($auth['idEstudiante'] ?? 0))
        ) {
            ApiResponse::error('Acceso denegado a lista de espera ajena.', 403, 'ACCESO_DENEGADO');
            return;
        }

        ApiResponse::success($this->useCase()->consultarListaEspera($idMat));
    }
}
