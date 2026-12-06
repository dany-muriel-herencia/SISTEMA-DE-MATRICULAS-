<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Entities\Usuario;
use App\Domain\Repositories\AuthRepositoryInterface;
use App\Infrastructure\Security\JwtService;

/**
 * Casos de Uso de Autenticación, Seguridad, Roles y Auditoría (M01 / M02).
 */
final class AuthUseCase
{
    public function __construct(
        private readonly AuthRepositoryInterface $repo
    ) {
    }

    public function login(string $identificador, string $password): array
    {
        $ident = trim($identificador);
        if ($ident === '' || $password === '') {
            return [
                'ok' => false,
                'status' => 400,
                'codigo' => 'DATOS_INCOMPLETOS',
                'mensaje' => 'Debe ingresar su correo/código institucional y contraseña.',
            ];
        }

        $prevUser = $this->repo->buscarPorEmailOCodigo($ident);
        $bcryptOk = ($prevUser !== null && password_verify($password, (string)($prevUser['password_hash'] ?? ''))) ? 1 : 0;

        $spRes = $this->repo->validarLoginSp($ident, $password, $bcryptOk);
        $out = $spRes['out'] ?? [];
        $codigo = (string)($out['codigo'] ?? 'ERROR');
        $mensaje = (string)($out['mensaje'] ?? 'Credenciales inválidas.');

        if ($codigo !== 'EXITO') {
            $status = match ($codigo) {
                'CUENTA_BLOQUEADA', 'CUENTA_INACTIVA' => 403,
                'CREDENCIALES_INVALIDAS' => 401,
                default => 400,
            };
            return [
                'ok' => false,
                'status' => $status,
                'codigo' => $codigo,
                'mensaje' => $mensaje,
            ];
        }

        $row = $spRes['usuario'] ?? $prevUser ?? [];
        $usuario = Usuario::fromRow($row);

        $token = JwtService::generateToken([
            'idUsuario' => $usuario->idUsuario,
            'idEstudiante' => $usuario->idEstudiante,
            'idRol' => $usuario->idRol,
            'rol' => $usuario->nombreRol,
            'correo' => $usuario->emailInstitucional,
        ]);

        return [
            'ok' => true,
            'status' => 200,
            'token' => $token,
            'usuario' => $usuario->toArray(),
        ];
    }

    public function listarUsuariosConKpis(?string $estado = null, ?int $idRol = null, ?string $busqueda = null): array
    {
        return [
            'usuarios' => $this->repo->listarUsuarios($estado, $idRol, $busqueda),
            'kpis' => $this->repo->obtenerKpisSeguridad(),
        ];
    }

    public function listarRoles(): array
    {
        return $this->repo->listarRoles();
    }

    public function guardarUsuario(
        ?int $idUsuario,
        ?string $codigo,
        ?string $email,
        ?string $passwordPlano,
        ?string $nombres,
        ?string $apellidos,
        ?string $dni,
        ?int $idRol,
        ?string $estado,
        int $idAdmin
    ): SpResult {
        $passwordHash = null;
        if ($passwordPlano !== null && trim($passwordPlano) !== '') {
            $passwordHash = password_hash(trim($passwordPlano), PASSWORD_BCRYPT);
        }

        $out = $this->repo->guardarUsuarioSeguridad(
            $idUsuario,
            $codigo,
            $email,
            $passwordHash,
            $nombres,
            $apellidos,
            $dni,
            $idRol,
            $estado,
            $idAdmin
        );

        return SpResult::fromOut($out, 'No se pudo guardar el usuario.');
    }

    public function cambiarEstadoUsuario(int $idUsuario, string $estado, int $idAdmin): SpResult
    {
        $out = $this->repo->guardarUsuarioSeguridad(
            $idUsuario,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            strtoupper(trim($estado)),
            $idAdmin
        );

        return SpResult::fromOut($out, 'No se pudo cambiar el estado del usuario.');
    }

    public function asignarRol(int $idUsuario, int $idRol, int $idAdmin): SpResult
    {
        $out = $this->repo->guardarUsuarioSeguridad(
            $idUsuario,
            null,
            null,
            null,
            null,
            null,
            null,
            $idRol,
            null,
            $idAdmin
        );

        return SpResult::fromOut($out, 'No se pudo actualizar el rol.');
    }

    public function listarAuditoria(int $limite = 100, ?string $modulo = null, ?string $tabla = null): array
    {
        return $this->repo->listarAuditoria($limite, $modulo, $tabla);
    }
}
