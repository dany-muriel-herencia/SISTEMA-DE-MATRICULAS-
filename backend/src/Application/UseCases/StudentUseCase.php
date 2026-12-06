<?php

declare(strict_types=1);

namespace App\Application\UseCases;

use App\Application\DTOs\SpResult;
use App\Domain\Repositories\StudentRepositoryInterface;

/**
 * Casos de Uso de Estudiantes, Ficha Médica, Kárdex y Resoluciones (M03).
 */
final class StudentUseCase
{
    public function __construct(
        private readonly StudentRepositoryInterface $repo
    ) {
    }

    public function listar(?string $estado = null, ?int $idEscuela = null, ?string $busqueda = null): array
    {
        return $this->repo->listarEstudiantes($estado, $idEscuela, $busqueda);
    }

    public function obtenerKardex(int $idEstudiante): ?array
    {
        return $this->repo->obtenerKardex($idEstudiante);
    }

    public function obtenerFichaMedica(int $idEstudiante): ?array
    {
        return $this->repo->obtenerFichaMedica($idEstudiante);
    }

    public function guardarEstudianteFicha(array $body, int $idAdmin): SpResult
    {
        $passwordPlano = trim((string)($body['password'] ?? ''));
        $passwordHash = $passwordPlano !== '' ? password_hash($passwordPlano, PASSWORD_BCRYPT) : null;

        $payload = [
            'idEstudiante' => isset($body['idEstudiante']) && (int)$body['idEstudiante'] > 0 ? (int)$body['idEstudiante'] : null,
            'email' => isset($body['email']) ? (string)$body['email'] : (isset($body['correo']) ? (string)$body['correo'] : null),
            'passwordHash' => $passwordHash,
            'nombres' => isset($body['nombres']) ? (string)$body['nombres'] : null,
            'apellidos' => isset($body['apellidos']) ? (string)$body['apellidos'] : null,
            'dni' => isset($body['dni']) ? (string)$body['dni'] : null,
            'idEscuela' => isset($body['idEscuela']) ? (int)$body['idEscuela'] : null,
            'idPlan' => isset($body['idPlan']) ? (int)$body['idPlan'] : null,
            'anioIngreso' => isset($body['anioIngreso']) ? (int)$body['anioIngreso'] : null,
            'modalidad' => isset($body['modalidadIngreso']) ? (string)$body['modalidadIngreso'] : (isset($body['modalidad']) ? (string)$body['modalidad'] : null),
            'cicloActual' => isset($body['cicloActual']) ? (int)$body['cicloActual'] : null,
            'grupoSanguineo' => isset($body['grupoSanguineo']) ? (string)$body['grupoSanguineo'] : null,
            'pesoKg' => isset($body['pesoKg']) && $body['pesoKg'] !== '' ? (float)$body['pesoKg'] : null,
            'tallaM' => isset($body['tallaM']) && $body['tallaM'] !== '' ? (float)$body['tallaM'] : null,
            'alergias' => array_key_exists('alergias', $body) && $body['alergias'] !== null ? (string)$body['alergias'] : null,
            'antecedentesMedicos' => array_key_exists('antecedentesMedicos', $body) && $body['antecedentesMedicos'] !== null ? (string)$body['antecedentesMedicos'] : null,
            'contactoEmergenciaNombre' => array_key_exists('contactoEmergenciaNombre', $body) && $body['contactoEmergenciaNombre'] !== null ? (string)$body['contactoEmergenciaNombre'] : null,
            'contactoEmergenciaTelefono' => array_key_exists('contactoEmergenciaTelefono', $body) && $body['contactoEmergenciaTelefono'] !== null ? (string)$body['contactoEmergenciaTelefono'] : null,
            'aptoMedico' => array_key_exists('aptoMedico', $body) && $body['aptoMedico'] !== null ? (!empty($body['aptoMedico']) ? 1 : 0) : null,
            'fechaExamen' => isset($body['fechaExamen']) ? (string)$body['fechaExamen'] : null,
        ];

        $out = $this->repo->guardarEstudianteFicha($payload, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo guardar el expediente del estudiante.');
    }

    public function aplicarResolucion(int $idEstudiante, array $body, int $idAdmin): SpResult
    {
        $payload = [
            'idEstudiante' => $idEstudiante,
            'tipoResolucion' => isset($body['tipoResolucion']) ? (string)$body['tipoResolucion'] : null,
            'numeroDoc' => isset($body['numeroDoc']) ? (string)$body['numeroDoc'] : (isset($body['numeroRd']) ? (string)$body['numeroRd'] : null),
            'descripcion' => isset($body['descripcion']) ? (string)$body['descripcion'] : null,
            'fechaEfecto' => isset($body['fechaEfecto']) ? (string)$body['fechaEfecto'] : null,
            'nuevoEstado' => isset($body['nuevoEstado']) ? (string)$body['nuevoEstado'] : null,
            'nuevaEscuela' => isset($body['nuevaEscuela']) ? (int)$body['nuevaEscuela'] : null,
            'nuevoPlan' => isset($body['nuevoPlan']) ? (int)$body['nuevoPlan'] : null,
        ];

        $out = $this->repo->aplicarResolucion($payload, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo aplicar la resolución al estudiante.');
    }

    public function registrarHistorialCurso(int $idEstudiante, array $body, int $idAdmin): SpResult
    {
        $idCurso = isset($body['idCurso']) ? (int)$body['idCurso'] : 0;
        $estado = trim((string)($body['estado'] ?? ''));
        $notaFinal = isset($body['notaFinal']) && $body['notaFinal'] !== '' ? (float)$body['notaFinal'] : null;

        if ($idEstudiante <= 0 || $idCurso <= 0 || $estado === '') {
            return new SpResult(false, 'DATOS_INCOMPLETOS', 'idEstudiante, idCurso y estado son obligatorios.');
        }

        $out = $this->repo->registrarHistorialCurso($idEstudiante, $idCurso, $estado, $notaFinal, $idAdmin);
        return SpResult::fromOut($out, 'No se pudo actualizar el historial académico del curso.');
    }
}
