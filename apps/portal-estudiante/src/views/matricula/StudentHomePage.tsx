import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  FileCheck2,
  Hourglass,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  BloqueHorarioRow,
  ColaConfig,
  ComprobanteRow,
  ConstanciaQrResponse,
  DeudaEstudianteRow,
  ListaEsperaRow,
  MatriculaConsultaResponse,
  OfertaCursoRow,
  OfertaEstudianteResponse,
  PosicionCola,
} from '../../types/enrollment';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { QrVisual } from '../../components/ui/QrVisual';
import { EscudoUNJBG } from '../../components/ui/EscudoUNJBG';

interface PeriodoActivo {
  id_periodo: number;
  codigo_periodo: string;
  anio?: number;
  semestre?: number;
  fecha_inicio?: string;
  fecha_fin?: string;
  inicio_matricula?: string;
  fin_matricula?: string;
  inicio_rectificacion?: string;
  fin_rectificacion?: string;
  estado: string;
}

interface GroupedCourse {
  id_curso: number;
  codigo_curso: string;
  curso: string;
  creditos: number;
  ciclo: number;
  tipo: 'OBLIGATORIO' | 'ELECTIVO';
  veces_desaprobado: number;
  secciones: OfertaCursoRow[];
}

const DIAS_SEMANA: BloqueHorarioRow['dia_semana'][] = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
];

const DIA_LABEL: Record<string, string> = {
  LUNES: 'Lunes',
  MARTES: 'Martes',
  MIERCOLES: 'Miércoles',
  JUEVES: 'Jueves',
  VIERNES: 'Viernes',
  SABADO: 'Sábado',
};

const TURNO_LABEL: Record<string, string> = {
  MANANA: 'MAÑANA',
  TARDE: 'TARDE',
  NOCHE: 'NOCHE',
};

const START_HOUR = 7;
const END_HOUR = 22;
const HOUR_HEIGHT = 44;
const HOURS_LIST = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

const BLOCK_STYLES = [
  'bg-[#0A2540] border-l-[#D4AF37] text-white',
  'bg-[#133B66] border-l-amber-300 text-white',
  'bg-[#0F4C81] border-l-[#D4AF37] text-white',
  'bg-[#1B365D] border-l-emerald-300 text-white',
  'bg-[#162D4C] border-l-amber-400 text-white',
];

function hhmm(t: string): string {
  return (t || '').slice(0, 5);
}

