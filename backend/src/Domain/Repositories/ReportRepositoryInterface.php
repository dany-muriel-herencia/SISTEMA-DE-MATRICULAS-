<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Reportes Oficiales, Constancias QR, Actas y Cierre (M09 / M05-QR).
 */
interface ReportRepositoryInterface
{
    public function obtenerDatosConstancia(int $idMatricula): ?array;

    public function obtenerPadronEstudiantes(?string $estado = null, ?int $idEscuela = null): array;

    public function obtenerDemandaSecciones(int $idPeriodo): array;

    public function obtenerNominaSeccion(int $idSeccion): array;

    public function obtenerRendimientoPeriodo(int $idPeriodo): array;

    public function obtenerMorososPeriodo(int $idPeriodo): array;

    public function registrarNotaOConcluirSemestre(
        string $accion,
        ?int $idPeriodo,
        ?int $idDetalle,
        ?float $notaTeoria,
        ?float $notaPractica,
        ?float $notaFinal,
        int $idAdmin
    ): array;
}
