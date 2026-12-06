<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\RectificationRepositoryInterface;

/**
 * Casos de Uso de Solicitud y Atención de Rectificaciones (M10 / Cola 3).
 */
final class RectificationUseCase
{
    public function __construct(
        private readonly RectificationRepositoryInterface $repo
    ) {
    }

    public function listarPendientes(?int $idPeriodo = null): array
    {
        return $this->repo->listarPendientes($idPeriodo);
    }

    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool
    {
        return $this->repo->matriculaPerteneceAEstudiante($idMatricula, $idEstudiante);
    }

    public function solicitar(
        int $idMatricula,
        string $tipoMovimiento,
        ?int $idSeccionOrigen,
        ?int $idSeccionDestino
    ): SpResult {
        $tipo = strtoupper(trim($tipoMovimiento));
        if ($tipo === 'RETIRAR') {
            $tipo = 'RETIRO';
        }

        // Normaliza NULL explícito según movimiento (evita enviar 0 en AGREGAR/RETIRO)
        $origen = ($tipo === 'AGREGAR' || ($idSeccionOrigen !== null && $idSeccionOrigen <= 0))
            ? null
            : $idSeccionOrigen;
        $destino = ($tipo === 'RETIRO' || ($idSeccionDestino !== null && $idSeccionDestino <= 0))
            ? null
            : $idSeccionDestino;

        $out = $this->repo->solicitar($idMatricula, $tipo, $origen, $destino);
        return SpResult::fromOut($out, 'No se pudo registrar la solicitud de rectificación.');
    }

    public function procesar(
        int $idRectificacion,
        int $idAdmin,
        string $decision,
        ?string $observaciones = null
    ): SpResult {
        $out = $this->repo->procesar($idRectificacion, $idAdmin, strtoupper(trim($decision)), $observaciones);
        return SpResult::fromOut($out, 'No se pudo procesar la rectificación.');
    }
}
