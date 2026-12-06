<?php

declare(strict_types=1);

/**
 * ISSUE-14: Suite QA Integral y Prueba de Concurrencia de Dany (0% ORM)
 * Cubre:
 *   1) Auditoría estática Cero ORM en backend/composer.json y backend/src/.
 *   2) ISSUE-02: v_usuarios_seguridad, sp_guardar_usuario_seguridad y trg_usuarios_auditoria_upd.
 *   3) ISSUE-04: v_malla_curricular_detalle, fn_validar_prerrequisitos y sp_guardar_estructura_academica.
 *   4) ISSUE-05: fn_creditos_permitidos, fn_calcular_creditos_matricula, sp_registrar_matricula_completa,
 *                sp_espera_gestionar y sp_retirar_curso_o_anular.
 *   5) ISSUE-14: Carrera concurrente real (4 subprocesos PHP compitiendo por 2 vacantes).
 *
 * Ejecución en XAMPP Windows:
 *   C:\xampp\php\php.exe backend/tests/qa_dany_issues.php
 */

define('BACKEND_BASE_PATH', dirname(__DIR__));
define('PROJECT_ROOT_PATH', dirname(__DIR__, 2));

spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    $baseDir = BACKEND_BASE_PATH . '/src/';
    if (strncmp($prefix, $class, strlen($prefix)) !== 0) {
        return;
    }
    $file = $baseDir . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (file_exists($file)) {
        require_once $file;
    }
});

// Cargar .env de la raíz si existe
$envFile = PROJECT_ROOT_PATH . '/.env';
if (file_exists($envFile)) {
    foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }
        [$k, $v] = explode('=', $line, 2);
        $k = trim($k);
        $v = trim($v, " \t\n\r\0\x0B\"'");
        $_ENV[$k] ??= $v;
    }
}

use App\Infrastructure\Persistence\MySQLConnection;
use App\Infrastructure\Persistence\Repositories\MySQLAcademicRepository;
use App\Infrastructure\Persistence\Repositories\MySQLAuthRepository;
use App\Infrastructure\Persistence\Repositories\MySQLEnrollmentRepository;

// ============================================================================
// MODO WORKER CONCURRENTE (--worker=idEst,idPeriodo,idSeccion)
// ============================================================================
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--worker=')) {
        [$idEst, $idPer, $idSec] = array_map('intval', explode(',', substr($arg, 9)));
        $repo = new MySQLEnrollmentRepository();
        $out = $repo->registrarMatriculaCompleta($idEst, $idPer, null, null, 0, 0, (string)$idSec);
        echo json_encode(['idEstudiante' => $idEst] + $out, JSON_UNESCAPED_UNICODE) . PHP_EOL;
        exit(0);
    }
}

// ============================================================================
// SUITE PRINCIPAL QA
// ============================================================================
$passed = 0;
$failed = 0;

$check = static function (string $name, bool $ok, string $detail = '') use (&$passed, &$failed): void {
    if ($ok) {
        $passed++;
        echo "[PASS] {$name}" . ($detail !== '' ? " -> {$detail}" : '') . PHP_EOL;
    } else {
        $failed++;
        echo "[FAIL] {$name}" . ($detail !== '' ? " -> {$detail}" : '') . PHP_EOL;
    }
};

echo "======================================================================\n";
echo " QA INTEGRAL DANY (ISSUE-02, ISSUE-04, ISSUE-05, ISSUE-14) - 0% ORM\n";
echo "======================================================================\n";

// 1. Auditoría estática Cero ORM
$composerJson = file_get_contents(BACKEND_BASE_PATH . '/composer.json') ?: '';
$forbiddenTerms = ['illuminate/database', 'eloquent', 'doctrine/orm', 'typeorm', 'prisma', 'propel'];
$ormHits = [];
foreach ($forbiddenTerms as $term) {
    if (stripos($composerJson, $term) !== false) {
        $ormHits[] = "composer.json:{$term}";
    }
}
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(BACKEND_BASE_PATH . '/src'));
foreach ($it as $fileInfo) {
    if ($fileInfo->isFile() && $fileInfo->getExtension() === 'php') {
        $content = file_get_contents($fileInfo->getPathname()) ?: '';
        foreach ($forbiddenTerms as $term) {
            if (stripos($content, $term) !== false) {
                $ormHits[] = $fileInfo->getFilename() . ':' . $term;
            }
        }
    }
}
$check('Auditoría 0% ORM en backend/composer.json y backend/src', count($ormHits) === 0, empty($ormHits) ? 'Limpio' : implode(', ', $ormHits));

// Intentar conexión MySQL
try {
    $pdo = MySQLConnection::getConnection();
    $check('Conexión PDO nativa a MySQL 8.0', true, (string)($_ENV['DB_NAME'] ?? 'bd_matricula_universitaria'));
} catch (Throwable $e) {
    $check('Conexión PDO nativa a MySQL 8.0', false, $e->getMessage());
    echo "\nEjecuta primero en XAMPP: C:\\xampp\\mysql\\bin\\mysql.exe -u root --default-character-set=utf8mb4 -e \"SOURCE install_all.sql;\"\n";
    exit(1);
}

