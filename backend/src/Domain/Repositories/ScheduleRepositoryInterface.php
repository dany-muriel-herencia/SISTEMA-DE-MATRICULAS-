<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Aulas, Secciones, Horarios y Cruces (M07).
 */
interface ScheduleRepositoryInterface
{
    public function consultarVacantesPorPeriodo(int $idPeriodo, ?int $ciclo = null): array;

    public function listarSeccionesPorCurso(int $idCurso, ?int $idPeriodo = null): array;

    public function listarAulas(?string $estado = null): array;

    public function listarBloquesHorario(int $idPeriodo, ?int $idAula = null, ?int $idSeccion = null, ?int $ciclo = null): array;

    public function listarDocentes(): array;

    public function detectarCruceHorario(int $idMatricula, int $idSeccion): bool;

    public function detectarCruceAulaDocente(
        int $idPeriodo,
        ?int $idAula,
        ?int $idDocente,
        string $dia,
        string $ini,
        string $fin,
        int $idSecIgnorar = 0
    ): int;

    public function guardarAula(array $p, int $idAdmin): array;

    public function guardarSeccionHorario(array $p, int $idAdmin): array;
}
