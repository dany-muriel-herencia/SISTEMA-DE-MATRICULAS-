<?php

declare(strict_types=1);

/**
 * FASE 4: Suite de Pruebas Unitarias y Arquitectura Limpia (Offline / 0% MySQL)
 * Valida:
 *   1) Auditoría 0% ORM y ausencia de carpetas/referencias legadas.
 *   2) Aislamiento estricto de capas Clean Architecture (Domain / Application / Infrastructure / Presentation).
 *   3) Entidades de Dominio, DTO SpResult y RequestValidator.
 *   4) Seguridad JWT (firma, expiración, alteración) y Middleware RBAC (401 / 403).
 *   5) Los 8 Casos de Uso con repositorios falsos en memoria.
 *   6) Reflexión del 100% de rutas en Routes/api.php + pruebas HTTP sobre public/index.php.
 *
 * Ejecución:
 *   C:\xampp\php\php.exe backend/tests/Unit/BackendUnitTest.php
 */

$backendDir = dirname(__DIR__, 2);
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

use App\Application\DTOs\SpResult;
use App\Application\UseCases\AcademicUseCase;
use App\Application\UseCases\AuthUseCase;
use App\Application\UseCases\EnrollmentUseCase;
use App\Application\UseCases\FinanceUseCase;
use App\Application\UseCases\RectificationUseCase;
use App\Application\UseCases\ReportUseCase;
use App\Application\UseCases\ScheduleUseCase;
use App\Application\UseCases\StudentUseCase;
use App\Domain\Entities\Curso;
use App\Domain\Entities\Deuda;
use App\Domain\Entities\Estudiante;
use App\Domain\Entities\Matricula;
use App\Domain\Entities\Rectificacion;
use App\Domain\Entities\Seccion;
use App\Domain\Entities\Usuario;
use App\Domain\Repositories\AcademicRepositoryInterface;
use App\Domain\Repositories\AuthRepositoryInterface;
use App\Domain\Repositories\EnrollmentRepositoryInterface;
use App\Domain\Repositories\FinanceRepositoryInterface;
use App\Domain\Repositories\RectificationRepositoryInterface;
use App\Domain\Repositories\ReportRepositoryInterface;
use App\Domain\Repositories\ScheduleRepositoryInterface;
use App\Domain\Repositories\StudentRepositoryInterface;
use App\Infrastructure\Security\JwtService;
use App\Presentation\Middleware\AuthMiddleware;
use App\Presentation\Validators\RequestValidator;

$passed = 0;
$failed = 0;
$reportLines = [];

$assert = static function (string $name, bool $ok, string $detail = '') use (&$passed, &$failed, &$reportLines): void {
    if ($ok) {
        $passed++;
        $reportLines[] = "[PASS] {$name}" . ($detail !== '' ? " -> {$detail}" : '');
    } else {
        $failed++;
        $reportLines[] = "[FAIL] {$name}" . ($detail !== '' ? " -> {$detail}" : '');
    }
};

$reportLines[] = '======================================================================';
$reportLines[] = ' SUITE UNITARIA CLEAN ARCHITECTURE (PHP 8.2 + 0% ORM)';
$reportLines[] = '======================================================================';

// ----------------------------------------------------------------------------
// 1. Auditoría 0% ORM y ausencia de legado
// ----------------------------------------------------------------------------
$composer = file_get_contents($backendDir . '/composer.json') ?: '';
$forbiddenOrm = ['illuminate/database', 'eloquent', 'doctrine/orm', 'typeorm', 'prisma', 'propel'];
$ormHits = [];
foreach ($forbiddenOrm as $term) {
    if (stripos($composer, $term) !== false) {
        $ormHits[] = "composer.json:{$term}";
    }
}

$domainViolations = [];
$appViolations = [];
$legacyRefs = [];
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($backendDir . '/src'));
foreach ($it as $fi) {
    if (!$fi->isFile() || $fi->getExtension() !== 'php') {
        continue;
    }
    $path = str_replace('\\', '/', $fi->getPathname());
    $txt = file_get_contents($path) ?: '';
    foreach ($forbiddenOrm as $term) {
        if (stripos($txt, $term) !== false) {
            $ormHits[] = basename($path) . ':' . $term;
        }
    }
    if (preg_match('/App\\\\(?:Core|Modules)\\\\/', $txt)) {
        $legacyRefs[] = basename($path);
    }
    if (str_contains($path, '/src/Domain/') && preg_match('/use\s+PDO\b|new\s+PDO\b|MySQLConnection|App\\\\Presentation\\\\/', $txt)) {
        $domainViolations[] = basename($path);
    }
    if (str_contains($path, '/src/Application/') && preg_match('/use\s+PDO\b|new\s+PDO\b|MySQLConnection|App\\\\Presentation\\\\/', $txt)) {
        $appViolations[] = basename($path);
    }
}

