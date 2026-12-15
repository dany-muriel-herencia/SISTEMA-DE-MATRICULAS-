<?php

declare(strict_types=1);

namespace App\Infrastructure\Persistence\Repositories;

use App\Domain\Repositories\StudentRepositoryInterface;
use App\Infrastructure\Persistence\MySQLConnection;
use PDO;

/**
 * Implementación MySQL PDO Nativa (0% ORM) para M03: Estudiantes y Kárdex.
 * Invoca v_padron_y_kardex_estudiantes, sp_guardar_estudiante_ficha y sp_aplicar_resolucion_estudiante.
 */
final class MySQLStudentRepository implements StudentRepositoryInterface
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = MySQLConnection::getConnection();
    }

    public function listarEstudiantes(?string $estado = null, ?int $idEscuela = null, ?string $busqueda = null): array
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

        if ($busqueda !== null && trim($busqueda) !== '') {
            $like = '%' . trim($busqueda) . '%';
            $sql .= " AND (
                codigo_universitario LIKE :q1
                OR estudiante LIKE :q2
                OR dni LIKE :q3
                OR email_institucional LIKE :q4
                OR CONCAT(nombres, ' ', apellidos) LIKE :q5
                OR CONCAT(apellidos, ' ', nombres) LIKE :q6
            )";
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
            $params[':q5'] = $like;
            $params[':q6'] = $like;
        }

        $sql .= ' ORDER BY codigo_universitario ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerKardex(int $idEstudiante): ?array
    {
        $stmtEst = $this->pdo->prepare(
            'SELECT * FROM v_padron_y_kardex_estudiantes WHERE id_estudiante = :id LIMIT 1'
        );
        $stmtEst->execute([':id' => $idEstudiante]);
        $estudiante = $stmtEst->fetch(PDO::FETCH_ASSOC);
        if (!$estudiante) {
            return null;
        }

        $stmtHist = $this->pdo->prepare(
            "SELECT p.codigo_periodo, c.codigo_curso, c.nombre AS curso, c.creditos,
                    s.codigo_seccion, dm.estado, dm.nota_teoria, dm.nota_practica,
                    dm.nota_final, dm.origen
             FROM detalle_matricula dm
             INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula
             INNER JOIN periodos_academicos p ON p.id_periodo = m.id_periodo
             INNER JOIN secciones s ON s.id_seccion = dm.id_seccion
             INNER JOIN cursos c ON c.id_curso = s.id_curso
             WHERE m.id_estudiante = :id
               AND m.estado <> 'ANULADA'
             ORDER BY p.anio DESC, p.semestre DESC, c.codigo_curso ASC"
        );
        $stmtHist->execute([':id' => $idEstudiante]);

        $estudiante['historial'] = $stmtHist->fetchAll(PDO::FETCH_ASSOC);
        return $estudiante;
    }

    public function obtenerFichaMedica(int $idEstudiante): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM ficha_medica WHERE id_estudiante = :id LIMIT 1');
        $stmt->execute([':id' => $idEstudiante]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function guardarEstudianteFicha(array $p, int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_guardar_estudiante_ficha(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id_resultado, @p_codigo_univ, @p_codigo_resp, @p_mensaje)',
            [
                $p['idEstudiante'] ?? null,
                $p['email'] ?? null,
                $p['passwordHash'] ?? null,
                $p['nombres'] ?? null,
                $p['apellidos'] ?? null,
                $p['dni'] ?? null,
                $p['idEscuela'] ?? null,
                $p['idPlan'] ?? null,
                $p['anioIngreso'] ?? null,
                $p['modalidad'] ?? null,
                $p['cicloActual'] ?? null,
                $p['grupoSanguineo'] ?? null,
                $p['pesoKg'] ?? null,
                $p['tallaM'] ?? null,
                $p['alergias'] ?? null,
                $p['antecedentesMedicos'] ?? null,
                $p['contactoEmergenciaNombre'] ?? null,
                $p['contactoEmergenciaTelefono'] ?? null,
                $p['aptoMedico'] ?? null,
                $p['fechaExamen'] ?? null,
                $idAdmin,
            ],
            [
                'idResultado' => '@p_id_resultado',
                'codigoUniversitario' => '@p_codigo_univ',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }

    public function aplicarResolucion(array $p, int $idAdmin): array
    {
        $res = MySQLConnection::callStoredProcedure(
            'CALL sp_aplicar_resolucion_estudiante(?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id_resolucion, @p_codigo_resp, @p_mensaje)',
            [
                $p['idEstudiante'] ?? null,
                $p['tipoResolucion'] ?? null,
                $p['numeroDoc'] ?? null,
                $p['descripcion'] ?? null,
                $p['fechaEfecto'] ?? null,
                $p['nuevoEstado'] ?? null,
                $p['nuevaEscuela'] ?? null,
                $p['nuevoPlan'] ?? null,
                $idAdmin,
            ],
            [
                'idResolucion' => '@p_id_resolucion',
                'codigo' => '@p_codigo_resp',
                'mensaje' => '@p_mensaje',
            ]
        );
        return $res['out'];
    }
}
