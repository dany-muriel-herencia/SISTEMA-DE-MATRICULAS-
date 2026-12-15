// Tipos estrictos de dominio para los módulos del Backoffice Administrativo

// =============================================================================
// MÓDULO 1: SEGURIDAD, ROLES Y AUDITORÍA
// =============================================================================
export interface UsuarioRow {
  id_usuario: number;
  codigo_usuario: string;
  email_institucional: string;
  nombres: string;
  apellidos: string;
  nombre_completo: string;
  dni: string;
  id_rol: number;
  nombre_rol: string;
  descripcion_rol?: string;
  estado: 'ACTIVO' | 'INACTIVO' | 'BLOQUEADO';
  intentos_fallidos: number;
  ultimo_acceso?: string | null;
  created_at?: string;
  ultimo_modulo?: string | null;
  ultima_operacion?: string | null;
  ultimo_detalle_auditoria?: string | null;
  fecha_ultima_operacion?: string | null;
}

export interface SeguridadKpis {
  total_usuarios: number;
  activos: number;
  inactivos: number;
  bloqueados: number;
  administradores: number;
  docentes: number;
  estudiantes: number;
}

export interface RolItem {
  id_rol: number;
  nombre_rol: string;
  descripcion?: string;
  activo?: number;
}

export interface AuditoriaRow {
  id_auditoria: number;
  id_usuario: number | null;
  codigo_usuario?: string | null;
  modulo: string;
  accion: string;
  tabla_afectada: string;
  id_registro?: number | null;
  detalle: string;
  ip_origen?: string | null;
  fecha_hora: string;
}

// =============================================================================
// MÓDULO 2: ESTUDIANTES, KÁRDEX Y FICHA MÉDICA
// =============================================================================
export interface EstudianteRow {
  id_estudiante: number;
  id_usuario: number;
  codigo_universitario: string;
  dni: string;
  email_institucional: string;
  nombres: string;
  apellidos: string;
  estudiante: string;
  estado_usuario: string;
  id_facultad: number;
  codigo_facultad: string;
  facultad: string;
  id_escuela: number;
  codigo_escuela: string;
  escuela: string;
  id_plan: number;
  codigo_plan: string;
  nombre_plan: string;
  creditos_plan: number;
  anio_ingreso: number;
  modalidad_ingreso: string;
  ciclo_actual: number;
  estado_academico: 'REGULAR' | 'OBSERVADO' | 'EGRESADO' | 'RETIRADO';
  promedio_ponderado: number | string;
  promedio_semestre_anterior?: number | string | null;
  creditos_aprobados: number;
  avance_porcentual: number | string;
  apto_medico: number;
  grupo_sanguineo?: string | null;
  fecha_examen?: string | null;
  cursos_aprobados: number;
  cursos_desaprobados: number;
  saldo_deuda_pendiente: number | string;
}

export interface HistorialCursoRow {
  codigo_periodo: string;
  codigo_curso: string;
  curso: string;
  creditos: number;
  codigo_seccion: string;
  estado: string;
  nota_teoria?: number | string | null;
  nota_practica?: number | string | null;
  nota_final?: number | string | null;
  origen: string;
}

export interface KardexResponse extends EstudianteRow {
  historial: HistorialCursoRow[];
}

export interface FichaMedica {
  id_ficha: number;
  id_estudiante: number;
  grupo_sanguineo?: string | null;
  peso_kg?: number | string | null;
  talla_m?: number | string | null;
  alergias?: string | null;
  antecedentes_medicos?: string | null;
  contacto_emergencia_nombre?: string | null;
  contacto_emergencia_telefono?: string | null;
  apto_medico: number;
  fecha_examen?: string | null;
  updated_at?: string;
}

// =============================================================================
// MÓDULO 3: GESTIÓN ACADÉMICA Y MALLA
// =============================================================================
export interface FacultadEscuelaRow {
  id_facultad: number;
  codigo_facultad: string;
  facultad: string;
  decano?: string | null;
  activo?: number;
  id_escuela?: number | null;
  codigo_escuela?: string | null;
  escuela?: string | null;
  director?: string | null;
}

