import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  AlertTriangle,
  FileCheck2,
  Hourglass,
  Loader2,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  BloqueHorarioRow,
  ComprobanteRow,
  ConstanciaQrResponse,
  DeudaEstudianteRow,
  ListaEsperaRow,
  MatriculaConsultaResponse,
  OfertaCursoRow,
  OfertaEstudianteResponse,
  PosicionCola,
} from '../../types/enrollment';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { QrVisual } from '../../components/ui/QrVisual';
import { EscudoUNJBG } from '../../components/ui/EscudoUNJBG';

interface PeriodoActivo {
  id_periodo: number;
  codigo_periodo: string;
  anio?: number;
  semestre?: number;
  estado: string;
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

function hhmm(t: string): string {
  return (t || '').slice(0, 5);
}

function toMinutes(t: string): number {
  const parts = (t || '00:00').split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

function formatCurrency(val: number | string | null | undefined): string {
  const n = Number(val ?? 0);
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function estadoColaBadge(estado: string): BadgeColor {
  if (estado === 'EN_TURNO') return 'emerald';
  if (estado === 'EN_ESPERA') return 'amber';
  if (estado === 'FINALIZADO') return 'blue';
  return 'rose';
}

export const StudentHomePage: React.FC = () => {
  const { user } = useAuthStore();
  const { showToast } = useToastStore();

  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);

  // Datos principales del estudiante
  const [periodo, setPeriodo] = useState<PeriodoActivo | null>(null);
  const [ofertaData, setOfertaData] = useState<OfertaEstudianteResponse | null>(null);
  const [matriculaData, setMatriculaData] = useState<MatriculaConsultaResponse | null>(null);
  const [bloquesPeriodo, setBloquesPeriodo] = useState<BloqueHorarioRow[]>([]);
  const [deudas, setDeudas] = useState<DeudaEstudianteRow[]>([]);
  const [comprobantes, setComprobantes] = useState<ComprobanteRow[]>([]);
  const [colaPos, setColaPos] = useState<PosicionCola | null>(null);
  const [listaEspera, setListaEspera] = useState<ListaEsperaRow[]>([]);

  // Borrador local cuando el estudiante aún no tiene cabecera de matrícula en el periodo
  const [draftSectionIds, setDraftSectionIds] = useState<number[]>([]);

  // Filtros de oferta
  const [searchOferta, setSearchOferta] = useState('');
  const [cicloFilter, setCicloFilter] = useState<string>('ALL');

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

      const [ofRes, matRes, blqRes, deuRes, compRes, colaRes] = await Promise.all([
        api.get<ApiResponse<OfertaEstudianteResponse>>(
          `/enrollment/oferta/${idEstudiante}/${per.id_periodo}`
        ),
        api.get<ApiResponse<MatriculaConsultaResponse>>(
          `/enrollment/consultar/${idEstudiante}/${per.id_periodo}`
        ),
        api.get<ApiResponse<BloqueHorarioRow[]>>(`/schedules/bloques/${per.id_periodo}`),
        api.get<ApiResponse<DeudaEstudianteRow[]>>(`/finance/deudas/${idEstudiante}`),
        api.get<ApiResponse<ComprobanteRow[]>>(`/finance/comprobantes/${idEstudiante}`),
        api.get<ApiResponse<PosicionCola | null>>(
          `/enrollment/cola/posicion/${idEstudiante}/${per.id_periodo}`
        ),
      ]);

      setOfertaData(ofRes.data.data ?? null);
      const mat = matRes.data.data ?? null;
      setMatriculaData(mat);
      setBloquesPeriodo(blqRes.data.data ?? []);
      setDeudas(deuRes.data.data ?? []);
      setComprobantes(compRes.data.data ?? []);
      setColaPos(colaRes.data.data ?? null);

      const idMatricula = mat?.cabecera?.id_matricula ?? ofRes.data.data?.estudiante?.id_matricula;
      if (idMatricula) {
        const espRes = await api.get<ApiResponse<ListaEsperaRow[]>>(
          `/enrollment/espera/${idMatricula}`
        );
        setListaEspera(espRes.data.data ?? []);
        setDraftSectionIds([]);
      } else {
        setListaEspera([]);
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

  const cabecera = matriculaData?.cabecera ?? null;
  const studentInfo = ofertaData?.estudiante ?? null;
  const idMatricula = cabecera?.id_matricula ?? studentInfo?.id_matricula ?? null;
  const isConfirmed = cabecera?.estado_matricula === 'CONFIRMADA';
  const creditosPermitidos = Number(studentInfo?.creditos_permitidos ?? 22);

  // Cursos activos (sea de matrícula persistida o del borrador previo)
  const enrolledCourses = useMemo(
    () => (matriculaData?.cursos ?? []).filter((c) => c.estado_curso !== 'RETIRADO'),
    [matriculaData]
  );

  const draftCourses = useMemo(() => {
    const oferta = ofertaData?.oferta ?? [];
    return oferta.filter((o) => draftSectionIds.includes(o.id_seccion));
  }, [ofertaData, draftSectionIds]);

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

  // Bloques horarios actualmente seleccionados/inscritos
  const activeScheduleBlocks = useMemo(
    () => bloquesPeriodo.filter((b) => activeSectionIds.has(b.id_seccion)),
    [bloquesPeriodo, activeSectionIds]
  );

  // Detector local de cruce horario para cualquier sección candidata
  const detectScheduleConflict = useCallback(
    (candidateSectionId: number): string | null => {
      const candBlocks = bloquesPeriodo.filter((b) => b.id_seccion === candidateSectionId);
      for (const cb of candBlocks) {
        const cStart = toMinutes(cb.hora_inicio);
        const cEnd = toMinutes(cb.hora_fin);
        for (const ab of activeScheduleBlocks) {
          if (ab.id_seccion === candidateSectionId) continue;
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

  // Ciclos disponibles en la oferta
  const availableCiclos = useMemo(() => {
    const set = new Set<number>();
    (ofertaData?.oferta ?? []).forEach((o) => set.add(o.ciclo));
    return Array.from(set).sort((a, b) => a - b);
  }, [ofertaData]);

  const filteredOferta = useMemo(() => {
    const list = ofertaData?.oferta ?? [];
    const q = searchOferta.trim().toLowerCase();
    return list.filter((o) => {
      if (cicloFilter !== 'ALL' && o.ciclo !== Number(cicloFilter)) return false;
      if (!q) return true;
      return (
        o.codigo_curso.toLowerCase().includes(q) ||
        o.curso.toLowerCase().includes(q) ||
        o.docente.toLowerCase().includes(q)
      );
    });
  }, [ofertaData, searchOferta, cicloFilter]);

  // Totales financieros (solo lectura)
  const finanzasResumen = useMemo(() => {
    const pendiente = deudas.reduce((acc, d) => acc + Number(d.saldo_pendiente), 0);
    const pagado = comprobantes.reduce((acc, c) => acc + Number(c.monto_total), 0);
    const vencidas = deudas.filter((d) => d.estado === 'VENCIDO').length;
    return { pendiente, pagado, vencidas };
  }, [deudas, comprobantes]);

  // Acciones de Cola 1
  const handleIngresarCola = async () => {
    if (!periodo?.id_periodo) return;
    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<PosicionCola>>('/enrollment/cola/ingresar', {
        idPeriodo: periodo.id_periodo,
      });
      showToast(data.message || 'Ingresaste a la cola virtual de matrícula.', 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo ingresar a la cola virtual.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Inscribir o agregar al borrador
  const handleAddCourse = async (o: OfertaCursoRow) => {
    if (isConfirmed) {
      showToast('Tu matrícula ya está confirmada.', 'info');
      return;
    }
    if (Number(o.cumple_prerrequisitos) !== 1) {
      showToast('No cumples con los prerrequisitos de esta asignatura.', 'warning');
      return;
    }
    const cruce = detectScheduleConflict(o.id_seccion);
    if (cruce) {
      showToast(`Existe cruce de horario con ${cruce}.`, 'warning');
      return;
    }
    if (currentCredits + Number(o.creditos) > creditosPermitidos) {
      showToast(
        `Excedes tu límite máximo de ${creditosPermitidos} créditos permitidos.`,
        'warning'
      );
      return;
    }

    if (!idMatricula) {
      if (draftCourses.some((d) => d.id_curso === o.id_curso)) {
        showToast('Ya seleccionaste otra sección de este mismo curso en tu borrador.', 'warning');
        return;
      }
      setDraftSectionIds((prev) => [...prev, o.id_seccion]);
      showToast(`${o.codigo_curso} agregado a tu horario preliminar.`, 'success');
      return;
    }

    setActionBusy(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/enrollment/curso/inscribir', {
        idMatricula,
        idSeccion: o.id_seccion,
      });
      showToast(data.message || `${o.codigo_curso} inscrito correctamente.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo inscribir el curso.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Retirar curso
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
        motivo: 'Retiro ejecutado desde Portal del Estudiante antes de confirmación',
      });
      showToast(data.message || 'Curso retirado de tu ficha.', 'success');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo retirar el curso.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Lista de Espera Cola 2
  const handleInscribirEspera = async (o: OfertaCursoRow) => {
    if (!idMatricula) {
      showToast(
        'Primero registra tu matrícula inicial con al menos un curso disponible para habilitar la Lista de Espera.',
        'warning'
      );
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
      showToast(data.message || 'Solicitud de lista de espera cancelada.', 'info');
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cancelar la lista de espera.'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  // Cargar y abrir Constancia QR
  const openConstanciaModal = async (targetIdMatricula: number) => {
    setConstanciaOpen(true);
    setLoadingConstancia(true);
    try {
      const { data } = await api.get<ApiResponse<ConstanciaQrResponse>>(
        `/reporting/constancia/${targetIdMatricula}`
      );
      setConstanciaData(data.data ?? null);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo generar la constancia oficial QR.'), 'error');
      setConstanciaOpen(false);
    } finally {
      setLoadingConstancia(false);
    }
  };

  // CTA Principal Dorado: Registrar Matrícula Completa o Confirmar
  const handlePrimaryCta = async () => {
    if (!periodo?.id_periodo || !idEstudiante) return;

    if (isConfirmed && idMatricula) {
      await openConstanciaModal(idMatricula);
      return;
    }

    if (!idMatricula) {
      if (draftSectionIds.length === 0) {
        showToast('Selecciona al menos una asignatura disponible de la oferta.', 'warning');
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
        showToast(data.message || 'Matrícula registrada correctamente.', 'success');
        setDraftSectionIds([]);
        await loadAll();
      } catch (err) {
        showToast(extractApiError(err, 'No se pudo registrar tu matrícula.'), 'error');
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
      showToast(data.message || '¡Matrícula confirmada oficialmente!', 'success');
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
      <div className="max-w-2xl mx-auto mt-10 p-8 bg-white rounded-2xl border border-amber-200 text-center space-y-3 shadow-sm">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-extrabold text-slate-900">Cuenta sin perfil de estudiante vinculado</h2>
        <p className="text-sm text-slate-600">
          Has iniciado sesión con un usuario que no tiene ficha estudiantil asignada. Ingresa con un código universitario para usar el Portal de Matrícula.
        </p>
      </div>
    );
  }

  if (loading && !ofertaData) {
    return (
      <div className="py-24 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-unjbg-navy" />
        Cargando tu oferta académica y estado de matrícula...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* FICHA DEL ESTUDIANTE Y TURNO DE COLA 1 */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F294A] via-[#133560] to-[#1A4273] text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-mono font-bold">
                {studentInfo?.codigo_universitario ?? user?.codigo_universitario}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-xs font-bold">
                Periodo {periodo?.codigo_periodo ?? '—'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-xs font-bold">
                {studentInfo?.estado_academico ?? 'REGULAR'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {studentInfo?.estudiante ?? `${user?.nombres ?? ''} ${user?.apellidos ?? ''}`}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-blue-100/90">
              <span>Ciclo Referencial: <strong className="text-white">{studentInfo?.ciclo_actual ?? '—'}</strong></span>
              <span>Promedio Anterior: <strong className="text-white">{studentInfo?.promedio_semestre_anterior ?? '—'}</strong></span>
              <span>
                Créditos:{' '}
                <strong className="text-amber-300">
                  {currentCredits} / {creditosPermitidos} máx.
                </strong>
              </span>
              {cabecera?.nro_constancia && (
                <span>
                  Constancia: <strong className="font-mono text-white">{cabecera.nro_constancia}</strong> ({cabecera.estado_matricula})
                </span>
              )}
            </div>
          </div>

          {/* Bloque Cola 1 + CTA Principal */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-2.5 text-xs">
              <div className="text-blue-200 font-bold uppercase text-[10px]">Cola Virtual (Cola 1)</div>
              {colaPos ? (
                <div className="flex items-center gap-2 mt-1">
                  <Badge color={estadoColaBadge(colaPos.estado_cola)} dot>
                    {colaPos.estado_cola}
                  </Badge>
                  <span className="font-mono font-bold text-white">Turno #{colaPos.posicion}</span>
                  {Number(colaPos.priorizado) === 1 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400 text-slate-900 font-extrabold">
                      PRIORIZADO
                    </span>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleIngresarCola}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-unjbg-navy font-bold hover:bg-blue-50 transition"
                >
                  <Hourglass className="w-3.5 h-3.5" />
                  Solicitar Turno en Cola
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={actionBusy}
              onClick={handlePrimaryCta}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm shadow-lg hover:from-amber-300 hover:to-amber-400 transition disabled:opacity-60"
            >
              {actionBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isConfirmed ? (
                <QrCode className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {isConfirmed
                ? 'Ver Constancia Oficial QR'
                : idMatricula
                  ? 'Confirmar Matrícula'
                  : `Registrar Matrícula (${draftSectionIds.length})`}
            </button>

            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              title="Actualizar información"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* BENTO FILA 1: HORARIO SEMANAL (8 cols) + OFERTA ACADÉMICA (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* HORARIO SEMANAL (8 cols) */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-unjbg-navy" />
                Mi Horario Semanal {idMatricula ? 'Matriculado' : '(Vista Previa)'}
              </h2>
              <p className="text-xs text-slate-500">
                Los bloques se validan automáticamente contra cruces de horario en tiempo real.
              </p>
            </div>
            <div className="text-xs font-bold px-3 py-1 rounded-full bg-unjbg-navy/10 text-unjbg-navy">
              {activeScheduleBlocks.length} bloques horarios activos
            </div>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1">
            {DIAS_SEMANA.map((dia) => {
              const blocks = activeScheduleBlocks
                .filter((b) => b.dia_semana === dia)
                .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));

              return (
                <div key={dia} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 min-h-[150px]">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-unjbg-navy">
                      {DIA_LABEL[dia]}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">{blocks.length}</span>
                  </div>

                  <div className="space-y-2">
                    {blocks.length === 0 ? (
                      <div className="text-xs text-slate-400 italic py-4 text-center">Libre</div>
                    ) : (
                      blocks.map((b) => (
                        <div
                          key={b.id_horario}
                          className="p-2.5 rounded-xl bg-white border border-slate-200 border-l-4 border-l-unjbg-navy shadow-xs"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono font-bold text-unjbg-navy">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {hhmm(b.hora_inicio)} – {hhmm(b.hora_fin)}
                            </span>
                            <span>{b.codigo_aula}</span>
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 mt-1 leading-snug">
                            {b.codigo_curso} · Sec. {b.codigo_seccion}
                          </div>
                          <div className="text-[11px] text-slate-600 line-clamp-1">{b.curso}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate">{b.docente}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* OFERTA ACADÉMICA DISPONIBLE (4 cols) */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-unjbg-navy" />
                Oferta Disponible ({filteredOferta.length})
              </h2>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchOferta}
                  onChange={(e) => setSearchOferta(e.target.value)}
                  placeholder="Curso, código o docente..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-unjbg-navy"
                />
              </div>
              <select
                value={cicloFilter}
                onChange={(e) => setCicloFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">Ciclos</option>
                {availableCiclos.map((c) => (
                  <option key={c} value={c}>
                    Ciclo {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto flex-1">
            {filteredOferta.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No hay secciones ofertadas que coincidan con tu búsqueda.
              </div>
            ) : (
              filteredOferta.map((o) => {
                const isSelected = activeSectionIds.has(o.id_seccion) || Number(o.ya_inscrito) === 1;
                const hasVacantes = Number(o.vacantes_libres) > 0;
                const prereqOk = Number(o.cumple_prerrequisitos) === 1;
                const cruceMsg = !isSelected ? detectScheduleConflict(o.id_seccion) : null;
                const inEspera = listaEspera.some(
                  (w) => w.id_seccion === o.id_seccion && w.estado === 'EN_ESPERA'
                );

                return (
                  <div key={o.id_seccion} className="p-3.5 hover:bg-slate-50/70 transition space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {o.codigo_curso}
                          </span>
                          <Badge color="blue">Sec. {o.codigo_seccion}</Badge>
                          <span className="text-[11px] text-slate-500 font-semibold">
                            Ciclo {o.ciclo} · {o.creditos} cr.
                          </span>
                        </div>
                        <div className="text-xs font-extrabold text-slate-900 mt-1">{o.curso}</div>
                        <div className="text-[11px] text-slate-500">
                          {o.docente} · {o.codigo_aula} ({o.turno})
                        </div>
                        <div className="text-[11px] font-mono text-unjbg-navy mt-0.5">
                          {o.horario_resumen || 'Horario por confirmar'}
                        </div>
                      </div>
                      <Badge color={hasVacantes ? 'emerald' : 'rose'}>
                        {hasVacantes ? `${o.vacantes_libres} vac.` : 'Llena'}
                      </Badge>
                    </div>

                    {!prereqOk && (
                      <div className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" />
                        Requiere aprobar prerrequisitos previos
                      </div>
                    )}

                    {cruceMsg && (
                      <div className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Cruce con {cruceMsg}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {isSelected ? (
                        <Badge color="purple" dot>
                          {idMatricula ? 'Inscrito' : 'Seleccionado'}
                        </Badge>
                      ) : !hasVacantes ? (
                        inEspera ? (
                          <Badge color="amber" dot>
                            En Cola 2
                          </Badge>
                        ) : (
                          <button
                            type="button"
                            disabled={actionBusy || isConfirmed || !prereqOk}
                            onClick={() => handleInscribirEspera(o)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold hover:bg-amber-100 disabled:opacity-45"
                          >
                            <Users className="w-3 h-3" />
                            Lista de Espera (Cola 2)
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={actionBusy || isConfirmed || !prereqOk || Boolean(cruceMsg)}
                          onClick={() => handleAddCourse(o)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-unjbg-navy text-white text-[11px] font-bold hover:bg-unjbg-navy/90 disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                          {idMatricula ? 'Inscribir Curso' : 'Agregar'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* BENTO FILA 2: RESUMEN DE CURSOS (7 cols) + ESTADO FINANCIERO SOLO LECTURA (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* TABLA DE CURSOS INSCRITOS Y COLA 2 (7 cols) */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-unjbg-navy" />
                  Resumen de Asignaturas Seleccionadas
                </h2>
                <p className="text-xs text-slate-500">
                  Total acumulado: <strong>{currentCredits} créditos</strong> de {creditosPermitidos} autorizados.
                </p>
              </div>
              {isConfirmed && (
                <Badge color="emerald" dot>
                  MATRÍCULA CONFIRMADA
                </Badge>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Código</th>
                    <th className="px-4 py-2.5">Asignatura</th>
                    <th className="px-4 py-2.5">Sección / Aula</th>
                    <th className="px-4 py-2.5 text-center">Cr.</th>
                    <th className="px-4 py-2.5">Estado</th>
                    {!isConfirmed && <th className="px-4 py-2.5 text-right">Acción</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {idMatricula ? (
                    enrolledCourses.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          Aún no has inscrito cursos en tu ficha.
                        </td>
                      </tr>
                    ) : (
                      enrolledCourses.map((c) => (
                        <tr key={c.id_detalle} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{c.codigo_curso}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">{c.nombre_curso}</td>
                          <td className="px-4 py-2.5 text-slate-600">
                            Sec. {c.codigo_seccion} · {c.codigo_aula}
                          </td>
                          <td className="px-4 py-2.5 text-center font-bold">{c.creditos}</td>
                          <td className="px-4 py-2.5">
                            <Badge color="emerald">{c.estado_curso}</Badge>
                          </td>
                          {!isConfirmed && (
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleRemoveCourse(c.id_seccion)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                              >
                                <Trash2 className="w-3 h-3" />
                                Retirar
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )
                  ) : draftCourses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Selecciona cursos desde la Oferta Disponible para armar tu horario.
                      </td>
                    </tr>
                  ) : (
                    draftCourses.map((o) => (
                      <tr key={o.id_seccion} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{o.codigo_curso}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{o.curso}</td>
                        <td className="px-4 py-2.5 text-slate-600">
                          Sec. {o.codigo_seccion} · {o.codigo_aula}
                        </td>
                        <td className="px-4 py-2.5 text-center font-bold">{o.creditos}</td>
                        <td className="px-4 py-2.5">
                          <Badge color="amber">BORRADOR</Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveCourse(o.id_seccion)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                          >
                            <Trash2 className="w-3 h-3" />
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {listaEspera.length > 0 && (
            <div className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-amber-900">
                  Mis Solicitudes en Lista de Espera (Cola 2)
                </h3>
              </div>
              <div className="divide-y divide-amber-100">
                {listaEspera.map((w) => (
                  <div key={w.id_espera} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {w.codigo_curso} — {w.curso} (Sec. {w.codigo_seccion})
                      </div>
                      <div className="text-slate-500">
                        Posición en Cola 2: <strong>#{w.posicion}</strong> · Estado: {w.estado}
                      </div>
                    </div>
                    {w.estado === 'EN_ESPERA' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleCancelarEspera(w.id_seccion)}
                        className="px-3 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ESTADO FINANCIERO Y LIQUIDACIÓN (SOLO LECTURA - 5 cols) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-unjbg-navy" />
                Estado Financiero y TUPA
              </h2>
              <p className="text-xs text-slate-500">Consulta informativa de deudas y comprobantes.</p>
            </div>
            <Badge color={finanzasResumen.pendiente > 0 ? 'rose' : 'emerald'} dot>
              {finanzasResumen.pendiente > 0 ? 'SALDO PENDIENTE' : 'AL DÍA'}
            </Badge>
          </div>

          <div className="p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] uppercase font-bold text-slate-400">Saldo Pendiente</div>
                <div
                  className={`text-lg font-extrabold mt-0.5 ${
                    finanzasResumen.pendiente > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(finanzasResumen.pendiente)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                <div className="text-[11px] uppercase font-bold text-emerald-700">Total Abonado</div>
                <div className="text-lg font-extrabold text-emerald-800 mt-0.5">
                  {formatCurrency(finanzasResumen.pagado)}
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-[220px] overflow-y-auto">
              <div className="text-xs font-extrabold uppercase text-slate-400">Cuotas y Obligaciones</div>
              {deudas.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2">No tienes cuotas pendientes registradas.</div>
              ) : (
                deudas.map((d) => (
                  <div
                    key={d.id_deuda}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{d.concepto}</div>
                      <div className="text-[11px] text-slate-500">
                        {d.codigo_tupa} · Periodo {d.codigo_periodo} · Vence {d.fecha_vencimiento}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-slate-900">{formatCurrency(d.monto)}</div>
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
                  </div>
                ))
              )}
            </div>

            {comprobantes.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="text-xs font-extrabold uppercase text-slate-400 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  Comprobantes Emitidos ({comprobantes.length})
                </div>
                <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                  {comprobantes.map((c) => (
                    <div
                      key={c.id_comprobante}
                      className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-unjbg-navy">{c.numero_comprobante}</span>
                        <span className="text-slate-500 ml-2">{c.concepto}</span>
                      </div>
                      <span className="font-bold text-emerald-700">{formatCurrency(c.monto_total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-[11px] text-blue-900">
              Para cancelar cuotas pendientes, acércate a Caja / Tesorería UNJBG o usa Banco de la Nación con tu código universitario. El panel se actualiza automáticamente al validar el pago.
            </div>
          </div>
        </div>
      </div>

      {/* MODAL CONSTANCIA OFICIAL DE MATRÍCULA CON QR */}
      <Modal
        open={constanciaOpen}
        onClose={() => setConstanciaOpen(false)}
        title="Constancia Oficial de Matrícula UNJBG"
        icon={<ShieldCheck className="w-5 h-5" />}
        accent="navy"
        size="lg"
      >
        {loadingConstancia ? (
          <div className="py-12 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            Generando constancia verificada con SHA-256...
          </div>
        ) : constanciaData ? (
          <div className="space-y-4">
            <div className="print-area border-2 border-slate-200 rounded-2xl p-5 bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <EscudoUNJBG className="w-12 h-12" />
                  <div>
                    <div className="text-xs font-extrabold uppercase text-unjbg-navy">
                      Universidad Nacional Jorge Basadre Grohmann
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Dirección de Actividades y Servicios Académicos · {constanciaData.constancia.escuela}
                    </div>
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[10px] uppercase font-bold text-slate-400">N° Constancia</div>
                  <div className="text-base font-mono font-extrabold text-unjbg-navy">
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
                  <div className="font-bold text-unjbg-navy">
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
                    {constanciaData.cursos.map((c, idx) => (
                      <tr key={`${c.codigo_curso}-${idx}`}>
                        <td className="px-3 py-2 font-mono font-bold">{c.codigo_curso}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">{c.curso}</td>
                        <td className="px-3 py-2 font-mono">{c.codigo_seccion}</td>
                        <td className="px-3 py-2">{c.turno}</td>
                        <td className="px-3 py-2 text-center font-bold">{c.creditos}</td>
                        <td className="px-3 py-2">{c.origen}</td>
                      </tr>
                    ))}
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
                  <div className="font-mono break-all text-[10px] bg-slate-100 p-2 rounded-lg text-unjbg-navy">
                    {constanciaData.hashVerificacionSha256}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Emitida el {constanciaData.constancia.fecha_matricula} · Modalidad {constanciaData.constancia.tipo_matricula}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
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
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold hover:bg-unjbg-navy/90"
              >
                <Printer className="w-4 h-4" />
                Imprimir Constancia
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default StudentHomePage;