function toMinutes(t: string): number {
  const parts = (t || '00:00').split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

function formatHourLabel(hour: number): string {
  if (hour === 12) return '12pm';
  if (hour > 12) return `${hour - 12}pm`;
  return `${hour}am`;
}

function formatCurrency(val: number | string | null | undefined): string {
  const n = Number(val ?? 0);
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMMSS(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudentHomePage: React.FC = () => {
  const { user } = useAuthStore();
  const { showToast } = useToastStore();

  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);

  // Pestaña activa del portal y barra lateral retraíble
  const [activeTab, setActiveTab] = useState<'matricula' | 'pagos'>('matricula');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedCourseIds, setExpandedCourseIds] = useState<number[]>([]);

  // Datos principales del estudiante
  const [periodo, setPeriodo] = useState<PeriodoActivo | null>(null);
  const [ofertaData, setOfertaData] = useState<OfertaEstudianteResponse | null>(null);
  const [matriculaData, setMatriculaData] = useState<MatriculaConsultaResponse | null>(null);
  const [bloquesPeriodo, setBloquesPeriodo] = useState<BloqueHorarioRow[]>([]);
  const [deudas, setDeudas] = useState<DeudaEstudianteRow[]>([]);
  const [comprobantes, setComprobantes] = useState<ComprobanteRow[]>([]);
  const [listaEspera, setListaEspera] = useState<ListaEsperaRow[]>([]);
  const [colaPos, setColaPos] = useState<PosicionCola | null>(null);
  const [colaConfig, setColaConfig] = useState<ColaConfig>({
    modo: 'AUTOMATICO',
    minutosTurno: 2,
    maxSimultaneos: 1,
  });
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);

  // Borrador local cuando aún no se confirma la matrícula en el periodo
  const [draftSectionIds, setDraftSectionIds] = useState<number[]>([]);

  // Modal Constancia Oficial QR
  const [constanciaOpen, setConstanciaOpen] = useState(false);
  const [constanciaData, setConstanciaData] = useState<ConstanciaQrResponse | null>(null);
  const [loadingConstancia, setLoadingConstancia] = useState(false);

  const idEstudiante = user?.id_estudiante ?? 0;

  const loadAll = useCallback(async () => {
    if (!idEstudiante) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const perRes = await api.get<ApiResponse<PeriodoActivo>>('/academic/periodos/activo');
      const per = perRes.data.data ?? null;
      setPeriodo(per);

      if (!per?.id_periodo) {
        setLoading(false);
        return;
      }

      const [ofRes, matRes, blqRes, deuRes, compRes, cfgRes] = await Promise.all([
        api.get<ApiResponse<OfertaEstudianteResponse>>(
          `/enrollment/oferta/${idEstudiante}/${per.id_periodo}`
        ),
        api.get<ApiResponse<MatriculaConsultaResponse>>(
          `/enrollment/consultar/${idEstudiante}/${per.id_periodo}`
        ),
        api.get<ApiResponse<BloqueHorarioRow[]>>(`/schedules/bloques/${per.id_periodo}`),
        api.get<ApiResponse<DeudaEstudianteRow[]>>(`/finance/deudas/${idEstudiante}`),
        api.get<ApiResponse<ComprobanteRow[]>>(`/finance/comprobantes/${idEstudiante}`),
        api.get<ApiResponse<ColaConfig>>('/enrollment/cola/config').catch(() => null),
      ]);

      setOfertaData(ofRes.data.data ?? null);
      const mat = matRes.data.data ?? null;
      setMatriculaData(mat);
      setBloquesPeriodo(blqRes.data.data ?? []);
      setDeudas(deuRes.data.data ?? []);
      setComprobantes(compRes.data.data ?? []);
      if (cfgRes?.data?.ok && cfgRes.data.data) {
        setColaConfig(cfgRes.data.data);
      }

      const idMatricula = mat?.cabecera?.id_matricula ?? ofRes.data.data?.estudiante?.id_matricula;
      if (idMatricula) {
        const espRes = await api.get<ApiResponse<ListaEsperaRow[]>>(`/enrollment/espera/${idMatricula}`);
        setListaEspera(espRes.data.data ?? []);
        setColaPos(null);
        setCountdownSeconds(null);
        setDraftSectionIds([]);
      } else {
        setListaEspera([]);
        const posRes = await api.get<ApiResponse<PosicionCola | null>>(
          `/enrollment/cola/posicion/${idEstudiante}/${per.id_periodo}`
        );
        const posData = posRes.data.data ?? null;
        setColaPos(posData);
        if (
          posData?.estado_cola === 'EN_TURNO' &&
          posData.modo_cola === 'AUTOMATICO' &&
          typeof posData.segundos_restantes === 'number'
        ) {
          setCountdownSeconds(posData.segundos_restantes);
        } else {
          setCountdownSeconds(null);
        }
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar tu información académica.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [idEstudiante, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Sondeo en vivo mientras espera turno en Sala de Espera (cada 3s)
  useEffect(() => {
    if (!idEstudiante || !periodo?.id_periodo || matriculaData?.cabecera?.id_matricula) return;
    if (colaPos?.estado_cola !== 'EN_ESPERA') return;

    const timer = window.setInterval(async () => {
      try {
        const { data } = await api.get<ApiResponse<PosicionCola | null>>(
          `/enrollment/cola/posicion/${idEstudiante}/${periodo.id_periodo}`
        );
        const next = data.data ?? null;
        setColaPos(next);
        if (next?.estado_cola === 'EN_TURNO') {
          const minTurno = next.minutos_turno ?? colaConfig.minutosTurno;
          if (next.modo_cola === 'AUTOMATICO' && typeof next.segundos_restantes === 'number') {
            setCountdownSeconds(next.segundos_restantes);
          }
          showToast(
            next.modo_cola === 'AUTOMATICO'
              ? `¡Es tu turno! Tienes ${minTurno} minuto(s) para seleccionar tus cursos y confirmar tu matrícula.`
              : '¡El administrador te dio pase! Ya puedes seleccionar tus cursos y confirmar tu matrícula.',
            'success'
          );
          await loadAll();
        }
      } catch {
        // Silencioso en sondeo en segundo plano
      }
    }, 3000);

    return () => window.clearInterval(timer);
  }, [
    idEstudiante,
    periodo?.id_periodo,
    matriculaData?.cabecera?.id_matricula,
    colaPos?.estado_cola,
    colaConfig.minutosTurno,
    showToast,
    loadAll,
  ]);

  // Contador regresivo local (1s) mientras el turno automático está activo
  useEffect(() => {
    if (matriculaData?.cabecera?.id_matricula || colaPos?.estado_cola !== 'EN_TURNO') return;
    const modo = colaPos.modo_cola ?? colaConfig.modo;
    if (modo !== 'AUTOMATICO') return;

    const timer = window.setInterval(() => {
      setCountdownSeconds((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [matriculaData?.cabecera?.id_matricula, colaPos?.estado_cola, colaPos?.modo_cola, colaConfig.modo]);

  // Al llegar el contador a 00:00, expirar en servidor y ceder paso al siguiente
  useEffect(() => {
    if (!idEstudiante || !periodo?.id_periodo || matriculaData?.cabecera?.id_matricula) return;
    if (colaPos?.estado_cola !== 'EN_TURNO' || countdownSeconds !== 0) return;

    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get<ApiResponse<PosicionCola | null>>(
          `/enrollment/cola/posicion/${idEstudiante}/${periodo.id_periodo}`
        );
        if (cancelled) return;
        const next = data.data ?? null;
        setColaPos(next);
        if (!next || next.estado_cola === 'ABANDONADO') {
          setCountdownSeconds(null);
          setDraftSectionIds([]);
          showToast(
            'Tu tiempo de matrícula finalizó. El siguiente estudiante en la cola fue habilitado; puedes volver a ingresar a la cola.',
            'warning'
          );
        } else if (next.estado_cola === 'EN_TURNO' && typeof next.segundos_restantes === 'number') {
          setCountdownSeconds(next.segundos_restantes);
        }
      } catch {
        // Silencioso ante error transitorio
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [countdownSeconds, idEstudiante, periodo?.id_periodo, matriculaData?.cabecera?.id_matricula, colaPos?.estado_cola, showToast]);

  // Resincronización periódica (10s) mientras está EN_TURNO para reflejar cambios del servidor
  useEffect(() => {
    if (!idEstudiante || !periodo?.id_periodo || matriculaData?.cabecera?.id_matricula) return;
    if (colaPos?.estado_cola !== 'EN_TURNO') return;

    const timer = window.setInterval(async () => {
      try {
        const { data } = await api.get<ApiResponse<PosicionCola | null>>(
          `/enrollment/cola/posicion/${idEstudiante}/${periodo.id_periodo}`
        );
        const next = data.data ?? null;
        setColaPos(next);
        if (!next || next.estado_cola === 'ABANDONADO') {
          setCountdownSeconds(null);
          setDraftSectionIds([]);
          showToast(
            'Tu turno en cola concluyó o expiró. Puedes volver a ingresar a la cola.',
            'warning'
          );
        } else if (next.estado_cola === 'EN_TURNO') {
          setCountdownSeconds(
            next.modo_cola === 'AUTOMATICO' && typeof next.segundos_restantes === 'number'
              ? next.segundos_restantes
              : null
          );
        }
      } catch {
        // Silencioso en resincronización
      }
    }, 10000);

    return () => window.clearInterval(timer);
  }, [idEstudiante, periodo?.id_periodo, matriculaData?.cabecera?.id_matricula, colaPos?.estado_cola, showToast]);

  const cabecera = matriculaData?.cabecera ?? null;
  const studentInfo = ofertaData?.estudiante ?? null;
  const idMatricula = cabecera?.id_matricula ?? studentInfo?.id_matricula ?? null;
  const isConfirmed = cabecera?.estado_matricula === 'CONFIRMADA';
  const creditosPermitidos = Number(studentInfo?.creditos_permitidos ?? 22);
  const creditosBaseCiclo = Number(studentInfo?.creditos_base_ciclo ?? creditosPermitidos);
  const creditosBonoMerito = Number(studentInfo?.creditos_bono_merito ?? 0);
  const promedioAnteriorNum =
    studentInfo?.promedio_semestre_anterior !== null &&
    studentInfo?.promedio_semestre_anterior !== undefined &&
    studentInfo?.promedio_semestre_anterior !== ''
      ? Number(studentInfo.promedio_semestre_anterior)
      : null;
  const cicloObjetivo = Number(studentInfo?.ciclo_objetivo ?? studentInfo?.ciclo_actual ?? 1);

  // Mapa rápido id_seccion -> OfertaCursoRow
  const ofertaBySeccion = useMemo(() => {
    const map = new Map<number, OfertaCursoRow>();
    (ofertaData?.oferta ?? []).forEach((o) => map.set(o.id_seccion, o));
    return map;
  }, [ofertaData]);

  // Cursos activos (matrícula existente o borrador local)
  const enrolledCourses = useMemo(
    () => (matriculaData?.cursos ?? []).filter((c) => c.estado_curso !== 'RETIRADO'),
    [matriculaData]
  );

  const draftCourses = useMemo(
    () => (ofertaData?.oferta ?? []).filter((o) => draftSectionIds.includes(o.id_seccion)),
    [ofertaData, draftSectionIds]
  );

  const activeSectionIds = useMemo(() => {
    if (idMatricula) {
      return new Set(enrolledCourses.map((c) => c.id_seccion));
    }
    return new Set(draftSectionIds);
  }, [idMatricula, enrolledCourses, draftSectionIds]);

  const currentCredits = useMemo(() => {
    if (idMatricula) {
      return enrolledCourses.reduce((acc, c) => acc + Number(c.creditos), 0);
    }
    return draftCourses.reduce((acc, o) => acc + Number(o.creditos), 0);
  }, [idMatricula, enrolledCourses, draftCourses]);

  // Agrupación de cursos disponibles (excluye aprobados y no habilitados por prerrequisitos)
  const groupedCourses = useMemo<GroupedCourse[]>(() => {
    const map = new Map<number, GroupedCourse>();
    (ofertaData?.oferta ?? []).forEach((o) => {
      if (Number(o.ya_aprobado ?? 0) === 1) return;
      if (Number(o.cumple_prerrequisitos) !== 1) return;

      let group = map.get(o.id_curso);
      if (!group) {
        group = {
          id_curso: o.id_curso,
          codigo_curso: o.codigo_curso,
          curso: o.curso,
          creditos: Number(o.creditos),
          ciclo: Number(o.ciclo),
          tipo: o.tipo,
          veces_desaprobado: Number(o.veces_desaprobado ?? 0),
          secciones: [],
        };
        map.set(o.id_curso, group);
      }
      group.secciones.push(o);
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.ciclo !== b.ciclo) return a.ciclo - b.ciclo;
      return a.codigo_curso.localeCompare(b.codigo_curso);
    });
  }, [ofertaData]);

  const courseGroups = useMemo(() => {
    const jaladosOPendientes = groupedCourses.filter(
      (c) => c.veces_desaprobado > 0 || c.ciclo < cicloObjetivo
    );
    const cicloActualCursos = groupedCourses.filter(
      (c) => c.ciclo === cicloObjetivo && c.veces_desaprobado === 0
    );
    const adelantoCursos = groupedCourses.filter(
      (c) => c.ciclo > cicloObjetivo && c.veces_desaprobado === 0
    );

    return [
      {
        key: 'arrastre',
        title: 'Jalados / Pendientes',
        badgeText: `${jaladosOPendientes.length}`,
        headerClass: 'bg-rose-950/60 text-rose-200 border-rose-400/20',
        courses: jaladosOPendientes,
      },
      {
        key: 'actual',
        title: `Tu Ciclo (Ciclo ${cicloObjetivo})`,
        badgeText: `${cicloActualCursos.length}`,
        headerClass: 'bg-[#071B30] text-[#D4AF37] border-[#D4AF37]/30',
        courses: cicloActualCursos,
      },
      {
        key: 'adelanto',
        title: `Adelanto (Ciclo ${Math.min(cicloObjetivo + 2, 10)})`,
        badgeText: `${adelantoCursos.length}`,
        headerClass: 'bg-amber-950/50 text-amber-200 border-amber-400/25',
        courses: adelantoCursos,
      },
    ].filter((g) => g.courses.length > 0);
  }, [groupedCourses, cicloObjetivo]);

  // Bloques horarios activos para la grilla semanal
  const activeScheduleBlocks = useMemo(
    () => bloquesPeriodo.filter((b) => activeSectionIds.has(b.id_seccion)),
    [bloquesPeriodo, activeSectionIds]
  );

  // Mapa de estilo de color consistente por curso en el calendario
  const courseColorMap = useMemo(() => {
    const map = new Map<number, string>();
    let idx = 0;
    activeScheduleBlocks.forEach((b) => {
      if (!map.has(b.id_curso)) {
        map.set(b.id_curso, BLOCK_STYLES[idx % BLOCK_STYLES.length]);
        idx++;
      }
    });
    return map;
  }, [activeScheduleBlocks]);

  // Detector de cruce horario (ignora otra sección del mismo curso que sería reemplazada)
  const detectScheduleConflict = useCallback(
    (candidateSectionId: number, excludeCourseId?: number): string | null => {
      const candBlocks = bloquesPeriodo.filter((b) => b.id_seccion === candidateSectionId);
      for (const cb of candBlocks) {
        const cStart = toMinutes(cb.hora_inicio);
        const cEnd = toMinutes(cb.hora_fin);
        for (const ab of activeScheduleBlocks) {
          if (ab.id_seccion === candidateSectionId) continue;
          if (excludeCourseId && ab.id_curso === excludeCourseId) continue;
          if (ab.dia_semana !== cb.dia_semana) continue;
          const aStart = toMinutes(ab.hora_inicio);
          const aEnd = toMinutes(ab.hora_fin);
          if (cStart < aEnd && cEnd > aStart) {
            return `${ab.codigo_curso} (${DIA_LABEL[ab.dia_semana]} ${hhmm(ab.hora_inicio)}-${hhmm(ab.hora_fin)})`;
          }
        }
      }
      return null;
    },
    [bloquesPeriodo, activeScheduleBlocks]
  );

  // Totales financieros (solo lectura)
  const finanzasResumen = useMemo(() => {
    const pendiente = deudas.reduce((acc, d) => acc + Number(d.saldo_pendiente), 0);
    const pagado = comprobantes.reduce((acc, c) => acc + Number(c.monto_total), 0);
    return { pendiente, pagado };
  }, [deudas, comprobantes]);

  const matriculaWindowState = useMemo<'OPEN' | 'UPCOMING' | 'CLOSED'>(() => {
    if (!periodo || periodo.estado !== 'ACTIVO') return 'CLOSED';
    const now = Date.now();
    const ini = periodo.inicio_matricula
      ? new Date(periodo.inicio_matricula.replace(' ', 'T')).getTime()
      : NaN;
    const fin = periodo.fin_matricula
      ? new Date(periodo.fin_matricula.replace(' ', 'T')).getTime()
      : NaN;
    if (!Number.isNaN(ini) && now < ini) return 'UPCOMING';
    if (!Number.isNaN(fin) && now > fin) return 'CLOSED';
    return 'OPEN';
  }, [periodo]);

  const toggleCourseAccordion = (idCurso: number) => {
    setExpandedCourseIds((prev) =>
      prev.includes(idCurso) ? prev.filter((id) => id !== idCurso) : [...prev, idCurso]
    );
  };

  // Seleccionar un turno / sección para un curso
  const handleSelectSection = async (sec: OfertaCursoRow) => {
    if (isConfirmed) {
      showToast('Tu matrícula ya fue confirmada.', 'info');
      return;
    }
    if (activeSectionIds.has(sec.id_seccion)) {
      return;
    }
    if (Number(sec.vacantes_libres) <= 0) {
      showToast('Esta sección no cuenta con vacantes libres.', 'warning');
      return;
    }

    const cruce = detectScheduleConflict(sec.id_seccion, sec.id_curso);
    if (cruce) {
      showToast(`Existe cruce horario con ${cruce}.`, 'warning');
      return;
    }

    // Buscar si ya había otra sección seleccionada del mismo curso para reemplazarla
    const existingSameCourseSec = idMatricula
      ? enrolledCourses.find((c) => {
          const of = ofertaBySeccion.get(c.id_seccion);
          return of ? of.id_curso === sec.id_curso : c.codigo_curso === sec.codigo_curso;
        })?.id_seccion
      : draftCourses.find((d) => d.id_curso === sec.id_curso)?.id_seccion;

    if (!existingSameCourseSec && currentCredits + Number(sec.creditos) > creditosPermitidos) {
      showToast(`Excedes el límite máximo de ${creditosPermitidos} créditos.`, 'warning');
      return;
    }

    if (!idMatricula) {
      setDraftSectionIds((prev) => [
        ...prev.filter((id) => id !== existingSameCourseSec),
        sec.id_seccion,
      ]);
      showToast(
        `${sec.codigo_curso} (${TURNO_LABEL[sec.turno] ?? sec.turno} · Sec. ${sec.codigo_seccion}) agregado al horario.`,
        'success'
      );
      return;
    }

    setActionBusy(true);
    try {
      if (existingSameCourseSec) {
        await api.post('/enrollment/curso/retirar', {
          idMatricula,
          idSeccion: existingSameCourseSec,
          motivo: 'Cambio de turno antes de confirmación',
        });
      }
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/curso/inscribir', {
        idMatricula,
        idSeccion: sec.id_seccion,
      });
      showToast(data.message || `${sec.codigo_curso} actualizado correctamente.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo seleccionar la sección.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Eliminar curso del kárdex inferior
  const handleRemoveCourse = async (idSeccion: number) => {
    if (!idMatricula) {
      setDraftSectionIds((prev) => prev.filter((id) => id !== idSeccion));
      return;
    }
    if (isConfirmed) return;
    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/curso/retirar', {
        idMatricula,
        idSeccion,
        motivo: 'Eliminado por el estudiante antes de confirmar matrícula',
      });
      showToast(data.message || 'Curso retirado del horario.', 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo retirar el curso.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Lista de Espera Cola 2 (cuando matrícula está PENDIENTE y sección sin vacantes)
  const handleInscribirEspera = async (o: OfertaCursoRow) => {
    if (!idMatricula) {
      showToast('Para usar lista de espera, primero confirma o inicia una matrícula pendiente.', 'info');
      return;
    }
    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/espera/inscribir', {
        idMatricula,
        idSeccion: o.id_seccion,
      });
      showToast(data.message || `Ingresaste a Cola 2 (Lista de Espera) para ${o.codigo_curso}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo inscribir en Lista de Espera.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelarEspera = async (idSeccion: number) => {
    if (!idMatricula) return;
    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/espera/cancelar', {
        idMatricula,
        idSeccion,
      });
      showToast(data.message || 'Solicitud en lista de espera cancelada.', 'info');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cancelar la lista de espera.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Cola 1: Ingresar o abandonar turno de matrícula
  const handleIngresarCola1 = async () => {
    if (!periodo?.id_periodo || !idEstudiante) return;
    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/cola/ingresar', {
        idEstudiante,
        idPeriodo: periodo.id_periodo,
      });
      showToast(data.message || 'Ingresaste a la cola de matrícula.', 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo ingresar a la cola.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAbandonarCola1 = async () => {
    if (!periodo?.id_periodo || !idEstudiante) return;
    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/cola/abandonar', {
        idEstudiante,
        idPeriodo: periodo.id_periodo,
      });
      setCountdownSeconds(null);
      setDraftSectionIds([]);
      showToast(data.message || 'Saliste de la cola de matrícula.', 'info');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo abandonar la cola.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Cargar y abrir Constancia Oficial QR
  const openConstanciaModal = async (targetIdMatricula: number) => {
    setConstanciaOpen(true);
    setLoadingConstancia(true);
    try {
      const { data } = await api.get<ApiResponse<ConstanciaQrResponse>>(
        `/reporting/constancia/${targetIdMatricula}`
      );
      setConstanciaData(data.data ?? null);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo generar la ficha de matrícula QR.'), 'error');
      setConstanciaOpen(false);
    } finally {
      setLoadingConstancia(false);
    }
  };

  // CTA Principal: Confirmar Matrícula (transacción atómica directa FOR UPDATE + UPDATE) o Imprimir
  const handleConfirmOrPrint = async () => {
    if (!periodo?.id_periodo || !idEstudiante) return;

    if (isConfirmed && idMatricula) {
      await openConstanciaModal(idMatricula);
      return;
    }

    if (!idMatricula) {
      if (draftSectionIds.length === 0) {
        showToast('Selecciona al menos un curso en la barra izquierda para confirmar tu matrícula.', 'warning');
        return;
      }
      setActionBusy(true);
      try {
        const { data } = await api.post<ApiResponse<{ idMatricula?: number; id_matricula?: number }>>(
          '/enrollment/registrar-completa',
          {
            idEstudiante,
            idPeriodo: periodo.id_periodo,
            secciones: draftSectionIds,
          }
        );
        const createdId = Number(data.data?.idMatricula ?? data.data?.id_matricula ?? 0);
        showToast(data.message || 'Matrícula confirmada exitosamente.', 'success');
        setDraftSectionIds([]);
        await loadAll();
        if (createdId > 0) {
          await openConstanciaModal(createdId);
        }
      } catch (err) {
        showToast(extractApiError(err, 'No se pudo confirmar tu matrícula.'), 'error');
      } finally {
        setActionBusy(false);
      }
      return;
    }

    if (enrolledCourses.length === 0) {
      showToast('Inscribe al menos un curso antes de confirmar tu matrícula.', 'warning');
      return;
    }

    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/confirmar', {
        idMatricula,
      });
      showToast(data.message || 'Matrícula confirmada oficialmente.', 'success');
      await loadAll();
      await openConstanciaModal(idMatricula);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo confirmar la matrícula.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  if (!idEstudiante) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg p-8 bg-white rounded-2xl border border-amber-200 text-center space-y-3 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-extrabold text-slate-900">Cuenta sin ficha de estudiante</h2>
          <p className="text-sm text-slate-600">
            Inicia sesión con un código universitario registrado para acceder a tu matrícula.
          </p>
        </div>
      </div>
    );
  }

  if (loading && !ofertaData && !periodo) {
    return (
      <div className="flex-1 py-24 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-[#0A2540]" />
        Cargando tu información académica y oferta del semestre...
      </div>
    );
  }

  if (!loading && !periodo) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-3 shadow-sm">
          <Calendar className="w-10 h-10 text-[#0A2540] mx-auto" />
          <h2 className="text-lg font-extrabold text-slate-900">No hay periodo de matrícula activo</h2>
          <p className="text-sm text-slate-600">
            Actualmente ningún periodo académico se encuentra en estado ACTIVO. Consulta con tu Escuela Profesional o vuelve a intentar en breve.
          </p>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A2540] text-white text-xs font-bold hover:bg-[#133B66]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const estadoLabel = isConfirmed
    ? 'CONFIRMADA'
    : idMatricula
      ? cabecera?.estado_matricula || 'PENDIENTE'
      : 'EN SELECCIÓN';

  const canAccessEnrollmentStation = Boolean(idMatricula) || colaPos?.estado_cola === 'EN_TURNO';
  const activeModoCola = colaPos?.modo_cola ?? colaConfig.modo;
  const activeMinutosTurno = colaPos?.minutos_turno ?? colaConfig.minutosTurno;
  const totalSegundosTurno = activeMinutosTurno * 60;
  const progressPct =
    countdownSeconds !== null && totalSegundosTurno > 0
      ? Math.max(0, Math.min(100, Math.round((countdownSeconds / totalSegundosTurno) * 100)))
      : 100;

  return (
    <div className="flex-1 flex min-w-0 w-full">
      {/* BARRA LATERAL IZQUIERDA RETRAÍBLE DE CURSOS DISPONIBLES (SOLO CON TURNO O MATRÍCULA) */}
      {canAccessEnrollmentStation && (
      <aside
        className={`bg-[#0A2540] text-white border-r border-[#D4AF37]/30 shrink-0 transition-all duration-200 flex flex-col no-print ${
          sidebarOpen ? 'w-72 sm:w-80' : 'w-14'
        }`}
      >
        <div
          className={`flex items-center border-b border-white/10 h-12 px-3 ${
            sidebarOpen ? 'justify-between' : 'justify-center'
          }`}
        >
          {sidebarOpen && (
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-wide truncate">
                {isConfirmed ? 'Matrícula Finalizada' : `Cursos Disponibles (${groupedCourses.length})`}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? 'Retraer barra de cursos' : 'Expandir barra de cursos'}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#D4AF37] transition-colors shrink-0"
          >
            {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>

        {!sidebarOpen ? (
          <div className="flex-1 flex flex-col items-center py-4 gap-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="text-[10px] font-bold uppercase tracking-widest text-amber-200/80 hover:text-white [writing-mode:vertical-rl] rotate-180"
            >
              {isConfirmed ? 'Matrícula Finalizada' : 'Seleccionar Cursos'}
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-3.5 py-2.5 bg-white/5 border-b border-white/10 flex items-center justify-between text-[11px]">
              <span className="text-blue-100/80 font-medium">Créditos seleccionados</span>
              <span className="font-mono font-extrabold text-[#D4AF37]">
                {currentCredits} / {creditosPermitidos} cr.
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/10">
              {isConfirmed ? (
                <div className="p-4 text-xs text-blue-100/90 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Matrícula confirmada
                  </div>
                  <p className="text-[11px] text-blue-100/75 leading-relaxed">
                    Tus cursos quedaron registrados oficialmente en el periodo {studentInfo?.codigo_periodo ?? periodo?.codigo_periodo}. Puedes revisar tu horario e imprimir tu ficha.
                  </p>
                </div>
              ) : courseGroups.length === 0 ? (
                <div className="p-5 text-center text-xs text-blue-100/70">
                  No hay asignaturas disponibles para matrícula en este semestre.
                </div>
              ) : (
                courseGroups.map((group) => (
                  <div key={group.key}>
                    <div
                      className={`px-3.5 py-2 border-y flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider sticky top-0 z-10 backdrop-blur-xs ${group.headerClass}`}
                    >
                      <span>{group.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px]">
                        {group.badgeText}
                      </span>
                    </div>
                    <div className="divide-y divide-white/10">
                      {group.courses.map((course) => {
                        const isExpanded = expandedCourseIds.includes(course.id_curso);
                        const selectedSec = course.secciones.find((s) =>
                          activeSectionIds.has(s.id_seccion)
                        );
                        const isReprobado = course.veces_desaprobado > 0;
                        const isPendienteAnterior = !isReprobado && course.ciclo < cicloObjetivo;
                        const isAdelanto = course.ciclo > cicloObjetivo;

                        return (
                          <div key={course.id_curso} className="select-none">
                            <button
                              type="button"
                              onClick={() => toggleCourseAccordion(course.id_curso)}
                              className={`w-full px-3.5 py-3 text-left flex items-start gap-2.5 transition-colors ${
                                selectedSec
                                  ? 'bg-white/10 border-l-4 border-l-[#D4AF37]'
                                  : 'hover:bg-white/5'
                              }`}
                            >
                              <span className="mt-0.5 text-[#D4AF37] shrink-0">
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="font-mono text-[10px] font-bold text-[#D4AF37]">
                                    {course.codigo_curso} · Ciclo {course.ciclo}
                                  </span>
                                  <span className="text-[10px] font-bold text-blue-100/80">
                                    {course.creditos} cr.
                                  </span>
                                </div>
                                <div className="text-xs font-bold text-white leading-snug mt-0.5">
                                  {course.curso}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  {selectedSec && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                                      <CheckCircle2 className="w-3 h-3" />
                                      {TURNO_LABEL[selectedSec.turno] ?? selectedSec.turno} · Sec.{' '}
                                      {selectedSec.codigo_seccion}
                                    </span>
                                  )}
                                  {isReprobado && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[10px] font-bold">
                                      Jalado · {course.veces_desaprobado + 1}da/3ra vez
                                    </span>
                                  )}
                                  {isPendienteAnterior && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                                      Pendiente · Ciclo {course.ciclo}
                                    </span>
                                  )}
                                  {!isReprobado && isAdelanto && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[10px] font-bold">
                                      Adelanto
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>

                            {/* Opciones de Turno (Mañana / Tarde / Noche) */}
                            {isExpanded && (
                              <div className="bg-[#071B30] px-3.5 py-2 space-y-2 border-t border-white/10">
                                {course.secciones.map((sec) => {
                                  const selected = activeSectionIds.has(sec.id_seccion);
                                  const vacLibres = Number(sec.vacantes_libres);
                                  const hasVacantes = vacLibres > 0;
                                  const cruceMsg = !selected
                                    ? detectScheduleConflict(sec.id_seccion, sec.id_curso)
                                    : null;
                                  const inEspera = listaEspera.some(
                                    (w) => w.id_seccion === sec.id_seccion && w.estado === 'EN_ESPERA'
                                  );

                                  return (
                                    <div
                                      key={sec.id_seccion}
                                      className={`rounded-lg p-2.5 border text-xs transition ${
                                        selected
                                          ? 'border-[#D4AF37] bg-[#0A2540]'
                                          : 'border-white/10 bg-white/[0.04]'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-extrabold text-white">
                                          {TURNO_LABEL[sec.turno] ?? sec.turno} · Sec.{' '}
                                          {sec.codigo_seccion}
                                        </span>
                                        <span
                                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                            hasVacantes
                                              ? 'bg-emerald-500/20 text-emerald-200'
                                              : 'bg-rose-500/20 text-rose-200'
                                          }`}
                                        >
                                          {hasVacantes ? `${vacLibres} vac.` : 'Sin vac.'}
                                        </span>
                                      </div>

                                      <div className="text-[11px] text-blue-100/75 mt-1 truncate">
                                        {sec.docente} · {sec.codigo_aula}
                                      </div>
                                      <div className="text-[10px] font-mono text-amber-200/90 mt-0.5">
                                        {sec.horario_resumen}
                                      </div>

                                      {cruceMsg && (
                                        <div className="text-[10px] text-rose-300 font-semibold mt-1">
                                          Cruce horario con {cruceMsg}
                                        </div>
                                      )}

                                      <div className="mt-2 flex justify-end">
                                        {selected ? (
                                          <span className="text-[11px] font-bold text-[#D4AF37]">
                                            Seleccionado ✓
                                          </span>
                                        ) : !hasVacantes ? (
                                          inEspera ? (
                                            <span className="text-[10px] font-bold text-amber-300">
                                              En lista de espera
                                            </span>
                                          ) : idMatricula ? (
                                            <button
                                              type="button"
                                              disabled={actionBusy}
                                              onClick={() => handleInscribirEspera(sec)}
                                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold hover:bg-amber-400"
                                            >
                                              <Users className="w-3 h-3" />
                                              Lista de Espera
                                            </button>
                                          ) : (
                                            <span className="text-[10px] text-rose-300 font-semibold">
                                              Agotado
                                            </span>
                                          )
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={actionBusy || Boolean(cruceMsg)}
                                            onClick={() => handleSelectSection(sec)}
                                            className="px-3 py-1 rounded bg-[#D4AF37] text-[#0A2540] text-[11px] font-extrabold hover:bg-amber-300 disabled:opacity-40 transition"
                                          >
                                            Elegir {TURNO_LABEL[sec.turno] ?? sec.turno}
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </aside>
      )}

      {/* CONTENIDO PRINCIPAL */}
      <div className="flex-1 min-w-0 p-4 lg:p-6 space-y-5 overflow-x-hidden">
        {/* TARJETA SUPERIOR: INFORMACIÓN DEL ESTUDIANTE */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs sm:text-sm">
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Estudiante:</span>
              <span className="font-extrabold text-[#0A2540] uppercase">
                {studentInfo?.estudiante ?? `${user?.apellidos ?? ''}, ${user?.nombres ?? ''}`}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Escuela Profesional:</span>
              <span className="font-bold text-slate-800 uppercase">
                {studentInfo?.escuela ?? '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Código:</span>
              <span className="font-mono font-extrabold text-[#0A2540]">
                {studentInfo?.codigo_universitario ?? user?.codigo_universitario ?? '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Ciclo referencial:</span>
              <span className="font-bold text-slate-800">{studentInfo?.ciclo_actual ?? '—'}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Periodo:</span>
              <span className="font-mono font-bold text-slate-800 inline-flex flex-wrap items-center gap-2">
                <span>{studentInfo?.codigo_periodo ?? periodo?.codigo_periodo ?? '—'}</span>
                {periodo?.inicio_matricula && periodo?.fin_matricula && (
                  <span className="text-[11px] font-normal text-slate-500">
                    (Matrícula: {periodo.inicio_matricula.slice(0, 16)} →{' '}
                    {periodo.fin_matricula.slice(0, 16)})
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Créditos:</span>
              <span className="font-bold text-slate-800 inline-flex flex-wrap items-center gap-1.5">
                <span>
                  {creditosPermitidos}.00 máx. ({currentCredits} sel.)
                </span>
                {creditosBonoMerito > 0 ? (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    Base {creditosBaseCiclo} + {creditosBonoMerito} mérito
                  </span>
                ) : (
                  <span className="text-xs font-medium text-slate-500">
                    (Tope ciclo {creditosBaseCiclo})
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Prom. anterior:</span>
              <span className="font-semibold text-slate-700">
                {promedioAnteriorNum !== null && !Number.isNaN(promedioAnteriorNum) ? (
                  <>
                    <span className="font-mono font-bold text-[#0A2540]">
                      {promedioAnteriorNum.toFixed(2)}
                    </span>{' '}
                    <span className="text-xs text-slate-500">
                      {promedioAnteriorNum >= 14 ? '(≥ 14.00 · +4 cr.)' : '(< 14.00 · Sin bono)'}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-slate-500">Sin registro (ingresante / convalidado)</span>
                )}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Plan / Malla:</span>
              <span className="font-semibold text-slate-700">
                {studentInfo?.codigo_plan
                  ? `${studentInfo.codigo_plan} — ${studentInfo.nombre_plan ?? ''}`
                  : '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-bold text-slate-500 w-36 shrink-0">Sede / Condición:</span>
              <span className="font-semibold text-slate-700">
                TACNA · {studentInfo?.estado_academico ?? 'REGULAR'}
              </span>
            </div>
          </div>
        </section>

        {/* SUB-ENCABEZADO DE NAVEGACIÓN (3 PESTAÑAS LIMPIAS) */}
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab('matricula')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition ${
                activeTab === 'matricula'
                  ? 'bg-[#0A2540] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Matrícula y Horario
              <Badge color={isConfirmed ? 'emerald' : idMatricula ? 'amber' : 'blue'}>
                {estadoLabel}
              </Badge>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pagos')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition ${
                activeTab === 'pagos'
                  ? 'bg-[#0A2540] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Wallet className="w-4 h-4" />
              Pagos y Deudas
              {finanzasResumen.pendiente > 0 && (
                <Badge color="rose">{formatCurrency(finanzasResumen.pendiente)}</Badge>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'matricula' && canAccessEnrollmentStation && (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0A2540] hover:bg-slate-50"
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
                {sidebarOpen ? 'Ocultar Cursos' : 'Mostrar Cursos'}
              </button>
            )}
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>
        </div>

        {activeTab === 'matricula' && (
          <div className="space-y-5">
            {!isConfirmed && matriculaWindowState !== 'OPEN' && (
              <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-xs text-rose-900 no-print">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">
                    {matriculaWindowState === 'UPCOMING'
                      ? 'La matrícula aún no ha iniciado'
                      : 'La ventana de matrícula regular ha finalizado'}
                  </div>
                  <p className="mt-0.5 text-rose-800">
                    {periodo?.inicio_matricula && periodo?.fin_matricula
                      ? `Ventana programada: ${periodo.inicio_matricula.slice(0, 16)} hasta ${periodo.fin_matricula.slice(0, 16)}.`
                      : 'Consulta el calendario de tu Escuela Profesional.'}
                  </p>
                </div>
              </section>
            )}

            {/* FASE 1: SALA DE ESPERA DE COLA 1 (OCULTA PORTAL DE SELECCIÓN HASTA TENER TURNO) */}
            {!canAccessEnrollmentStation ? (
              <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 no-print">
                <div className="max-w-2xl mx-auto text-center space-y-5">
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <Badge color={activeModoCola === 'AUTOMATICO' ? 'emerald' : 'amber'} dot>
                      {activeModoCola === 'AUTOMATICO'
                        ? `COLA AUTOMÁTICA · Turnos de ${activeMinutosTurno} min`
                        : 'CONTROL MANUAL · Pase por Administración'}
                    </Badge>
                    {colaPos?.estado_cola === 'EN_ESPERA' && Number(colaPos.priorizado) === 1 && (
                      <Badge color="blue">PRIORIDAD POR MÉRITO</Badge>
                    )}
                  </div>

                  {colaPos?.estado_cola === 'EN_ESPERA' ? (
                    <>
                      <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                        <Hourglass className="w-8 h-8 animate-pulse" />
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                          Sala de Espera en Vivo
                        </p>
                        <h2 className="text-2xl sm:text-3xl font-black text-[#0A2540]">
                          Puesto en Cola: #{colaPos.posicion}
                        </h2>
                        <p className="text-sm text-slate-600">
                          {typeof colaPos.estudiantes_adelante === 'number' && colaPos.estudiantes_adelante === 0
                            ? '¡Eres el siguiente en ingresar al portal de matrícula!'
                            : `Hay ${colaPos.estudiantes_adelante ?? 0} estudiante(s) delante de ti${
                                typeof colaPos.total_en_espera === 'number'
                                  ? ` de un total de ${colaPos.total_en_espera} en espera`
                                  : ''
                              }.`}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
                        <div>
                          <div className="text-slate-500 font-semibold">Estado del turno</div>
                          <div className="font-bold text-[#0A2540] mt-0.5">
                            {activeModoCola === 'AUTOMATICO'
                              ? 'Avance automático (actualizando cada 3s)'
                              : 'Esperando pase del administrador'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 font-semibold">
                            {activeModoCola === 'AUTOMATICO'
                              ? 'Tiempo máx. estimado de ingreso'
                              : 'Tiempo de atención'}
                          </div>
                          <div className="font-bold text-[#0A2540] mt-0.5">
                            {activeModoCola === 'AUTOMATICO'
                              ? `Hasta ~${((colaPos.estudiantes_adelante ?? 0) + 1) * activeMinutosTurno} min (${activeMinutosTurno} min por turno)`
                              : 'Habilitación directa en vivo'}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500">
                        Cuando llegue tu turno se abrirá automáticamente el portal completo con tus cursos disponibles, horario y contador regresivo.
                      </p>

                      <div className="flex justify-center">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleAbandonarCola1}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50"
                        >
                          Abandonar cola
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-16 h-16 rounded-2xl bg-[#0A2540] text-[#D4AF37] flex items-center justify-center mx-auto shadow-sm">
                        <Users className="w-8 h-8" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="text-xl sm:text-2xl font-black text-[#0A2540]">
                          {colaPos?.estado_cola === 'ABANDONADO'
                            ? 'Tu turno anterior finalizó o fue retirado'
                            : 'Ingresa a la Cola de Matrícula'}
                        </h2>
                        <p className="text-sm text-slate-600">
                          {activeModoCola === 'AUTOMATICO'
                            ? `Al ingresar verás tu puesto en la cola. Cuando llegue tu turno tendrás ${activeMinutosTurno} minuto(s) para seleccionar tus cursos y confirmar tu matrícula; al confirmar darás paso automáticamente al siguiente estudiante.`
                            : 'Ingresa a la cola de atención para ver tu puesto y esperar el pase del administrador.'}
                        </p>
                      </div>
                      <div className="flex justify-center">
                        <button
                          type="button"
                          disabled={actionBusy || matriculaWindowState !== 'OPEN'}
                          onClick={handleIngresarCola1}
                          className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#0A2540] hover:bg-[#133B66] text-white text-sm font-extrabold shadow-md border-b-4 border-[#D4AF37] transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {actionBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                          ) : (
                            <Users className="w-4 h-4 text-[#D4AF37]" />
                          )}
                          Ingresar a la Cola de Matrícula
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </section>
            ) : (
              <>
                {/* BANNER DE TURNO ACTIVO + CONTADOR REGRESIVO */}
                {!idMatricula && colaPos?.estado_cola === 'EN_TURNO' && (
                  <section
                    className={`rounded-2xl border p-4 shadow-xs space-y-2.5 no-print ${
                      activeModoCola === 'AUTOMATICO' && countdownSeconds !== null && countdownSeconds <= 20
                        ? 'bg-rose-50 border-rose-300'
                        : activeModoCola === 'AUTOMATICO' && countdownSeconds !== null && countdownSeconds <= 45
                          ? 'bg-amber-50 border-amber-300'
                          : 'bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            activeModoCola === 'AUTOMATICO' && countdownSeconds !== null && countdownSeconds <= 20
                              ? 'bg-rose-600 text-white'
                              : activeModoCola === 'AUTOMATICO' && countdownSeconds !== null && countdownSeconds <= 45
                                ? 'bg-amber-500 text-white'
                                : 'bg-emerald-600 text-white'
                          }`}
                        >
                          <Clock className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-extrabold text-[#0A2540]">
                              Turno Activo en Matrícula (Puesto #{colaPos.posicion})
                            </h3>
                            <Badge color="emerald" dot>
                              {activeModoCola === 'AUTOMATICO' ? 'TIEMPO CORRIENDO' : 'CON PASE ACTIVO'}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5">
                            {activeModoCola === 'AUTOMATICO'
                              ? 'Selecciona tus cursos en el panel izquierdo y confirma tu matrícula antes de que acabe el tiempo. Al confirmar darás paso al siguiente.'
                              : 'El administrador te otorgó pase. Selecciona tus cursos y confirma tu matrícula.'}
                          </p>
                        </div>
                      </div>

                      {activeModoCola === 'AUTOMATICO' && countdownSeconds !== null && (
                        <div className="flex items-center gap-3 shrink-0 bg-white/90 border border-slate-200 rounded-xl px-4 py-2 shadow-xs">
                          <div className="text-right">
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                              Tiempo restante
                            </div>
                            <div
                              className={`text-2xl font-mono font-black leading-none ${
                                countdownSeconds <= 20
                                  ? 'text-rose-600 animate-pulse'
                                  : countdownSeconds <= 45
                                    ? 'text-amber-600'
                                    : 'text-[#0A2540]'
                              }`}
                            >
                              {formatMMSS(countdownSeconds)}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {activeModoCola === 'AUTOMATICO' && countdownSeconds !== null && (
                      <div className="w-full h-2 rounded-full bg-white/80 overflow-hidden border border-slate-200/70">
                        <div
                          className={`h-full transition-all duration-1000 ${
                            countdownSeconds <= 20
                              ? 'bg-rose-600'
                              : countdownSeconds <= 45
                                ? 'bg-amber-500'
                                : 'bg-emerald-600'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                  </section>
                )}

        {/* GRILLA HORARIA SEMANAL DEL SEMESTRE (ESTILO FULLCALENDAR) */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0A2540]">
              <Calendar className="w-4 h-4" />
              Horario del Semestre
            </div>
            <span className="text-xs text-slate-500">
              {activeScheduleBlocks.length === 0
                ? 'Selecciona cursos en la barra izquierda para llenar tu horario.'
                : `${activeScheduleBlocks.length} bloques programados`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[780px]">
              {/* Cabecera de días */}
              <div className="grid grid-cols-[64px_repeat(6,1fr)] border-b border-slate-200 bg-slate-50 text-xs font-extrabold text-[#0A2540]">
                <div className="py-2.5 text-center border-r border-slate-200 text-slate-400">
                  Hora
                </div>
                {DIAS_SEMANA.map((dia) => (
                  <div key={dia} className="py-2.5 text-center border-r border-slate-200 last:border-r-0">
                    {DIA_LABEL[dia]}
                  </div>
                ))}
              </div>

              {/* Cuerpo horario 07:00 - 22:00 */}
              <div
                className="grid grid-cols-[64px_repeat(6,1fr)] relative"
                style={{ height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }}
              >
                {/* Columna eje de horas */}
                <div className="border-r border-slate-200 bg-slate-50/40 relative select-none">
                  {HOURS_LIST.slice(0, -1).map((hour, idx) => (
                    <div
                      key={hour}
                      className="border-b border-slate-200 text-[11px] font-mono text-slate-500 text-right pr-2 pt-1"
                      style={{ height: `${HOUR_HEIGHT}px` }}
                    >
                      {idx >= 0 ? formatHourLabel(hour) : ''}
                    </div>
                  ))}
                </div>

                {/* Columnas por día */}
                {DIAS_SEMANA.map((dia) => {
                  const blocks = activeScheduleBlocks.filter((b) => b.dia_semana === dia);
                  return (
                    <div
                      key={dia}
                      className="border-r border-slate-200 last:border-r-0 relative bg-white"
                    >
                      {/* Líneas de hora y media hora */}
                      {HOURS_LIST.slice(0, -1).map((hour) => (
                        <div
                          key={hour}
                          className="border-b border-slate-200/90 relative"
                          style={{ height: `${HOUR_HEIGHT}px` }}
                        >
                          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100" />
                        </div>
                      ))}

                      {/* Bloques de curso posicionados proporcionalmente */}
                      {blocks.map((b) => {
                        const startMin = Math.max(START_HOUR * 60, toMinutes(b.hora_inicio));
                        const endMin = Math.min(END_HOUR * 60, toMinutes(b.hora_fin));
                        const topPx = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                        const heightPx = Math.max(26, ((endMin - startMin) / 60) * HOUR_HEIGHT);
                        const colorCls = courseColorMap.get(b.id_curso) ?? BLOCK_STYLES[0];

                        return (
                          <div
                            key={b.id_horario}
                            style={{ top: `${topPx + 1}px`, height: `${heightPx - 2}px` }}
                            className={`absolute inset-x-1 rounded-md border-l-4 px-2 py-1 shadow-xs overflow-hidden flex flex-col justify-center ${colorCls}`}
                            title={`${b.codigo_curso} ${b.curso} (${hhmm(b.hora_inicio)} - ${hhmm(b.hora_fin)}) · ${b.codigo_aula}`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-mono opacity-90 leading-none">
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="w-2.5 h-2.5" />
                                {hhmm(b.hora_inicio)} - {hhmm(b.hora_fin)}
                              </span>
                              <span className="font-bold truncate">{b.codigo_aula}</span>
                            </div>
                            <div className="text-[11px] font-extrabold leading-tight mt-0.5 truncate">
                              {b.codigo_curso} - {b.codigo_seccion}
                            </div>
                            {heightPx >= 46 && (
                              <div className="text-[10px] opacity-85 truncate leading-tight">
                                {b.curso}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* RESUMEN DE CURSOS SELECCIONADOS + LISTA DE ESPERA (COLA 2) */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0A2540] flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4" />
                  Kárdex de Cursos Seleccionados
                </h3>
                <span className="text-xs font-bold text-slate-500">
                  {idMatricula ? enrolledCourses.length : draftCourses.length} cursos
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Código</th>
                      <th className="px-3.5 py-2.5">Curso</th>
                      <th className="px-3.5 py-2.5">Turno / Sec.</th>
                      <th className="px-3.5 py-2.5 text-center">Vacantes</th>
                      <th className="px-3.5 py-2.5 text-center">Créditos</th>
                      <th className="px-3.5 py-2.5 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {idMatricula ? (
                      enrolledCourses.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            No hay cursos inscritos todavía.
                          </td>
                        </tr>
                      ) : (
                        enrolledCourses.map((c) => {
                          const ofertaItem = ofertaBySeccion.get(c.id_seccion);
                          return (
                            <tr key={c.id_detalle} className="hover:bg-slate-50/80">
                              <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">
                                {c.codigo_curso}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <div className="font-semibold text-slate-800">{c.nombre_curso}</div>
                                {c.origen !== 'PRIMERA_VEZ' && (
                                  <span className="text-[10px] font-bold text-rose-600">
                                    {c.origen.replace('_', ' ')}
                                  </span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span className="font-bold text-[#0A2540]">
                                  {TURNO_LABEL[c.turno] ?? c.turno}
                                </span>{' '}
                                · Sec. {c.codigo_seccion}
                              </td>
                              <td className="px-3.5 py-2.5 text-center font-mono">
                                {ofertaItem ? ofertaItem.vacantes_libres : '—'}
                              </td>
                              <td className="px-3.5 py-2.5 text-center font-bold">{c.creditos}</td>
                              <td className="px-3.5 py-2.5 text-center">
                                {isConfirmed ? (
                                  <span className="text-slate-400">--</span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => handleRemoveCourse(c.id_seccion)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Eliminar
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )
                    ) : draftCourses.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          Selecciona tus cursos en el panel izquierdo; aparecerán aquí y en tu horario.
                        </td>
                      </tr>
                    ) : (
                      draftCourses.map((o) => (
                        <tr key={o.id_seccion} className="hover:bg-slate-50/80">
                          <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">
                            {o.codigo_curso}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-slate-800">{o.curso}</div>
                            {Number(o.veces_desaprobado ?? 0) > 0 && (
                              <span className="text-[10px] font-bold text-rose-600">
                                Repitencia ({Number(o.veces_desaprobado) + 1}a vez)
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className="font-bold text-[#0A2540]">
                              {TURNO_LABEL[o.turno] ?? o.turno}
                            </span>{' '}
                            · Sec. {o.codigo_seccion}
                          </td>
                          <td className="px-3.5 py-2.5 text-center font-mono font-bold text-emerald-700">
                            {o.vacantes_libres}
                          </td>
                          <td className="px-3.5 py-2.5 text-center font-bold">{o.creditos}</td>
                          <td className="px-3.5 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveCourse(o.id_seccion)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                            >
                              <Trash2 className="w-3 h-3" />
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-extrabold text-slate-800">
                    <tr>
                      <td colSpan={4} className="px-3.5 py-2.5 text-right">
                        Créditos totales:
                      </td>
                      <td className="px-3.5 py-2.5 text-center text-[#0A2540]">{currentCredits}</td>
                      <td className="px-3.5 py-2.5 text-center text-[11px] text-slate-400">
                        / {creditosPermitidos}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {listaEspera.length > 0 && (
              <div className="bg-white rounded-2xl border border-amber-200 shadow-xs overflow-hidden">
                <div className="px-4 py-2.5 bg-amber-50/70 border-b border-amber-200 text-xs font-extrabold text-amber-900">
                  Lista de Espera (Cola 2)
                </div>
                <div className="divide-y divide-amber-100">
                  {listaEspera.map((w) => (
                    <div
                      key={w.id_espera}
                      className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">
                          {w.codigo_curso} — {w.curso} (Sec. {w.codigo_seccion})
                        </span>
                        <span className="text-slate-500 ml-2">
                          Posición #{w.posicion} · {w.estado}
                        </span>
                      </div>
                      {w.estado === 'EN_ESPERA' && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleCancelarEspera(w.id_seccion)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* BOTÓN CTA PRINCIPAL CENTRADO */}
          <div className="flex flex-col items-center gap-2 pt-1 pb-4 no-print">
            <button
              type="button"
              disabled={
                actionBusy ||
                (!isConfirmed && matriculaWindowState !== 'OPEN') ||
                (!idMatricula && colaPos?.estado_cola !== 'EN_TURNO')
              }
              onClick={handleConfirmOrPrint}
              className="w-full max-w-2xl inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#0A2540] hover:bg-[#133B66] text-white font-extrabold text-sm shadow-md border-b-4 border-[#D4AF37] transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {actionBusy ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
              ) : isConfirmed ? (
                <Printer className="w-4 h-4 text-[#D4AF37]" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              )}
              {isConfirmed
                ? 'Imprimir ficha de matrícula'
                : `Confirmar Matrícula (${idMatricula ? enrolledCourses.length : draftCourses.length} cursos · ${currentCredits} cr.)`}
            </button>
            {!idMatricula && colaPos?.estado_cola !== 'EN_TURNO' && (
              <span className="text-xs font-semibold text-amber-700">
                Debes ingresar a la Cola 1 y recibir el pase para habilitar la confirmación.
              </span>
            )}
          </div>
        </div>
        </>
            )}
        </div>
        )}

        {activeTab === 'pagos' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0A2540] flex items-center gap-2">
                <Wallet className="w-4 h-4" />
                Compromiso de Pago y Comprobantes
              </h3>
              <Badge color={finanzasResumen.pendiente > 0 ? 'rose' : 'emerald'} dot>
                {finanzasResumen.pendiente > 0 ? 'SALDO PENDIENTE' : 'AL DÍA'}
              </Badge>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Concepto / TUPA</th>
                    <th className="px-4 py-2.5 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deudas.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-8 text-center text-slate-400">
                        Ningún compromiso de pago pendiente.
                      </td>
                    </tr>
                  ) : (
                    deudas.map((d) => (
                      <tr key={d.id_deuda} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-800">{d.concepto}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="font-mono">{d.codigo_tupa}</span>
                            <span>· {d.codigo_periodo}</span>
                            <Badge
                              color={
                                d.estado === 'PAGADO'
                                  ? 'emerald'
                                  : d.estado === 'VENCIDO'
                                    ? 'rose'
                                    : 'amber'
                              }
                            >
                              {d.estado}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(d.monto)}
                          {Number(d.saldo_pendiente) > 0 && Number(d.saldo_pendiente) !== Number(d.monto) && (
                            <div className="text-[10px] text-rose-600">
                              Saldo: {formatCurrency(d.saldo_pendiente)}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {comprobantes.length > 0 && (
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase text-slate-400 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  Comprobantes ({comprobantes.length}) · Abonado: {formatCurrency(finanzasResumen.pagado)}
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {comprobantes.map((c) => (
                    <div
                      key={c.id_comprobante}
                      className="flex items-center justify-between text-[11px] text-slate-600"
                    >
                      <span className="font-mono font-bold text-[#0A2540]">
                        {c.numero_comprobante}
                      </span>
                      <span className="font-bold text-emerald-700">
                        {formatCurrency(c.monto_total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL CONSTANCIA OFICIAL DE MATRÍCULA CON QR */}
      <Modal
        open={constanciaOpen}
        onClose={() => setConstanciaOpen(false)}
        title="Ficha / Constancia Oficial de Matrícula UNJBG"
        icon={<ShieldCheck className="w-5 h-5" />}
        accent="navy"
        size="lg"
      >
        {loadingConstancia ? (
          <div className="py-12 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            Generando ficha verificada con SHA-256...
          </div>
        ) : constanciaData ? (
          <div className="space-y-4">
            <div className="print-area border-2 border-slate-200 rounded-2xl p-5 bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <EscudoUNJBG className="w-12 h-12" />
                  <div>
                    <div className="text-xs font-extrabold uppercase text-[#0A2540]">
                      Universidad Nacional Jorge Basadre Grohmann
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Dirección de Actividades y Servicios Académicos · {constanciaData.constancia.escuela}
                    </div>
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[10px] uppercase font-bold text-slate-400">N° Constancia</div>
                  <div className="text-base font-mono font-extrabold text-[#0A2540]">
                    {constanciaData.constancia.nro_constancia}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Código Univ.</div>
                  <div className="font-mono font-bold text-slate-900">
                    {constanciaData.constancia.codigo_universitario}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Estudiante</div>
                  <div className="font-bold text-slate-900">{constanciaData.constancia.estudiante}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Periodo / Créd.</div>
                  <div className="font-bold text-[#0A2540]">
                    {constanciaData.constancia.codigo_periodo} · {constanciaData.constancia.total_creditos} cr.
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Código</th>
                      <th className="px-3 py-2">Asignatura</th>
                      <th className="px-3 py-2">Sec.</th>
                      <th className="px-3 py-2">Turno</th>
                      <th className="px-3 py-2 text-center">Cr.</th>
                      <th className="px-3 py-2">Origen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {constanciaData.cursos.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                          La matrícula no registra cursos inscritos.
                        </td>
                      </tr>
                    ) : (
                      constanciaData.cursos.map((c, idx) => (
                        <tr key={`${c.codigo_curso}-${idx}`}>
                          <td className="px-3 py-2 font-mono font-bold">{c.codigo_curso}</td>
                          <td className="px-3 py-2 font-semibold text-slate-800">{c.curso}</td>
                          <td className="px-3 py-2 font-mono">{c.codigo_seccion}</td>
                          <td className="px-3 py-2">{c.turno}</td>
                          <td className="px-3 py-2 text-center font-bold">{c.creditos}</td>
                          <td className="px-3 py-2">{c.origen}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-3 border-t border-dashed border-slate-200">
                <QrVisual
                  value={constanciaData.qrPayload || constanciaData.hashVerificacionSha256}
                  size={88}
                />
                <div className="text-[11px] text-slate-500 space-y-1 flex-1">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Documento Validado Criptográficamente (SHA-256)
                  </div>
                  <div className="font-mono break-all text-[10px] bg-slate-100 p-2 rounded-lg text-[#0A2540]">
                    {constanciaData.hashVerificacionSha256}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Emitida el {constanciaData.constancia.fecha_matricula} · Modalidad{' '}
                    {constanciaData.constancia.tipo_matricula}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setConstanciaOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0A2540] text-white text-sm font-bold hover:bg-[#133B66]"
              >
                <Printer className="w-4 h-4" />
                Imprimir Ficha
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default StudentHomePage;
