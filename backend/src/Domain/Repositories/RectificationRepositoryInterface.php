<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Rectificaciones de Matrícula (M10 / Cola 3).
 */
interface RectificationRepositoryInterface
{
    public function listarPendientes(?int $idPeriodo = null): array;

    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool;

    public function solicitar(
        int $idMatricula,
        string $tipoMovimiento,
        ?int $idSeccionOrigen,
        ?int $idSeccionDestino
    ): array;

    public function procesar(
        int $idRectificacion,
        int $idAdmin,
        string $decision,
        ?string $observaciones = null
    ): array;
}
