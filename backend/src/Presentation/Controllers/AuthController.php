<?php

declare(strict_types=1);

namespace App\Presentation\Controllers;

use App\Application\UseCases\AuthUseCase;
use App\Infrastructure\Persistence\Repositories\MySQLAuthRepository;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

final class AuthController
{
    private ?AuthUseCase $useCase;

    public function __construct(?AuthUseCase $useCase = null)
    {
        $this->useCase = $useCase;
    }

    private function useCase(): AuthUseCase
    {
        return $this->useCase ??= new AuthUseCase(new MySQLAuthRepository());
    }

    // CU-01: Login con SP transaccional (sp_validar_login)
    public function login(): void
    {
        $body = Router::getJsonBody();
        $identificador = trim((string)($body['identificador'] ?? $body['correo'] ?? $body['email'] ?? $body['usuario'] ?? ''));
        $password = (string)($body['password'] ?? '');

        $res = $this->useCase()->login($identificador, $password);
        if (!$res['ok']) {
            ApiResponse::error((string)$res['mensaje'], (int)$res['status'], (string)$res['codigo']);
            return;
        }

        ApiResponse::success([
            'token' => $res['token'],
            'usuario' => $res['usuario'],
        ], 'Autenticación exitosa.');
    }

    // CU-02: Logout
    public function logout(): void
    {
        ApiResponse::success(null, 'Sesión cerrada correctamente.');
    }

    public function miPerfil(): void
    {
        $claims = AuthMiddleware::requireAuth();
        if ($claims === null) {
            return;
        }
        ApiResponse::success($claims);
    }

    // CU-06: Listar usuarios y KPIs desde v_usuarios_seguridad
    public function listarUsuarios(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $estado = isset($_GET['estado']) ? (string)$_GET['estado'] : null;
        $idRol = isset($_GET['idRol']) ? (int)$_GET['idRol'] : null;
        $busqueda = isset($_GET['q']) ? (string)$_GET['q'] : null;

        ApiResponse::success($this->useCase()->listarUsuariosConKpis($estado, $idRol, $busqueda));
    }

    public function listarRoles(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        ApiResponse::success($this->useCase()->listarRoles());
    }

    // CU-03, CU-04, CU-05, CU-06: Alta/Edición de usuario vía sp_guardar_usuario_seguridad
    public function guardarUsuario(?string $idUsuarioParam = null): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idRaw = $idUsuarioParam !== null ? (int)$idUsuarioParam : RequestValidator::positiveInt($body, 'idUsuario');
        $idUsuario = $idRaw > 0 ? $idRaw : null;

        $spRes = $this->useCase()->guardarUsuario(
            $idUsuario,
            RequestValidator::optionalString($body, 'codigo'),
            RequestValidator::optionalString($body, 'email') ?? RequestValidator::optionalString($body, 'correo'),
            RequestValidator::optionalString($body, 'password'),
            RequestValidator::optionalString($body, 'nombres'),
            RequestValidator::optionalString($body, 'apellidos'),
            RequestValidator::optionalString($body, 'dni'),
            RequestValidator::optionalInt($body, 'idRol'),
            RequestValidator::optionalString($body, 'estado'),
            (int)$auth['idUsuario']
        );

        ApiResponse::fromSpResult($spRes);
    }

    public function cambiarEstadoUsuario(string $idUsuario): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $estado = RequestValidator::nonEmptyString($body, 'estado');
        if ((int)$idUsuario <= 0 || $estado === '') {
            ApiResponse::error('idUsuario y estado son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->cambiarEstadoUsuario((int)$idUsuario, $estado, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }

    // CU-05: Asignar rol
    public function asignarRol(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idUsuario = RequestValidator::positiveInt($body, 'idUsuario');
        $idRol = RequestValidator::positiveInt($body, 'idRol');
        if ($idUsuario <= 0 || $idRol <= 0) {
            ApiResponse::error('idUsuario e idRol son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $spRes = $this->useCase()->asignarRol($idUsuario, $idRol, (int)$auth['idUsuario']);
        ApiResponse::fromSpResult($spRes);
    }

    // CU-07: Auditoría
    public function listarAuditoria(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $limite = isset($_GET['limite']) ? (int)$_GET['limite'] : 100;
        $modulo = isset($_GET['modulo']) ? (string)$_GET['modulo'] : null;
        $tabla = isset($_GET['tabla']) ? (string)$_GET['tabla'] : null;

        ApiResponse::success($this->useCase()->listarAuditoria($limite, $modulo, $tabla));
    }
}
