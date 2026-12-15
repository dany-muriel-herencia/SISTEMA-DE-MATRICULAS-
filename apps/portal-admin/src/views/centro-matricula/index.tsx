import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  FileEdit,
  RefreshCw,
  CheckCircle2,
  PlusCircle,
  Loader2,
  ShieldAlert,
  Trash2,
  Users,
  Play,
  XCircle,
  Clock,
  Zap,
  Search,
  Plus,
  UserCheck,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  BloqueHorarioRow,
  ColaMatriculaRow,
  EstudianteRow,
  MatriculaConsultaResponse,
  OfertaEstudianteResponse,
  SeccionVacanteRow,
} from '../../types/modules';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';

type TabMat = 'cola' | 'vacantes' | 'manual';

const BuildingIcon = Building2;

const DIAS_SEMANA: BloqueHorarioRow['dia_semana'][] = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
];

const DIA_SHORT: Record<string, string> = {
  LUNES: 'Lun',
  MARTES: 'Mar',
  MIERCOLES: 'Mié',
  JUEVES: 'Jue',
  VIERNES: 'Vie',
  SABADO: 'Sáb',
};

function hhmm(timeStr: string): string {
  return (timeStr || '').slice(0, 5);
}

function toMinutes(timeStr: string): number {
  const parts = (timeStr || '00:00').split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

export const CentroMatriculaView: React.FC = () => {
  const showToast = useToastStore((s) => s.showToast);
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const idPeriodo = selectedPeriodoId ?? periodos[0]?.id_periodo ?? 2;

  const [activeTab, setActiveTab] = useState<TabMat>('cola');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [cola, setCola] = useState<ColaMatriculaRow[]>([]);
  const [colaConfig, setColaConfig] = useState<{
    modo: 'AUTOMATICO' | 'MANUAL';
    minutosTurno: number;
    maxSimultaneos: number;
  }>({
    modo: 'AUTOMATICO',
    minutosTurno: 2,
    maxSimultaneos: 1,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [vacantes, setVacantes] = useState<SeccionVacanteRow[]>([]);
  const [estudiantes, setEstudiantes] = useState<EstudianteRow[]>([]);
  const [bloquesPeriodo, setBloquesPeriodo] = useState<BloqueHorarioRow[]>([]);

  // Filtros Vacantes
  const [vacCiclo, setVacCiclo] = useState('ALL');
  const [vacQuery, setVacQuery] = useState('');
  const [ampliarModalOpen, setAmpliarModalOpen] = useState(false);
  const [ampliarTarget, setAmpliarTarget] = useState<SeccionVacanteRow | null>(null);
  const [ampliarCupos, setAmpliarCupos] = useState(5);

  // Tab 3: Matrícula Manual y Excepciones
  const [manualStudentQuery, setManualStudentQuery] = useState('');
  const [manualOfertaFilter, setManualOfertaFilter] = useState('');
  const [manualEstId, setManualEstId] = useState<number>(0);
  const [manualLoading, setManualLoading] = useState(false);
  const [manualConsulta, setManualConsulta] = useState<MatriculaConsultaResponse | null>(null);
  const [manualOferta, setManualOferta] = useState<OfertaEstudianteResponse | null>(null);
  const [selectedSecciones, setSelectedSecciones] = useState<number[]>([]);
  const [bypassSobrepaso, setBypassSobrepaso] = useState(false);
  const [bypassCruce, setBypassCruce] = useState(false);
  const [numeroRd, setNumeroRd] = useState('');

  // Modal Excepción a matrícula existente
  const [excepModalOpen, setExcepModalOpen] = useState(false);
  const [excepForm, setExcepForm] = useState({
    tipoExcepcion: 'CRUCE_HORARIO' as
      | 'CRUCE_HORARIO'
      | 'DEUDA_PENDIENTE'
      | 'REQUISITO_MEDICO'
      | 'CREDITOS_EXTRAS',
    numeroRd: `RD-${new Date().getFullYear()}-001`,
    creditosExtra: 2,
    descripcion: '',
  });

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [rCola, rCfg, rVac, rEst, rBlq] = await Promise.all([
        api.get<ApiResponse<ColaMatriculaRow[]>>(`/enrollment/cola/${idPeriodo}`),
        api
          .get<
            ApiResponse<{ modo: 'AUTOMATICO' | 'MANUAL'; minutosTurno: number; maxSimultaneos: number }>
          >('/enrollment/cola/config')
          .catch(() => null),
        api.get<ApiResponse<SeccionVacanteRow[]>>(`/schedules/vacantes/${idPeriodo}`),
        api.get<ApiResponse<EstudianteRow[]>>('/students'),
        api
          .get<ApiResponse<BloqueHorarioRow[]>>(`/schedules/bloques/${idPeriodo}`)
          .catch(() => null),
      ]);

      if (rCola.data?.ok && rCola.data.data) setCola(rCola.data.data);
      if (rCfg?.data?.ok && rCfg.data.data) setColaConfig(rCfg.data.data);
      if (rVac.data?.ok && rVac.data.data) setVacantes(rVac.data.data);
      if (rEst.data?.ok && rEst.data.data) {
        setEstudiantes(rEst.data.data);
      }
      if (rBlq?.data?.ok && rBlq.data.data) {
        setBloquesPeriodo(rBlq.data.data);
      } else {
        setBloquesPeriodo([]);
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar el centro de matrícula.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [idPeriodo, showToast]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (activeTab !== 'cola' || colaConfig.modo !== 'AUTOMATICO' || !idPeriodo) return;
    const timer = window.setInterval(async () => {
      try {
        const rCola = await api.get<ApiResponse<ColaMatriculaRow[]>>(`/enrollment/cola/${idPeriodo}`);
        if (rCola.data?.ok && rCola.data.data) setCola(rCola.data.data);
      } catch {
        // Auto-refresco silencioso en modo automático
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [activeTab, colaConfig.modo, idPeriodo]);

  const loadManualStudent = useCallback(
    async (idEst: number) => {
      if (!idEst) return;
      setManualLoading(true);
      setSelectedSecciones([]);
      try {
        const [rCon, rOf] = await Promise.all([
          api.get<ApiResponse<MatriculaConsultaResponse>>(
            `/enrollment/consultar/${idEst}/${idPeriodo}`
          ),
          api.get<ApiResponse<OfertaEstudianteResponse>>(
            `/enrollment/oferta/${idEst}/${idPeriodo}`
          ),
        ]);
        if (rCon.data?.ok) setManualConsulta(rCon.data.data ?? null);
        if (rOf.data?.ok) setManualOferta(rOf.data.data ?? null);
      } catch (err) {
        showToast(extractApiError(err, 'Error al consultar matrícula del estudiante.'), 'error');
      } finally {
        setManualLoading(false);
      }
    },
    [idPeriodo, showToast]
  );

  useEffect(() => {
    if (activeTab === 'manual' && manualEstId > 0) {
      loadManualStudent(manualEstId);
    }
  }, [activeTab, manualEstId, loadManualStudent]);

  const filteredVacantes = useMemo(() => {
    const q = vacQuery.trim().toLowerCase();
    return vacantes.filter((v) => {
      if (vacCiclo !== 'ALL' && String(v.ciclo ?? '') !== vacCiclo) return false;
      if (!q) return true;
      return (
        v.codigo_curso.toLowerCase().includes(q) ||
        v.curso.toLowerCase().includes(q) ||
        v.docente.toLowerCase().includes(q)
      );
    });
  }, [vacantes, vacCiclo, vacQuery]);

  // Ampliar vacantes + promover espera
  const handleAmpliarVacantes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ampliarTarget) return;
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/schedules/secciones/guardar', {
        accion: 'AMPLIAR_VACANTES',
        idSeccion: ampliarTarget.id_seccion,
        vacantesExtra: ampliarCupos,
      });
      showToast(
        data.message || `Vacantes ampliadas (+${ampliarCupos}) y lista de espera promovida.`,
        'success'
      );
      setAmpliarModalOpen(false);
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'Error al ampliar vacantes.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePromoverEspera = async (idSeccion: number) => {
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/espera/promover', { idSeccion });
      showToast(data.message || 'Lista de espera procesada.', 'success');
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo promover la lista de espera.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // Acciones Cola 1 (Dar pase / No dar pase / Atender siguiente / Finalizar)
  const handleAtenderSiguiente = async () => {
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/cola/atender-siguiente', {
        idPeriodo,
        maxEnTurno: 30,
      });
      showToast(data.message || 'Turno habilitado en Cola 1.', 'success');
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo habilitar al siguiente en la cola.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDarPase = async (idCola: number) => {
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/cola/dar-pase', { idCola });
      showToast(data.message || 'Pase otorgado. El estudiante ya puede matricularse.', 'success');
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo otorgar el pase en Cola 1.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleNoDarPase = async (idEstudiante: number) => {
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/cola/abandonar', {
        idEstudiante,
        idPeriodo,
      });
      showToast(data.message || 'Pase denegado / retirado de Cola 1.', 'info');
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo retirar el pase del estudiante.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveColaConfig = async (nextModo?: 'AUTOMATICO' | 'MANUAL') => {
    const modoFinal = nextModo ?? colaConfig.modo;
    const minFinal = Math.max(1, Math.min(30, Number(colaConfig.minutosTurno) || 2));
    const simFinal = Math.max(1, Math.min(10, Number(colaConfig.maxSimultaneos) || 1));
    setSavingConfig(true);
    try {
      const { data } = await api.post<
        ApiResponse<{ modo: 'AUTOMATICO' | 'MANUAL'; minutosTurno: number; maxSimultaneos: number }>
      >('/enrollment/cola/config', {
        modo: modoFinal,
        minutosTurno: minFinal,
        maxSimultaneos: simFinal,
        idPeriodo,
      });
      if (data?.data) {
        setColaConfig(data.data);
      }
      showToast(
        modoFinal === 'AUTOMATICO'
          ? `Cola 1 en modo AUTOMÁTICO (turnos de ${minFinal} min · ${simFinal} simultáneo/s).`
          : 'Cola 1 en modo MANUAL (el administrador otorga cada pase).',
        'success'
      );
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo actualizar la configuración de Cola 1.'), 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleFinalizarCola = async (idCola: number) => {
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/cola/finalizar', {
        idCola,
        idPeriodo,
      });
      showToast(data.message || 'Turno finalizado.', 'success');
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo finalizar el turno.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const enTurnoCount = useMemo(
    () => cola.filter((c) => c.estado_cola === 'EN_TURNO').length,
    [cola]
  );
  const enEsperaCount = useMemo(
    () => cola.filter((c) => c.estado_cola === 'EN_ESPERA').length,
    [cola]
  );
  const seccionesCriticasCount = useMemo(
    () => vacantes.filter((v) => v.semaforo_vacantes !== 'DISPONIBLE').length,
    [vacantes]
  );

  // Acciones Tab 3 (Matrícula Manual)
  const filteredManualStudents = useMemo(() => {
    const q = manualStudentQuery.trim().toLowerCase();
    if (!q) return estudiantes.slice(0, 8);
    return estudiantes
      .filter(
        (e) =>
          e.codigo_universitario.toLowerCase().includes(q) ||
          e.dni.includes(q) ||
          e.estudiante.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [estudiantes, manualStudentQuery]);

  const handleSelectManualStudent = (est: EstudianteRow) => {
    setManualEstId(est.id_estudiante);
    loadManualStudent(est.id_estudiante);
  };

  const toggleSeccionManual = (idSec: number) => {
    const oferta = manualOferta?.oferta || [];
    const targetSec = oferta.find((o) => o.id_seccion === idSec);
    setSelectedSecciones((prev) => {
      if (prev.includes(idSec)) {
        return prev.filter((id) => id !== idSec);
      }
      const sameCourseIds = targetSec
        ? new Set(
            oferta
              .filter((o) => o.id_curso === targetSec.id_curso)
              .map((o) => o.id_seccion)
          )
        : new Set<number>();
      return [...prev.filter((id) => !sameCourseIds.has(id)), idSec];
    });
  };

  const manualCicloObjetivo = Number(
    manualOferta?.estudiante?.ciclo_objetivo ??
      manualOferta?.estudiante?.ciclo_actual ??
      estudiantes.find((e) => e.id_estudiante === manualEstId)?.ciclo_actual ??
      1
  );

  const manualCreditosMax = Number(manualOferta?.estudiante?.creditos_permitidos ?? 22);
  const manualCreditosBase = Number(
    manualOferta?.estudiante?.creditos_base_ciclo ?? manualCreditosMax
  );
  const manualCreditosBono = Number(manualOferta?.estudiante?.creditos_bono_merito ?? 0);

  const manualOfertaFiltered = useMemo(() => {
    const base = (manualOferta?.oferta ?? [])
      .filter((o) => Number(o.ya_aprobado ?? 0) !== 1)
      .sort((a, b) => {
        const aDes = Number(a.veces_desaprobado ?? 0) > 0 || a.ciclo < manualCicloObjetivo ? 0 : a.ciclo === manualCicloObjetivo ? 1 : 2;
        const bDes = Number(b.veces_desaprobado ?? 0) > 0 || b.ciclo < manualCicloObjetivo ? 0 : b.ciclo === manualCicloObjetivo ? 1 : 2;
        if (aDes !== bDes) return aDes - bDes;
        if (a.ciclo !== b.ciclo) return a.ciclo - b.ciclo;
        return a.codigo_curso.localeCompare(b.codigo_curso);
      });
    const q = manualOfertaFilter.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.codigo_curso.toLowerCase().includes(q) ||
        o.curso.toLowerCase().includes(q) ||
        o.docente.toLowerCase().includes(q) ||
        o.codigo_seccion.toLowerCase().includes(q)
    );
  }, [manualOferta, manualOfertaFilter, manualCicloObjetivo]);

  const manualSelectedCourses = useMemo(() => {
    const oferta = manualOferta?.oferta || [];
    return oferta.filter((o) => selectedSecciones.includes(o.id_seccion));
  }, [manualOferta, selectedSecciones]);

  const selectedCreditsSum = useMemo(
    () => manualSelectedCourses.reduce((s, o) => s + Number(o.creditos), 0),
    [manualSelectedCourses]
  );

  const hasActiveExistingMatricula = Boolean(
    manualConsulta?.cabecera && manualConsulta.cabecera.estado_matricula !== 'ANULADA'
  );

  const manualActiveSectionIds = useMemo(() => {
    if (hasActiveExistingMatricula) {
      return new Set(
        (manualConsulta?.cursos ?? [])
          .filter((c) => c.estado_curso !== 'RETIRADO')
          .map((c) => c.id_seccion)
      );
    }
    return new Set(selectedSecciones);
  }, [hasActiveExistingMatricula, manualConsulta, selectedSecciones]);

  const manualScheduleBlocks = useMemo(
    () => bloquesPeriodo.filter((b) => manualActiveSectionIds.has(b.id_seccion)),
    [bloquesPeriodo, manualActiveSectionIds]
  );

  const manualConflictingBlockIds = useMemo(() => {
    const conflicts = new Set<number>();
    for (let i = 0; i < manualScheduleBlocks.length; i += 1) {
      const a = manualScheduleBlocks[i];
      const aIni = toMinutes(a.hora_inicio);
      const aFin = toMinutes(a.hora_fin);
      for (let j = i + 1; j < manualScheduleBlocks.length; j += 1) {
        const b = manualScheduleBlocks[j];
        if (a.dia_semana !== b.dia_semana) continue;
        const bIni = toMinutes(b.hora_inicio);
        const bFin = toMinutes(b.hora_fin);
        if (aIni < bFin && aFin > bIni) {
          conflicts.add(a.id_horario);
          conflicts.add(b.id_horario);
        }
      }
    }
    return conflicts;
  }, [manualScheduleBlocks]);

  const handleRegistrarManual = async () => {
    if (!idPeriodo) {
      showToast('Seleccione un periodo académico primero.', 'warning');
      return;
    }
    if (!manualEstId || selectedSecciones.length === 0) {
      showToast('Seleccione al menos una sección para matricular.', 'warning');
      return;
    }
    if ((bypassSobrepaso || bypassCruce) && !numeroRd.trim()) {
      showToast('Ingrese el N° de Resolución RD para autorizar sobrecupo o cruce.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/registrar-completa', {
        idEstudiante: manualEstId,
        idPeriodo,
        secciones: selectedSecciones,
        autorizarSobrepaso: bypassSobrepaso ? 1 : 0,
        autorizarCruce: bypassCruce ? 1 : 0,
        numeroRd: numeroRd.trim() || undefined,
      });
      showToast(data.message || 'Matrícula manual registrada exitosamente.', 'success');
      await Promise.all([loadManualStudent(manualEstId), loadBase()]);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo registrar la matrícula manual.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmarMatricula = async () => {
    const idMat = manualConsulta?.cabecera?.id_matricula;
    if (!idMat) return;
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/confirmar', { idMatricula: idMat });
      showToast(data.message || 'Matrícula confirmada.', 'success');
      await loadManualStudent(manualEstId);
    } catch (err) {
      showToast(extractApiError(err, 'Error al confirmar matrícula.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAnularMatricula = async () => {
    const idMat = manualConsulta?.cabecera?.id_matricula;
    if (!idMat) return;
    if (!window.confirm('¿Seguro de anular completamente esta matrícula?')) return;
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/anular', {
        idMatricula: idMat,
        motivo: 'Anulación administrativa desde Centro de Control',
      });
      showToast(data.message || 'Matrícula anulada.', 'success');
      await Promise.all([loadManualStudent(manualEstId), loadBase()]);
    } catch (err) {
      showToast(extractApiError(err, 'Error al anular matrícula.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRetirarCurso = async (idSeccion: number) => {
    const idMat = manualConsulta?.cabecera?.id_matricula;
    if (!idMat) return;
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/curso/retirar', {
        idMatricula: idMat,
        idSeccion,
        motivo: 'Retiro administrativo desde Centro de Control',
      });
      showToast(data.message || 'Curso retirado.', 'success');
      await Promise.all([loadManualStudent(manualEstId), loadBase()]);
    } catch (err) {
      showToast(extractApiError(err, 'Error al retirar curso.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAplicarExcepcion = async (e: React.FormEvent) => {
    e.preventDefault();
    const idMat = manualConsulta?.cabecera?.id_matricula;
    if (!idMat) return;
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse>('/enrollment/excepcion', {
        idMatricula: idMat,
        tipoExcepcion: excepForm.tipoExcepcion,
        numeroRd: excepForm.numeroRd.trim(),
        creditosExtra: excepForm.creditosExtra,
        descripcion: excepForm.descripcion.trim(),
      });
      showToast(data.message || 'Excepción aplicada a la matrícula.', 'success');
      setExcepModalOpen(false);
      await loadManualStudent(manualEstId);
    } catch (err) {
      showToast(extractApiError(err, 'Error al aplicar excepción.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const manualStudentInfo = estudiantes.find((e) => e.id_estudiante === manualEstId);

  return (
    <div className="space-y-6">
      {/* Header + 3 Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-[#0A2540] tracking-tight">
                Centro de Matrícula y Colas
              </h1>
              <Badge color="blue">Cola 1 · Lista de Espera · Manual</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Control de pases de matrícula (Cola 1), vacantes con Lista de Espera (Cola 2) y matrícula especial con resolución RD.
            </p>
          </div>
          <button
            type="button"
            onClick={loadBase}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow-xs self-start md:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refrescar Datos
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('cola')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'cola'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            1. Cola de Matrícula (Cola 1)
            {enEsperaCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-900">
                {enEsperaCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vacantes')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'vacantes'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BuildingIcon className="w-4 h-4" />
            2. Vacantes y Lista de Espera (Cola 2)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'manual'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileEdit className="w-4 h-4" />
            3. Matrícula Especial / Manual
            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-500 text-white">
              Admin
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: COLA DE MATRÍCULA (COLA 1) */}
      {activeTab === 'cola' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-emerald-700">En Turno (Con pase)</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{enTurnoCount}</div>
              <div className="text-[11px] text-slate-500">Habilitados para confirmar matrícula</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-amber-700">En Espera</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{enEsperaCount}</div>
              <div className="text-[11px] text-slate-500">Esperando autorización de pase</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-blue-700">Secciones Críticas</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{seccionesCriticasCount}</div>
              <div className="text-[11px] text-slate-500">Cupo lleno o en riesgo</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-[#0A2540]">
                    Control de Turnos y Pases de Matrícula (Cola 1)
                  </h3>
                  <Badge color={colaConfig.modo === 'AUTOMATICO' ? 'emerald' : 'amber'} dot>
                    {colaConfig.modo === 'AUTOMATICO'
                      ? `AUTOMÁTICO · ${colaConfig.minutosTurno} min`
                      : 'MANUAL · PASE ADMIN'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {colaConfig.modo === 'AUTOMATICO'
                    ? 'Asigna turno automático con temporizador al alumno. Al confirmar matrícula o vencer el tiempo, habilita al siguiente.'
                    : 'Otorgue pase individual con Dar pase, deniegue con No dar pase, o habilite el siguiente turno en orden.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={savingConfig || busy}
                  onClick={() =>
                    handleSaveColaConfig(colaConfig.modo === 'AUTOMATICO' ? 'MANUAL' : 'AUTOMATICO')
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border shadow-xs transition disabled:opacity-50 ${
                    colaConfig.modo === 'AUTOMATICO'
                      ? 'bg-[#0A2540] text-white border-[#0A2540] hover:bg-[#133B66]'
                      : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  {colaConfig.modo === 'AUTOMATICO'
                    ? 'Modo Automático (Cambiar a Manual)'
                    : 'Modo Manual (Cambiar a Automático)'}
                </button>

                {colaConfig.modo === 'MANUAL' && (
                  <button
                    type="button"
                    disabled={busy || enEsperaCount === 0}
                    onClick={handleAtenderSiguiente}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Atender siguiente
                  </button>
                )}
              </div>
            </div>

            {colaConfig.modo === 'AUTOMATICO' && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                  <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Cola automática activa (actualización en vivo cada 4s). El contador corre desde que el estudiante recibe el turno.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 font-bold text-slate-700">
                    <span>Tiempo/turno (min):</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={colaConfig.minutosTurno}
                      onChange={(e) =>
                        setColaConfig((prev) => ({
                          ...prev,
                          minutosTurno: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-emerald-300 bg-white text-center font-mono font-bold text-slate-900"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 font-bold text-slate-700">
                    <span>Simultáneos:</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={colaConfig.maxSimultaneos}
                      onChange={(e) =>
                        setColaConfig((prev) => ({
                          ...prev,
                          maxSimultaneos: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-emerald-300 bg-white text-center font-mono font-bold text-slate-900"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={savingConfig}
                    onClick={() => handleSaveColaConfig()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                  >
                    {savingConfig ? 'Guardando...' : 'Aplicar'}
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Posición</th>
                    <th className="py-3 px-4">Estudiante</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                    <th className="py-3 px-4 text-center">Espera (min)</th>
                    <th className="py-3 px-4">Ingreso / Turno</th>
                    <th className="py-3 px-4 text-right">Decisión Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cola.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No hay estudiantes en la Cola 1 para este periodo.
                      </td>
                    </tr>
                  ) : (
                    cola.map((c) => (
                      <tr key={c.id_cola} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-extrabold text-[#0A2540]">
                          #{c.posicion}
                          {Number(c.priorizado) === 1 && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                              VIP
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{c.estudiante}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {c.codigo_universitario}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge
                            color={
                              c.estado_cola === 'EN_TURNO'
                                ? 'emerald'
                                : c.estado_cola === 'EN_ESPERA'
                                  ? 'amber'
                                  : c.estado_cola === 'FINALIZADO'
                                    ? 'blue'
                                    : 'rose'
                            }
                          >
                            {c.estado_cola}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-semibold">
                          {c.minutos_espera}m
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                          <div>Ing: {c.hora_ingreso}</div>
                          {c.hora_turno && (
                            <div className="text-emerald-700 font-bold">Pase: {c.hora_turno}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          {c.estado_cola === 'EN_ESPERA' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDarPase(c.id_cola)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Dar pase
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleNoDarPase(c.id_estudiante)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                No dar pase
                              </button>
                            </>
                          )}
                          {c.estado_cola === 'EN_TURNO' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleFinalizarCola(c.id_cola)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold"
                              >
                                Finalizar
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleNoDarPase(c.id_estudiante)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold"
                              >
                                Quitar pase
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VACANTES Y LISTA DE ESPERA */}
      {activeTab === 'vacantes' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-[#0A2540]">
                Consulta y Disponibilidad de Vacantes
              </h3>
              <p className="text-xs text-slate-500">
                Semáforo en tiempo real y promoción de Lista de Espera (Cola 2) al ampliar cupos.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={vacCiclo}
                onChange={(e) => setVacCiclo(e.target.value)}
                className="py-1.5 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="ALL">Todos los Ciclos</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((c) => (
                  <option key={c} value={String(c)}>
                    Ciclo {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={vacQuery}
                onChange={(e) => setVacQuery(e.target.value)}
                placeholder="Buscar curso o docente..."
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-52"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Código / Asignatura</th>
                  <th className="py-3 px-4 text-center">Sección</th>
                  <th className="py-3 px-4">Docente</th>
                  <th className="py-3 px-4 text-center">Cap. Total</th>
                  <th className="py-3 px-4 text-center">Ocupadas</th>
                  <th className="py-3 px-4 text-center">Disponibles</th>
                  <th className="py-3 px-4 min-w-[180px]">Ocupación & Espera</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVacantes.map((v) => {
                  const pct = Math.min(100, Number(v.porcentaje_ocupacion || 0));
                  const isLlena = v.semaforo_vacantes === 'LLENA';
                  const isCrit = v.semaforo_vacantes === 'CRITICO';
                  return (
                    <tr key={v.id_seccion} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{v.curso}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {v.codigo_curso} • {v.codigo_aula} • {v.creditos} Cr.
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold">
                        {v.codigo_seccion}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{v.docente}</td>
                      <td className="py-3 px-4 text-center font-mono font-bold">
                        {v.capacidad_total}
                        {v.vacantes_extra > 0 && (
                          <span className="text-[10px] text-blue-600 block">
                            (+{v.vacantes_extra} ext)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold">
                        {v.vacantes_ocupadas}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-extrabold">
                        <span
                          className={
                            isLlena
                              ? 'text-rose-600'
                              : isCrit
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }
                        >
                          {v.vacantes_disponibles} libres
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span
                            className={`font-mono font-bold ${
                              isLlena
                                ? 'text-rose-600'
                                : isCrit
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {pct.toFixed(1)}% ({v.semaforo_vacantes})
                          </span>
                          {v.en_lista_espera > 0 && (
                            <span className="text-rose-700 font-bold">
                              {v.en_lista_espera} en espera
                            </span>
                          )}
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isLlena
                                ? 'bg-rose-600'
                                : isCrit
                                ? 'bg-amber-500'
                                : 'bg-emerald-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setAmpliarTarget(v);
                            setAmpliarCupos(5);
                            setAmpliarModalOpen(true);
                          }}
                          className="px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Ampliar Cupos
                        </button>
                        {v.en_lista_espera > 0 && v.vacantes_disponibles > 0 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePromoverEspera(v.id_seccion)}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg"
                          >
                            Promover Espera
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MATRÍCULA MANUAL Y EXCEPCIONES */}
      {activeTab === 'manual' && (
        <div className="space-y-5">
          {/* Bloque 1: Buscador de Estudiante estilo Rectificaciones */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0A2540]">
                  Estación de Matrícula Manual y Excepciones
                </h3>
                <p className="text-xs text-slate-500">
                  Busque al estudiante por código universitario, DNI o apellidos para armar su horario o gestionar su matrícula existente.
                </p>
              </div>
              {manualStudentInfo && (
                <button
                  type="button"
                  onClick={() => loadManualStudent(manualStudentInfo.id_estudiante)}
                  disabled={manualLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 self-start"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${manualLoading ? 'animate-spin' : ''}`} />
                  Recargar estudiante
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualStudentQuery}
                  onChange={(e) => setManualStudentQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredManualStudents.length > 0) {
                      e.preventDefault();
                      handleSelectManualStudent(filteredManualStudents[0]);
                    }
                  }}
                  placeholder="Escribir código universitario, DNI o nombres / apellidos del estudiante..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-[#0A2540]"
                />
              </div>

              {filteredManualStudents.length === 0 ? (
                <div className="text-xs text-slate-500 py-1">
                  No se encontraron estudiantes que coincidan con &ldquo;{manualStudentQuery}&rdquo;.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {filteredManualStudents.map((est) => {
                    const active = manualEstId === est.id_estudiante;
                    return (
                      <button
                        key={est.id_estudiante}
                        type="button"
                        onClick={() => handleSelectManualStudent(est)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-[#0A2540] text-white border-[#0A2540] shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-[#0A2540]/50'
                        }`}
                      >
                        <span className="font-mono font-bold mr-1.5">{est.codigo_universitario}</span>
                        {est.estudiante}
                        <span className={`ml-1.5 text-[10px] ${active ? 'text-amber-300' : 'text-slate-400'}`}>
                          ({est.codigo_escuela})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {manualStudentInfo && (
              <div className="rounded-2xl border border-[#0A2540]/15 bg-[#0A2540]/[0.03] p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#0A2540] text-white">
                      {manualStudentInfo.codigo_universitario}
                    </span>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {manualStudentInfo.estudiante}
                    </h2>
                    <Badge color={manualStudentInfo.estado_academico === 'REGULAR' ? 'emerald' : 'amber'}>
                      {manualStudentInfo.estado_academico}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {manualStudentInfo.escuela} · Ciclo {manualStudentInfo.ciclo_actual} · Plan{' '}
                    {manualStudentInfo.codigo_plan} · PPA:{' '}
                    <strong className="font-mono">{manualStudentInfo.promedio_ponderado}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <Badge color={manualStudentInfo.apto_medico ? 'emerald' : 'rose'}>
                    {manualStudentInfo.apto_medico ? 'Apto Médico' : 'Sin Apto Médico'}
                  </Badge>
                  <Badge color={Number(manualStudentInfo.saldo_deuda_pendiente) > 0 ? 'amber' : 'emerald'}>
                    Deuda: S/. {Number(manualStudentInfo.saldo_deuda_pendiente || 0).toFixed(2)}
                  </Badge>
                  <div className="bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                    <span className="text-slate-400 uppercase font-bold text-[10px] mr-1.5">Créditos máx:</span>
                    <span className="font-extrabold text-[#0A2540]">
                      {hasActiveExistingMatricula
                        ? `${manualConsulta?.cabecera?.total_creditos ?? 0} / ${manualCreditosMax}`
                        : `${selectedCreditsSum} / ${manualCreditosMax}`}
                    </span>
                    <span className="ml-1.5 text-[10px] font-semibold text-slate-500">
                      {manualCreditosBono > 0
                        ? `(Base ${manualCreditosBase} + ${manualCreditosBono} mérito)`
                        : `(Base ciclo ${manualCreditosBase})`}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {!manualEstId || !manualStudentInfo ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-500 text-sm">
              <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              Busque y seleccione un estudiante arriba para cargar su oferta académica, horario semanal y matrícula manual.
            </div>
          ) : manualLoading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0A2540]" />
              Cargando oferta y horario de {manualStudentInfo.estudiante}...
            </div>
          ) : hasActiveExistingMatricula && manualConsulta?.cabecera ? (
            /* Matrícula ya existente en el periodo con Horario Semanal */
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#0A2540]">
                        Matrícula Existente #{manualConsulta.cabecera.nro_constancia}
                      </h3>
                      <Badge
                        color={
                          manualConsulta.cabecera.estado_matricula === 'CONFIRMADA'
                            ? 'emerald'
                            : 'amber'
                        }
                        dot
                      >
                        {manualConsulta.cabecera.estado_matricula}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tipo: {manualConsulta.cabecera.tipo_matricula} • Total:{' '}
                      <strong>{manualConsulta.cabecera.total_creditos} Cr.</strong>
                      {manualConsulta.cabecera.creditos_adicionales > 0 &&
                        ` (+${manualConsulta.cabecera.creditos_adicionales} Cr. por excepción)`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExcepModalOpen(true)}
                      className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5"
                    >
                      <ShieldAlert className="w-4 h-4 text-amber-700" />
                      Aplicar Excepción RD
                    </button>
                    {manualConsulta.cabecera.estado_matricula === 'PENDIENTE' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleConfirmarMatricula}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold"
                      >
                        Confirmar Matrícula
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAnularMatricula}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold"
                    >
                      Anular Matrícula
                    </button>
                  </div>
                </div>

                {/* Horario Semanal Actual */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#0A2540]" />
                      Horario Semanal Matriculado ({manualScheduleBlocks.length} bloques)
                    </h4>
                  </div>
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {DIAS_SEMANA.map((dia) => {
                      const dayBlocks = manualScheduleBlocks
                        .filter((b) => b.dia_semana === dia)
                        .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
                      return (
                        <div key={dia} className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 min-h-[96px]">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0A2540] border-b border-slate-200 pb-1 mb-2">
                            {DIA_SHORT[dia] ?? dia} ({dayBlocks.length})
                          </div>
                          <div className="space-y-1.5">
                            {dayBlocks.length === 0 ? (
                              <div className="text-[11px] text-slate-400 italic py-1">Sin clases</div>
                            ) : (
                              dayBlocks.map((b) => (
                                <div
                                  key={b.id_horario}
                                  className="p-2 rounded-lg bg-white border-l-4 border-l-[#0A2540] border border-slate-200 shadow-xs"
                                >
                                  <div className="text-[10px] font-mono font-bold text-[#0A2540]">
                                    {hhmm(b.hora_inicio)} – {hhmm(b.hora_fin)} · {b.codigo_aula}
                                  </div>
                                  <div className="text-[11px] font-bold text-slate-800 leading-tight mt-0.5">
                                    {b.codigo_curso} ({b.codigo_seccion})
                                  </div>
                                  <div className="text-[10px] text-slate-500 truncate">{b.curso}</div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Código</th>
                      <th className="py-2.5 px-3">Asignatura</th>
                      <th className="py-2.5 px-3 text-center">Sección</th>
                      <th className="py-2.5 px-3 text-center">Créditos</th>
                      <th className="py-2.5 px-3">Estado</th>
                      <th className="py-2.5 px-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {manualConsulta.cursos.map((cur) => (
                      <tr key={cur.id_detalle}>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                          {cur.codigo_curso}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{cur.nombre_curso}</td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {cur.codigo_seccion} ({cur.codigo_aula})
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold">{cur.creditos}</td>
                        <td className="py-2.5 px-3">
                          <Badge color={cur.estado_curso === 'INSCRITO' ? 'emerald' : 'rose'}>
                            {cur.estado_curso}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {cur.estado_curso === 'INSCRITO' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRetirarCurso(cur.id_seccion)}
                              className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded border border-rose-200 inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              Retirar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Bloque 2: Bento Grid 12 columnas estilo Rectificaciones para nueva matrícula */
            <div className="space-y-4">
              {manualConsulta?.cabecera?.estado_matricula === 'ANULADA' && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  La matrícula anterior (#{manualConsulta.cabecera.nro_constancia}) figura como ANULADA. Puede registrar una nueva matrícula manual aquí abajo.
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* IZQUIERDA: OFERTA ACADÉMICA DISPONIBLE (5 cols) */}
                <div className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden shadow-xs">
                  <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Oferta Académica Disponible ({manualOfertaFiltered.length})
                      </h3>
                    </div>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={manualOfertaFilter}
                        onChange={(e) => setManualOfertaFilter(e.target.value)}
                        placeholder="Filtrar curso, código, sección o docente..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#0A2540]"
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                    {manualOfertaFiltered.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        No hay cursos en la oferta para mostrar.
                      </div>
                    ) : (
                      manualOfertaFiltered.map((o) => {
                        const isSelected = selectedSecciones.includes(o.id_seccion);
                        const hasVacantes = Number(o.vacantes_libres) > 0;
                        const cumplePrereq = Number(o.cumple_prerrequisitos) === 1;
                        const replacedCourseCredits = manualSelectedCourses
                          .filter((s) => s.id_curso === o.id_curso)
                          .reduce((sum, s) => sum + Number(s.creditos), 0);
                        const excedeCreditos =
                          !isSelected &&
                          selectedCreditsSum - replacedCourseCredits + Number(o.creditos) >
                            manualCreditosMax;
                        const vecesDesapr = Number(o.veces_desaprobado ?? 0);
                        const isAdelanto = o.ciclo > manualCicloObjetivo && vecesDesapr === 0;

                        return (
                          <div
                            key={o.id_seccion}
                            className={`p-3.5 transition space-y-2 ${
                              isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                    {o.codigo_curso}
                                  </span>
                                  <Badge color="blue">Sec. {o.codigo_seccion}</Badge>
                                  {vecesDesapr > 0 && (
                                    <Badge color="rose">
                                      Jalado · {vecesDesapr === 1 ? '2da vez' : '3ra+ vez'}
                                    </Badge>
                                  )}
                                  {isAdelanto && <Badge color="amber">Adelanto</Badge>}
                                  {excedeCreditos && !bypassSobrepaso && (
                                    <Badge color="rose">Excede créditos</Badge>
                                  )}
                                  <span className="text-[11px] text-slate-500 font-semibold">
                                    Ciclo {o.ciclo} · {o.creditos} cr.
                                  </span>
                                </div>
                                <div className="text-xs font-bold text-slate-900 mt-1">{o.curso}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {o.docente} · {o.codigo_aula}
                                </div>
                                <div className="text-[11px] font-mono text-[#0A2540] mt-0.5">
                                  {o.horario_resumen || 'Horario por definir'}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <Badge color={hasVacantes ? 'emerald' : 'rose'}>
                                  {o.vacantes_libres} lib.
                                </Badge>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                              <span
                                className={`text-[11px] font-semibold ${
                                  cumplePrereq ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {cumplePrereq ? '✓ Prerrequisitos OK' : '✗ Sin prerrequisitos'}
                              </span>

                              <div className="flex items-center gap-1.5">
                                {isSelected ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleSeccionManual(o.id_seccion)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold hover:bg-rose-100"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Quitar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={
                                      busy ||
                                      !hasVacantes ||
                                      !cumplePrereq ||
                                      (excedeCreditos && !bypassSobrepaso)
                                    }
                                    title={
                                      excedeCreditos && !bypassSobrepaso
                                        ? `Supera ${manualCreditosMax} cr. (active Autorizar Sobrepaso RD si aplica)`
                                        : undefined
                                    }
                                    onClick={() => toggleSeccionManual(o.id_seccion)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A2540] text-white text-[11px] font-bold hover:bg-[#133B66] disabled:opacity-45"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Seleccionar
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* DERECHA: HORARIO SEMANAL EN VIVO + SELECCIONADOS + EXCEPCIONES (7 cols) */}
                <div className="xl:col-span-7 space-y-5">
                  {/* Horario Semanal en Vivo */}
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                    <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#0A2540]" />
                        Horario Semanal en Vivo ({manualScheduleBlocks.length} bloques)
                      </h3>
                      {manualConflictingBlockIds.size > 0 && (
                        <Badge color={bypassCruce ? 'amber' : 'rose'}>
                          {bypassCruce
                            ? 'Cruce horario autorizado con RD'
                            : 'Cruce horario detectado'}
                        </Badge>
                      )}
                    </div>

                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {DIAS_SEMANA.map((dia) => {
                        const dayBlocks = manualScheduleBlocks
                          .filter((b) => b.dia_semana === dia)
                          .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
                        return (
                          <div
                            key={dia}
                            className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 min-h-[110px]"
                          >
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0A2540] border-b border-slate-200 pb-1 mb-2">
                              {DIA_SHORT[dia] ?? dia} ({dayBlocks.length})
                            </div>
                            <div className="space-y-1.5">
                              {dayBlocks.length === 0 ? (
                                <div className="text-[11px] text-slate-400 italic py-2">
                                  Sin clases
                                </div>
                              ) : (
                                dayBlocks.map((b) => {
                                  const hasConflict = manualConflictingBlockIds.has(b.id_horario);
                                  return (
                                    <div
                                      key={b.id_horario}
                                      className={`p-2 rounded-lg border-l-4 border shadow-xs ${
                                        hasConflict
                                          ? 'bg-rose-50 border-rose-200 border-l-rose-600'
                                          : 'bg-white border-slate-200 border-l-[#0A2540]'
                                      }`}
                                    >
                                      <div
                                        className={`text-[10px] font-mono font-bold ${
                                          hasConflict ? 'text-rose-700' : 'text-[#0A2540]'
                                        }`}
                                      >
                                        {hhmm(b.hora_inicio)} – {hhmm(b.hora_fin)} · {b.codigo_aula}
                                      </div>
                                      <div className="text-[11px] font-bold text-slate-800 leading-tight mt-0.5">
                                        {b.codigo_curso} ({b.codigo_seccion})
                                      </div>
                                      <div className="text-[10px] text-slate-500 truncate">
                                        {b.curso}
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cursos Seleccionados + Excepciones RD */}
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                    <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Cursos Seleccionados para Matrícula ({manualSelectedCourses.length})
                      </h3>
                      <div className="text-xs font-bold bg-blue-50 text-[#0A2540] px-3 py-1 rounded-lg border border-blue-200">
                        {selectedCreditsSum} / {manualCreditosMax} Cr.
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-2.5">Curso</th>
                            <th className="px-4 py-2.5">Sección / Aula</th>
                            <th className="px-4 py-2.5 text-center">Créd.</th>
                            <th className="px-4 py-2.5 text-right">Quitar</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {manualSelectedCourses.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                                Seleccione cursos en la columna izquierda para armar la matrícula y previsualizar el horario.
                              </td>
                            </tr>
                          ) : (
                            manualSelectedCourses.map((o) => (
                              <tr key={o.id_seccion} className="hover:bg-slate-50">
                                <td className="px-4 py-2.5">
                                  <div className="font-bold text-slate-900">{o.curso}</div>
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {o.codigo_curso} · Ciclo {o.ciclo}
                                  </div>
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className="font-bold text-slate-800">
                                    Sec. {o.codigo_seccion}
                                  </span>
                                  <div className="text-[11px] text-slate-500">
                                    {o.turno} · {o.codigo_aula}
                                  </div>
                                </td>
                                <td className="px-4 py-2.5 text-center font-bold">{o.creditos}</td>
                                <td className="px-4 py-2.5 text-right">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => toggleSeccionManual(o.id_seccion)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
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

                    <div className="p-4 border-t border-slate-200 bg-slate-50/50 space-y-3">
                      {/* Opciones de Bypass Administrativo */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={bypassSobrepaso}
                            onChange={(e) => setBypassSobrepaso(e.target.checked)}
                            className="rounded text-[#0A2540]"
                          />
                          Autorizar Sobrepaso de Créditos
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={bypassCruce}
                            onChange={(e) => setBypassCruce(e.target.checked)}
                            className="rounded text-[#0A2540]"
                          />
                          Autorizar Cruce de Horarios
                        </label>
                        <div>
                          <input
                            type="text"
                            value={numeroRd}
                            onChange={(e) => setNumeroRd(e.target.value)}
                            placeholder="N° Resolución RD (ej. RD-2026-089)"
                            className="w-full px-3 py-1.5 border border-amber-300 rounded-lg bg-white font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-slate-500">
                          {manualConflictingBlockIds.size > 0 && !bypassCruce && (
                            <span className="text-rose-600 font-semibold">
                              Hay cruce horario entre las secciones seleccionadas.
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={
                            busy ||
                            manualSelectedCourses.length === 0 ||
                            (manualConflictingBlockIds.size > 0 && !bypassCruce)
                          }
                          onClick={handleRegistrarManual}
                          className="px-5 py-2.5 bg-[#0A2540] hover:bg-[#123963] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow flex items-center gap-2"
                        >
                          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                          <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                          Registrar Matrícula Manual ({selectedCreditsSum} Cr.)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Ampliar Cupos */}
      <Modal
        open={ampliarModalOpen}
        onClose={() => setAmpliarModalOpen(false)}
        title="Ajuste de Vacantes Extra"
        subtitle={
          ampliarTarget ? `${ampliarTarget.curso} (Sec. ${ampliarTarget.codigo_seccion})` : ''
        }
        accent="blue"
      >
        <form onSubmit={handleAmpliarVacantes} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Cantidad de Vacantes Extra a Habilitar *
            </label>
            <input
              type="number"
              min={1}
              max={50}
              required
              value={ampliarCupos}
              onChange={(e) => setAmpliarCupos(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Al ampliar las vacantes, el sistema promueve automáticamente a los alumnos en Lista de Espera (Cola 2).
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setAmpliarModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg"
            >
              Confirmar Ampliación
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Excepción a Matrícula Existente */}
      <Modal
        open={excepModalOpen}
        onClose={() => setExcepModalOpen(false)}
        title="Aplicar Excepción Administrativa con RD"
        accent="gold"
      >
        <form onSubmit={handleAplicarExcepcion} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tipo Excepción *</label>
              <select
                value={excepForm.tipoExcepcion}
                onChange={(e) =>
                  setExcepForm({
                    ...excepForm,
                    tipoExcepcion: e.target.value as typeof excepForm.tipoExcepcion,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                <option value="CRUCE_HORARIO">Cruce de horario</option>
                <option value="DEUDA_PENDIENTE">Deuda pendiente</option>
                <option value="REQUISITO_MEDICO">Requisito médico</option>
                <option value="CREDITOS_EXTRAS">Créditos extras</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">N° Resolución *</label>
              <input
                type="text"
                required
                value={excepForm.numeroRd}
                onChange={(e) => setExcepForm({ ...excepForm, numeroRd: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          {excepForm.tipoExcepcion === 'CREDITOS_EXTRAS' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Créditos Adicionales (1 a 8)
              </label>
              <input
                type="number"
                min={1}
                max={8}
                required
                value={excepForm.creditosExtra || 2}
                onChange={(e) =>
                  setExcepForm({ ...excepForm, creditosExtra: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Motivo / Sustento *</label>
            <textarea
              rows={2}
              required
              value={excepForm.descripcion}
              onChange={(e) => setExcepForm({ ...excepForm, descripcion: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setExcepModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-[#0A2540] text-white font-bold rounded-lg"
            >
              Aplicar Excepción
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CentroMatriculaView;
