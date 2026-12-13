<?php

declare(strict_types=1);

/**
 * FASE 4: Suite de Pruebas de Integración Real y Concurrencia contra MySQL (XAMPP)
 * Cubre todos los módulos (M01-M10), 19 SPs, 2 Cursores, 4 Triggers, 8 Vistas y Concurrencia.
 * Limpia automáticamente en `finally` todos los datos temporales para dejar el seed intacto.
 *
 * Ejecución en XAMPP Windows (con MySQL encendido y `install_all.sql` cargado):
 *   C:\xampp\php\php.exe backend/tests/Integration/BackendIntegrationTest.php
 */

$backendDir = dirname(__DIR__, 2);
$projectRoot = dirname(__DIR__, 3);

spl_autoload_register(static function (string $class) use ($backendDir): void {
    $prefix = 'App\\';
    if (strncmp($prefix, $class, strlen($prefix)) !== 0) {
        return;
    }
    $file = $backendDir . '/src/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (file_exists($file)) {
        require_once $file;
    }
});

$envFile = $projectRoot . '/.env';
if (file_exists($envFile)) {
    foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }
        [$k, $v] = explode('=', $line, 2);
        $_ENV[trim($k)] ??= trim($v, " \t\n\r\0\x0B\"'");
    }
}

use App\Application\DTOs\SpResult;
use App\Application\UseCases\AcademicUseCase;
use App\Application\UseCases\AuthUseCase;
use App\Application\UseCases\EnrollmentUseCase;
use App\Application\UseCases\FinanceUseCase;
use App\Application\UseCases\RectificationUseCase;
use App\Application\UseCases\ReportUseCase;
use App\Application\UseCases\ScheduleUseCase;
use App\Application\UseCases\StudentUseCase;
use App\Infrastructure\Persistence\MySQLConnection;
use App\Infrastructure\Persistence\Repositories\MySQLAcademicRepository;
use App\Infrastructure\Persistence\Repositories\MySQLAuthRepository;
use App\Infrastructure\Persistence\Repositories\MySQLEnrollmentRepository;
use App\Infrastructure\Persistence\Repositories\MySQLFinanceRepository;
use App\Infrastructure\Persistence\Repositories\MySQLRectificationRepository;
use App\Infrastructure\Persistence\Repositories\MySQLReportRepository;
use App\Infrastructure\Persistence\Repositories\MySQLScheduleRepository;
use App\Infrastructure\Persistence\Repositories\MySQLStudentRepository;
use App\Infrastructure\Security\JwtService;

// Modo worker para prueba de concurrencia
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--worker=')) {
        [$idEst, $idPer, $idSec] = array_map('intval', explode(',', substr($arg, 9)));
        $repo = new MySQLEnrollmentRepository();
        $out = $repo->registrarMatriculaCompleta($idEst, $idPer, null, null, 0, 0, (string)$idSec);
        echo json_encode(['idEstudiante' => $idEst] + $out, JSON_UNESCAPED_UNICODE) . PHP_EOL;
        exit(0);
    }
}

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
echo " SUITE INTEGRACIÓN REAL MYSQL + CONCURRENCIA (SGAU UNJBG - 0% ORM)\n";
echo "======================================================================\n";

try {
    $pdo = MySQLConnection::getConnection();
    $check('Conexión PDO MySQL 8.0', true, (string)($_ENV['DB_NAME'] ?? 'bd_matricula_universitaria'));
} catch (Throwable $e) {
    $check('Conexión PDO MySQL 8.0', false, $e->getMessage());
    echo "\nInicia MySQL en XAMPP y carga la BD con:\n";
    echo "  cd database && C:\\xampp\\mysql\\bin\\mysql.exe -u root --default-character-set=utf8mb4 -e \"SOURCE install_all.sql;\"\n";
    exit(1);
}

// Registros temporales a limpiar en finally
$tempUserIds = [];
$tempEstIds = [];
$tempSecIds = [];
$tempConceptoId = null;
$tempAulaId = null;

