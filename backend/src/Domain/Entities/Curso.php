<?php

declare(strict_types=1);

namespace App\Domain\Entities;

/**
 * Entidad pura de Dominio: Curso dentro de una Malla Curricular.
 */
final class Curso
{
    public function __construct(
        public readonly int $idCurso,
        public readonly string $codigoCurso,
        public readonly string $nombre,
        public readonly int $creditos,
        public readonly int $horasTeoria,
        public readonly int $horasPractica,
        public readonly int $totalHoras,
        public readonly string $tipo,
        public readonly int $ciclo,
        public readonly string $cicloRomano,
        public readonly string $prerrequisitosCodigos = 'NINGUNO'
    ) {
    }

    public static function fromMallaRow(array $row): self
    {
        $ht = (int)($row['horas_teoria'] ?? 0);
        $hp = (int)($row['horas_practica'] ?? 0);

        return new self(
            idCurso: (int)($row['id_curso'] ?? 0),
            codigoCurso: (string)($row['codigo_curso'] ?? ''),
            nombre: (string)($row['curso'] ?? $row['nombre'] ?? ''),
            creditos: (int)($row['creditos'] ?? 0),
            horasTeoria: $ht,
            horasPractica: $hp,
            totalHoras: (int)($row['total_horas'] ?? ($ht + $hp)),
            tipo: (string)($row['tipo'] ?? 'OBLIGATORIO'),
            ciclo: (int)($row['ciclo'] ?? 1),
            cicloRomano: (string)($row['ciclo_romano'] ?? (string)($row['ciclo'] ?? 'I')),
            prerrequisitosCodigos: (string)($row['prerrequisitos_codigos'] ?? 'NINGUNO')
        );
    }

    public function toArray(): array
    {
        return [
            'id_curso' => $this->idCurso,
            'codigo_curso' => $this->codigoCurso,
            'curso' => $this->nombre,
            'creditos' => $this->creditos,
            'horas_teoria' => $this->horasTeoria,
            'horas_practica' => $this->horasPractica,
            'total_horas' => $this->totalHoras,
            'tipo' => $this->tipo,
            'ciclo' => $this->ciclo,
            'ciclo_romano' => $this->cicloRomano,
            'prerrequisitos_codigos' => $this->prerrequisitosCodigos,
        ];
    }
}
