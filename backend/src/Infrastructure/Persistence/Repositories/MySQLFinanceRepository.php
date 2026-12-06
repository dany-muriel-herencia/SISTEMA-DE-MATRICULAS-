<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\FinanceRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M08: Finanzas y Tesorería.
 * Invoca sp_generar_cuotas_o_concepto (Cursor #1), sp_registrar_pago,
 * fn_calcular_saldo_deuda y comprobantes con hash_qr de trg_comprobantes_hash_qr.
 */
final class MySQLFinanceRepository implements FinanceRepositoryInterface
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = MySQLConnection::getConnection();
    }

    public function listarConceptos(bool $soloVigentes = true): array
    {
        $sql = 'SELECT * FROM conceptos_pago';
        if ($soloVigentes) {
            $sql .= ' WHERE vigente = 1';
        }
        $sql .= ' ORDER BY codigo_tupa ASC';
        $stmt = $this->pdo->query($sql);
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function listarDeudasEstudiante(int $idEstudiante): array
    {
        $sql = <<<'SQL'
            SELECT d.id_deuda, d.id_estudiante, d.id_periodo, p.codigo_periodo,
                   cp.codigo_tupa, cp.nombre AS concepto, cp.tipo,
                   d.monto, fn_calcular_saldo_deuda(d.id_deuda) AS saldo_pendiente,
                   d.estado, d.fecha_vencimiento
            FROM deudas_estudiante d
            INNER JOIN conceptos_pago cp ON cp.id_concepto = d.id_concepto
            INNER JOIN periodos_academicos p ON p.id_periodo = d.id_periodo
            WHERE d.id_estudiante = :id_estudiante
            ORDER BY d.fecha_vencimiento ASC
        SQL;
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':id_estudiante' => $idEstudiante]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarComprobantesEstudiante(int $idEstudiante): array
    {
        $sql = <<<'SQL'
            SELECT c.id_comprobante, c.id_pago, c.serie,
                   LPAD(c.correlativo, 6, '0') AS correlativo_formateado,
                   CONCAT(c.serie, '-', LPAD(c.correlativo, 6, '0')) AS numero_comprobante,
                   c.tipo_comprobante, c.monto_total, c.hash_qr, c.fecha_emision,
                   p.metodo_pago, p.nro_operacion, p.id_deuda,
                   cp.codigo_tupa, cp.nombre AS concepto
            FROM comprobantes c
            INNER JOIN pagos p ON p.id_pago = c.id_pago
            INNER JOIN deudas_estudiante d ON d.id_deuda = p.id_deuda
            INNER JOIN conceptos_pago cp ON cp.id_concepto = d.id_concepto
            WHERE p.id_estudiante = :id_estudiante
            ORDER BY c.id_comprobante DESC
        SQL;
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':id_estudiante' => $idEstudiante]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function listarMorosos(?int $idPeriodo = null): array
    {
        if ($idPeriodo !== null && $idPeriodo > 0) {
            $sql = <<<'SQL'
                SELECT DISTINCT
                    id_estudiante, codigo_universitario, dni, estudiante, escuela,
                    id_periodo, codigo_periodo, monto_deuda_periodo, monto_pagado_periodo,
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

        $sql = <<<'SQL'
            SELECT id_estudiante, codigo_universitario, dni, estudiante, escuela,
                   estado_academico, saldo_deuda_pendiente
            FROM v_padron_y_kardex_estudiantes
            WHERE saldo_deuda_pendiente > 0
            ORDER BY saldo_deuda_pendiente DESC, estudiante ASC
        SQL;
        $stmt = $this->pdo->query($sql);
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function listarSeguimientoPagos(?int $idPeriodo = null, ?int $idEscuela = null, ?string $estado = null, ?string $busqueda = null): array
    {
        $sql = <<<'SQL'
            SELECT
                d.id_deuda,
                d.id_estudiante,
                d.id_periodo,
                per.codigo_periodo,
                e.codigo_universitario,
                u.dni,
                CONCAT(u.apellidos, ', ', u.nombres) AS estudiante,
                ep.id_escuela,
                ep.codigo_escuela,
                ep.nombre AS escuela,
                cp.id_concepto,
                cp.codigo_tupa,
                cp.nombre AS concepto,
                cp.tipo AS tipo_concepto,
                d.monto,
                fn_calcular_saldo_deuda(d.id_deuda) AS saldo_pendiente,
                d.estado,
                d.fecha_vencimiento,
                CASE
                    WHEN d.estado = 'PENDIENTE' AND d.fecha_vencimiento < CURDATE() THEN 'VENCIDO'
                    ELSE d.estado
                END AS estado_visual,
                p.id_pago,
                p.monto_pagado,
                p.metodo_pago,
                p.nro_operacion,
                p.fecha_pago,
                c.id_comprobante,
                CASE
                    WHEN c.id_comprobante IS NOT NULL THEN CONCAT(c.serie, '-', LPAD(c.correlativo, 6, '0'))
                    ELSE NULL
                END AS numero_comprobante,
                c.hash_qr
            FROM deudas_estudiante d
            INNER JOIN estudiantes e ON e.id_estudiante = d.id_estudiante
            INNER JOIN usuarios u ON u.id_usuario = e.id_usuario
            INNER JOIN escuelas_profesionales ep ON ep.id_escuela = e.id_escuela
            INNER JOIN conceptos_pago cp ON cp.id_concepto = d.id_concepto
            INNER JOIN periodos_academicos per ON per.id_periodo = d.id_periodo
            LEFT JOIN (
                SELECT p1.id_deuda, MAX(p1.id_pago) AS max_id_pago
                FROM pagos p1
                GROUP BY p1.id_deuda
            ) pm ON pm.id_deuda = d.id_deuda
            LEFT JOIN pagos p ON p.id_pago = pm.max_id_pago
            LEFT JOIN comprobantes c ON c.id_pago = p.id_pago
            WHERE 1 = 1
        SQL;

        $params = [];
        if ($idPeriodo !== null && $idPeriodo > 0) {
            $sql .= ' AND d.id_periodo = :id_periodo';
            $params[':id_periodo'] = $idPeriodo;
        }
        if ($idEscuela !== null && $idEscuela > 0) {
            $sql .= ' AND ep.id_escuela = :id_escuela';
            $params[':id_escuela'] = $idEscuela;
        }
        if ($estado !== null && trim($estado) !== '') {
            $est = strtoupper(trim($estado));
            if ($est === 'VENCIDO') {
                $sql .= " AND d.estado = 'PENDIENTE' AND d.fecha_vencimiento < CURDATE()";
            } else {
                $sql .= ' AND d.estado = :estado';
                $params[':estado'] = $est;
            }
        }
        if ($busqueda !== null && trim($busqueda) !== '') {
            $like = '%' . trim($busqueda) . '%';
            $sql .= ' AND (e.codigo_universitario LIKE :q1 OR u.dni LIKE :q2 OR u.nombres LIKE :q3 OR u.apellidos LIKE :q4 OR cp.nombre LIKE :q5)';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
            $params[':q5'] = $like;
        }

        $sql .= ' ORDER BY d.id_deuda DESC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerResumenFinanciero(?int $idPeriodo = null): array
    {
        $params = [];
        $wherePeriodoDeudas = '';
        $wherePeriodoPagos = '';
        if ($idPeriodo !== null && $idPeriodo > 0) {
            $wherePeriodoDeudas = ' WHERE id_periodo = :id_periodo';
            $wherePeriodoPagos = ' WHERE d.id_periodo = :id_periodo';
            $params[':id_periodo'] = $idPeriodo;
        }

        $sqlKpis = <<<SQL
            SELECT
                COUNT(*) AS total_deudas,
                COUNT(DISTINCT id_estudiante) AS total_estudiantes,
                COALESCE(SUM(estado = 'PAGADO'), 0) AS pagos_completados,
                COALESCE(SUM(estado = 'PENDIENTE' AND fecha_vencimiento >= CURDATE()), 0) AS pagos_pendientes,
                COALESCE(SUM(estado = 'PENDIENTE' AND fecha_vencimiento < CURDATE()), 0) AS pagos_vencidos,
                COALESCE(SUM(CASE WHEN estado <> 'ANULADO' THEN monto ELSE 0 END), 0) AS monto_total_emitido,
                COALESCE(SUM(CASE WHEN estado IN ('PENDIENTE', 'FRACCIONADO') THEN fn_calcular_saldo_deuda(id_deuda) ELSE 0 END), 0) AS monto_pendiente
            FROM deudas_estudiante
            {$wherePeriodoDeudas}
        SQL;
        $stmtKpis = $this->pdo->prepare($sqlKpis);
        $stmtKpis->execute($params);
        $kpisRaw = $stmtKpis->fetch(PDO::FETCH_ASSOC) ?: [];

        $sqlMetodo = <<<SQL
            SELECT
                p.metodo_pago,
                COUNT(*) AS transacciones,
                COALESCE(SUM(p.monto_pagado), 0) AS total_recaudado
            FROM pagos p
            INNER JOIN deudas_estudiante d ON d.id_deuda = p.id_deuda
            {$wherePeriodoPagos}
            GROUP BY p.metodo_pago
            ORDER BY total_recaudado DESC
        SQL;
        $stmtMet = $this->pdo->prepare($sqlMetodo);
        $stmtMet->execute($params);
        $porMetodo = $stmtMet->fetchAll(PDO::FETCH_ASSOC);

        $montoRecaudado = 0.0;
        foreach ($porMetodo as &$row) {
            $row['transacciones'] = (int)$row['transacciones'];
            $row['total_recaudado'] = round((float)$row['total_recaudado'], 2);
            $montoRecaudado += $row['total_recaudado'];
        }
        unset($row);

        return [
            'kpis' => [
                'total_deudas' => (int)($kpisRaw['total_deudas'] ?? 0),
                'total_estudiantes' => (int)($kpisRaw['total_estudiantes'] ?? 0),
                'pagos_completados' => (int)($kpisRaw['pagos_completados'] ?? 0),
                'pagos_pendientes' => (int)($kpisRaw['pagos_pendientes'] ?? 0),
                'pagos_vencidos' => (int)($kpisRaw['pagos_vencidos'] ?? 0),
                'monto_total_emitido' => round((float)($kpisRaw['monto_total_emitido'] ?? 0), 2),
                'monto_pendiente' => round((float)($kpisRaw['monto_pendiente'] ?? 0), 2),
                'monto_recaudado' => round($montoRecaudado, 2),
            ],
            'por_metodo' => $porMetodo,
        ];
    }

    public function guardarConceptoOGenerarCuotas(array $p, int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_generar_cuotas_o_concepto(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @p_total_afectados, @p_codigo_resp, @p_mensaje)',
            [
                $p['accion'] ?? null,
                $p['idConcepto'] ?? null,
                $p['codigoTupa'] ?? null,
                $p['nombre'] ?? null,
                $p['monto'] ?? null,
                $p['tipo'] ?? null,
                $p['vigente'] ?? null,
                $p['idPeriodo'] ?? null,
                $p['fechaVencimiento'] ?? null,
                $idAdmin,
            ],
            [
                'totalAfectados' => '@p_total_afectados',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function registrarPago(
        int $idDeuda,
        ?int $idAdmin,
        float $monto,
        string $metodo,
        string $nroOperacion
    ): array {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_registrar_pago(?, ?, ?, ?, ?, @p_codigo_resp, @p_mensaje)',
            [$idDeuda, $idAdmin, $monto, $metodo, $nroOperacion],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }
}