$legacyDirsExist = is_dir($backendDir . '/src/Core') || is_dir($backendDir . '/src/Modules');
$assert('Auditoría estática 0% ORM', count($ormHits) === 0, empty($ormHits) ? '0 coincidencias' : implode(', ', $ormHits));
$assert('Carpetas y referencias legadas eliminadas', !$legacyDirsExist && count($legacyRefs) === 0);
$assert('Aislamiento de capas (Domain y Application libres de PDO/HTTP)', count($domainViolations) === 0 && count($appViolations) === 0);

// ----------------------------------------------------------------------------
// 2. Entidades, SpResult y RequestValidator
// ----------------------------------------------------------------------------
$u = Usuario::fromRow([
    'id_usuario' => 1, 'codigo_usuario' => 'ADM-001', 'email_institucional' => 'admin@unjbg.edu.pe',
    'password_hash' => 'secreto_no_exponer', 'nombres' => 'Carlos', 'apellidos' => 'Vargas',
    'dni' => '00458921', 'id_rol' => 1, 'nombre_rol' => 'ADMINISTRADOR', 'estado' => 'ACTIVO',
]);
$estEnt = Estudiante::fromRow(['id_estudiante' => 1, 'id_usuario' => 11, 'codigo_universitario' => '2024-119001', 'apto_medico' => 1, 'avance_porcentual' => 30.48]);
$curEnt = Curso::fromMallaRow(['id_curso' => 10, 'codigo_curso' => 'ESIS-401', 'curso' => 'BD II', 'creditos' => 4, 'horas_teoria' => 3, 'horas_practica' => 2, 'ciclo' => 4, 'ciclo_romano' => 'IV']);
$secEnt = Seccion::fromRow(['id_seccion' => 1, 'codigo_curso' => 'ESIS-401', 'vacantes_total' => 30, 'vacantes_ocupadas' => 1, 'vacantes_disponibles' => 29]);
$matEnt = Matricula::fromRow(['id_matricula' => 101, 'id_estudiante' => 1, 'id_periodo' => 1, 'codigo_periodo' => '2026-I', 'nro_constancia' => 'MAT-2026-I-000001']);
$deuEnt = Deuda::fromRow(['id_deuda' => 6, 'monto' => 35.00, 'saldo_pendiente' => 35.00, 'estado' => 'PENDIENTE']);
$recEnt = Rectificacion::fromRow(['id_rectificacion' => 1, 'nro_acta' => 'ACTA-REC-0000001', 'tipo_movimiento' => 'AGREGAR', 'orden_cola' => 1]);

$entitiesOk = !array_key_exists('password_hash', $u->toArray())
    && $estEnt->aptoMedico === true
    && $curEnt->totalHoras === 5
    && $secEnt->vacantesDisponibles === 29
    && $matEnt->nroConstancia === 'MAT-2026-I-000001'
    && $deuEnt->saldoPendiente === 35.0
    && $recEnt->ordenCola === 1;
$assert('Entidades de Dominio (7 entidades puras sin password_hash)', $entitiesOk);

$spOk = SpResult::fromOut(['codigo' => 'EXITO', 'mensaje' => 'OK', 'idResultado' => 5]);
$spErr = SpResult::fromOut(['codigo' => 'SIN_VACANTES', 'mensaje' => 'Lleno']);
$valOk = RequestValidator::positiveInt(['id' => '12'], 'id') === 12
    && RequestValidator::positiveInt(['id' => '-3'], 'id') === 0
    && RequestValidator::optionalString(['txt' => '   '], 'txt') === null
    && RequestValidator::nonEmptyString(['txt' => '  hola  '], 'txt') === 'hola';
$assert('DTO SpResult y RequestValidator', $spOk->ok && !$spErr->ok && $valOk);