// 2. ISSUE-02: Vista, SP y Trigger de Seguridad
try {
    $authRepo = new MySQLAuthRepository();
    $usuarios = $authRepo->listarUsuarios();
    $kpis = $authRepo->obtenerKpisSeguridad();
    $check('ISSUE-02 v_usuarios_seguridad + KPIs', count($usuarios) > 0 && ($kpis['total_usuarios'] ?? 0) === count($usuarios), 'Total=' . ($kpis['total_usuarios'] ?? 0));

    $outBloq = $authRepo->guardarUsuarioSeguridad(11, null, null, null, null, null, null, null, 'BLOQUEADO', 1);
    $outAct = $authRepo->guardarUsuarioSeguridad(11, null, null, null, null, null, null, null, 'ACTIVO', 1);
    $audits = $authRepo->listarAuditoria(5, 'SEGURIDAD', 'usuarios');
    $tieneCambioEstado = false;
    foreach ($audits as $row) {
        if ((int)$row['id_registro'] === 11 && $row['accion'] === 'CAMBIO_ESTADO' && str_contains((string)$row['detalle'], 'BLOQUEADO -> ACTIVO')) {
            $tieneCambioEstado = true;
            break;
        }
    }
    $check('ISSUE-02 sp_guardar_usuario_seguridad + trg_usuarios_auditoria_upd', ($outBloq['codigo'] ?? '') === 'EXITO' && ($outAct['codigo'] ?? '') === 'EXITO' && $tieneCambioEstado);
} catch (Throwable $e) {
    $check('ISSUE-02 Seguridad RBAC', false, $e->getMessage());
}

// 3. ISSUE-04: Malla, Prerrequisitos y Prevención de Ciclos
try {
    $acadRepo = new MySQLAcademicRepository();
    $malla = $acadRepo->obtenerMallaPorPlan(1);
    $check('ISSUE-04 v_malla_curricular_detalle (Plan 1)', count($malla) >= 13, 'Cursos=' . count($malla));

    $est1Curso10 = $acadRepo->validarPrerrequisitosYPlan(1, 10);
    $est3Curso10 = $acadRepo->validarPrerrequisitosYPlan(3, 10);
    $check('ISSUE-04 fn_validar_prerrequisitos (Est 1 cumple / Est 3 no)', $est1Curso10['habilitado'] === true && $est3Curso10['habilitado'] === false);

    $outCircular = $acadRepo->guardarEstructuraAcademica([
        'entidad' => 'CURSO_MALLA',
        'idRegistro' => 10,
        'idPadre' => 1,
        'num4' => 4,
        'idCursoReq' => 10,
    ], 1);
    $check('ISSUE-04 sp_guardar_estructura_academica rechaza ciclo circular', ($outCircular['codigo'] ?? '') === 'PREREQ_CIRCULAR', (string)($outCircular['codigo'] ?? ''));
} catch (Throwable $e) {
    $check('ISSUE-04 Académico y Malla', false, $e->getMessage());
}

// 4. ISSUE-05: Pre-validación de créditos y funciones
try {
    $enrRepo = new MySQLEnrollmentRepository();
    $preEst1 = $enrRepo->preValidarMatricula(1, 2, 101, 1, 10);
    $preEst3 = $enrRepo->preValidarMatricula(3, 2, 102, 1, 10);
    $check('ISSUE-05 fn_creditos_permitidos (Est 1=26 mérito, Est 3=22 regular)', $preEst1['creditosPermitidos'] === 26 && $preEst3['creditosPermitidos'] === 22);
} catch (Throwable $e) {
    $check('ISSUE-05 Motor de Matrícula', false, $e->getMessage());
}

// 5. ISSUE-14: Prueba de Concurrencia Real (4 procesos PHP compitiendo por 2 vacantes)
$tempUserIds = [];
$tempEstIds = [];
$tempSecId = null;

