<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\ScheduleRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M07: Horarios y Aulas.
 * Usa v_horarios_y_demanda_secciones (100% compatible con ONLY_FULL_GROUP_BY),
 * sp_guardar_aula, sp_guardar_seccion_horario y fn_detectar_cruce_aula_docente.
 */
final class MySQLScheduleRepository implements ScheduleRepositoryInterface
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = MySQLConnection::getConnection();
    }

    public function consultarVacantesPorPeriodo(int $idPeriodo, ?int $ciclo = null): array
    {
        $sql = <<<'SQL'
            SELECT
                v.*,
                COALESCE(mc.id_facultad, a_ref.id_facultad) AS id_facultad,
                COALESCE(mc.facultad, f_ref.nombre) AS facultad,
                mc.id_escuela,
                mc.codigo_escuela,
                mc.escuela,
                mc.id_plan,
                mc.codigo_plan,
                mc.plan_ids_csv
            FROM v_horarios_y_demanda_secciones v
            INNER JOIN aulas a_ref ON a_ref.id_aula = v.id_aula
            INNER JOIN facultades f_ref ON f_ref.id_facultad = a_ref.id_facultad
            LEFT JOIN (
                SELECT
                    mc_i.id_curso,
                    MIN(pe_i.id_plan) AS id_plan,
                    MIN(pe_i.codigo_plan) AS codigo_plan,
                    GROUP_CONCAT(DISTINCT pe_i.id_plan ORDER BY pe_i.id_plan SEPARATOR ',') AS plan_ids_csv,
                    MIN(ep_i.id_escuela) AS id_escuela,
                    MIN(ep_i.codigo_escuela) AS codigo_escuela,
                    MIN(ep_i.nombre) AS escuela,
                    MIN(f_i.id_facultad) AS id_facultad,
                    MIN(f_i.nombre) AS facultad
                FROM malla_curricular mc_i
                INNER JOIN planes_estudio pe_i ON pe_i.id_plan = mc_i.id_plan
                INNER JOIN escuelas_profesionales ep_i ON ep_i.id_escuela = pe_i.id_escuela
                INNER JOIN facultades f_i ON f_i.id_facultad = ep_i.id_facultad
                GROUP BY mc_i.id_curso
            ) mc ON mc.id_curso = v.id_curso
            WHERE v.id_periodo = :id_periodo
        SQL;
        $params = [':id_periodo' => $idPeriodo];

        if ($ciclo !== null && $ciclo > 0) {
            $sql .= ' AND v.ciclo = :ciclo';
            $params[':ciclo'] = $ciclo;
        }

        $sql .= ' ORDER BY v.codigo_curso ASC, v.codigo_seccion ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarSeccionesPorCurso(int $idCurso, ?int $idPeriodo = null): array
    {
        $sql = 'SELECT *, horario_semanal AS horario FROM v_horarios_y_demanda_secciones WHERE id_curso = :id_curso';
        $params = [':id_curso' => $idCurso];

        if ($idPeriodo !== null && $idPeriodo > 0) {
            $sql .= ' AND id_periodo = :id_periodo';
            $params[':id_periodo'] = $idPeriodo;
        }

        $sql .= ' ORDER BY id_periodo DESC, codigo_seccion ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarAulas(?string $estado = null): array
    {
        $sql = 'SELECT a.*, f.codigo_facultad, f.nombre AS facultad FROM aulas a INNER JOIN facultades f ON f.id_facultad = a.id_facultad';
        $params = [];
        if ($estado !== null && trim($estado) !== '') {
            $sql .= ' WHERE a.estado = :estado';
            $params[':estado'] = strtoupper(trim($estado));
        }
        $sql .= ' ORDER BY a.codigo_aula ASC';

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarBloquesHorario(int $idPeriodo, ?int $idAula = null, ?int $idSeccion = null, ?int $ciclo = null): array
    {
        $sql = <<<'SQL'
            SELECT
                hs.id_horario,
                hs.id_seccion,
                s.id_periodo,
                s.id_curso,
                c.codigo_curso,
                c.nombre AS curso,
                c.creditos,
                c.tipo AS tipo_curso,
                COALESCE(mc.ciclo, 1) AS ciclo,
                COALESCE(mc.id_facultad, a.id_facultad) AS id_facultad,
                COALESCE(mc.codigo_facultad, fa.codigo_facultad) AS codigo_facultad,
                COALESCE(mc.facultad, fa.nombre) AS facultad,
                mc.id_escuela,
                mc.codigo_escuela,
                mc.escuela,
                mc.id_plan,
                mc.codigo_plan,
                mc.plan_ids_csv,
                s.codigo_seccion,
                s.turno,
                s.id_aula,
                a.codigo_aula,
                a.nombre AS aula,
                a.tipo AS tipo_aula,
                a.aforo_maximo,
                s.id_docente,
                CONCAT(doc.apellidos, ', ', doc.nombres) AS docente,
                hs.dia_semana,
                TIME_FORMAT(hs.hora_inicio, '%H:%i') AS hora_inicio,
                TIME_FORMAT(hs.hora_fin, '%H:%i') AS hora_fin,
                s.vacantes_total,
                s.vacantes_ocupadas,
                s.vacantes_extra
            FROM horarios_seccion hs
            INNER JOIN secciones s ON s.id_seccion = hs.id_seccion
            INNER JOIN cursos c ON c.id_curso = s.id_curso
            INNER JOIN aulas a ON a.id_aula = s.id_aula
            INNER JOIN facultades fa ON fa.id_facultad = a.id_facultad
            INNER JOIN usuarios doc ON doc.id_usuario = s.id_docente
            LEFT JOIN (
                SELECT
                    mc_i.id_curso,
                    MIN(mc_i.ciclo) AS ciclo,
                    MIN(pe_i.id_plan) AS id_plan,
                    MIN(pe_i.codigo_plan) AS codigo_plan,
                    GROUP_CONCAT(DISTINCT pe_i.id_plan ORDER BY pe_i.id_plan SEPARATOR ',') AS plan_ids_csv,
                    MIN(ep_i.id_escuela) AS id_escuela,
                    MIN(ep_i.codigo_escuela) AS codigo_escuela,
                    MIN(ep_i.nombre) AS escuela,
                    MIN(f_i.id_facultad) AS id_facultad,
                    MIN(f_i.codigo_facultad) AS codigo_facultad,
                    MIN(f_i.nombre) AS facultad
                FROM malla_curricular mc_i
                INNER JOIN planes_estudio pe_i ON pe_i.id_plan = mc_i.id_plan
                INNER JOIN escuelas_profesionales ep_i ON ep_i.id_escuela = pe_i.id_escuela
                INNER JOIN facultades f_i ON f_i.id_facultad = ep_i.id_facultad
                GROUP BY mc_i.id_curso
            ) mc ON mc.id_curso = c.id_curso
            WHERE s.id_periodo = :id_periodo
        SQL;

        $params = [':id_periodo' => $idPeriodo];
        if ($idAula !== null && $idAula > 0) {
            $sql .= ' AND s.id_aula = :id_aula';
            $params[':id_aula'] = $idAula;
        }
        if ($idSeccion !== null && $idSeccion > 0) {
            $sql .= ' AND s.id_seccion = :id_seccion';
            $params[':id_seccion'] = $idSeccion;
        }
        if ($ciclo !== null && $ciclo > 0) {
            $sql .= ' AND COALESCE(mc.ciclo, 1) = :ciclo';
            $params[':ciclo'] = $ciclo;
        }

        $sql .= " ORDER BY FIELD(hs.dia_semana, 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'), hs.hora_inicio ASC";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarDocentes(): array
    {
        $sql = <<<'SQL'
            SELECT
                u.id_usuario AS id_docente,
                u.codigo_usuario,
                u.email_institucional,
                u.nombres,
                u.apellidos,
                CONCAT(u.apellidos, ', ', u.nombres) AS nombre_completo,
                u.dni
            FROM usuarios u
            INNER JOIN roles r ON r.id_rol = u.id_rol
            WHERE r.nombre_rol = 'DOCENTE'
              AND u.estado = 'ACTIVO'
            ORDER BY u.apellidos ASC, u.nombres ASC
        SQL;
        $stmt = $this->pdo->query($sql);
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function detectarCruceHorario(int $idMatricula, int $idSeccion): bool
    {
        $stmt = $this->pdo->prepare('SELECT fn_detectar_cruce_horario(:id_matricula, :id_seccion) AS tiene_cruce');
        $stmt->execute([
            ':id_matricula' => $idMatricula,
            ':id_seccion' => $idSeccion,
        ]);
        return (int)($stmt->fetchColumn() ?: 0) === 1;
    }

    public function detectarCruceAulaDocente(
        int $idPeriodo,
        ?int $idAula,
        ?int $idDocente,
        string $dia,
        string $ini,
        string $fin,
        int $idSecIgnorar = 0
    ): int {
        $stmt = $this->pdo->prepare(
            'SELECT fn_detectar_cruce_aula_docente(?, ?, ?, ?, ?, ?, ?) AS codigo_cruce'
        );
        $stmt->execute([
            $idPeriodo,
            $idAula,
            $idDocente,
            strtoupper(trim($dia)),
            $ini,
            $fin,
            $idSecIgnorar,
        ]);
        return (int)($stmt->fetchColumn() ?: 0);
    }

    public function guardarAula(array $p, int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_guardar_aula(?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id_resultado, @p_codigo_resp, @p_mensaje)',
            [
                $p['idAula'] ?? null,
                $p['idFacultad'] ?? null,
                $p['codigoAula'] ?? null,
                $p['nombre'] ?? null,
                $p['tipo'] ?? null,
                $p['aforoMaximo'] ?? null,
                $p['equipamiento'] ?? null,
                $p['estado'] ?? null,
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

    public function guardarSeccionHorario(array $p, int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_guardar_seccion_horario(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id_resultado, @p_codigo_resp, @p_mensaje)',
            [
                $p['accion'] ?? null,
                $p['idSeccion'] ?? null,
                $p['idPeriodo'] ?? null,
                $p['idCurso'] ?? null,
                $p['idAula'] ?? null,
                $p['idDocente'] ?? null,
                $p['codigoSeccion'] ?? null,
                $p['turno'] ?? null,
                $p['vacantesTotal'] ?? null,
                $p['vacantesExtra'] ?? null,
                $p['idHorario'] ?? null,
                $p['diaSemana'] ?? null,
                $p['horaInicio'] ?? null,
                $p['horaFin'] ?? null,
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