// ----------------------------------------------------------------------------
// 3. Seguridad JWT y Middleware RBAC
// ----------------------------------------------------------------------------
$tokAdm = JwtService::generateToken(['idUsuario' => 1, 'rol' => 'ADMINISTRADOR']);
$tokEst = JwtService::generateToken(['idUsuario' => 11, 'idEstudiante' => 1, 'rol' => 'ESTUDIANTE']);
$tokExp = JwtService::generateToken(['idUsuario' => 1, 'rol' => 'ADMINISTRADOR'], -10);
$assert(
    'JwtService (emisión, firma alterada y expiración)',
    is_array(JwtService::verifyToken($tokAdm))
        && JwtService::verifyToken($tokAdm . 'x') === null
        && JwtService::verifyToken($tokExp) === null
);

unset($_SERVER['HTTP_AUTHORIZATION']);
ob_start();
$res401 = AuthMiddleware::requireAuth();
$out401 = json_decode((string)ob_get_clean(), true);
$code401 = http_response_code();

$_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $tokEst;
ob_start();
$res403 = AuthMiddleware::requireAuth(['ADMINISTRADOR']);
$out403 = json_decode((string)ob_get_clean(), true);
$code403 = http_response_code();

$res200 = AuthMiddleware::requireAuth(['ESTUDIANTE', 'ADMINISTRADOR']);
$assert(
    'AuthMiddleware RBAC (401 sin token, 403 rol insuficiente, 200 rol válido)',
    $res401 === null && $code401 === 401 && ($out401['codigo'] ?? '') === 'NO_AUTENTICADO'
        && $res403 === null && $code403 === 403 && ($out403['codigo'] ?? '') === 'ACCESO_DENEGADO'
        && is_array($res200) && ($res200['rol'] ?? '') === 'ESTUDIANTE'
);

// ----------------------------------------------------------------------------
// 4. Los 8 Casos de Uso con repositorios falsos en memoria
// ----------------------------------------------------------------------------
$authRepo = new class implements AuthRepositoryInterface {
    public array $saved = [];
    public function buscarPorEmailOCodigo(string $identificador): ?array {
        return [
            'id_usuario' => 1, 'codigo_usuario' => 'ADM-001', 'email_institucional' => 'admin@unjbg.edu.pe',
            'password_hash' => password_hash('Admin123*', PASSWORD_BCRYPT), 'nombres' => 'Carlos',
            'apellidos' => 'Vargas', 'dni' => '00458921', 'id_rol' => 1, 'nombre_rol' => 'ADMINISTRADOR',
            'estado' => 'ACTIVO', 'intentos_fallidos' => 0, 'ultimo_acceso' => null, 'id_estudiante' => null, 'codigo_universitario' => null,
        ];
    }
    public function validarLoginSp(string $identificador, ?string $passwordPlano, int $passwordOk): array {
        if ($passwordOk !== 1) return ['out' => ['codigo' => 'CREDENCIALES_INVALIDAS', 'mensaje' => 'Incorrecto'], 'usuario' => null];
        return ['out' => ['idUsuario' => 1, 'codigo' => 'EXITO', 'mensaje' => 'OK'], 'usuario' => $this->buscarPorEmailOCodigo($identificador)];
    }
    public function listarUsuarios(?string $estado = null, ?int $idRol = null, ?string $busqueda = null): array { return []; }
    public function obtenerKpisSeguridad(): array { return ['total_usuarios' => 1]; }
    public function listarRoles(): array { return []; }
    public function guardarUsuarioSeguridad(?int $idUsuario, ?string $codigo, ?string $email, ?string $passwordHash, ?string $nombres, ?string $apellidos, ?string $dni, ?int $idRol, ?string $estado, ?int $idAdmin): array {
        $this->saved = compact('passwordHash', 'idAdmin');
        return ['idResultado' => 12, 'codigo' => 'EXITO', 'mensaje' => 'OK'];
    }
    public function listarAuditoria(int $limite = 100, ?string $modulo = null, ?string $tabla = null): array { return []; }
};
$authUc = new AuthUseCase($authRepo);
$lOk = $authUc->login('admin@unjbg.edu.pe', 'Admin123*');
$lFail = $authUc->login('admin@unjbg.edu.pe', 'Bad');
$gUsr = $authUc->guardarUsuario(null, 'ADM-02', 'a@unjbg.edu.pe', 'Clave2026*', 'A', 'B', '12345678', 1, 'ACTIVO', 1);
$assert('AuthUseCase (login + JWT + BCrypt)', $lOk['ok'] && $lFail['status'] === 401 && $gUsr->ok && password_verify('Clave2026*', (string)$authRepo->saved['passwordHash']));

