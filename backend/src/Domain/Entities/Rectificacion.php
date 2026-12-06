<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Solicitud de Rectificación (v_rectificaciones_pendientes).
 */
final class Rectificacion
{
    public function __construct(
        public readonly int $idRectificacion,
        public readonly string $nroActa,
        public readonly int $idMatricula,
        public readonly int $idPeriodo,
        public readonly string $codigoPeriodo,
        public readonly int $idEstudiante,
        public readonly string $codigoUniversitario,
        public readonly string $estudiante,
        public readonly string $tipoMovimiento,
        public readonly ?int $seccionOrigen,
        public readonly ?int $seccionDestino,
        public readonly int $ordenCola,
        public readonly string $fechaInicio
    ) {
    }

    public static function fromRow(array $row): self
    {
        return new self(
            idRectificacion: (int)($row['id_rectificacion'] ?? 0),
            nroActa: (string)($row['nro_acta'] ?? ''),
            idMatricula: (int)($row['id_matricula'] ?? 0),
            idPeriodo: (int)($row['id_periodo'] ?? 0),
            codigoPeriodo: (string)($row['codigo_periodo'] ?? ''),
            idEstudiante: (int)($row['id_estudiante'] ?? 0),
            codigoUniversitario: (string)($row['codigo_universitario'] ?? ''),
            estudiante: (string)($row['estudiante'] ?? ''),
            tipoMovimiento: (string)($row['tipo_movimiento'] ?? ''),
            seccionOrigen: isset($row['seccion_origen']) && $row['seccion_origen'] !== null ? (int)$row['seccion_origen'] : null,
            seccionDestino: isset($row['seccion_destino']) && $row['seccion_destino'] !== null ? (int)$row['seccion_destino'] : null,
            ordenCola: (int)($row['orden_cola'] ?? 0),
            fechaInicio: (string)($row['fecha_inicio'] ?? '')
        );
    }

    public function toArray(): array
    {
        return [
            'id_rectificacion' => $this->idRectificacion,
            'nro_acta' => $this->nroActa,
            'id_matricula' => $this->idMatricula,
            'id_periodo' => $this->idPeriodo,
            'codigo_periodo' => $this->codigoPeriodo,
            'id_estudiante' => $this->idEstudiante,
            'codigo_universitario' => $this->codigoUniversitario,
            'estudiante' => $this->estudiante,
            'tipo_movimiento' => $this->tipoMovimiento,
            'seccion_origen' => $this->seccionOrigen,
            'seccion_destino' => $this->seccionDestino,
            'orden_cola' => $this->ordenCola,
            'fecha_inicio' => $this->fechaInicio,
        ];
    }
}