try {
    // Sección temporal de Cálculo I (ciclo 1, sin prerrequisitos) en período 2 con 2 vacantes
    $pdo->exec("
        INSERT INTO secciones (id_periodo, id_curso, id_aula, id_docente, codigo_seccion, turno, vacantes_total, vacantes_ocupadas, vacantes_extra)
        VALUES (2, 1, 3, 4, 'QA99', 'NOCHE', 2, 0, 0)
    ");
    $tempSecId = (int)$pdo->lastInsertId();

    $passHash = hash('sha256', 'QaTest2026*');
    $suffix = (string)random_int(1000, 9999);
    for ($i = 1; $i <= 4; $i++) {
        $cod = "QA{$suffix}-{$i}";
        $dni = substr("9{$suffix}{$i}00", 0, 8);
        $stmtU = $pdo->prepare('INSERT INTO usuarios (codigo_usuario, email_institucional, password_hash, nombres, apellidos, dni, id_rol, estado) VALUES (?, ?, ?, ?, ?, ?, 3, ?)');
        $stmtU->execute([$cod, "qa.{$suffix}.{$i}@unjbg.edu.pe", $passHash, "Tester{$i}", 'Concurrencia', $dni, 'ACTIVO']);
        $uId = (int)$pdo->lastInsertId();
        $tempUserIds[] = $uId;

        $stmtE = $pdo->prepare('INSERT INTO estudiantes (id_usuario, id_escuela, id_plan, codigo_universitario, anio_ingreso, modalidad_ingreso, ciclo_actual, estado_academico) VALUES (?, 1, 1, ?, 2026, ?, 1, ?)');
        $stmtE->execute([$uId, "2026-9{$suffix}{$i}", 'QA', 'REGULAR']);
        $eId = (int)$pdo->lastInsertId();
        $tempEstIds[] = $eId;

        $pdo->prepare('INSERT INTO ficha_medica (id_estudiante, apto_medico, fecha_examen) VALUES (?, 1, CURDATE())')->execute([$eId]);
        $pdo->prepare("INSERT INTO cola_matricula (id_estudiante, id_periodo, posicion, estado_cola, priorizado, hora_turno) VALUES (?, 2, ?, 'EN_TURNO', 0, NOW())")->execute([$eId, 900 + $i]);
    }

    $phpBin = PHP_BINARY;
    $scriptPath = __FILE__;
    $procs = [];
    foreach ($tempEstIds as $eId) {
        $cmd = escapeshellarg($phpBin) . ' ' . escapeshellarg($scriptPath) . ' ' . escapeshellarg("--worker={$eId},2,{$tempSecId}");
        $pipes = [];
        $proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        if (is_resource($proc)) {
            $procs[] = ['proc' => $proc, 'pipes' => $pipes];
        }
    }

    $exitos = 0;
    $sinVacantes = 0;
    $errores = [];
    foreach ($procs as $item) {
        $stdout = stream_get_contents($item['pipes'][1]) ?: '';
        $stderr = stream_get_contents($item['pipes'][2]) ?: '';
        fclose($item['pipes'][1]);
        fclose($item['pipes'][2]);
        proc_close($item['proc']);

        $json = json_decode(trim($stdout), true);
        if (is_array($json)) {
            if (($json['codigo'] ?? '') === 'EXITO') {
                $exitos++;
            } elseif (($json['codigo'] ?? '') === 'SIN_VACANTES') {
                $sinVacantes++;
            } else {
                $errores[] = ($json['codigo'] ?? 'DESCONOCIDO') . ': ' . ($json['mensaje'] ?? '');
            }
        } else {
            $errores[] = 'SALIDA_NO_JSON: ' . trim($stdout . ' ' . $stderr);
        }
    }

    $stmtCheck = $pdo->prepare('SELECT vacantes_total, vacantes_ocupadas FROM secciones WHERE id_seccion = ?');
    $stmtCheck->execute([$tempSecId]);
    $secRow = $stmtCheck->fetch(PDO::FETCH_ASSOC) ?: ['vacantes_total' => 0, 'vacantes_ocupadas' => 0];

    $okConcurrencia = $exitos === 2
        && $sinVacantes === 2
        && (int)$secRow['vacantes_ocupadas'] === 2
        && count($errores) === 0;

    $detail = "Exitos={$exitos}, SinVacantes={$sinVacantes}, Ocupadas={$secRow['vacantes_ocupadas']}/{$secRow['vacantes_total']}";
    if (!empty($errores)) {
        $detail .= ' | Errores=' . implode('; ', $errores);
    }
    $check('ISSUE-14 Concurrencia (4 hilos vs 2 vacantes -> 0 sobrecupo)', $okConcurrencia, $detail);
} catch (Throwable $e) {
    $check('ISSUE-14 Prueba de Concurrencia', false, $e->getMessage());
} finally {
    // Limpieza total de registros temporales para dejar el seed intacto
    if (!empty($tempEstIds)) {
        $inEst = implode(',', array_map('intval', $tempEstIds));
        $pdo->exec("DELETE dm FROM detalle_matricula dm INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula WHERE m.id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM matriculas WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM cola_matricula WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM ficha_medica WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM estudiantes WHERE id_estudiante IN ({$inEst})");
    }
    if (!empty($tempUserIds)) {
        $inUsr = implode(',', array_map('intval', $tempUserIds));
        $pdo->exec("DELETE FROM auditoria WHERE id_usuario IN ({$inUsr})");
        $pdo->exec("DELETE FROM usuarios WHERE id_usuario IN ({$inUsr})");
    }
    if ($tempSecId !== null) {
        $pdo->prepare('DELETE FROM secciones WHERE id_seccion = ?')->execute([$tempSecId]);
    }
}

echo "----------------------------------------------------------------------\n";
echo "RESUMEN QA DANY: {$passed} PASS | {$failed} FAIL\n";
echo "======================================================================\n";
exit($failed > 0 ? 1 : 0);
