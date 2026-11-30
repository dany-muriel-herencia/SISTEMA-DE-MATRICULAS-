<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Usuario del sistema (sin password_hash).
 */
final class Usuario
{
    public function __construct(
        public readonly int $idUsuario,
        public readonly string $codigoUsuario,
        public readonly string $emailInstitucional,
        public readonly string $nombres,
        public readonly string $apellidos,
        public readonly string $dni,
        public readonly int $idRol,
        public readonly string $nombreRol,
        public readonly string $estado,
        public readonly int $intentosFallidos = 0,
        public readonly ?string $ultimoAcceso = null,
        public readonly ?int $idEstudiante = null,
        public readonly ?string $codigoUniversitario = null
    ) {
    }

    public static function fromRow(array $row): self
    {
        return new self(
            idUsuario: (int)($row['id_usuario'] ?? 0),
            codigoUsuario: (string)($row['codigo_usuario'] ?? ''),
            emailInstitucional: (string)($row['email_institucional'] ?? ''),
            nombres: (string)($row['nombres'] ?? ''),
            apellidos: (string)($row['apellidos'] ?? ''),
            dni: (string)($row['dni'] ?? ''),
            idRol: (int)($row['id_rol'] ?? 0),
            nombreRol: (string)($row['nombre_rol'] ?? ''),
            estado: (string)($row['estado'] ?? 'ACTIVO'),
            intentosFallidos: (int)($row['intentos_fallidos'] ?? 0),
            ultimoAcceso: isset($row['ultimo_acceso']) ? (string)$row['ultimo_acceso'] : null,
            idEstudiante: isset($row['id_estudiante']) && $row['id_estudiante'] !== null ? (int)$row['id_estudiante'] : null,
            codigoUniversitario: isset($row['codigo_universitario']) ? (string)$row['codigo_universitario'] : null
        );
    }

    public function toArray(): array
    {
        return [
            'id_usuario' => $this->idUsuario,
            'codigo_usuario' => $this->codigoUsuario,
            'email_institucional' => $this->emailInstitucional,
            'nombres' => $this->nombres,
            'apellidos' => $this->apellidos,
            'dni' => $this->dni,
            'id_rol' => $this->idRol,
            'nombre_rol' => $this->nombreRol,
            'estado' => $this->estado,
            'intentos_fallidos' => $this->intentosFallidos,
            'ultimo_acceso' => $this->ultimoAcceso,
            'id_estudiante' => $this->idEstudiante,
            'codigo_universitario' => $this->codigoUniversitario,
        ];
    }
}
