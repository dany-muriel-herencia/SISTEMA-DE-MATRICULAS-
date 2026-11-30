export interface ApiResponse<T = unknown> {
  ok: boolean;
  message?: string;
  codigo?: string;
  data?: T;
}

export interface AuthUser {
  id_usuario: number;
  codigo_usuario: string;
  email_institucional: string;
  nombres: string;
  apellidos: string;
  dni: string;
  id_rol: number;
  nombre_rol: string;
  estado: string;
  intentos_fallidos?: number;
  ultimo_acceso?: string | null;
  id_estudiante?: number | null;
  codigo_universitario?: string | null;
}

export interface LoginPayload {
  token: string;
  usuario: AuthUser;
}

export interface PeriodoAcademico {
  id_periodo: number;
  codigo_periodo: string;
  anio: number;
  semestre: number;
  fecha_inicio: string;
  fecha_fin: string;
  inicio_matricula: string;
  fin_matricula: string;
  inicio_rectificacion: string;
  fin_rectificacion: string;
  estado: 'PROGRAMADO' | 'ACTIVO' | 'CERRADO';
}
