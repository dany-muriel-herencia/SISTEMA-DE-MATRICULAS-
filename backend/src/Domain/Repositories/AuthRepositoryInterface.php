<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Autenticación, Seguridad, Roles y Auditoría (M01 / M02).
 * Sin dependencias de PDO ni detalles SQL en capa Domain.
 */
interface AuthRepositoryInterface
{
    public function buscarPorEmailOCodigo(string $identificador): ?array;

    public function validarLoginSp(string $identificador, ?string $passwordPlano, int $passwordOk): array;

    public function listarUsuarios(?string $estado = null, ?int $idRol = null, ?string $busqueda = null): array;

    public function obtenerKpisSeguridad(): array;

    public function listarRoles(): array;

    public function guardarUsuarioSeguridad(
        ?int $idUsuario,
        ?string $codigo,
        ?string $email,
        ?string $passwordHash,
        ?string $nombres,
        ?string $apellidos,
        ?string $dni,
        ?int $idRol,
        ?string $estado,
        ?int $idAdmin
    ): array;

    public function listarAuditoria(int $limite = 100, ?string $modulo = null, ?string $tabla = null): array;
}
