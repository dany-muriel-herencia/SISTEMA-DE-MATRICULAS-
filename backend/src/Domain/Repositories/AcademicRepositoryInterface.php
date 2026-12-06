<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Gestión Académica y Malla Curricular (M04).
 */
interface AcademicRepositoryInterface
{
    public function listarFacultadesYEscuelas(bool $incluirInactivas = false): array;

    public function listarPlanes(?int $idEscuela = null): array;

    public function listarPeriodos(): array;

    public function obtenerMallaPorPlan(int $idPlan, ?int $ciclo = null): array;

    public function obtenerPeriodoActivo(): ?array;

    public function validarPrerrequisitosYPlan(int $idEstudiante, int $idCurso): array;

    public function guardarEstructuraAcademica(array $p, ?int $idAdmin): array;
}
