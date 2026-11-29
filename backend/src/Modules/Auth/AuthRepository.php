<?php

declare(strict_types=1);

namespace App\Modules\Auth;

use App\Core\Database;
use PDO;

/**
 * M01 & M02: Repositorio de Autenticación, Usuarios, Roles y Auditoría (ISSUE-01 Franklin, ISSUE-02 Dany).
 * 100% PDO Nativo - Cero ORM.
 */
final class AuthRepository
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::getConnection();
    }

    public function buscarPorEmailOCodigo(string $identificador): ?array
    {
        $sql = <<<'SQL'
            SELECT u.id_usuario, u.codigo_usuario, u.email_institucional, u.password_hash,
                   u.nombres, u.apellidos, u.dni, u.id_rol, r.nombre_rol,
                   u.estado, u.intentos_fallidos, e.id_estudiante, e.codigo_universitario
            FROM usuarios u
            INNER JOIN roles r ON r.id_rol = u.id_rol
            LEFT JOIN estudiantes e ON e.id_usuario = u.id_usuario
            WHERE u.email_institucional = :email OR u.codigo_usuario = :codigo
            LIMIT 1
        SQL;
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([
            ':email' => $identificador,
            ':codigo' => $identificador,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function registrarIntentoFallido(int $idUsuario, int $intentosActuales): string
    {
        $nuevosIntentos = $intentosActuales + 1;
        $nuevoEstado = $nuevosIntentos >= 3 ? 'BLOQUEADO' : 'ACTIVO';

        $stmt = $this->pdo->prepare(
            'UPDATE usuarios SET intentos_fallidos = :intentos, estado = :estado WHERE id_usuario = :id'
        );
        $stmt->execute([
            ':intentos' => $nuevosIntentos,
            ':estado' => $nuevoEstado,
            ':id' => $idUsuario,
        ]);

        return $nuevoEstado;
    }

    public function registrarAccesoExitoso(int $idUsuario): void
    {
        $stmt = $this->pdo->prepare(
            'UPDATE usuarios SET intentos_fallidos = 0, ultimo_acceso = NOW() WHERE id_usuario = :id'
        );
        $stmt->execute([':id' => $idUsuario]);
    }

    public function registrarAuditoria(?int $idUsuario, string $modulo, string $accion, string $tabla, ?int $idRegistro, string $detalle): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO auditoria (id_usuario, modulo, accion, tabla_afectada, id_registro, detalle, ip_origen)
             VALUES (:id_usuario, :modulo, :accion, :tabla, :id_registro, :detalle, :ip)'
        );
        $stmt->execute([
            ':id_usuario' => $idUsuario,
            ':modulo' => $modulo,
            ':accion' => $accion,
            ':tabla' => $tabla,
            ':id_registro' => $idRegistro,
            ':detalle' => $detalle,
            ':ip' => $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1',
        ]);
    }

    public function listarUsuarios(?string $estado = null, ?int $idRol = null, ?string $busqueda = null): array
    {
        $sql = 'SELECT * FROM v_usuarios_seguridad WHERE 1 = 1';
        $params = [];

        if ($estado !== null && $estado !== '') {
            $sql .= ' AND estado = :estado';
            $params[':estado'] = strtoupper(trim($estado));
        }

        if ($idRol !== null && $idRol > 0) {
            $sql .= ' AND id_rol = :id_rol';
            $params[':id_rol'] = $idRol;
        }

        if ($busqueda !== null && trim($busqueda) !== '') {
            $like = '%' . trim($busqueda) . '%';
            $sql .= ' AND (codigo_usuario LIKE :q1 OR nombre_completo LIKE :q2 OR email_institucional LIKE :q3 OR dni LIKE :q4)';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
        }

        $sql .= ' ORDER BY id_usuario ASC';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerKpisSeguridad(): array
    {
        $sql = <<<'SQL'
            SELECT
                COUNT(*) AS total_usuarios,
                COALESCE(SUM(estado = 'ACTIVO'), 0) AS activos,
                COALESCE(SUM(estado = 'INACTIVO'), 0) AS inactivos,
                COALESCE(SUM(estado = 'BLOQUEADO'), 0) AS bloqueados,
                COALESCE(SUM(nombre_rol = 'ADMINISTRADOR'), 0) AS administradores,
                COALESCE(SUM(nombre_rol = 'DOCENTE'), 0) AS docentes,
                COALESCE(SUM(nombre_rol = 'ESTUDIANTE'), 0) AS estudiantes
            FROM v_usuarios_seguridad
        SQL;
        $row = $this->pdo->query($sql)->fetch(PDO::FETCH_ASSOC) ?: [];
        return array_map(static fn (mixed $v): int => (int)$v, $row);
    }

    public function listarRoles(): array
    {
        $stmt = $this->pdo->query('SELECT id_rol, nombre_rol, descripcion, activo FROM roles ORDER BY id_rol ASC');
        return $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    public function guardarUsuarioSeguridad(
        ?int $idUsuario,
        ?string $codigo,
        ?string $email,
        ?string $passwordHash,
        ?string $nombres,
        ?string $apellidos,
        ?string $dni,
        ?int $idRol,
        ?string $estado,
        ?int $idAdmin
    ): array {
        $res = Database::callStoredProcedure(
            'CALL sp_guardar_usuario_seguridad(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @p_id_resultado, @p_codigo_resp, @p_mensaje)',
            [
                $idUsuario,
                $codigo,
                $email,
                $passwordHash,
                $nombres,
                $apellidos,
                $dni,
                $idRol,
                $estado,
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

    public function asignarRol(int $idUsuario, int $idRol, ?int $idAdmin): array
    {
        return $this->guardarUsuarioSeguridad(
            $idUsuario,
            null,
            null,
            null,
            null,
            null,
            null,
            $idRol,
            null,
            $idAdmin
        );
    }

    public function listarAuditoria(int $limite = 100, ?string $modulo = null, ?string $tabla = null): array
    {
        $limite = max(1, min($limite, 500));
        $sql = <<<'SQL'
            SELECT a.id_auditoria, a.id_usuario, u.codigo_usuario, a.modulo, a.accion,
                   a.tabla_afectada, a.id_registro, a.detalle, a.ip_origen, a.fecha_hora
            FROM auditoria a
            LEFT JOIN usuarios u ON u.id_usuario = a.id_usuario
            WHERE 1 = 1
        SQL;

        if ($modulo !== null && trim($modulo) !== '') {
            $sql .= ' AND a.modulo = :modulo';
        }
        if ($tabla !== null && trim($tabla) !== '') {
            $sql .= ' AND a.tabla_afectada = :tabla';
        }
        $sql .= ' ORDER BY a.id_auditoria DESC LIMIT :limite';

        $stmt = $this->pdo->prepare($sql);
        if ($modulo !== null && trim($modulo) !== '') {
            $stmt->bindValue(':modulo', strtoupper(trim($modulo)), PDO::PARAM_STR);
        }
        if ($tabla !== null && trim($tabla) !== '') {
            $stmt->bindValue(':tabla', trim($tabla), PDO::PARAM_STR);
        }
        $stmt->bindValue(':limite', $limite, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
