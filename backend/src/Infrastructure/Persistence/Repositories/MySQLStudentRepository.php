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
            $sql .= ' AND (codigo_universitario LIKE :q1 OR estudiante LIKE :q2 OR dni LIKE :q3 OR email_institucional LIKE :q4)';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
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

    public function registrarHistorialCurso(
        int $idEstudiante,
        int $idCurso,
        string $estadoHistorial,
        ?float $notaFinal,
        int $idAdmin
    ): array {
        $estado = strtoupper(trim($estadoHistorial));
        if (!in_array($estado, ['APROBADO', 'DESAPROBADO', 'PENDIENTE'], true)) {
            return [
                'codigo' => 'ESTADO_INVALIDO',
                'mensaje' => 'El estado debe ser APROBADO, DESAPROBADO o PENDIENTE.',
            ];
        }

        $nota = null;
        if ($estado === 'APROBADO') {
            $nota = $notaFinal ?? 14.00;
            if ($nota < 10.50 || $nota > 20.00) {
                return [
                    'codigo' => 'NOTA_INVALIDA',
                    'mensaje' => 'Para APROBADO la nota debe estar entre 10.50 y 20.00.',
                ];
            }
        } elseif ($estado === 'DESAPROBADO') {
            $nota = $notaFinal ?? 8.00;
            if ($nota < 0.00 || $nota >= 10.50) {
                return [
                    'codigo' => 'NOTA_INVALIDA',
                    'mensaje' => 'Para DESAPROBADO la nota debe ser menor a 10.50 (entre 0.00 y 10.49).',
                ];
            }
        }

        $this->pdo->beginTransaction();
        try {
            $stmtEst = $this->pdo->prepare('SELECT id_plan FROM estudiantes WHERE id_estudiante = :id FOR UPDATE');
            $stmtEst->execute([':id' => $idEstudiante]);
            $idPlan = $stmtEst->fetchColumn();
            if ($idPlan === false) {
                $this->pdo->rollBack();
                return ['codigo' => 'ESTUDIANTE_NO_EXISTE', 'mensaje' => 'El estudiante indicado no existe.'];
            }

            $stmtPlan = $this->pdo->prepare(
                'SELECT 1 FROM malla_curricular WHERE id_plan = :plan AND id_curso = :curso LIMIT 1'
            );
            $stmtPlan->execute([':plan' => (int)$idPlan, ':curso' => $idCurso]);
            if (!$stmtPlan->fetchColumn()) {
                $this->pdo->rollBack();
                return [
                    'codigo' => 'CURSO_FUERA_PLAN',
                    'mensaje' => 'El curso indicado no pertenece al plan de estudios del estudiante.',
                ];
            }

            $idPeriodoHist = (int)($this->pdo->query(
                "SELECT id_periodo FROM periodos_academicos WHERE estado = 'CERRADO' ORDER BY id_periodo ASC LIMIT 1"
            )->fetchColumn() ?: 1);

            if ($estado === 'PENDIENTE') {
                $stmtDel = $this->pdo->prepare(
                    'DELETE dm FROM detalle_matricula dm
                     INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula
                     INNER JOIN secciones s ON s.id_seccion = dm.id_seccion
                     WHERE m.id_estudiante = :est
                       AND m.id_periodo = :per
                       AND s.id_curso = :cur'
                );
                $stmtDel->execute([
                    ':est' => $idEstudiante,
                    ':per' => $idPeriodoHist,
                    ':cur' => $idCurso,
                ]);
            } else {
                $stmtSec = $this->pdo->prepare(
                    "SELECT id_seccion FROM secciones WHERE id_periodo = :per AND id_curso = :cur AND codigo_seccion = 'H' LIMIT 1"
                );
                $stmtSec->execute([':per' => $idPeriodoHist, ':cur' => $idCurso]);
                $idSeccionHist = $stmtSec->fetchColumn();

                if ($idSeccionHist === false) {
                    $idAula = (int)($this->pdo->query(
                        "SELECT COALESCE((SELECT id_aula FROM aulas WHERE codigo_aula = 'AULA-01' LIMIT 1), (SELECT id_aula FROM aulas ORDER BY id_aula ASC LIMIT 1))"
                    )->fetchColumn() ?: 1);
                    $idDocente = (int)($this->pdo->query(
                        "SELECT COALESCE((SELECT id_usuario FROM usuarios WHERE codigo_usuario = 'DOC-301' LIMIT 1), (SELECT u.id_usuario FROM usuarios u INNER JOIN roles r ON r.id_rol = u.id_rol WHERE r.nombre_rol = 'DOCENTE' AND u.estado = 'ACTIVO' ORDER BY u.id_usuario ASC LIMIT 1))"
                    )->fetchColumn() ?: 4);

                    $stmtInsSec = $this->pdo->prepare(
                        "INSERT IGNORE INTO secciones (id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno, vacantes_total, vacantes_ocupadas, vacantes_extra)
                         VALUES (:per, :cur, :aula, :doc, 'H', 'MANANA', 500, 0, 0)"
                    );
                    $stmtInsSec->execute([
                        ':per' => $idPeriodoHist,
                        ':cur' => $idCurso,
                        ':aula' => $idAula,
                        ':doc' => $idDocente,
                    ]);

                    $stmtSec->execute([':per' => $idPeriodoHist, ':cur' => $idCurso]);
                    $idSeccionHist = (int)$stmtSec->fetchColumn();
                } else {
                    $idSeccionHist = (int)$idSeccionHist;
                }

                $stmtMat = $this->pdo->prepare(
                    'SELECT id_matricula FROM matriculas WHERE id_estudiante = :est AND id_periodo = :per FOR UPDATE'
                );
                $stmtMat->execute([':est' => $idEstudiante, ':per' => $idPeriodoHist]);
                $idMatriculaHist = $stmtMat->fetchColumn();

                if ($idMatriculaHist === false) {
                    $stmtInsMat = $this->pdo->prepare(
                        "INSERT INTO matriculas (id_estudiante, id_periodo, tipo_matricula, estado, total_creditos, nro_constancia)
                         VALUES (:est, :per, 'REGULAR', 'CONFIRMADA', 22, :constancia)"
                    );
                    $stmtInsMat->execute([
                        ':est' => $idEstudiante,
                        ':per' => $idPeriodoHist,
                        ':constancia' => "HIST-{$idPeriodoHist}-{$idEstudiante}",
                    ]);
                    $idMatriculaHist = (int)$this->pdo->lastInsertId();
                } else {
                    $idMatriculaHist = (int)$idMatriculaHist;
                }

                $stmtDelOther = $this->pdo->prepare(
                    'DELETE dm FROM detalle_matricula dm
                     INNER JOIN secciones s ON s.id_seccion = dm.id_seccion
                     WHERE dm.id_matricula = :mat
                       AND s.id_curso = :cur
                       AND dm.id_seccion <> :sec'
                );
                $stmtDelOther->execute([
                    ':mat' => $idMatriculaHist,
                    ':cur' => $idCurso,
                    ':sec' => $idSeccionHist,
                ]);

                $stmtUpsertDet = $this->pdo->prepare(
                    "INSERT INTO detalle_matricula (id_matricula, id_seccion, estado, nota_final, origen)
                     VALUES (:mat, :sec, 'INSCRITO', :nota, 'PRIMERA_VEZ')
                     ON DUPLICATE KEY UPDATE
                         estado = 'INSCRITO',
                         nota_final = VALUES(nota_final)"
                );
                $stmtUpsertDet->execute([
                    ':mat' => $idMatriculaHist,
                    ':sec' => $idSeccionHist,
                    ':nota' => $nota,
                ]);
            }

            $stmtCred = $this->pdo->prepare(
                "SELECT COALESCE(SUM(c.creditos), 0)
                 FROM (
                     SELECT DISTINCT s.id_curso
                     FROM detalle_matricula dm
                     INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula
                     INNER JOIN secciones s ON s.id_seccion = dm.id_seccion
                     INNER JOIN periodos_academicos pa ON pa.id_periodo = m.id_periodo
                     WHERE m.id_estudiante = :est
                       AND m.estado <> 'ANULADA'
                       AND (
                           (dm.estado = 'INSCRITO' AND dm.nota_final IS NOT NULL AND dm.nota_final >= 10.50 AND pa.estado = 'CERRADO')
                           OR dm.estado = 'CONVALIDADO'
                       )
                 ) ap
                 INNER JOIN cursos c ON c.id_curso = ap.id_curso"
            );
            $stmtCred->execute([':est' => $idEstudiante]);
            $credAprob = (int)$stmtCred->fetchColumn();

            $this->pdo->exec('SET @app_id_admin = ' . $idAdmin);
            $stmtUpdEst = $this->pdo->prepare(
                'UPDATE estudiantes SET creditos_aprobados = :cred WHERE id_estudiante = :est'
            );
            $stmtUpdEst->execute([':cred' => $credAprob, ':est' => $idEstudiante]);
            $this->pdo->exec('SET @app_id_admin = NULL');

            $stmtAud = $this->pdo->prepare(
                "INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle)
                 VALUES (:admin, 'ESTUDIANTES', 'ACTUALIZAR_HISTORIAL_CURSO', 'detalle_matricula', :est, :det)"
            );
            $stmtAud->execute([
                ':admin' => $idAdmin,
                ':est' => $idEstudiante,
                ':det' => "Curso {$idCurso} -> {$estado}" . ($nota !== null ? " (Nota {$nota})" : ''),
            ]);

            $this->pdo->commit();
            return [
                'idResultado' => $idEstudiante,
                'codigo' => 'EXITO',
                'mensaje' => 'Historial académico del curso actualizado correctamente.',
            ];
        } catch (\Throwable $e) {
            $this->pdo->exec('SET @app_id_admin = NULL');
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            return [
                'codigo' => 'ERROR_SQL',
                'mensaje' => 'Error al actualizar historial: ' . $e->getMessage(),
            ];
        }
    }
}
