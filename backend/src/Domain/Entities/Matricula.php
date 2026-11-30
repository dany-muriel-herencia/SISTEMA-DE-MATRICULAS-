<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Matrícula Académica.
 */
final class Matricula
{
    public function __construct(
        public readonly int $idMatricula,
        public readonly int $idEstudiante,
        public readonly int $idPeriodo,
        public readonly string $codigoPeriodo,
        public readonly string $tipoMatricula,
        public readonly string $estado,
        public readonly int $totalCreditos,
        public readonly int $creditosAdicionales,
        public readonly string $nroConstancia,
        public readonly ?string $fechaMatricula = null
    ) {
    }

    public static function fromRow(array $row): self
    {
        return new self(
            idMatricula: (int)($row['id_matricula'] ?? 0),
            idEstudiante: (int)($row['id_estudiante'] ?? 0),
            idPeriodo: (int)($row['id_periodo'] ?? 0),
            codigoPeriodo: (string)($row['codigo_periodo'] ?? ''),
            tipoMatricula: (string)($row['tipo_matricula'] ?? 'REGULAR'),
            estado: (string)($row['estado'] ?? $row['estado_matricula'] ?? 'PENDIENTE'),
            totalCreditos: (int)($row['total_creditos'] ?? 0),
            creditosAdicionales: (int)($row['creditos_adicionales'] ?? 0),
            nroConstancia: (string)($row['nro_constancia'] ?? ''),
            fechaMatricula: isset($row['fecha_matricula']) ? (string)$row['fecha_matricula'] : null
        );
    }

    public function toArray(): array
    {
        return [
            'id_matricula' => $this->idMatricula,
            'id_estudiante' => $this->idEstudiante,
            'id_periodo' => $this->idPeriodo,
            'codigo_periodo' => $this->codigoPeriodo,
            'tipo_matricula' => $this->tipoMatricula,
            'estado' => $this->estado,
            'total_creditos' => $this->totalCreditos,
            'creditos_adicionales' => $this->creditosAdicionales,
            'nro_constancia' => $this->nroConstancia,
            'fecha_matricula' => $this->fechaMatricula,
        ];
    }
}
