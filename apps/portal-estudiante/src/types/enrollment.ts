export interface OfertaCabecera {
  id_estudiante: number;
  codigo_universitario: string;
  estudiante: string;
  id_facultad?: number;
  facultad?: string;
  escuela?: string;
  id_plan: number;
  codigo_plan?: string;
  nombre_plan?: string;
  ciclo_actual: number;
  ciclo_objetivo?: number;
  ciclo_max_adelanto?: number;
  estado_academico: string;
  promedio_semestre_anterior?: number | string | null;
  promedio_ponderado?: number | string | null;
  creditos_aprobados?: number;
  codigo_periodo?: string;
  anio?: number;
  semestre?: number;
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

export interface BloqueHorarioRow {
  id_horario: number;
  id_seccion: number;
  id_periodo: number;
  id_curso: number;
  codigo_curso: string;
  curso: string;
  creditos: number;
  ciclo: number;
  codigo_seccion: string;
  turno: string;
  codigo_aula: string;
  aula: string;
  docente: string;
  dia_semana: 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES' | 'SABADO';
  hora_inicio: string;
  hora_fin: string;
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

export interface ListaEsperaRow {
  id_espera: number;
  id_seccion: number;
  codigo_curso: string;
  curso: string;
  codigo_seccion: string;
  id_matricula: number;
  posicion: number;
  estado: string;
  fecha_registro: string;
}

export interface ColaConfig {
  modo: 'AUTOMATICO' | 'MANUAL';
  minutosTurno: number;
  maxSimultaneos: number;
}

export interface PosicionCola {
  id_cola?: number;
  id_estudiante?: number;
  id_periodo?: number;
  posicion: number;
  priorizado: number;
  estado_cola: string;
  hora_ingreso?: string | null;
  hora_turno?: string | null;
  estudiantes_adelante?: number | null;
  total_en_espera?: number | null;
  segundos_en_turno?: number | null;
  segundos_restantes?: number | null;
  modo_cola?: 'AUTOMATICO' | 'MANUAL';
  minutos_turno?: number;
  max_simultaneos?: number;
  minutos_espera?: number;
}

export interface ConstanciaQrResponse {
  constancia: {
    id_matricula: number;
    nro_constancia: string;
    estado: string;
    total_creditos: number;
    creditos_adicionales: number;
    tipo_matricula: string;
    fecha_matricula: string;
    codigo_periodo: string;
    codigo_universitario: string;
    estudiante: string;
    escuela: string;
  };
  cursos: {
    codigo_curso: string;
    curso: string;
    creditos: number;
    codigo_seccion: string;
    turno: string;
    estado: string;
    origen: string;
  }[];
  hashVerificacionSha256: string;
  qrPayload: string;
}