try {
    // 1. Inventario de objetos BD y hashes QR semilla
    $tablas = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='bd_matricula_universitaria' AND TABLE_TYPE='BASE TABLE'")->fetchColumn();
    $vistas = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.VIEWS WHERE TABLE_SCHEMA='bd_matricula_universitaria'")->fetchColumn();
    $funcs  = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA='bd_matricula_universitaria' AND ROUTINE_TYPE='FUNCTION'")->fetchColumn();
    $procs  = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA='bd_matricula_universitaria' AND ROUTINE_TYPE='PROCEDURE'")->fetchColumn();
    $trigs  = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA='bd_matricula_universitaria'")->fetchColumn();
    $qrBad  = (int)$pdo->query("SELECT COUNT(*) FROM comprobantes WHERE hash_qr IS NULL OR CHAR_LENGTH(hash_qr) <> 64")->fetchColumn();
    $check(
        'Inventario BD (27 tablas, >=8 vistas, >=8 func, >=19 procs, 4 triggers, QR SHA-256)',
        $tablas === 27 && $vistas >= 8 && $funcs >= 8 && $procs >= 19 && $trigs === 4 && $qrBad === 0,
        "T={$tablas} V={$vistas} F={$funcs} P={$procs} TR={$trigs} QR_BAD={$qrBad}"
    );

    // 2. M01/M02 Auth
    $authUc = new AuthUseCase(new MySQLAuthRepository());
    $loginAdmin = $authUc->login('admin.siga@unjbg.edu.pe', 'Admin123*');
    $listAuth = $authUc->listarUsuariosConKpis();
    $estado1 = $authUc->cambiarEstadoUsuario(11, 'BLOQUEADO', 1);
    $estado2 = $authUc->cambiarEstadoUsuario(11, 'ACTIVO', 1);
    $auditsUsr = $authUc->listarAuditoria(5, 'SEGURIDAD', 'usuarios');
    $check(
        'M01/M02 Auth (sp_validar_login + JWT + v_usuarios_seguridad + trg_usuarios_auditoria_upd)',
        $loginAdmin['ok'] && is_array(JwtService::verifyToken((string)$loginAdmin['token']))
            && count($listAuth['usuarios']) >= 20
            && $estado1->ok && $estado2->ok && count($auditsUsr) > 0
    );

    // 3. M04 Academico
    $acadUc = new AcademicUseCase(new MySQLAcademicRepository());
    $malla = $acadUc->obtenerMalla(1);
    $pre1 = $acadUc->validarPrerrequisitos(1, 10);
    $pre3 = $acadUc->validarPrerrequisitos(3, 10);
    $circ = $acadUc->guardarEstructura(['entidad' => 'CURSO_MALLA', 'idRegistro' => 10, 'idPadre' => 1, 'ciclo' => 4, 'idCursoReq' => 10], 1);
    $check('M04 Academico (v_malla_curricular_detalle + fn_validar_prerrequisitos + rechazo circular)', count($malla) >= 13 && $pre1['habilitado'] && !$pre3['habilitado'] && $circ->codigo === 'PREREQ_CIRCULAR');

    // 4. M03 Estudiantes (alta temporal + resolución + trg_estudiantes_audit_upd)
    $stuUc = new StudentUseCase(new MySQLStudentRepository());
    $rnd = (string)random_int(1000, 9999);
    $altaEst = $stuUc->guardarEstudianteFicha([
        'email' => "qa.int.{$rnd}.1@unjbg.edu.pe",
        'password' => 'QaEst2026*',
        'nombres' => 'AnaInt',
        'apellidos' => 'Prueba',
        'dni' => "8{$rnd}001",
        'idEscuela' => 1,
        'idPlan' => 1,
        'anioIngreso' => 2026,
        'aptoMedico' => 1,
    ], 1);
    $estId1 = (int)($altaEst->data['idResultado'] ?? 0);
    if ($estId1 > 0) {
        $tempEstIds[] = $estId1;
        $uId1 = (int)$pdo->query("SELECT id_usuario FROM estudiantes WHERE id_estudiante = {$estId1}")->fetchColumn();
        if ($uId1 > 0) $tempUserIds[] = $uId1;
    }
    $resEst = $estId1 > 0
        ? $stuUc->aplicarResolucion($estId1, ['tipoResolucion' => 'REINCORPORACION', 'numeroDoc' => "RD-QA-{$rnd}", 'nuevoEstado' => 'OBSERVADO'], 1)
        : SpResult::fromOut(['codigo' => 'FAIL']);
    $resEst2 = $estId1 > 0
        ? $stuUc->aplicarResolucion($estId1, ['tipoResolucion' => 'REINCORPORACION', 'numeroDoc' => "RD-QA2-{$rnd}", 'nuevoEstado' => 'REGULAR'], 1)
        : SpResult::fromOut(['codigo' => 'FAIL']);
    $kardex = $stuUc->obtenerKardex(1);
    $check('M03 Estudiantes (v_padron_y_kardex_estudiantes + sp_guardar_estudiante_ficha + sp_aplicar_resolucion_estudiante)', $altaEst->ok && $resEst->ok && $resEst2->ok && is_array($kardex) && count($kardex['historial']) > 0);

    // 5. M07 Horarios & Aulas
    $schUc = new ScheduleUseCase(new MySQLScheduleRepository());
    $vac = $schUc->consultarVacantes(2);
    $secC = $schUc->listarSeccionesPorCurso(10, 2);
    $cruceA = $schUc->validarCruceAulaDocente(2, 1, 5, 'LUNES', '09:00:00', '10:00:00');
    $aulaRes = $schUc->guardarAula(['idFacultad' => 1, 'codigoAula' => "QA-{$rnd}", 'nombre' => 'Aula QA Temporal', 'tipo' => 'TEORIA', 'aforoMaximo' => 30], 1);
    $tempAulaId = (int)($aulaRes->data['idResultado'] ?? 0);
    $check('M07 Horarios (v_horarios_y_demanda_secciones sin FULL_GROUP_BY + fn_detectar_cruce_aula_docente + sp_guardar_aula)', count($vac) >= 7 && count($secC) >= 3 && $cruceA['codigo'] === 'CRUCE_AULA' && $aulaRes->ok);

    // 6. M08 Finanzas (Concepto temporal + Cursor #1 + sp_registrar_pago + hash_qr)
    $finUc = new FinanceUseCase(new MySQLFinanceRepository());
    $cptoRes = $finUc->guardarConcepto(['codigoTupa' => "QA-TUPA-{$rnd}", 'nombre' => 'Concepto QA Temporal', 'monto' => 25.00, 'tipo' => 'TRAMITE', 'vigente' => 1], 1);
    $tempConceptoId = (int)($cptoRes->data['totalAfectados'] ?? 0);
    $cuotasRes = $tempConceptoId > 0 ? $finUc->generarCuotasMasivas($tempConceptoId, 2, null, 1) : $cptoRes;
    $idDeudaTmp = $estId1 > 0 && $tempConceptoId > 0
        ? (int)$pdo->query("SELECT id_deuda FROM deudas_estudiante WHERE id_estudiante = {$estId1} AND id_concepto = {$tempConceptoId} LIMIT 1")->fetchColumn()
        : 0;
    $pagoRes = $idDeudaTmp > 0 ? $finUc->registrarPago($idDeudaTmp, 1, 25.00, 'VENTANILLA', "OP-QA-{$rnd}") : $cptoRes;
    $comps = $estId1 > 0 ? $finUc->listarComprobantesEstudiante($estId1) : [];
    $check(
        'M08 Finanzas (sp_generar_cuotas_o_concepto Cursor #1 + sp_registrar_pago + trg_comprobantes_hash_qr)',
        $cptoRes->ok && $cuotasRes->ok && ((int)($cuotasRes->data['totalAfectados'] ?? 0)) > 0
            && $pagoRes->ok && count($comps) === 1 && strlen((string)($comps[0]['hash_qr'] ?? '')) === 64
    );

    // 7. M05/M06/M10/M09: Oferta + Matrícula + Cola 2 (Lista de Espera) + Retiro Promoción + Rectificación + Nota
    $altaEst2 = $stuUc->guardarEstudianteFicha([
        'email' => "qa.int.{$rnd}.2@unjbg.edu.pe",
        'password' => 'QaEst2026*',
        'nombres' => 'LuisInt',
        'apellidos' => 'Prueba2',
        'dni' => "8{$rnd}002",
        'idEscuela' => 1,
        'idPlan' => 1,
        'anioIngreso' => 2026,
        'aptoMedico' => 1,
    ], 1);
    $estId2 = (int)($altaEst2->data['idResultado'] ?? 0);
    if ($estId2 > 0) {
        $tempEstIds[] = $estId2;
        $uId2 = (int)$pdo->query("SELECT id_usuario FROM estudiantes WHERE id_estudiante = {$estId2}")->fetchColumn();
        if ($uId2 > 0) $tempUserIds[] = $uId2;
    }

    // Sección temporal de 1 vacante (Curso 1 ciclo 1 sin prerrequisitos)
    $secRes1 = $schUc->guardarSeccionHorario(['accion' => 'GUARDAR_SECCION', 'idPeriodo' => 2, 'idCurso' => 1, 'idAula' => 3, 'idDocente' => 4, 'codigoSeccion' => 'QAU1', 'turno' => 'NOCHE', 'vacantesTotal' => 1], 1);
    $secId1 = (int)($secRes1->data['idResultado'] ?? 0);
    if ($secId1 > 0) $tempSecIds[] = $secId1;

    // Sección temporal 2 para prueba de rectificación
    $secRes2 = $schUc->guardarSeccionHorario(['accion' => 'GUARDAR_SECCION', 'idPeriodo' => 2, 'idCurso' => 2, 'idAula' => 3, 'idDocente' => 5, 'codigoSeccion' => 'QAU2', 'turno' => 'NOCHE', 'vacantesTotal' => 5], 1);
    $secId2 = (int)($secRes2->data['idResultado'] ?? 0);
    if ($secId2 > 0) $tempSecIds[] = $secId2;

    $enrUc = new EnrollmentUseCase(new MySQLEnrollmentRepository());
    $oferta = $enrUc->listarOfertaEstudiante($estId1, 2);

    // Alumno sin turno EN_TURNO en Cola 1 recibe bloqueo SIN_TURNO_COLA; luego ingresa, recibe pase y matricula
    $sinCola = $enrUc->registrarMatriculaCompleta(
        ['idEstudiante' => $estId1, 'idPeriodo' => 2, 'secciones' => (string)$secId1],
        ['rol' => 'ESTUDIANTE', 'idEstudiante' => $estId1, 'idUsuario' => 0]
    );
    $ing1 = $enrUc->ingresarOPriorizarCola($estId1, 2, null);
    $idCola1 = (int)$pdo->query("SELECT id_cola FROM cola_matricula WHERE id_estudiante = {$estId1} AND id_periodo = 2 ORDER BY id_cola DESC LIMIT 1")->fetchColumn();
    $pase1 = $idCola1 > 0 ? $enrUc->darPaseCola($idCola1) : $ing1;

    // Est1 toma la única vacante de $secId1 (y se inscribe también en $secId2)
    $mat1 = $enrUc->registrarMatriculaCompleta(
        ['idEstudiante' => $estId1, 'idPeriodo' => 2, 'secciones' => "{$secId1},{$secId2}"],
        ['rol' => 'ESTUDIANTE', 'idEstudiante' => $estId1, 'idUsuario' => 0]
    );
    $matId1 = (int)($mat1['result']->data['idMatricula'] ?? 0);
    $estadoCola1 = $idCola1 > 0 ? (string)$pdo->query("SELECT estado_cola FROM cola_matricula WHERE id_cola = {$idCola1}")->fetchColumn() : '';

    // Est2 se matricula en $secId2 y entra a Cola 2 (lista de espera) de $secId1 que está llena
    $mat2 = $enrUc->registrarMatriculaCompleta(
        ['idEstudiante' => $estId2, 'idPeriodo' => 2, 'secciones' => (string)$secId2],
        ['rol' => 'ADMINISTRADOR', 'idUsuario' => 1]
    );
    $matId2 = (int)($mat2['result']->data['idMatricula'] ?? 0);
    $esp2 = $enrUc->gestionarListaEspera('INSCRIBIR', $matId2, $secId1);

    // Est1 se retira de $secId1 -> debe promover automáticamente a Est2 (ASIGNADO)
    $ret1 = $enrUc->retirarCurso($matId1, $secId1, 1, 'Retiro prueba integración');
    $estadoEsp2 = (string)$pdo->query("SELECT estado FROM lista_espera_seccion WHERE id_matricula = {$matId2} AND id_seccion = {$secId1}")->fetchColumn();

    $check(
        'M05/M06 Cola 1 (SIN_TURNO_COLA + Dar pase + FINALIZADO) + Oferta + Cola 2 + Retiro Promoción',
        count($oferta['oferta']) > 0
            && $sinCola['status'] === 400 && $sinCola['result']->codigo === 'SIN_TURNO_COLA'
            && $ing1->ok && $pase1->ok
            && $mat1['status'] === 200 && $estadoCola1 === 'FINALIZADO'
            && $mat2['status'] === 200
            && $esp2->ok && $ret1->ok && $estadoEsp2 === 'ASIGNADO'
    );

    // M10 Rectificación
    $recUc = new RectificationUseCase(new MySQLRectificationRepository());
    $solRec = $recUc->solicitar($matId1, 'RETIRO', $secId2, null);
    $idRec = (int)($solRec->data['idRectificacion'] ?? 0);
    $pendRec = $recUc->listarPendientes(2);
    $procRec = $idRec > 0 ? $recUc->procesar($idRec, 1, 'RECHAZAR', 'Prueba QA integración') : $solRec;
    $check('M10 Rectificaciones (sp_solicitar_rectificacion + v_rectificaciones_pendientes + sp_procesar_rectificacion)', $solRec->ok && count($pendRec) >= 1 && $procRec->ok);

    // M09 Reportes + Subida de nota + trg_detalle_mat_audit_notas
    $repUc = new ReportUseCase(new MySQLReportRepository());
    $idDet = (int)$pdo->query("SELECT id_detalle FROM detalle_matricula WHERE id_matricula = {$matId1} AND id_seccion = {$secId2} LIMIT 1")->fetchColumn();
    $notaRes = $idDet > 0 ? $repUc->registrarNota($idDet, 16.00, 18.00, null, 1) : $solRec;
    $const = $repUc->emitirConstanciaQr($matId1);
    $demanda = $repUc->obtenerDemanda(2);
    $nomina = $repUc->obtenerNominaSeccion($secId2);
    $rend = $repUc->obtenerRendimiento(2);
    $check(
        'M09 Reportes (Constancia QR, Demanda, Nómina, Rendimiento, Nota + trg_detalle_mat_audit_notas)',
        $notaRes->ok && is_array($const) && count($demanda) > 0 && count($nomina) >= 2 && count($rend) > 0
    );

    // 8. Concurrencia Real (4 hilos PHP compitiendo por 2 vacantes)
    $secConc = $schUc->guardarSeccionHorario(['accion' => 'GUARDAR_SECCION', 'idPeriodo' => 2, 'idCurso' => 1, 'idAula' => 3, 'idDocente' => 6, 'codigoSeccion' => 'QAC1', 'turno' => 'TARDE', 'vacantesTotal' => 2], 1);
    $secConcId = (int)($secConc->data['idResultado'] ?? 0);
    if ($secConcId > 0) $tempSecIds[] = $secConcId;

    $concEstIds = [];
    for ($i = 3; $i <= 6; $i++) {
        $r = $stuUc->guardarEstudianteFicha([
            'email' => "qa.conc.{$rnd}.{$i}@unjbg.edu.pe",
            'password' => 'QaConc2026*',
            'nombres' => "Conc{$i}",
            'apellidos' => 'Race',
            'dni' => "8{$rnd}00{$i}",
            'idEscuela' => 1,
            'idPlan' => 1,
            'anioIngreso' => 2026,
            'aptoMedico' => 1,
        ], 1);
        $eId = (int)($r->data['idResultado'] ?? 0);
        if ($eId > 0) {
            $concEstIds[] = $eId;
            $tempEstIds[] = $eId;
            $uId = (int)$pdo->query("SELECT id_usuario FROM estudiantes WHERE id_estudiante = {$eId}")->fetchColumn();
            if ($uId > 0) $tempUserIds[] = $uId;
            $pdo->prepare("INSERT INTO cola_matricula (id_estudiante, id_periodo, posicion, estado_cola, priorizado, hora_turno) VALUES (?, 2, ?, 'EN_TURNO', 0, NOW())")
                ->execute([$eId, 950 + $i]);
        }
    }

    $procs = [];
    foreach ($concEstIds as $eId) {
        $cmd = escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' ' . escapeshellarg("--worker={$eId},2,{$secConcId}");
        $pipes = [];
        $proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        if (is_resource($proc)) $procs[] = ['proc' => $proc, 'pipes' => $pipes];
    }

    $exitos = 0;
    $sinVac = 0;
    foreach ($procs as $item) {
        $out = stream_get_contents($item['pipes'][1]) ?: '';
        fclose($item['pipes'][1]);
        fclose($item['pipes'][2]);
        proc_close($item['proc']);
        $j = json_decode(trim($out), true);
        if (($j['codigo'] ?? '') === 'EXITO') $exitos++;
        elseif (($j['codigo'] ?? '') === 'SIN_VACANTES') $sinVac++;
    }
    $ocupadas = (int)$pdo->query("SELECT vacantes_ocupadas FROM secciones WHERE id_seccion = {$secConcId}")->fetchColumn();
    $check('ISSUE-14 Concurrencia Real (4 hilos vs 2 vacantes -> 0 sobrecupo)', $exitos === 2 && $sinVac === 2 && $ocupadas === 2, "Exitos={$exitos}, SinVacantes={$sinVac}, Ocupadas={$ocupadas}/2");
} catch (Throwable $e) {
    $check('Ejecución de Suite de Integración', false, $e->getMessage());
} finally {
    // Limpieza total en orden inverso de FKs
    if (!empty($tempEstIds)) {
        $inEst = implode(',', array_map('intval', $tempEstIds));
        $pdo->exec("DELETE dr FROM detalle_rectificacion dr INNER JOIN rectificaciones r ON r.id_rectificacion = dr.id_rectificacion INNER JOIN matriculas m ON m.id_matricula = r.id_matricula WHERE m.id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE r FROM rectificaciones r INNER JOIN matriculas m ON m.id_matricula = r.id_matricula WHERE m.id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE le FROM lista_espera_seccion le INNER JOIN matriculas m ON m.id_matricula = le.id_matricula WHERE m.id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE dm FROM detalle_matricula dm INNER JOIN matriculas m ON m.id_matricula = dm.id_matricula WHERE m.id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM matriculas WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE c FROM comprobantes c INNER JOIN pagos p ON p.id_pago = c.id_pago WHERE p.id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM pagos WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM deudas_estudiante WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM cola_matricula WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM resoluciones_estudiante WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM ficha_medica WHERE id_estudiante IN ({$inEst})");
        $pdo->exec("DELETE FROM auditoria WHERE tabla_afectada = 'estudiantes' AND id_registro IN ({$inEst})");
        $pdo->exec("DELETE FROM estudiantes WHERE id_estudiante IN ({$inEst})");
    }
    if ($tempConceptoId !== null && $tempConceptoId > 0) {
        $pdo->exec("DELETE c FROM comprobantes c INNER JOIN pagos p ON p.id_pago = c.id_pago INNER JOIN deudas_estudiante d ON d.id_deuda = p.id_deuda WHERE d.id_concepto = {$tempConceptoId}");
        $pdo->exec("DELETE p FROM pagos p INNER JOIN deudas_estudiante d ON d.id_deuda = p.id_deuda WHERE d.id_concepto = {$tempConceptoId}");
        $pdo->exec("DELETE FROM deudas_estudiante WHERE id_concepto = {$tempConceptoId}");
        $pdo->exec("DELETE FROM conceptos_pago WHERE id_concepto = {$tempConceptoId}");
    }
    if (!empty($tempUserIds)) {
        $inUsr = implode(',', array_map('intval', $tempUserIds));
        $pdo->exec("DELETE FROM auditoria WHERE id_usuario IN ({$inUsr}) OR (tabla_afectada = 'usuarios' AND id_registro IN ({$inUsr}))");
        $pdo->exec("DELETE FROM usuarios WHERE id_usuario IN ({$inUsr})");
    }
    if (!empty($tempSecIds)) {
        $inSec = implode(',', array_map('intval', $tempSecIds));
        $pdo->exec("DELETE FROM secciones WHERE id_seccion IN ({$inSec})");
    }
    if ($tempAulaId !== null && $tempAulaId > 0) {
        $pdo->exec("DELETE FROM aulas WHERE id_aula = {$tempAulaId}");
    }
}

echo "----------------------------------------------------------------------\n";
echo "RESUMEN INTEGRACIÓN: {$passed} PASS | {$failed} FAIL\n";
echo "======================================================================\n";
exit($failed > 0 ? 1 : 0);
