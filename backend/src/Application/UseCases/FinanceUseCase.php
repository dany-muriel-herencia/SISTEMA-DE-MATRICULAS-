<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\FinanceRepositoryInterface;

/**
 * Casos de Uso de Finanzas, Tesorería, Conceptos TUPA y Pagos (M08).
 */
final class FinanceUseCase
{
    public function __construct(
        private readonly FinanceRepositoryInterface $repo
    ) {
    }

    public function listarConceptos(bool $soloVigentes = true): array
    {
        return $this->repo->listarConceptos($soloVigentes);
    }

    public function listarDeudasEstudiante(int $idEstudiante): array
    {
        return $this->repo->listarDeudasEstudiante($idEstudiante);
    }

    public function listarComprobantesEstudiante(int $idEstudiante): array
    {
        return $this->repo->listarComprobantesEstudiante($idEstudiante);
    }

    public function listarMorosos(?int $idPeriodo = null): array
    {
        return $this->repo->listarMorosos($idPeriodo);
    }

    public function listarSeguimiento(?int $idPeriodo = null, ?int $idEscuela = null, ?string $estado = null, ?string $busqueda = null, ?int $idFacultad = null): array
    {
        return $this->repo->listarSeguimientoPagos($idPeriodo, $idEscuela, $estado, $busqueda, $idFacultad);
    }

    public function obtenerResumen(?int $idPeriodo = null, ?int $idFacultad = null, ?int $idEscuela = null): array
    {
        return $this->repo->obtenerResumenFinanciero($idPeriodo, $idFacultad, $idEscuela);
    }

    public function guardarConcepto(array $body, int $idAdmin): SpResult
    {
        $payload = [
            'accion' => 'GUARDAR_CONCEPTO',
            'idConcepto' => isset($body['idConcepto']) && (int)$body['idConcepto'] > 0 ? (int)$body['idConcepto'] : null,
            'codigoTupa' => isset($body['codigoTupa']) ? (string)$body['codigoTupa'] : null,
            'nombre' => isset($body['nombre']) ? (string)$body['nombre'] : null,
            'monto' => isset($body['monto']) && $body['monto'] !== '' ? (float)$body['monto'] : null,
            'tipo' => isset($body['tipo']) ? (string)$body['tipo'] : null,
            'vigente' => array_key_exists('vigente', $body) && $body['vigente'] !== null ? (!empty($body['vigente']) ? 1 : 0) : null,
            'idPeriodo' => null,
            'fechaVencimiento' => null,
        ];

        $out = $this->repo->guardarConceptoOGenerarCuotas($payload, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo guardar el concepto de pago.');
    }

    public function generarCuotasMasivas(int $idConcepto, int $idPeriodo, ?string $fechaVencimiento, int $idAdmin): SpResult
    {
        $payload = [
            'accion' => 'GENERAR_CUOTAS',
            'idConcepto' => $idConcepto,
            'codigoTupa' => null,
            'nombre' => null,
            'monto' => null,
            'tipo' => null,
            'vigente' => null,
            'idPeriodo' => $idPeriodo,
            'fechaVencimiento' => $fechaVencimiento,
        ];

        $out = $this->repo->guardarConceptoOGenerarCuotas($payload, $idAdmin);
        return SpResult::fromOut($out, 'No se pudieron generar las cuotas del período.');
    }

    public function emitirDeudaIndividual(int $idEstudiante, int $idConcepto, int $idPeriodo, ?string $fechaVencimiento, int $idAdmin): SpResult
    {
        $out = $this->repo->emitirDeudaIndividual($idEstudiante, $idConcepto, $idPeriodo, $fechaVencimiento, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo emitir la deuda individual.');
    }

    public function registrarPago(
        int $idDeuda,
        ?int $idAdmin,
        float $monto,
        string $metodo,
        string $nroOperacion
    ): SpResult {
        $out = $this->repo->registrarPago($idDeuda, $idAdmin, $monto, strtoupper(trim($metodo)), trim($nroOperacion));
        return SpResult::fromOut($out, 'Error al registrar el pago.');
    }
}
