<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Estudiante (alimentada desde v_padron_y_kardex_estudiantes).
 */
final class Estudiante
{
    public function __construct(
        public readonly int $idEstudiante,
        public readonly int $idUsuario,
        public readonly string $codigoUniversitario,
        public readonly string $nombres,
        public readonly string $apellidos,
        public readonly string $dni,
        public readonly string $emailInstitucional,
        public readonly string $escuela,
        public readonly string $codigoPlan,
        public readonly int $cicloActual,
        public readonly string $estadoAcademico,
        public readonly float $promedioPonderado,
        public readonly ?float $promedioSemestreAnterior,
        public readonly int $creditosAprobados,
        public readonly float $avancePorcentual,
        public readonly bool $aptoMedico,
        public readonly float $saldoDeudaPendiente
    ) {
    }

    public static function fromRow(array $row): self
    {
        return new self(
            idEstudiante: (int)($row['id_estudiante'] ?? 0),
            idUsuario: (int)($row['id_usuario'] ?? 0),
            codigoUniversitario: (string)($row['codigo_universitario'] ?? ''),
            nombres: (string)($row['nombres'] ?? ''),
            apellidos: (string)($row['apellidos'] ?? ''),
            dni: (string)($row['dni'] ?? ''),
            emailInstitucional: (string)($row['email_institucional'] ?? ''),
            escuela: (string)($row['escuela'] ?? ''),
            codigoPlan: (string)($row['codigo_plan'] ?? ''),
            cicloActual: (int)($row['ciclo_actual'] ?? 1),
            estadoAcademico: (string)($row['estado_academico'] ?? 'REGULAR'),
            promedioPonderado: (float)($row['promedio_ponderado'] ?? 0.0),
            promedioSemestreAnterior: isset($row['promedio_semestre_anterior']) && $row['promedio_semestre_anterior'] !== null
                ? (float)$row['promedio_semestre_anterior']
                : null,
            creditosAprobados: (int)($row['creditos_aprobados'] ?? 0),
            avancePorcentual: (float)($row['avance_porcentual'] ?? 0.0),
            aptoMedico: ((int)($row['apto_medico'] ?? 0)) === 1,
            saldoDeudaPendiente: (float)($row['saldo_deuda_pendiente'] ?? 0.0)
        );
    }

    public function toArray(): array
    {
        return [
            'id_estudiante' => $this->idEstudiante,
            'id_usuario' => $this->idUsuario,
            'codigo_universitario' => $this->codigoUniversitario,
            'nombres' => $this->nombres,
            'apellidos' => $this->apellidos,
            'dni' => $this->dni,
            'email_institucional' => $this->emailInstitucional,
            'escuela' => $this->escuela,
            'codigo_plan' => $this->codigoPlan,
            'ciclo_actual' => $this->cicloActual,
            'estado_academico' => $this->estadoAcademico,
            'promedio_ponderado' => $this->promedioPonderado,
            'promedio_semestre_anterior' => $this->promedioSemestreAnterior,
            'creditos_aprobados' => $this->creditosAprobados,
            'avance_porcentual' => $this->avancePorcentual,
            'apto_medico' => $this->aptoMedico ? 1 : 0,
            'saldo_deuda_pendiente' => $this->saldoDeudaPendiente,
        ];
    }
}
