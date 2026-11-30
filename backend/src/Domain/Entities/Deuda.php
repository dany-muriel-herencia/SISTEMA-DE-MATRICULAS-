<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Deuda / Obligación Financiera del Estudiante.
 */
final class Deuda
{
    public function __construct(
        public readonly int $idDeuda,
        public readonly int $idEstudiante,
        public readonly int $idPeriodo,
        public readonly string $codigoPeriodo,
        public readonly string $codigoTupa,
        public readonly string $concepto,
        public readonly string $tipo,
        public readonly float $monto,
        public readonly float $saldoPendiente,
        public readonly string $estado,
        public readonly string $fechaVencimiento
    ) {
    }

    public static function fromRow(array $row): self
    {
        return new self(
            idDeuda: (int)($row['id_deuda'] ?? 0),
            idEstudiante: (int)($row['id_estudiante'] ?? 0),
            idPeriodo: (int)($row['id_periodo'] ?? 0),
            codigoPeriodo: (string)($row['codigo_periodo'] ?? ''),
            codigoTupa: (string)($row['codigo_tupa'] ?? ''),
            concepto: (string)($row['concepto'] ?? ''),
            tipo: (string)($row['tipo'] ?? 'MATRICULA'),
            monto: (float)($row['monto'] ?? 0.0),
            saldoPendiente: (float)($row['saldo_pendiente'] ?? 0.0),
            estado: (string)($row['estado'] ?? 'PENDIENTE'),
            fechaVencimiento: (string)($row['fecha_vencimiento'] ?? '')
        );
    }

    public function toArray(): array
    {
        return [
            'id_deuda' => $this->idDeuda,
            'id_estudiante' => $this->idEstudiante,
            'id_periodo' => $this->idPeriodo,
            'codigo_periodo' => $this->codigoPeriodo,
            'codigo_tupa' => $this->codigoTupa,
            'concepto' => $this->concepto,
            'tipo' => $this->tipo,
            'monto' => $this->monto,
            'saldo_pendiente' => $this->saldoPendiente,
            'estado' => $this->estado,
            'fecha_vencimiento' => $this->fechaVencimiento,
        ];
    }
}
