<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\ReportRepositoryInterface;

/**
 * Casos de Uso de Reportería Oficial, Constancias QR, Actas y Cierre de Semestre (M09 / M05-QR).
 */
final class ReportUseCase
{
    public function __construct(
        private readonly ReportRepositoryInterface $repo
    ) {
    }

    public function emitirConstanciaQr(int $idMatricula): ?array
    {
        return $this->repo->obtenerDatosConstancia($idMatricula);
    }

    public function obtenerPadron(?string $estado = null, ?int $idEscuela = null): array
    {
        return $this->repo->obtenerPadronEstudiantes($estado, $idEscuela);
    }

    public function obtenerDemanda(int $idPeriodo): array
    {
        return $this->repo->obtenerDemandaSecciones($idPeriodo);
    }

    public function obtenerNominaSeccion(int $idSeccion): array
    {
        return $this->repo->obtenerNominaSeccion($idSeccion);
    }

    public function emitirActaEvaluacion(int $idSeccion): array
    {
        $nomina = $this->repo->obtenerNominaSeccion($idSeccion);
        $hash = hash('sha256', 'ACTA-SECCION-' . $idSeccion . '-' . json_encode($nomina));

        return [
            'idSeccion' => $idSeccion,
            'titulo' => 'Acta Oficial de Evaluación — UNJBG ESIS',
            'hashCriptograficoSha256' => $hash,
            'fechaEmision' => date('c'),
            'registros' => $nomina,
        ];
    }

    public function obtenerRendimiento(int $idPeriodo): array
    {
        return $this->repo->obtenerRendimientoPeriodo($idPeriodo);
    }

    public function obtenerMorosos(int $idPeriodo): array
    {
        return $this->repo->obtenerMorososPeriodo($idPeriodo);
    }

    public function registrarNota(
        int $idDetalle,
        ?float $notaTeoria,
        ?float $notaPractica,
        ?float $notaFinal,
        int $idAdmin
    ): SpResult {
        $out = $this->repo->registrarNotaOConcluirSemestre(
            'SUBIR_NOTA',
            null,
            $idDetalle,
            $notaTeoria,
            $notaPractica,
            $notaFinal,
            $idAdmin
        );
        return SpResult::fromOut($out, 'No se pudo registrar la calificación.');
    }

    public function cerrarSemestre(int $idPeriodo, int $idAdmin): SpResult
    {
        $out = $this->repo->registrarNotaOConcluirSemestre(
            'CERRAR_SEMESTRE',
            $idPeriodo,
            null,
            null,
            null,
            null,
            $idAdmin
        );
        return SpResult::fromOut($out, 'No se pudo cerrar el semestre académico.');
    }
}
