<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\RectificationRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M10: Rectificaciones.
 * Invoca v_rectificaciones_pendientes, sp_solicitar_rectificacion y sp_procesar_rectificacion.
 */
final class MySQLRectificationRepository implements RectificationRepositoryInterface
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = MySQLConnection::getConnection();
    }

    public function listarPendientes(?int $idPeriodo = null): array
    {
        if ($idPeriodo !== null && $idPeriodo > 0) {
            $stmt = $this->pdo->prepare(
                'SELECT * FROM v_rectificaciones_pendientes WHERE id_periodo = :id_periodo ORDER BY orden_cola ASC'
            );
            $stmt->execute([':id_periodo' => $idPeriodo]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        }

        $stmt = $this->pdo->query('SELECT * FROM v_rectificaciones_pendientes ORDER BY orden_cola ASC');
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool
    {
        $stmt = $this->pdo->prepare(
            'SELECT 1 FROM matriculas WHERE id_matricula = :id_mat AND id_estudiante = :id_est LIMIT 1'
        );
        $stmt->execute([
            ':id_mat' => $idMatricula,
            ':id_est' => $idEstudiante,
        ]);
        return (bool)$stmt->fetchColumn();
    }

    public function solicitar(
        int $idMatricula,
        string $tipoMovimiento,
        ?int $idSeccionOrigen,
        ?int $idSeccionDestino
    ): array {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_solicitar_rectificacion(?, ?, ?, ?, @p_id_rectificacion, @p_codigo_resp, @p_mensaje)',
            [$idMatricula, $tipoMovimiento, $idSeccionOrigen, $idSeccionDestino],
            [
                'idRectificacion' => '@p_id_rectificacion',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function procesar(
        int $idRectificacion,
        int $idAdmin,
        string $decision,
        ?string $observaciones = null
    ): array {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_procesar_rectificacion(?, ?, ?, ?, @p_codigo_resp, @p_mensaje)',
            [$idRectificacion, $idAdmin, strtoupper(trim($decision)), $observaciones],
            [
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }
}