export interface PlanEstudioRow {
  id_plan: number;
  id_escuela: number;
  codigo_escuela: string;
  escuela: string;
  codigo_plan: string;
  nombre_plan: string;
  anio_vigencia: number;
  creditos_totales: number;
  estado: 'VIGENTE' | 'EN_EXTINCION' | 'INACTIVO';
  total_cursos?: number;
}

export interface MallaCursoRow {
  id_malla: number;
  id_facultad: number;
  codigo_facultad: string;
  facultad: string;
  id_escuela: number;
  codigo_escuela: string;
  escuela: string;
  id_plan: number;
  codigo_plan: string;
  nombre_plan: string;
  anio_vigencia: number;
  creditos_totales_plan: number;
  estado_plan: string;
  ciclo: number;
  ciclo_romano: string;
  id_curso: number;
  codigo_curso: string;
  curso: string;
  creditos: number;
  horas_teoria: number;
  horas_practica: number;
  total_horas: number;
  tipo: 'OBLIGATORIO' | 'ELECTIVO';
  curso_activo: number;
  total_prerrequisitos: number;
  prerrequisitos_codigos: string;
  prerrequisitos_detalle: string;
}

// =============================================================================
// MÓDULO 5: HORARIOS, AULAS Y CRUCES
// =============================================================================
export interface AulaRow {
  id_aula: number;
  id_facultad: number;
  codigo_facultad: string;
  facultad?: string;
  codigo_aula: string;
  nombre: string;
  tipo: 'TEORIA' | 'LABORATORIO' | 'VIRTUAL';
  aforo_maximo: number;
  equipamiento?: string | null;
  estado: 'DISPONIBLE' | 'MANTENIMIENTO' | 'CLAUSURADO';
}

export interface DocenteRow {
  id_docente: number;
  codigo_usuario: string;
  email_institucional: string;
  nombres: string;
  apellidos: string;
  nombre_completo: string;
  dni: string;
}

export interface SeccionVacanteRow {
  id_seccion: number;
  id_periodo: number;
  codigo_periodo: string;
  id_curso: number;
  codigo_curso: string;
  curso: string;
  creditos: number;
  ciclo: number | null;
  codigo_seccion: string;
  turno: 'MANANA' | 'TARDE' | 'NOCHE';
  id_aula: number;
  codigo_aula: string;
  aula: string;
  tipo_aula: string;
  aforo_maximo: number;
  codigo_facultad: string;
  id_facultad?: number | null;
  facultad?: string | null;
  id_escuela?: number | null;
  codigo_escuela?: string | null;
  escuela?: string | null;
  id_plan?: number | null;
  codigo_plan?: string | null;
  plan_ids_csv?: string | null;
  id_docente: number;
  docente: string;
  horario_semanal: string;
  vacantes_total: number;
  vacantes_extra: number;
  capacidad_total: number;
  vacantes_ocupadas: number;
  vacantes_disponibles: number;
  en_lista_espera: number;
  porcentaje_ocupacion: number | string;
  porcentaje_demanda_total: number | string;
  semaforo_vacantes: 'LLENA' | 'CRITICO' | 'DISPONIBLE';
}

export interface BloqueHorarioRow {
  id_horario: number;
  id_seccion: number;
  id_periodo: number;
  id_curso: number;
  codigo_curso: string;
  curso: string;
  creditos: number;
  tipo_curso: string;
  ciclo: number;
  id_facultad?: number | null;
  codigo_facultad?: string | null;
  facultad?: string | null;
  id_escuela?: number | null;
  codigo_escuela?: string | null;
  escuela?: string | null;
  id_plan?: number | null;
  codigo_plan?: string | null;
  plan_ids_csv?: string | null;
  codigo_seccion: string;
  turno: string;
  id_aula: number;
  codigo_aula: string;
  aula: string;
  tipo_aula: string;
  aforo_maximo: number;
  id_docente: number;
  docente: string;
  dia_semana: 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES' | 'SABADO';
  hora_inicio: string;
  hora_fin: string;
  vacantes_total: number;
  vacantes_ocupadas: number;
  vacantes_extra: number;
}

export interface CruceValidationResult {
  codigoNum: number;
  codigo: 'LIBRE' | 'CRUCE_AULA' | 'CRUCE_DOCENTE';
  tieneCruce: boolean;
  mensaje: string;
}

