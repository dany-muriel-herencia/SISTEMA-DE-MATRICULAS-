<?php

declare(strict_types=1);

namespace App\Domain\Repositories;

/**
 * Contrato de repositorio para Matrícula Transaccional y Lista de Espera (M05 / M06).
 */
interface EnrollmentRepositoryInterface
{
    public function registrarMatriculaCompleta(
        int $idEstudiante,
        int $idPeriodo,
        ?int $idAdmin,
        ?string $numeroRd,
        int $autorizarSobrepaso,
        int $autorizarCruce,
        string $listaSeccionesCsv
    ): array;

    public function crearMatriculaPendiente(int $idEstudiante, int $idPeriodo, ?int $idAdmin, ?string $numeroRd): array;

    public function confirmarMatricula(int $idMatricula, ?int $idAdmin): array;

    public function inscribirCurso(int $idMatricula, int $idSeccion): array;

    public function retirarCurso(int $idMatricula, int $idSeccion, ?int $idAdmin = null, ?string $motivo = null): array;

    public function anularMatricula(int $idMatricula, int $idAdmin, string $motivo): array;

    public function aplicarExcepcion(
        int $idMatricula,
        int $idAdmin,
        string $tipoExcepcion,
        string $numeroRd,
        string $descripcion,
        int $creditosExtra
    ): array;

    public function preValidarMatricula(
        int $idEstudiante,
        int $idPeriodo,
        ?int $idMatricula = null,
        ?int $idSeccion = null,
        ?int $idCurso = null
    ): array;

    public function consultarMatricula(int $idEstudiante, int $idPeriodo): array;

    public function listarOfertaEstudiante(int $idEstudiante, int $idPeriodo): array;

    public function listarColaPeriodo(int $idPeriodo): array;

    public function ingresarOPriorizarCola(int $idEstudiante, int $idPeriodo, ?int $idAdmin = null): array;

    public function gestionarTurnoCola(
        string $accion,
        ?int $idPeriodo,
        ?int $idCola = null,
        ?int $idEstudiante = null,
        ?int $paramNum = null
    ): array;

    public function consultarPosicionCola(int $idEstudiante, int $idPeriodo): ?array;

    public function gestionarListaEspera(string $accion, int $idMatricula, int $idSeccion): array;

    public function promoverListaEspera(int $idSeccion): array;

    public function consultarListaEspera(int $idMatricula): array;

    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool;
}