$stuRepo = new class implements StudentRepositoryInterface {
    public array $saved = [];
    public function listarEstudiantes(?string $estado = null, ?int $idEscuela = null, ?string $busqueda = null): array { return []; }
    public function obtenerKardex(int $idEstudiante): ?array { return ['id_estudiante' => $idEstudiante, 'historial' => []]; }
    public function obtenerFichaMedica(int $idEstudiante): ?array { return ['apto_medico' => 1]; }
    public function guardarEstudianteFicha(array $p, int $idAdmin): array { $this->saved = $p; return ['idResultado' => 15, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function aplicarResolucion(array $p, int $idAdmin): array { return ['idResolucion' => 3, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
};
$stuUc = new StudentUseCase($stuRepo);
$sRes = $stuUc->guardarEstudianteFicha(['email' => 'e@unjbg.edu.pe', 'password' => 'Est123*', 'nombres' => 'N', 'apellidos' => 'A', 'dni' => '70000001', 'idEscuela' => 1, 'idPlan' => 1], 1);
$assert('StudentUseCase (alta con BCrypt + resolución)', $sRes->ok && password_verify('Est123*', (string)$stuRepo->saved['passwordHash']) && $stuUc->aplicarResolucion(1, ['tipoResolucion' => 'TRASLADO', 'numeroRd' => 'R-1'], 1)->ok);

$acadRepo = new class implements AcademicRepositoryInterface {
    public array $cap = [];
    public function listarFacultadesYEscuelas(bool $incluirInactivas = false): array { return []; }
    public function listarPlanes(?int $idEscuela = null): array { return []; }
    public function listarPeriodos(): array { return []; }
    public function obtenerMallaPorPlan(int $idPlan, ?int $ciclo = null): array { return []; }
    public function obtenerPeriodoActivo(): ?array { return null; }
    public function validarPrerrequisitosYPlan(int $idEstudiante, int $idCurso): array { return ['habilitado' => true]; }
    public function guardarEstructuraAcademica(array $p, ?int $idAdmin): array { $this->cap = $p; return ['idResultado' => 20, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
};
$acadUc = new AcademicUseCase($acadRepo);
$acBad = $acadUc->guardarEstructura([], 1);
$acOk = $acadUc->guardarEstructura(['entidad' => 'curso_malla', 'idPlan' => 1, 'creditos' => 4, 'ciclo' => 4], 1);
$assert('AcademicUseCase (validación entidad + mapeo CURSO_MALLA)', !$acBad->ok && $acOk->ok && $acadRepo->cap['num1'] === 4 && $acadRepo->cap['num4'] === 4);

$schRepo = new class implements ScheduleRepositoryInterface {
    public function consultarVacantesPorPeriodo(int $idPeriodo, ?int $ciclo = null): array { return []; }
    public function listarSeccionesPorCurso(int $idCurso, ?int $idPeriodo = null): array { return []; }
    public function listarAulas(?string $estado = null): array { return []; }
    public function listarBloquesHorario(int $idPeriodo, ?int $idAula = null, ?int $idSeccion = null, ?int $ciclo = null): array { return [['id_horario' => 1, 'id_periodo' => $idPeriodo]]; }
    public function listarDocentes(): array { return [['id_docente' => 4, 'nombre_completo' => 'Calizaya Condori, Patrick']]; }
    public function detectarCruceHorario(int $idMatricula, int $idSeccion): bool { return false; }
    public function detectarCruceAulaDocente(int $idPeriodo, ?int $idAula, ?int $idDocente, string $dia, string $ini, string $fin, int $idSecIgnorar = 0): int {
        return $idAula === 1 ? 1 : ($idDocente === 4 ? 2 : 0);
    }
    public function guardarAula(array $p, int $idAdmin): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function guardarSeccionHorario(array $p, int $idAdmin): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
};
$schUc = new ScheduleUseCase($schRepo);
$assert(
    'ScheduleUseCase (cruce aula=1, docente=2, libre=0, bloques, docentes y SP)',
    $schUc->validarCruceAulaDocente(2, 1, 5, 'LUNES', '08:00:00', '10:00:00')['codigo'] === 'CRUCE_AULA'
        && $schUc->validarCruceAulaDocente(2, 2, 4, 'LUNES', '08:00:00', '10:00:00')['codigo'] === 'CRUCE_DOCENTE'
        && $schUc->validarCruceAulaDocente(2, 2, 5, 'LUNES', '08:00:00', '10:00:00')['codigo'] === 'LIBRE'
        && count($schUc->listarBloquesHorario(2)) === 1
        && count($schUc->listarDocentes()) === 1
        && $schUc->guardarAula(['codigo' => 'A-1'], 1)->ok
);

$enrRepo = new class implements EnrollmentRepositoryInterface {
    public array $last = [];
    public function registrarMatriculaCompleta(int $idEstudiante, int $idPeriodo, ?int $idAdmin, ?string $numeroRd, int $autorizarSobrepaso, int $autorizarCruce, string $listaSeccionesCsv): array {
        $this->last = compact('idAdmin', 'autorizarSobrepaso', 'autorizarCruce', 'numeroRd', 'listaSeccionesCsv');
        return ['idMatricula' => 300, 'codigo' => 'EXITO', 'mensaje' => 'OK'];
    }
    public function crearMatriculaPendiente(int $idEstudiante, int $idPeriodo, ?int $idAdmin, ?string $numeroRd): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function confirmarMatricula(int $idMatricula, ?int $idAdmin): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function inscribirCurso(int $idMatricula, int $idSeccion): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function retirarCurso(int $idMatricula, int $idSeccion, ?int $idAdmin = null, ?string $motivo = null): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function anularMatricula(int $idMatricula, int $idAdmin, string $motivo): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function aplicarExcepcion(int $idMatricula, int $idAdmin, string $tipoExcepcion, string $numeroRd, string $descripcion, int $creditosExtra): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function preValidarMatricula(int $idEstudiante, int $idPeriodo, ?int $idMatricula = null, ?int $idSeccion = null, ?int $idCurso = null): array { return ['creditosPermitidos' => 26]; }
    public function consultarMatricula(int $idEstudiante, int $idPeriodo): array { return []; }
    public function listarOfertaEstudiante(int $idEstudiante, int $idPeriodo): array { return []; }
    public function listarColaPeriodo(int $idPeriodo): array { return []; }
    public function ingresarOPriorizarCola(int $idEstudiante, int $idPeriodo, ?int $idAdmin = null): array { return ['posicion' => 1, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function gestionarTurnoCola(string $accion, ?int $idPeriodo, ?int $idCola = null, ?int $idEstudiante = null, ?int $paramNum = null): array { return ['idResultado' => 1, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function consultarPosicionCola(int $idEstudiante, int $idPeriodo): ?array { return ['posicion' => 1, 'estado_cola' => 'EN_TURNO']; }
    public function gestionarListaEspera(string $accion, int $idMatricula, int $idSeccion): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function promoverListaEspera(int $idSeccion): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function consultarListaEspera(int $idMatricula): array { return []; }
    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool { return true; }
};
$enrUc = new EnrollmentUseCase($enrRepo);
$d403 = $enrUc->registrarMatriculaCompleta(['idEstudiante' => 9, 'idPeriodo' => 2, 'secciones' => [1]], ['rol' => 'ESTUDIANTE', 'idEstudiante' => 1, 'idUsuario' => 11]);
$eSelf = $enrUc->registrarMatriculaCompleta(['idPeriodo' => 2, 'secciones' => [1, 5], 'autorizarSobrepaso' => 1, 'numeroRd' => 'FAKE'], ['rol' => 'ESTUDIANTE', 'idEstudiante' => 1, 'idUsuario' => 11]);
$assert(
    'EnrollmentUseCase (bloqueo tercero 403, anulación bypass alumno, cola darPase y lista de espera)',
    $d403['status'] === 403
        && $eSelf['status'] === 200
        && $enrRepo->last['idAdmin'] === null
        && $enrRepo->last['autorizarSobrepaso'] === 0
        && $enrRepo->last['numeroRd'] === null
        && $enrUc->darPaseCola(1)->ok
        && $enrUc->atenderSiguienteCola(2, 10)->ok
        && $enrUc->gestionarListaEspera('INSCRIBIR', 101, 2)->ok
);

$finRepo = new class implements FinanceRepositoryInterface {
    public function listarConceptos(bool $soloVigentes = true): array { return []; }
    public function listarDeudasEstudiante(int $idEstudiante): array { return []; }
    public function listarComprobantesEstudiante(int $idEstudiante): array { return []; }
    public function listarMorosos(?int $idPeriodo = null): array { return []; }
    public function listarSeguimientoPagos(?int $idPeriodo = null, ?int $idEscuela = null, ?string $estado = null, ?string $busqueda = null, ?int $idFacultad = null): array { return [['id_deuda' => 10]]; }
    public function obtenerResumenFinanciero(?int $idPeriodo = null, ?int $idFacultad = null, ?int $idEscuela = null): array { return ['kpis' => ['total_deudas' => 1, 'estudiantes_con_deuda' => 1], 'por_metodo' => []]; }
    public function guardarConceptoOGenerarCuotas(array $p, int $idAdmin): array { return ['totalAfectados' => 10, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function emitirDeudaIndividual(int $idEstudiante, int $idConcepto, int $idPeriodo, ?string $fechaVencimiento, int $idAdmin): array { return ['idDeuda' => 99, 'codigo' => 'EXITO', 'mensaje' => 'OK']; }
    public function registrarPago(int $idDeuda, ?int $idAdmin, float $monto, string $metodo, string $nroOperacion): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
};
$finUc = new FinanceUseCase($finRepo);
$assert(
    'FinanceUseCase (concepto, seguimiento, resumen, cuotas Cursor #1, emisión individual y pago)',
    $finUc->guardarConcepto(['codigoTupa' => 'T-1', 'nombre' => 'Mat', 'monto' => 35], 1)->ok
        && count($finUc->listarSeguimiento(2)) === 1
        && ($finUc->obtenerResumen(2)['kpis']['total_deudas'] ?? 0) === 1
        && $finUc->generarCuotasMasivas(1, 2, null, 1)->ok
        && $finUc->emitirDeudaIndividual(1, 1, 2, null, 1)->ok
        && $finUc->registrarPago(6, 1, 35.0, 'ventanilla', 'OP-1')->ok
);

$recRepo = new class implements RectificationRepositoryInterface {
    public array $cap = [];
    public function listarPendientes(?int $idPeriodo = null): array { return []; }
    public function matriculaPerteneceAEstudiante(int $idMatricula, int $idEstudiante): bool { return true; }
    public function solicitar(int $idMatricula, string $tipoMovimiento, ?int $idSeccionOrigen, ?int $idSeccionDestino): array {
        $this->cap = compact('tipoMovimiento', 'idSeccionOrigen', 'idSeccionDestino');
        return ['idRectificacion' => 8, 'codigo' => 'EXITO', 'mensaje' => 'OK'];
    }
    public function procesar(int $idRectificacion, int $idAdmin, string $decision, ?string $observaciones = null): array { return ['codigo' => 'EXITO', 'mensaje' => 'OK']; }
};
$recUc = new RectificationUseCase($recRepo);
$rSol = $recUc->solicitar(101, 'agregar', 0, 5);
$assert('RectificationUseCase (normaliza NULL en AGREGAR y procesar)', $rSol->ok && $recRepo->cap['idSeccionOrigen'] === null && $recRepo->cap['idSeccionDestino'] === 5 && $recUc->procesar(8, 1, 'aprobar')->ok);

$repRepo = new class implements ReportRepositoryInterface {
    public function obtenerDatosConstancia(int $idMatricula): ?array { return ['constancia' => ['id_matricula' => $idMatricula]]; }
    public function obtenerPadronEstudiantes(?string $estado = null, ?int $idEscuela = null): array { return []; }
    public function obtenerDemandaSecciones(int $idPeriodo): array { return []; }
    public function obtenerNominaSeccion(int $idSeccion): array { return [['codigo_universitario' => '2024-119001']]; }
    public function obtenerRendimientoPeriodo(int $idPeriodo): array { return []; }
    public function obtenerMorososPeriodo(int $idPeriodo): array { return []; }
    public function registrarNotaOConcluirSemestre(string $accion, ?int $idPeriodo, ?int $idDetalle, ?float $notaTeoria, ?float $notaPractica, ?float $notaFinal, int $idAdmin): array {
        return ['totalActualizados' => 7, 'codigo' => 'EXITO', 'mensaje' => $accion];
    }
};
$repUc = new ReportUseCase($repRepo);
$acta = $repUc->emitirActaEvaluacion(91);
$assert('ReportUseCase (Acta SHA-256, nota y cierre Cursor #2)', strlen((string)$acta['hashCriptograficoSha256']) === 64 && $repUc->registrarNota(1, 15.0, 17.0, null, 1)->ok && $repUc->cerrarSemestre(2, 1)->ok);

// ----------------------------------------------------------------------------
// 5. Reflexión sobre Routes/api.php e invocación HTTP limpia
// ----------------------------------------------------------------------------
$apiSrc = file_get_contents($backendDir . '/src/Presentation/Routes/api.php') ?: '';
preg_match_all('/\[([A-Za-z0-9_]+)::class,\s*\'([A-Za-z0-9_]+)\'\]/', $apiSrc, $matches, PREG_SET_ORDER);
preg_match_all('/use\s+(App\\\\Presentation\\\\Controllers\\\\[^;]+);/', $apiSrc, $uses);
$nsMap = [];
foreach ($uses[1] as $fqcn) {
    $parts = explode('\\', $fqcn);
    $nsMap[end($parts)] = $fqcn;
}
$missing = 0;
foreach ($matches as $m) {
    $fqcn = $nsMap[$m[1]] ?? $m[1];
    $method = $m[2];
    if (!class_exists($fqcn) || !method_exists($fqcn, $method) || !(new ReflectionMethod($fqcn, $method))->isPublic()) {
        $missing++;
    }
}
$assert('Reflexión de controladores/métodos en Routes/api.php', count($matches) > 0 && $missing === 0, 'Handlers=' . count($matches));

$runHttp = static function (string $phpCode): array {
    $cmd = escapeshellarg(PHP_BINARY);
    $pipes = [];
    $proc = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    fwrite($pipes[0], "<?php\n" . $phpCode);
    fclose($pipes[0]);
    $stdout = stream_get_contents($pipes[1]) ?: '';
    fclose($pipes[1]);
    fclose($pipes[2]);
    proc_close($proc);
    $lines = explode("\n", trim($stdout), 2);
    return [(int)($lines[0] ?? 0), json_decode($lines[1] ?? '', true) ?: []];
};

$idx = str_replace('\\', '/', $backendDir) . '/public/index.php';
$jwt = str_replace('\\', '/', $backendDir) . '/src/Infrastructure/Security/JwtService.php';

[$stH, $jH] = $runHttp("\$_SERVER['REQUEST_METHOD']='GET'; \$_SERVER['REQUEST_URI']='/api/v1/health'; ob_start(); require '{$idx}'; \$o=ob_get_clean(); echo http_response_code().\"\\n\".\$o;");
[$st401, $j401] = $runHttp("\$_SERVER['REQUEST_METHOD']='GET'; \$_SERVER['REQUEST_URI']='/api/v1/auth/usuarios'; ob_start(); require '{$idx}'; \$o=ob_get_clean(); echo http_response_code().\"\\n\".\$o;");
[$st403, $j403] = $runHttp("require '{$jwt}'; \$t=\\App\\Infrastructure\\Security\\JwtService::generateToken(['idUsuario'=>11,'idEstudiante'=>1,'idRol'=>3,'rol'=>'ESTUDIANTE','correo'=>'e@unjbg.edu.pe']); \$_SERVER['HTTP_AUTHORIZATION']='Bearer '.\$t; \$_SERVER['REQUEST_METHOD']='POST'; \$_SERVER['REQUEST_URI']='/api/v1/finance/cuotas/generar'; ob_start(); require '{$idx}'; \$o=ob_get_clean(); echo http_response_code().\"\\n\".\$o;");

$assert(
    'HTTP Dispatch end-to-end (Health=200, SinToken=401, RolEstudiante=403)',
    $stH === 200 && ($jH['ok'] ?? false) === true
        && $st401 === 401 && ($j401['codigo'] ?? '') === 'NO_AUTENTICADO'
        && $st403 === 403 && ($j403['codigo'] ?? '') === 'ACCESO_DENEGADO',
    "H={$stH}, 401={$st401}, 403={$st403}"
);

$reportLines[] = '----------------------------------------------------------------------';
$reportLines[] = "RESUMEN UNITARIO: {$passed} PASS | {$failed} FAIL";
$reportLines[] = '======================================================================';
echo implode(PHP_EOL, $reportLines) . PHP_EOL;
exit($failed > 0 ? 1 : 0);
