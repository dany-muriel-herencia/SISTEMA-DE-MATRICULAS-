<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Expediente de Estudiantes, Kárdex y Resoluciones (M03).
 */
interface StudentRepositoryInterface
{
    public function listarEstudiantes(?string $estado = null, ?int $idEscuela = null, ?string $busqueda = null): array;

    public function obtenerKardex(int $idEstudiante): ?array;

    public function obtenerFichaMedica(int $idEstudiante): ?array;

    public function guardarEstudianteFicha(array $p, int $idAdmin): array;

    public function aplicarResolucion(array $p, int $idAdmin): array;

    public function registrarHistorialCurso(
        int $idEstudiante,
        int $idCurso,
        string $estadoHistorial,
        ?float $notaFinal,
        int $idAdmin
    ): array;
}
