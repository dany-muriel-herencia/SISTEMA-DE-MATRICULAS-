<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\ScheduleRepositoryInterface;

/**
 * Casos de Uso de Aulas, Secciones, Horarios y Validación de Cruces (M07).
 */
final class ScheduleUseCase
{
    public function __construct(
        private readonly ScheduleRepositoryInterface $repo
    ) {
    }

    public function consultarVacantes(int $idPeriodo, ?int $ciclo = null): array
    {
        return $this->repo->consultarVacantesPorPeriodo($idPeriodo, $ciclo);
    }

    public function listarSeccionesPorCurso(int $idCurso, ?int $idPeriodo = null): array
    {
        return $this->repo->listarSeccionesPorCurso($idCurso, $idPeriodo);
    }

    public function listarAulas(?string $estado = null): array
    {
        return $this->repo->listarAulas($estado);
    }

    public function listarBloquesHorario(int $idPeriodo, ?int $idAula = null, ?int $idSeccion = null, ?int $ciclo = null): array
    {
        return $this->repo->listarBloquesHorario($idPeriodo, $idAula, $idSeccion, $ciclo);
    }

    public function listarDocentes(): array
    {
        return $this->repo->listarDocentes();
    }

    public function validarCruceHorario(int $idMatricula, int $idSeccion): bool
    {
        return $this->repo->detectarCruceHorario($idMatricula, $idSeccion);
    }

    public function validarCruceAulaDocente(
        int $idPeriodo,
        ?int $idAula,
        ?int $idDocente,
        string $dia,
        string $ini,
        string $fin,
        int $idSecIgnorar = 0
    ): array {
        $codeNum = $this->repo->detectarCruceAulaDocente($idPeriodo, $idAula, $idDocente, $dia, $ini, $fin, $idSecIgnorar);
        return match ($codeNum) {
            1 => ['codigoNum' => 1, 'codigo' => 'CRUCE_AULA', 'tieneCruce' => true, 'mensaje' => 'El aula ya se encuentra ocupada en esa franja horaria.'],
            2 => ['codigoNum' => 2, 'codigo' => 'CRUCE_DOCENTE', 'tieneCruce' => true, 'mensaje' => 'El docente ya dicta otra sección en esa franja horaria.'],
            default => ['codigoNum' => 0, 'codigo' => 'LIBRE', 'tieneCruce' => false, 'mensaje' => 'Aula y docente disponibles en ese horario.'],
        };
    }

    public function guardarAula(array $body, int $idAdmin): SpResult
    {
        $payload = [
            'idAula' => isset($body['idAula']) && (int)$body['idAula'] > 0 ? (int)$body['idAula'] : null,
            'idFacultad' => isset($body['idFacultad']) ? (int)$body['idFacultad'] : null,
            'codigoAula' => isset($body['codigoAula']) ? (string)$body['codigoAula'] : (isset($body['codigo']) ? (string)$body['codigo'] : null),
            'nombre' => isset($body['nombre']) ? (string)$body['nombre'] : null,
            'tipo' => isset($body['tipo']) ? (string)$body['tipo'] : null,
            'aforoMaximo' => isset($body['aforoMaximo']) ? (int)$body['aforoMaximo'] : null,
            'equipamiento' => isset($body['equipamiento']) ? (string)$body['equipamiento'] : null,
            'estado' => isset($body['estado']) ? (string)$body['estado'] : null,
        ];

        $out = $this->repo->guardarAula($payload, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo guardar el aula.');
    }

    public function guardarSeccionHorario(array $body, int $idAdmin): SpResult
    {
        $payload = [
            'accion' => strtoupper(trim((string)($body['accion'] ?? $body['modo'] ?? 'GUARDAR_SECCION'))),
            'idSeccion' => isset($body['idSeccion']) && (int)$body['idSeccion'] > 0 ? (int)$body['idSeccion'] : null,
            'idPeriodo' => isset($body['idPeriodo']) ? (int)$body['idPeriodo'] : null,
            'idCurso' => isset($body['idCurso']) ? (int)$body['idCurso'] : null,
            'idAula' => isset($body['idAula']) ? (int)$body['idAula'] : null,
            'idDocente' => isset($body['idDocente']) ? (int)$body['idDocente'] : null,
            'codigoSeccion' => isset($body['codigoSeccion']) ? (string)$body['codigoSeccion'] : null,
            'turno' => isset($body['turno']) ? (string)$body['turno'] : null,
            'vacantesTotal' => isset($body['vacantesTotal']) ? (int)$body['vacantesTotal'] : null,
            'vacantesExtra' => isset($body['vacantesExtra']) ? (int)$body['vacantesExtra'] : null,
            'idHorario' => isset($body['idHorario']) ? (int)$body['idHorario'] : null,
            'diaSemana' => isset($body['diaSemana']) ? (string)$body['diaSemana'] : null,
            'horaInicio' => isset($body['horaInicio']) ? (string)$body['horaInicio'] : null,
            'horaFin' => isset($body['horaFin']) ? (string)$body['horaFin'] : null,
        ];

        $out = $this->repo->guardarSeccionHorario($payload, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo guardar la programación horaria.');
    }
}