// =============================================================================
// MÓDULO 4: MATRÍCULA TRANSACCIONAL, COLA 1 Y COLA 2
// =============================================================================
export interface ColaMatriculaRow {
  id_cola: number;
  id_periodo: number;
  codigo_periodo: string;
  posicion: number;
  priorizado: number;
  estado_cola: 'EN_ESPERA' | 'EN_TURNO' | 'FINALIZADO' | 'ABANDONADO';
  id_estudiante: number;
  codigo_universitario: string;
  estudiante: string;
  promedio_semestre_anterior?: number | string | null;
  hora_ingreso: string;
  hora_turno?: string | null;
  hora_fin?: string | null;
  minutos_espera: number;
}

export interface ListaEsperaRow {
  id_espera: number;
  id_seccion: number;
  codigo_curso: string;
  curso: string;
  codigo_seccion: string;
  id_matricula: number;
  codigo_universitario: string;
  estudiante: string;
  posicion: number;
  estado: string;
  fecha_registro: string;
  fecha_atencion?: string | null;
}

export interface OfertaCabecera {
  id_estudiante: number;
  codigo_universitario: string;
  estudiante: string;
  id_plan: number;
  ciclo_actual: number;
  ciclo_objetivo?: number;
  ciclo_max_adelanto?: number;
  estado_academico: string;
  promedio_semestre_anterior?: number | string | null;
  creditos_base_ciclo?: number;
  creditos_bono_merito?: number;
  creditos_permitidos: number;
  id_matricula?: number | null;
  nro_constancia?: string | null;
  estado_matricula?: string | null;
  tipo_matricula?: string | null;
  total_creditos?: number;
  fecha_matricula?: string | null;
  hash_qr_constancia?: string | null;
}

export interface OfertaCursoRow {
  id_seccion: number;
  id_periodo: number;
  ciclo: number;
  id_curso: number;
  codigo_curso: string;
  curso: string;
  creditos: number;
  tipo: 'OBLIGATORIO' | 'ELECTIVO';
  codigo_seccion: string;
  turno: string;
  codigo_aula: string;
  aula: string;
  docente: string;
  horario_resumen: string;
  vacantes_total: number;
  vacantes_extra: number;
  vacantes_ocupadas: number;
  vacantes_libres: number;
  cumple_prerrequisitos: number;
  ya_inscrito: number;
  ya_aprobado?: number;
  veces_desaprobado?: number;
}

export interface OfertaEstudianteResponse {
  estudiante: OfertaCabecera | null;
  oferta: OfertaCursoRow[];
}

export interface MatriculaCabecera {
  id_matricula: number;
  nro_constancia: string;
  estado_matricula: string;
  total_creditos: number;
  creditos_adicionales: number;
  tipo_matricula: string;
  fecha_matricula: string;
  codigo_periodo: string;
  estudiante: string;
  codigo_universitario: string;
  estado_academico: string;
  promedio_semestre_anterior?: number | string | null;
}

export interface MatriculaCursoDetalle {
  id_detalle: number;
  id_seccion: number;
  codigo_curso: string;
  nombre_curso: string;
  creditos: number;
  codigo_seccion: string;
  turno: string;
  codigo_aula: string;
  estado_curso: string;
  origen: string;
  nota_final?: number | string | null;
}

export interface MatriculaConsultaResponse {
  cabecera: MatriculaCabecera | null;
  cursos: MatriculaCursoDetalle[];
}

// =============================================================================
// MÓDULO 6: FINANZAS, TESORERÍA, CONCEPTOS TUPA Y COMPROBANTES
// =============================================================================
export interface ConceptoPagoRow {
  id_concepto: number;
  codigo_tupa: string;
  nombre: string;
  monto: number | string;
  tipo: 'MATRICULA' | 'TRAMITE' | 'PENALIDAD' | 'CONSTANCIA';
  vigente: number;
}

