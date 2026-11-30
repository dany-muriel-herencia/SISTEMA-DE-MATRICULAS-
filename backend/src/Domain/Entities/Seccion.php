<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Sección Académica (v_horarios_y_demanda_secciones).
 */
final class Seccion
{
    public function __construct(
        public readonly int $idSeccion,
        public readonly int $idPeriodo,
        public readonly string $codigoPeriodo,
        public readonly int $idCurso,
        public readonly string $codigoCurso,
        public readonly string $curso,
        public readonly int $creditos,
        public readonly string $codigoSeccion,
        public readonly string $turno,
        public readonly string $codigoAula,
        public readonly string $docente,
        public readonly string $horarioSemanal,
        public readonly int $vacantesTotal,
        public readonly int $vacantesExtra,
        public readonly int $vacantesOcupadas,
        public readonly int $vacantesDisponibles,
        public readonly int $enListaEspera,
        public readonly string $semaforoVacantes
    ) {
    }

    public static function fromRow(array $row): self
    {
        return new self(
            idSeccion: (int)($row['id_seccion'] ?? 0),
            idPeriodo: (int)($row['id_periodo'] ?? 0),
            codigoPeriodo: (string)($row['codigo_periodo'] ?? ''),
            idCurso: (int)($row['id_curso'] ?? 0),
            codigoCurso: (string)($row['codigo_curso'] ?? ''),
            curso: (string)($row['curso'] ?? ''),
            creditos: (int)($row['creditos'] ?? 0),
            codigoSeccion: (string)($row['codigo_seccion'] ?? ''),
            turno: (string)($row['turno'] ?? 'MANANA'),
            codigoAula: (string)($row['codigo_aula'] ?? ''),
            docente: (string)($row['docente'] ?? ''),
            horarioSemanal: (string)($row['horario_semanal'] ?? 'Sin horario'),
            vacantesTotal: (int)($row['vacantes_total'] ?? 0),
            vacantesExtra: (int)($row['vacantes_extra'] ?? 0),
            vacantesOcupadas: (int)($row['vacantes_ocupadas'] ?? 0),
            vacantesDisponibles: (int)($row['vacantes_disponibles'] ?? 0),
            enListaEspera: (int)($row['en_lista_espera'] ?? 0),
            semaforoVacantes: (string)($row['semaforo_vacantes'] ?? 'DISPONIBLE')
        );
    }

    public function toArray(): array
    {
        return [
            'id_seccion' => $this->idSeccion,
            'id_periodo' => $this->idPeriodo,
            'codigo_periodo' => $this->codigoPeriodo,
            'id_curso' => $this->idCurso,
            'codigo_curso' => $this->codigoCurso,
            'curso' => $this->curso,
            'creditos' => $this->creditos,
            'codigo_seccion' => $this->codigoSeccion,
            'turno' => $this->turno,
            'codigo_aula' => $this->codigoAula,
            'docente' => $this->docente,
            'horario_semanal' => $this->horarioSemanal,
            'vacantes_total' => $this->vacantesTotal,
            'vacantes_extra' => $this->vacantesExtra,
            'vacantes_ocupadas' => $this->vacantesOcupadas,
            'vacantes_disponibles' => $this->vacantesDisponibles,
            'en_lista_espera' => $this->enListaEspera,
            'semaforo_vacantes' => $this->semaforoVacantes,
        ];
    }
}
