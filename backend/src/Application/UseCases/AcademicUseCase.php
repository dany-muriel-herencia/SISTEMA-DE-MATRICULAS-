<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\AcademicRepositoryInterface;

/**
 * Casos de Uso de Gestión Curricular, Planes y Prerrequisitos (M04 / ISSUE-04).
 */
final class AcademicUseCase
{
    public function __construct(
        private readonly AcademicRepositoryInterface $repo
    ) {
    }

    public function listarFacultades(): array
    {
        return $this->repo->listarFacultadesYEscuelas();
    }

    public function listarPlanes(?int $idEscuela = null): array
    {
        return $this->repo->listarPlanes($idEscuela);
    }

    public function listarPeriodos(): array
    {
        return $this->repo->listarPeriodos();
    }

    public function obtenerMalla(int $idPlan, ?int $ciclo = null): array
    {
        return $this->repo->obtenerMallaPorPlan($idPlan, $ciclo);
    }

    public function obtenerPeriodoActivo(): ?array
    {
        return $this->repo->obtenerPeriodoActivo();
    }

    public function validarPrerrequisitos(int $idEstudiante, int $idCurso): array
    {
        return $this->repo->validarPrerrequisitosYPlan($idEstudiante, $idCurso);
    }

    public function guardarEstructura(array $body, int $idAdmin): SpResult
    {
        $entidad = strtoupper(trim((string)($body['entidad'] ?? '')));
        if ($entidad === '') {
            return new SpResult(false, 'DATOS_INCOMPLETOS', 'Debe indicar la entidad (FACULTAD, ESCUELA, PLAN, PERIODO o CURSO_MALLA).');
        }

        $mapped = [
            'entidad' => $entidad,
            'idRegistro' => isset($body['idRegistro']) ? (int)$body['idRegistro'] : null,
            'idPadre' => isset($body['idPadre']) ? (int)$body['idPadre'] : null,
            'codigo' => isset($body['codigo']) ? (string)$body['codigo'] : null,
            'nombre' => isset($body['nombre']) ? (string)$body['nombre'] : null,
            'extraTexto' => isset($body['extraTexto']) ? (string)$body['extraTexto'] : null,
            'num1' => isset($body['num1']) ? (int)$body['num1'] : null,
            'num2' => isset($body['num2']) ? (int)$body['num2'] : null,
            'num3' => isset($body['num3']) ? (int)$body['num3'] : null,
            'num4' => isset($body['num4']) ? (int)$body['num4'] : null,
            'idCursoReq' => isset($body['idCursoReq']) ? (int)$body['idCursoReq'] : null,
            'fechaIni' => $body['fechaInicio'] ?? $body['fechaIni'] ?? null,
            'fechaFin' => $body['fechaFin'] ?? null,
            'iniMat' => $body['inicioMatricula'] ?? $body['iniMat'] ?? null,
            'finMat' => $body['finMatricula'] ?? $body['finMat'] ?? null,
            'iniRec' => $body['inicioRectificacion'] ?? $body['iniRec'] ?? null,
            'finRec' => $body['finRectificacion'] ?? $body['finRec'] ?? null,
        ];

        switch ($entidad) {
            case 'FACULTAD':
                $mapped['extraTexto'] ??= isset($body['decano']) ? (string)$body['decano'] : null;
                $mapped['num1'] ??= isset($body['activo']) ? (int)$body['activo'] : null;
                break;
            case 'ESCUELA':
                $mapped['idPadre'] ??= isset($body['idFacultad']) ? (int)$body['idFacultad'] : null;
                $mapped['num1'] ??= isset($body['duracionAnios']) ? (int)$body['duracionAnios'] : null;
                $mapped['extraTexto'] ??= isset($body['director']) ? (string)$body['director'] : null;
                break;
            case 'PLAN':
                $mapped['idPadre'] ??= isset($body['idEscuela']) ? (int)$body['idEscuela'] : null;
                $mapped['nombre'] ??= isset($body['nombrePlan']) ? (string)$body['nombrePlan'] : null;
                $mapped['num1'] ??= isset($body['anioVigencia']) ? (int)$body['anioVigencia'] : null;
                $mapped['num2'] ??= isset($body['creditosTotales']) ? (int)$body['creditosTotales'] : null;
                $mapped['extraTexto'] ??= isset($body['estado']) ? (string)$body['estado'] : null;
                break;
            case 'PERIODO':
                $mapped['num1'] ??= isset($body['anio']) ? (int)$body['anio'] : null;
                $mapped['num2'] ??= isset($body['semestre']) ? (int)$body['semestre'] : null;
                $mapped['extraTexto'] ??= isset($body['estado']) ? (string)$body['estado'] : null;
                break;
            case 'CURSO_MALLA':
                $mapped['idPadre'] ??= isset($body['idPlan']) ? (int)$body['idPlan'] : null;
                $mapped['num1'] ??= isset($body['creditos']) ? (int)$body['creditos'] : null;
                $mapped['num2'] ??= isset($body['horasTeoria']) ? (int)$body['horasTeoria'] : null;
                $mapped['num3'] ??= isset($body['horasPractica']) ? (int)$body['horasPractica'] : null;
                $mapped['num4'] ??= isset($body['ciclo']) ? (int)$body['ciclo'] : null;
                $mapped['extraTexto'] ??= isset($body['tipo']) ? (string)$body['tipo'] : null;
                break;
        }

        $out = $this->repo->guardarEstructuraAcademica($mapped, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo guardar la estructura académica.');
    }
}
