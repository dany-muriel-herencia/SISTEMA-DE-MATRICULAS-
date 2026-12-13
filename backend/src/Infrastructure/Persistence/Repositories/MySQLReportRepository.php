<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\ReportRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M09 & M05-QR.
 * Usa v_padron_y_kardex_estudiantes, v_horarios_y_demanda_secciones,
 * v_nomina_actas_y_finanzas y sp_registrar_notas_y_cierre (Cursor #2).
 */
final class MySQLReportRepository implements ReportRepositoryInterface
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = MySQLConnection::getConnection();
    }

    public function obtenerDatosConstancia(int $idMatricula): ?array
    {
        $stmtCab = $this->pdo->prepare(
            "SELECT m.id_matricula, m.id_estudiante, m.nro_constancia, m.estado, m.total_creditos,
                    m.creditos_adicionales, m.tipo_matricula, m.fecha_matricula,
                    p.codigo_periodo, e.codigo_universitario,
                    CONCAT(u.apellidos, ', ', u.nombres) AS estudiante,
                    COALESCE(ep.nombre, 'Sin escuela asignada') AS escuela
             FROM matriculas m
             INNER JOIN periodos_academicos p ON p.id_periodo = m.id_periodo
             INNER JOIN estudiantes e ON e.id_estudiante = m.id_estudiante
             INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
             LEFT JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
             WHERE m.id_matricula = :id
               AND m.estado = 'CONFIRMADA'"
        );
        $stmtCab->execute([':id' => $idMatricula]);
        $cabecera = $stmtCab->fetch(PDO::FETCH_ASSOC);
        if (!$cabecera) {
            return null;
        }

        $stmtDet = $this->pdo->prepare(
            "SELECT c.codigo_curso, c.nombre AS curso, c.creditos, s.codigo_seccion, s.turno,
                    dm.estado, dm.origen
             FROM detalle_matricula dm
             INNER JOIN secciones s ON s.id_seccion = dm.id_seccion
             INNER JOIN cursos c ON c.id_curso = s.id_curso
             WHERE dm.id_matricula = :id AND dm.estado = 'INSCRITO'
             ORDER BY c.codigo_curso ASC"
        );
        $stmtDet->execute([':id' => $idMatricula]);
        $cursos = $stmtDet->fetchAll(PDO::FETCH_ASSOC);

        $payloadFirma = json_encode([$cabecera['nro_constancia'], $cabecera['codigo_universitario'], $cabecera['total_creditos'], $cursos]);
        $hashSha256 = hash('sha256', (string)$payloadFirma);

        return [
            'constancia' => $cabecera,
            'cursos' => $cursos,
            'hashVerificacionSha256' => $hashSha256,
            'qrPayload' => "SGAU-UNJBG|{$cabecera['nro_constancia']}|{$cabecera['codigo_universitario']}|{$hashSha256}",
        ];
    }

    public function obtenerPadronEstudiantes(?string $estado = null, ?int $idEscuela = null): array
    {
        $sql = 'SELECT * FROM v_padron_y_kardex_estudiantes WHERE 1 = 1';
        $params = [];
        if ($estado !== null && trim($estado) !== '') {
            $sql .= ' AND estado_academico = :estado';
            $params[':estado'] = strtoupper(trim($estado));
        }
        if ($idEscuela !== null && $idEscuela > 0) {
            $sql .= ' AND id_escuela = :id_escuela';
            $params[':id_escuela'] = $idEscuela;
        }
        $sql .= ' ORDER BY codigo_universitario ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerDemandaSecciones(int $idPeriodo): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT * FROM v_horarios_y_demanda_secciones WHERE id_periodo = :id_periodo ORDER BY porcentaje_demanda_total DESC, codigo_curso ASC'
        );
        $stmt->execute([':id_periodo' => $idPeriodo]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerNominaSeccion(int $idSeccion): array
    {
        $sql = <<<'SQL'
            SELECT id_detalle, nro_constancia, codigo_universitario, dni, estudiante,
                   escuela, estado_inscripcion AS estado, origen, condicion_asistencia,
                   nota_teoria, nota_practica, nota_final, condicion_rendimiento,
                   hash_acta_sha256, estado_financiero
            FROM v_nomina_actas_y_finanzas
            WHERE id_seccion = :id_seccion AND estado_inscripcion = 'INSCRITO'
            ORDER BY estudiante ASC
        SQL;
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':id_seccion' => $idSeccion]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerRendimientoPeriodo(int $idPeriodo): array
    {
        $sql = <<<'SQL'
            SELECT codigo_curso, curso, codigo_seccion, docente,
                   COUNT(*) AS total_inscritos,
                   SUM(condicion_rendimiento = 'APROBADO') AS aprobados,
                   SUM(condicion_rendimiento = 'DESAPROBADO') AS desaprobados,
                   SUM(condicion_rendimiento = 'EN_CURSO') AS en_curso,
                   ROUND(AVG(nota_final), 2) AS promedio_curso
            FROM v_nomina_actas_y_finanzas
            WHERE id_periodo = :id_periodo AND estado_inscripcion = 'INSCRITO'
            GROUP BY codigo_curso, curso, codigo_seccion, docente
            ORDER BY codigo_curso ASC, codigo_seccion ASC
        SQL;
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':id_periodo' => $idPeriodo]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerMorososPeriodo(int $idPeriodo): array
    {
        $sql = <<<'SQL'
            SELECT DISTINCT
                id_estudiante, codigo_universitario, dni, estudiante, escuela,
                codigo_periodo, monto_deuda_periodo, monto_pagado_periodo,
                saldo_pendiente_periodo, tiene_deuda_vencida, estado_financiero
            FROM v_nomina_actas_y_finanzas
            WHERE id_periodo = :id_periodo
              AND estado_financiero IN ('MOROSO', 'PENDIENTE')
            ORDER BY tiene_deuda_vencida DESC, saldo_pendiente_periodo DESC, estudiante ASC
        SQL;
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':id_periodo' => $idPeriodo]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function registrarNotaOConcluirSemestre(
        string $accion,
        ?int $idPeriodo,
        ?int $idDetalle,
        ?float $notaTeoria,
        ?float $notaPractica,
        ?float $notaFinal,
        int $idAdmin
    ): array {
        $stmtAdmin = $this->pdo->prepare('SET @app_id_admin = ?');
        $stmtAdmin->execute([$idAdmin]);

        try {
            $res = MySQLConnection::callStoredProcedure(
                'CALL sp_registrar_notas_y_cierre(?, ?, ?, ?, ?, ?, ?, @p_total_actualizados, @p_codigo_resp, @p_mensaje)',
                [
                    strtoupper(trim($accion)),
                    $idPeriodo,
                    $idDetalle,
                    $notaTeoria,
                    $notaPractica,
                    $notaFinal,
                    $idAdmin,
                ],
                [
                    'totalActualizados' => '@p_total_actualizados',
                    'codigo' => '@p_codigo_resp',
                    'mensaje' => '@p_mensaje',
                ]
            );
            return $res['out'];
        } finally {
            $this->pdo->exec('SET @app_id_admin = NULL');
        }
    }
}
