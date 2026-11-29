<?php

declare(strict_types=1);

namespace App\Modules\Auth;

use App\Core\ApiResponse;
use App\Core\AuthMiddleware;
use App\Core\Router;

final class AuthController
{
    private ?AuthRepository $repo = null;

    private function repo(): AuthRepository
    {
        return $this->repo ??= new AuthRepository();
    }

    // CU-01: Login con bloqueo al 3er intento fallido
    public function login(): void
    {
        $body = Router::getJsonBody();
        $identificador = trim((string)($body['correo'] ?? $body['email'] ?? $body['usuario'] ?? ''));
        $password = (string)($body['password'] ?? '');

        if ($identificador === '' || $password === '') {
            ApiResponse::error('Debe ingresar su correo/código institucional y contraseña.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $user = $this->repo()->buscarPorEmailOCodigo($identificador);
        if (!$user) {
            ApiResponse::error('Credenciales inválidas.', 401, 'CREDENCIALES_INVALIDAS');
            return;
        }

        if ($user['estado'] === 'BLOQUEADO') {
            ApiResponse::error('Cuenta bloqueada por superar 3 intentos fallidos. Contacte a OTI.', 403, 'CUENTA_BLOQUEADA');
            return;
        }

        if ($user['estado'] === 'INACTIVO') {
            ApiResponse::error('Su cuenta se encuentra inactiva. Contacte a OTI.', 403, 'CUENTA_INACTIVA');
            return;
        }

        $hash = (string)$user['password_hash'];
        $passwordValido = password_verify($password, $hash)
            || hash_equals($hash, hash('sha256', $password))
            || hash_equals($hash, $password);

        if (!$passwordValido) {
            $nuevoEstado = $this->repo()->registrarIntentoFallido((int)$user['id_usuario'], (int)$user['intentos_fallidos']);
            $this->repo()->registrarAuditoria((int)$user['id_usuario'], 'AUTH', 'LOGIN_FALLIDO', 'usuarios', (int)$user['id_usuario'], "Estado resultante: {$nuevoEstado}");
            ApiResponse::error('Contraseña incorrecta.', 401, $nuevoEstado === 'BLOQUEADO' ? 'CUENTA_BLOQUEADA' : 'CREDENCIALES_INVALIDAS');
            return;
        }

        $this->repo()->registrarAccesoExitoso((int)$user['id_usuario']);
        $this->repo()->registrarAuditoria((int)$user['id_usuario'], 'AUTH', 'LOGIN_EXITOSO', 'usuarios', (int)$user['id_usuario'], 'Inicio de sesión');

        $token = AuthMiddleware::generateToken([
            'idUsuario' => (int)$user['id_usuario'],
            'idEstudiante' => $user['id_estudiante'] ? (int)$user['id_estudiante'] : null,
            'idRol' => (int)$user['id_rol'],
            'rol' => $user['nombre_rol'],
            'correo' => $user['email_institucional'],
        ]);

        unset($user['password_hash']);
        ApiResponse::success([
            'token' => $token,
            'usuario' => $user,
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

    // CU-06: Listar cuentas de usuario + KPIs desde v_usuarios_seguridad
    public function listarUsuarios(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $estado = isset($_GET['estado']) ? (string)$_GET['estado'] : null;
        $idRol = isset($_GET['idRol']) ? (int)$_GET['idRol'] : null;
        $busqueda = isset($_GET['q']) ? (string)$_GET['q'] : null;

        ApiResponse::success([
            'usuarios' => $this->repo()->listarUsuarios($estado, $idRol, $busqueda),
            'kpis' => $this->repo()->obtenerKpisSeguridad(),
        ]);
    }

    public function listarRoles(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        ApiResponse::success($this->repo()->listarRoles());
    }

    // CU-03, CU-04, CU-05, CU-06: Upsert de usuario vía sp_guardar_usuario_seguridad
    public function guardarUsuario(?string $idUsuarioParam = null): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idUsuarioRaw = $idUsuarioParam !== null ? (int)$idUsuarioParam : (int)($body['idUsuario'] ?? 0);
        $idUsuario = $idUsuarioRaw > 0 ? $idUsuarioRaw : null;

        $passwordPlain = trim((string)($body['password'] ?? ''));
        $passwordHash = $passwordPlain !== '' ? password_hash($passwordPlain, PASSWORD_BCRYPT) : null;

        $out = $this->repo()->guardarUsuarioSeguridad(
            $idUsuario,
            isset($body['codigo']) ? (string)$body['codigo'] : null,
            isset($body['email']) ? (string)$body['email'] : (isset($body['correo']) ? (string)$body['correo'] : null),
            $passwordHash,
            isset($body['nombres']) ? (string)$body['nombres'] : null,
            isset($body['apellidos']) ? (string)$body['apellidos'] : null,
            isset($body['dni']) ? (string)$body['dni'] : null,
            isset($body['idRol']) ? (int)$body['idRol'] : null,
            isset($body['estado']) ? (string)$body['estado'] : null,
            (int)$auth['idUsuario']
        );

        $codigo = (string)($out['codigo'] ?? 'ERROR');
        $mensaje = (string)($out['mensaje'] ?? 'No se pudo guardar el usuario.');
        if ($codigo === 'EXITO') {
            ApiResponse::success($out, $mensaje);
            return;
        }
        ApiResponse::error($mensaje, 400, $codigo, $out);
    }

    // CU-06: Switch de estado (ACTIVO / INACTIVO / BLOQUEADO)
    public function cambiarEstadoUsuario(string $idUsuario): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $estado = strtoupper(trim((string)($body['estado'] ?? '')));
        if ((int)$idUsuario <= 0 || $estado === '') {
            ApiResponse::error('idUsuario y estado son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $out = $this->repo()->guardarUsuarioSeguridad(
            (int)$idUsuario,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            $estado,
            (int)$auth['idUsuario']
        );

        $codigo = (string)($out['codigo'] ?? 'ERROR');
        $mensaje = (string)($out['mensaje'] ?? 'No se pudo cambiar el estado.');
        if ($codigo === 'EXITO') {
            ApiResponse::success($out, $mensaje);
            return;
        }
        ApiResponse::error($mensaje, 400, $codigo, $out);
    }

    // CU-05: Asignar rol a usuario vía sp_guardar_usuario_seguridad (+ trigger auditoría)
    public function asignarRol(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $idUsuario = (int)($body['idUsuario'] ?? 0);
        $idRol = (int)($body['idRol'] ?? 0);

        if ($idUsuario <= 0 || $idRol <= 0) {
            ApiResponse::error('idUsuario e idRol son obligatorios.', 400, 'DATOS_INCOMPLETOS');
            return;
        }

        $out = $this->repo()->asignarRol($idUsuario, $idRol, (int)$auth['idUsuario']);
        $codigo = (string)($out['codigo'] ?? 'ERROR');
        $mensaje = (string)($out['mensaje'] ?? 'No se pudo actualizar el rol.');
        if ($codigo === 'EXITO') {
            ApiResponse::success($out, $mensaje);
            return;
        }
        ApiResponse::error($mensaje, 400, $codigo, $out);
    }

    // CU-07: Consultar bitácora de auditoría
    public function listarAuditoria(): void
    {
        if (AuthMiddleware::requireAuth(['ADMINISTRADOR']) === null) {
            return;
        }

        $limite = isset($_GET['limite']) ? (int)$_GET['limite'] : 100;
        $modulo = isset($_GET['modulo']) ? (string)$_GET['modulo'] : null;
        $tabla = isset($_GET['tabla']) ? (string)$_GET['tabla'] : null;

        ApiResponse::success($this->repo()->listarAuditoria($limite, $modulo, $tabla));
    }
}
