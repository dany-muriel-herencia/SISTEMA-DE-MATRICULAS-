<?php

declare(strict_types=1);

use App\Presentation\Controllers\AcademicController;
use App\Presentation\Controllers\AuthController;
use App\Presentation\Controllers\EnrollmentController;
use App\Presentation\Controllers\FinanceController;
use App\Presentation\Controllers\RectificationController;
use App\Presentation\Controllers\ReportController;
use App\Presentation\Controllers\ScheduleController;
use App\Presentation\Controllers\StudentController;
use App\Presentation\Http\ApiResponse;
use App\Presentation\Http\Router;

return static function (Router $router): void {
    // =========================================================================
    // HEALTH CHECK
    // =========================================================================
    $router->get('/api/v1/health', static function (): void {
        ApiResponse::success([
            'service' => 'SGAU-UNJBG API Única (Arquitectura Limpia + PDO Nativo - 0% ORM)',
            'status' => 'UP',
            'php_version' => PHP_VERSION,
            'database' => $_ENV['DB_NAME'] ?? 'bd_matricula_universitaria',
            'timestamp' => date('c'),
        ], 'Endpoint único operativo en Apache/XAMPP.');
    });

    // =========================================================================
    // M01 & M02: AUTENTICACIÓN, SEGURIDAD, ROLES Y AUDITORÍA
    // =========================================================================
    $router->post('/api/v1/auth/login', [AuthController::class, 'login']);
    $router->post('/api/v1/auth/logout', [AuthController::class, 'logout']);
    $router->get('/api/v1/auth/me', [AuthController::class, 'miPerfil']);
    $router->get('/api/v1/auth/roles', [AuthController::class, 'listarRoles']);
    $router->get('/api/v1/auth/usuarios', [AuthController::class, 'listarUsuarios']);
    $router->post('/api/v1/auth/usuarios/guardar', [AuthController::class, 'guardarUsuario']);
    $router->put('/api/v1/auth/usuarios/{idUsuario}', [AuthController::class, 'guardarUsuario']);
    $router->put('/api/v1/auth/usuarios/{idUsuario}/estado', [AuthController::class, 'cambiarEstadoUsuario']);
    $router->post('/api/v1/auth/roles/asignar', [AuthController::class, 'asignarRol']);
    $router->get('/api/v1/auth/auditoria', [AuthController::class, 'listarAuditoria']);

    // =========================================================================
    // M03: ESTUDIANTES, FICHA MÉDICA, KÁRDEX Y RESOLUCIONES
    // =========================================================================
    $router->get('/api/v1/students', [StudentController::class, 'listar']);
    $router->post('/api/v1/students/guardar', [StudentController::class, 'guardar']);
    $router->put('/api/v1/students/{idEstudiante}', [StudentController::class, 'guardar']);
    $router->post('/api/v1/students/{idEstudiante}/resolucion', [StudentController::class, 'aplicarResolucion']);
    $router->post('/api/v1/students/{idEstudiante}/historial', [StudentController::class, 'registrarHistorialCurso']);
    $router->get('/api/v1/students/{idEstudiante}/kardex', [StudentController::class, 'obtenerKardex']);
    $router->get('/api/v1/students/{idEstudiante}/ficha-medica', [StudentController::class, 'obtenerFichaMedica']);

    // =========================================================================
    // M04: GESTIÓN CURRICULAR, PLANES Y PRERREQUISITOS
    // =========================================================================
    $router->get('/api/v1/academic/facultades', [AcademicController::class, 'listarFacultades']);
    $router->get('/api/v1/academic/planes', [AcademicController::class, 'listarPlanes']);
    $router->get('/api/v1/academic/periodos', [AcademicController::class, 'listarPeriodos']);
    $router->get('/api/v1/academic/planes/{idPlan}/malla', [AcademicController::class, 'obtenerMalla']);
    $router->get('/api/v1/academic/periodos/activo', [AcademicController::class, 'obtenerPeriodoActivo']);
    $router->post('/api/v1/academic/prerrequisitos/validar', [AcademicController::class, 'validarPrerrequisitos']);
    $router->post('/api/v1/academic/estructura/guardar', [AcademicController::class, 'guardarEstructura']);

    // =========================================================================
    // M07: HORARIOS, AULAS Y DETECCIÓN DE CRUCES
    // =========================================================================
    $router->get('/api/v1/schedules/vacantes/{idPeriodo}', [ScheduleController::class, 'consultarVacantes']);
    $router->get('/api/v1/schedules/secciones/{idCurso}', [ScheduleController::class, 'listarSeccionesPorCurso']);
    $router->get('/api/v1/schedules/aulas', [ScheduleController::class, 'listarAulas']);
    $router->get('/api/v1/schedules/bloques/{idPeriodo}', [ScheduleController::class, 'listarBloquesHorario']);
    $router->get('/api/v1/schedules/docentes', [ScheduleController::class, 'listarDocentes']);
    $router->post('/api/v1/schedules/aulas/guardar', [ScheduleController::class, 'guardarAula']);
    $router->post('/api/v1/schedules/secciones/guardar', [ScheduleController::class, 'guardarSeccionHorario']);
    $router->post('/api/v1/schedules/validar-cruce', [ScheduleController::class, 'validarCruceHorario']);
    $router->post('/api/v1/schedules/validar-cruce-aula-docente', [ScheduleController::class, 'validarCruceAulaDocente']);

    // =========================================================================
    // M05 & M06: MATRÍCULA TRANSACCIONAL, COLA EN VIVO Y LISTA DE ESPERA
    // =========================================================================
    $router->post('/api/v1/enrollment/registrar-completa', [EnrollmentController::class, 'registrarMatriculaCompleta']);
    $router->post('/api/v1/enrollment/pre-validar', [EnrollmentController::class, 'preValidar']);
    $router->post('/api/v1/enrollment/pendiente', [EnrollmentController::class, 'crearPendiente']);
    $router->post('/api/v1/enrollment/confirmar', [EnrollmentController::class, 'confirmar']);
    $router->post('/api/v1/enrollment/curso/inscribir', [EnrollmentController::class, 'inscribirCurso']);
    $router->post('/api/v1/enrollment/curso/retirar', [EnrollmentController::class, 'retirarCurso']);
    $router->post('/api/v1/enrollment/anular', [EnrollmentController::class, 'anular']);
    $router->post('/api/v1/enrollment/excepcion', [EnrollmentController::class, 'aplicarExcepcion']);
    $router->get('/api/v1/enrollment/consultar/{idEstudiante}/{idPeriodo}', [EnrollmentController::class, 'consultarMatricula']);
    $router->get('/api/v1/enrollment/oferta/{idEstudiante}/{idPeriodo}', [EnrollmentController::class, 'listarOfertaEstudiante']);

    // Cola 1: Turnos de matrícula en vivo
    $router->get('/api/v1/enrollment/cola/{idPeriodo}', [EnrollmentController::class, 'listarColaPeriodo']);
    $router->post('/api/v1/enrollment/cola/ingresar', [EnrollmentController::class, 'ingresarCola']);
    $router->post('/api/v1/enrollment/cola/priorizar', [EnrollmentController::class, 'priorizarCola']);
    $router->post('/api/v1/enrollment/cola/atender-siguiente', [EnrollmentController::class, 'atenderSiguienteCola']);
    $router->post('/api/v1/enrollment/cola/finalizar', [EnrollmentController::class, 'finalizarTurnoCola']);
    $router->post('/api/v1/enrollment/cola/abandonar', [EnrollmentController::class, 'abandonarCola']);
    $router->post('/api/v1/enrollment/cola/expirar', [EnrollmentController::class, 'expirarTurnosCola']);
    $router->get('/api/v1/enrollment/cola/posicion/{idEstudiante}/{idPeriodo}', [EnrollmentController::class, 'consultarPosicionCola']);

    // Cola 2: Lista de espera por sección llena
    $router->post('/api/v1/enrollment/espera/gestionar', [EnrollmentController::class, 'gestionarListaEspera']);
    $router->post('/api/v1/enrollment/espera/inscribir', [EnrollmentController::class, 'inscribirListaEspera']);
    $router->post('/api/v1/enrollment/espera/cancelar', [EnrollmentController::class, 'cancelarListaEspera']);
    $router->post('/api/v1/enrollment/espera/promover', [EnrollmentController::class, 'promoverListaEspera']);
    $router->get('/api/v1/enrollment/espera/{idMatricula}', [EnrollmentController::class, 'consultarListaEspera']);

    // =========================================================================
    // M08: FINANZAS, CAJA Y TESORERÍA
    // =========================================================================
    $router->get('/api/v1/finance/conceptos', [FinanceController::class, 'listarConceptos']);
    $router->post('/api/v1/finance/conceptos/guardar', [FinanceController::class, 'guardarConcepto']);
    $router->post('/api/v1/finance/cuotas/generar', [FinanceController::class, 'generarCuotas']);
    $router->get('/api/v1/finance/deudas/{idEstudiante}', [FinanceController::class, 'listarDeudasEstudiante']);
    $router->get('/api/v1/finance/comprobantes/{idEstudiante}', [FinanceController::class, 'listarComprobantesEstudiante']);
    $router->get('/api/v1/finance/morosos', [FinanceController::class, 'listarMorosos']);
    $router->get('/api/v1/finance/seguimiento', [FinanceController::class, 'listarSeguimiento']);
    $router->get('/api/v1/finance/resumen', [FinanceController::class, 'obtenerResumen']);
    $router->post('/api/v1/finance/pagos/ventanilla', [FinanceController::class, 'registrarPago']);

    // =========================================================================
    // M09 & M05-QR: REPORTES OFICIALES, CONSTANCIA QR, ACTAS Y CIERRE
    // =========================================================================
    $router->get('/api/v1/reporting/constancia/{idMatricula}', [ReportController::class, 'emitirConstanciaQr']);
    $router->get('/api/v1/reporting/padron', [ReportController::class, 'obtenerPadron']);
    $router->get('/api/v1/reporting/demanda/{idPeriodo}', [ReportController::class, 'obtenerDemanda']);
    $router->get('/api/v1/reporting/nomina/{idSeccion}', [ReportController::class, 'obtenerNominaSeccion']);
    $router->get('/api/v1/reporting/actas/{idSeccion}', [ReportController::class, 'emitirActaEvaluacion']);
    $router->get('/api/v1/reporting/rendimiento/{idPeriodo}', [ReportController::class, 'obtenerRendimiento']);
    $router->get('/api/v1/reporting/morosos/{idPeriodo}', [ReportController::class, 'obtenerMorosos']);
    $router->post('/api/v1/reporting/notas/registrar', [ReportController::class, 'registrarNota']);
    $router->post('/api/v1/reporting/cierre-semestre', [ReportController::class, 'cerrarSemestre']);

    // =========================================================================
    // M10: RECTIFICACIÓN DE MATRÍCULA (COLA 3 FIFO)
    // =========================================================================
    $router->get('/api/v1/rectification/pendientes', [RectificationController::class, 'listarPendientes']);
    $router->post('/api/v1/rectification/solicitar', [RectificationController::class, 'solicitar']);
    $router->post('/api/v1/rectification/aprobar', [RectificationController::class, 'aprobar']);
    $router->post('/api/v1/rectification/rechazar', [RectificationController::class, 'rechazar']);
    $router->post('/api/v1/rectification/procesar', [RectificationController::class, 'procesar']);
};
