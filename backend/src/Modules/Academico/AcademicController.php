<?php

declare(strict_types=1);

namespace App\Modules\Academico;

use App\Core\ApiResponse;
use App\Core\AuthMiddleware;
use App\Core\Router;

final class AcademicController
{
    private ?AcademicRepository $repo = null;

    private function repo(): AcademicRepository
    {
        return $this->repo ??= new AcademicRepository();
    }

    public function listarFacultades(): void
    {
        ApiResponse::success($this->repo()->listarFacultadesYEscuelas());
    }

    public function listarPlanes(): void
    {
        $idEscuela = isset($_GET['idEscuela']) ? (int)$_GET['idEscuela'] : null;
        ApiResponse::success($this->repo()->listarPlanes($idEscuela));
    }

    public function listarPeriodos(): void
    {
        ApiResponse::success($this->repo()->listarPeriodos());
    }

    public function obtenerMalla(string $idPlan): void
    {
        $ciclo = isset($_GET['ciclo']) ? (int)$_GET['ciclo'] : null;
        ApiResponse::success($this->repo()->obtenerMallaPorPlan((int)$idPlan, $ciclo));
    }

    public function obtenerPeriodoActivo(): void
    {
        ApiResponse::success($this->repo()->obtenerPeriodoActivo());
    }

    public function validarPrerrequisitos(): void
    {
        $body = Router::getJsonBody();
        $idEstudiante = (int)($body['idEstudiante'] ?? 0);
        $idCurso = (int)($body['idCurso'] ?? 0);

        if ($idEstudiante <= 0 || $idCurso <= 0) {
            ApiResponse::error('idEstudiante e idCurso son obligatorios.', 400);
            return;
        }

        ApiResponse::success($this->repo()->validarPrerrequisitosYPlan($idEstudiante, $idCurso));
    }

    // CU-12 a CU-15: Guardar facultad, escuela, plan, periodo o curso+malla+prerrequisito
    public function guardarEstructura(): void
    {
        $auth = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
        if ($auth === null) {
            return;
        }

        $body = Router::getJsonBody();
        $entidad = strtoupper(trim((string)($body['entidad'] ?? '')));
        if ($entidad === '') {
            ApiResponse::error('Debe indicar la entidad (FACULTAD, ESCUELA, PLAN, PERIODO o CURSO_MALLA).', 400, 'DATOS_INCOMPLETOS');
            return;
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

        $out = $this->repo()->guardarEstructuraAcademica($mapped, (int)$auth['idUsuario']);
        $codigo = (string)($out['codigo'] ?? 'ERROR');
        $mensaje = (string)($out['mensaje'] ?? 'No se pudo guardar la estructura académica.');
        if ($codigo === 'EXITO') {
            ApiResponse::success($out, $mensaje);
            return;
        }
        ApiResponse::error($mensaje, 400, $codigo, $out);
    }
}
