<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\AcademicRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M04: Gestión Académica y Malla.
 * Invoca v_malla_curricular_detalle, fn_validar_prerrequisitos y sp_guardar_estructura_academica.
 */
final class MySQLAcademicRepository implements AcademicRepositoryInterface
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = MySQLConnection::getConnection();
    }

    public function listarFacultadesYEscuelas(bool $incluirInactivas = false): array
    {
        $where = $incluirInactivas ? '' : 'WHERE f.activo = 1';
        $sql = <<<SQL
            SELECT f.id_facultad, f.codigo_facultad, f.nombre AS facultad, f.decano, f.activo,
                   ep.id_escuela, ep.codigo_escuela, ep.nombre AS escuela, ep.director
            FROM facultades f
            LEFT JOIN escuelas_profesionales ep ON ep.id_facultad = f.id_facultad
            {$where}
            ORDER BY f.activo DESC, f.id_facultad ASC, ep.id_escuela ASC
        SQL;
        return $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarPlanes(?int $idEscuela = null): array
    {
        $sql = <<<'SQL'
            SELECT pe.id_plan, pe.id_escuela, ep.codigo_escuela, ep.nombre AS escuela,
                   pe.codigo_plan, pe.nombre_plan, pe.anio_vigencia, pe.creditos_totales, pe.estado,
                   (SELECT COUNT(*) FROM malla_curricular mc WHERE mc.id_plan = pe.id_plan) AS total_cursos
            FROM planes_estudio pe
            INNER JOIN escuelas_profesionales ep ON ep.id_escuela = pe.id_escuela
        SQL;
        if ($idEscuela !== null && $idEscuela > 0) {
            $sql .= ' WHERE pe.id_escuela = :id_escuela ORDER BY pe.anio_vigencia DESC, pe.id_plan DESC';
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':id_escuela' => $idEscuela]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        }
        $sql .= ' ORDER BY pe.anio_vigencia DESC, pe.id_plan DESC';
        $stmt = $this->pdo->query($sql);
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function listarPeriodos(): array
    {
        $stmt = $this->pdo->query('SELECT * FROM periodos_academicos ORDER BY id_periodo DESC');
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function obtenerMallaPorPlan(int $idPlan, ?int $ciclo = null): array
    {
        $sql = 'SELECT * FROM v_malla_curricular_detalle WHERE id_plan = :id_plan';
        $params = [':id_plan' => $idPlan];

        if ($ciclo !== null && $ciclo > 0) {
            $sql .= ' AND ciclo = :ciclo';
            $params[':ciclo'] = $ciclo;
        }

        $sql .= ' ORDER BY ciclo ASC, codigo_curso ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerPeriodoActivo(): ?array
    {
        $stmt = $this->pdo->query("SELECT * FROM periodos_academicos WHERE estado = 'ACTIVO' ORDER BY id_periodo DESC LIMIT 1");
        $row = $stmt ? $stmt->fetch(PDO::FETCH_ASSOC) : false;
        return $row ?: null;
    }

    public function validarPrerrequisitosYPlan(int $idEstudiante, int $idCurso): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT fn_validar_prerrequisitos(:est, :cur) AS cumple_prerrequisitos'
        );
        $stmt->execute([
            ':est' => $idEstudiante,
            ':cur' => $idCurso,
        ]);
        $val = (int)($stmt->fetchColumn() ?: 0);
        return [
            'en_plan' => $val,
            'cumple_prerrequisitos' => $val,
            'habilitado' => $val === 1,
        ];
    }

    public function guardarEstructuraAcademica(array $p, ?int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_guardar_estructura_academica(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id_resultado, @p_codigo_resp, @p_mensaje)',
            [
                $p['entidad'] ?? null,
                $p['idRegistro'] ?? null,
                $p['idPadre'] ?? null,
                $p['codigo'] ?? null,
                $p['nombre'] ?? null,
                $p['extraTexto'] ?? null,
                $p['num1'] ?? null,
                $p['num2'] ?? null,
                $p['num3'] ?? null,
                $p['num4'] ?? null,
                $p['idCursoReq'] ?? null,
                $p['fechaIni'] ?? null,
                $p['fechaFin'] ?? null,
                $p['iniMat'] ?? null,
                $p['finMat'] ?? null,
                $p['iniRec'] ?? null,
                $p['finRec'] ?? null,
                $idAdmin,
            ],
            [
                'idResultado' => '@p_id_resultado',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }
}