export interface SeguimientoPagoRow {
  id_deuda: number;
  id_estudiante: number;
  id_periodo: number;
  codigo_periodo: string;
  codigo_universitario: string;
  dni: string;
  estudiante: string;
  id_facultad?: number;
  codigo_facultad?: string;
  facultad?: string;
  id_escuela: number;
  codigo_escuela: string;
  escuela: string;
  id_concepto: number;
  codigo_tupa: string;
  concepto: string;
  tipo_concepto: string;
  monto: number | string;
  saldo_pendiente: number | string;
  estado: string;
  fecha_vencimiento: string;
  estado_visual: 'PAGADO' | 'PENDIENTE' | 'VENCIDO' | 'FRACCIONADO' | 'ANULADO';
  id_pago?: number | null;
  monto_pagado?: number | string | null;
  metodo_pago?: string | null;
  nro_operacion?: string | null;
  fecha_pago?: string | null;
  id_comprobante?: number | null;
  numero_comprobante?: string | null;
  hash_qr?: string | null;
}

export interface ResumenFinancieroResponse {
  kpis: {
    total_deudas: number;
    total_estudiantes: number;
    estudiantes_con_deuda?: number;
    pagos_completados: number;
    pagos_pendientes: number;
    pagos_vencidos: number;
    monto_total_emitido: number;
    monto_pendiente: number;
    monto_recaudado: number;
  };
  por_metodo: {
    metodo_pago: string;
    transacciones: number;
    total_recaudado: number;
  }[];
}

export interface DeudaEstudianteRow {
  id_deuda: number;
  id_estudiante: number;
  id_periodo: number;
  codigo_periodo: string;
  codigo_tupa: string;
  concepto: string;
  tipo: string;
  monto: number | string;
  saldo_pendiente: number | string;
  estado: string;
  fecha_vencimiento: string;
}

export interface ComprobanteRow {
  id_comprobante: number;
  id_pago: number;
  serie: string;
  correlativo_formateado: string;
  numero_comprobante: string;
  tipo_comprobante: string;
  monto_total: number | string;
  hash_qr?: string | null;
  fecha_emision: string;
  metodo_pago: string;
  nro_operacion: string;
  id_deuda: number;
  codigo_tupa: string;
  concepto: string;
}

// =============================================================================
// MÓDULO 8: RECTIFICACIONES (COLA 3)
// =============================================================================
export interface RectificacionPendienteRow {
  id_rectificacion: number;
  nro_acta: string;
  fecha_inicio: string;
  id_matricula: number;
  id_periodo: number;
  codigo_periodo: string;
  id_estudiante: number;
  codigo_universitario: string;
  estudiante: string;
  tipo_movimiento: 'AGREGAR' | 'RETIRAR' | 'CAMBIO_SECCION';
  seccion_origen?: number | null;
  seccion_destino?: number | null;
  orden_cola: number;
}

// =============================================================================
// MÓDULO 7: REPORTES, ACTAS SHA-256, DEMANDA Y RENDIMIENTO
// =============================================================================
export interface NominaEstudianteRow {
  id_detalle: number;
  nro_constancia: string;
  codigo_universitario: string;
  dni: string;
  estudiante: string;
  escuela: string;
  estado: string;
  origen: string;
  condicion_asistencia?: string;
  nota_teoria?: number | string | null;
  nota_practica?: number | string | null;
  nota_final?: number | string | null;
  condicion_rendimiento: 'APROBADO' | 'DESAPROBADO' | 'EN_CURSO';
  hash_acta_sha256?: string | null;
  estado_financiero?: string;
}

export interface ActaEvaluacionResponse {
  idSeccion: number;
  titulo: string;
  hashCriptograficoSha256: string;
  fechaEmision: string;
  registros: NominaEstudianteRow[];
}

export interface RendimientoCursoRow {
  codigo_curso: string;
  curso: string;
  codigo_seccion: string;
  docente: string;
  total_inscritos: number;
  aprobados: number;
  desaprobados: number;
  en_curso: number;
  promedio_curso?: number | string | null;
}

export interface MorosoPeriodoRow {
  id_estudiante: number;
  codigo_universitario: string;
  dni: string;
  estudiante: string;
  escuela: string;
  codigo_periodo: string;
  monto_deuda_periodo: number | string;
  monto_pagado_periodo: number | string;
  saldo_pendiente_periodo: number | string;
  tiene_deuda_vencida: number;
  estado_financiero: string;
}

