<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Finanzas, Tesorería, Conceptos TUPA y Caja (M08).
 */
interface FinanceRepositoryInterface
{
    public function listarConceptos(bool $soloVigentes = true): array;

    public function listarDeudasEstudiante(int $idEstudiante): array;

    public function listarComprobantesEstudiante(int $idEstudiante): array;

    public function listarMorosos(?int $idPeriodo = null): array;

    public function listarSeguimientoPagos(?int $idPeriodo = null, ?int $idEscuela = null, ?string $estado = null, ?string $busqueda = null): array;

    public function obtenerResumenFinanciero(?int $idPeriodo = null): array;

    public function guardarConceptoOGenerarCuotas(array $p, int $idAdmin): array;

    public function registrarPago(
        int $idDeuda,
        ?int $idAdmin,
        float $monto,
        string $metodo,
        string $nroOperacion
    ): array;
}
