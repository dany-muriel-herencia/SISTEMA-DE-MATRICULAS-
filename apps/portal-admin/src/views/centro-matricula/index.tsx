<<<<<<< HEAD
﻿import React from 'react';

type Turno = {
  id: number;
  codigo: string;
  estudiante: string;
  hora: string;
  estado: 'En espera' | 'Atendiendo';
};

const turnosIniciales: Turno[] = [
  {
    id: 1,
    codigo: '2026-001',
    estudiante: 'Ana Pérez',
    hora: '09:15',
    estado: 'Atendiendo',
  },
  {
    id: 2,
    codigo: '2026-002',
    estudiante: 'Luis García',
    hora: '09:18',
    estado: 'En espera',
  },
];

export const View: React.FC = () => {
  const [turnos, setTurnos] = React.useState(turnosIniciales);

  const atenderSiguiente = () => {
    setTurnos((actuales) => {
      const primeroEnEspera = actuales.findIndex(
        (turno) => turno.estado === 'En espera',
      );

      if (primeroEnEspera === -1) return actuales;

      return actuales.map((turno, indice) =>
        indice === primeroEnEspera
          ? { ...turno, estado: 'Atendiendo' }
          : turno,
      );
    });
  };

  return (
    <section style={{ padding: 24, color: '#172033' }}>
      <h2>Centro de matrícula</h2>
      <p>Cola de atención de estudiantes para el proceso de matrícula.</p>

      <button
        type="button"
        onClick={atenderSiguiente}
        style={{
          padding: '10px 16px',
          border: 0,
          borderRadius: 8,
          background: '#005a9c',
          color: '#fff',
          cursor: 'pointer',
        }}
      >
        Atender siguiente
      </button>

      <div style={{ marginTop: 24, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={celda}>Código</th>
              <th style={celda}>Estudiante</th>
              <th style={celda}>Hora</th>
              <th style={celda}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {turnos.map((turno) => (
              <tr key={turno.id}>
                <td style={celda}>{turno.codigo}</td>
                <td style={celda}>{turno.estudiante}</td>
                <td style={celda}>{turno.hora}</td>
                <td style={celda}>{turno.estado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const celda: React.CSSProperties = {
  padding: 12,
  textAlign: 'left',
  borderBottom: '1px solid #e2e8f0',
};View;
=======
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  FileEdit,
  RefreshCw,
  UserCheck,
  Hourglass,
  Timer,
  AlertOctagon,
  Zap,
  CheckCircle2,
  PlusCircle,
  Search,
  Loader2,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  ColaMatriculaRow,
  EstudianteRow,
  MatriculaConsultaResponse,
  OfertaEstudianteResponse,
  SeccionVacanteRow,
} from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';

type TabMat = 'cola' | 'vacantes' | 'manual';

const BuildingIcon = Building2;

function colaStatusColor(est: string): BadgeColor {
  if (est === 'EN_TURNO') return 'emerald';
  if (est === 'EN_ESPERA') return 'amber';
  if (est === 'FINALIZADO') return 'blue';
  return 'slate';
}

export const CentroMatriculaView: React.FC = () => {
  const showToast = useToastStore((s) => s.showToast);
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const idPeriodo = selectedPeriodoId ?? periodos[0]?.id_periodo ?? 2;

  const [activeTab, setActiveTab] = useState<TabMat>('cola');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [cola, setCola] = useState<ColaMatriculaRow[]>([]);
  const [vacantes, setVacantes] = useState<SeccionVacanteRow[]>([]);
  const [estudiantes, setEstudiantes] = useState<EstudianteRow[]>([]);

  // Filtros Cola 1
  const [colaSearch, setColaSearch] = useState('');
  const [ingresarModalOpen, setIngresarModalOpen] = useState(false);
  const [ingresarEstId, setIngresarEstId] = useState<number>(0);

  // Filtros Vacantes
  const [vacCiclo, setVacCiclo] = useState('ALL');
  const [vacQuery, setVacQuery] = useState('');
  const [ampliarModalOpen, setAmpliarModalOpen] = useState(false);
  const [ampliarTarget, setAmpliarTarget] = useState<SeccionVacanteRow | null>(null);
  const [ampliarCupos, setAmpliarCupos] = useState(5);

  // Tab 3: Matrícula Manual y Excepciones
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
    tipoExcepcion: 'BYPASS_CRUCE' as
      | 'BYPASS_CRUCE'
      | 'BYPASS_DEUDA'
      | 'BYPASS_MEDICO'
      | 'AMPLIACION_CREDITOS',
    numeroRd: `RD-${new Date().getFullYear()}-001`,
    creditosExtra: 0,
    descripcion: '',
  });

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [rCola, rVac, rEst] = await Promise.all([
        api.get<ApiResponse<ColaMatriculaRow[]>>(`/enrollment/cola/${idPeriodo}`),
        api.get<ApiResponse<SeccionVacanteRow[]>>(`/schedules/vacantes/${idPeriodo}`),
        api.get<ApiResponse<EstudianteRow[]>>('/students'),
      ]);

      if (rCola.data?.ok && rCola.data.data) setCola(rCola.data.data);
      if (rVac.data?.ok && rVac.data.data) setVacantes(rVac.data.data);
      if (rEst.data?.ok && rEst.data.data) {
        setEstudiantes(rEst.data.data);
        if (rEst.data.data.length > 0) {
          setIngresarEstId((prev) => prev || rEst.data.data![0].id_estudiante);
          setManualEstId((prev) => prev || rEst.data.data![0].id_estudiante);
        }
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

  // KPIs Cola 1 & Vacantes
  const kpis = useMemo(() => {
    const enTurno = cola.filter((c) => c.estado_cola === 'EN_TURNO').length;
    const enEspera = cola.filter((c) => c.estado_cola === 'EN_ESPERA').length;
    const activos = cola.filter(
      (c) => c.estado_cola === 'EN_TURNO' || c.estado_cola === 'EN_ESPERA'
    );
    const promMin = activos.length
      ? Math.round(activos.reduce((s, c) => s + Number(c.minutos_espera || 0), 0) / activos.length)
      : 0;
    const criticos = vacantes.filter(
      (v) => v.semaforo_vacantes === 'CRITICO' || v.semaforo_vacantes === 'LLENA'
    ).length;
    return { enTurno, enEspera, promMin, criticos };
  }, [cola, vacantes]);

  const filteredCola = useMemo(() => {
    const q = colaSearch.trim().toLowerCase();
    if (!q) return cola;
    return cola.filter(
      (c) =>
        c.codigo_universitario.toLowerCase().includes(q) ||
        c.estudiante.toLowerCase().includes(q)
    );
  }, [cola, colaSearch]);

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

  // Acciones Cola 1
  const runColaAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    try {
      const msg = await fn();
      showToast(msg, 'success');
      await loadBase();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo ejecutar la operación en cola.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleIngresarCola = async (e: React.FormEvent) => {
    e.preventDefault();
    await runColaAction(async () => {
      const { data } = await api.post<ApiResponse>('/enrollment/cola/ingresar', {
        idEstudiante: ingresarEstId,
        idPeriodo,
      });
      setIngresarModalOpen(false);
      return data.message || 'Estudiante ingresado/priorizado en cola.';
    });
  };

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

  // Acciones Tab 3 (Matrícula Manual)
  const toggleSeccionManual = (idSec: number) => {
    setSelectedSecciones((prev) =>
      prev.includes(idSec) ? prev.filter((id) => id !== idSec) : [...prev, idSec]
    );
  };

  const selectedCreditsSum = useMemo(() => {
    const oferta = manualOferta?.oferta || [];
    return oferta
      .filter((o) => selectedSecciones.includes(o.id_seccion))
      .reduce((s, o) => s + Number(o.creditos), 0);
  }, [manualOferta, selectedSecciones]);

  const handleRegistrarManual = async () => {
    if (!manualEstId || selectedSecciones.length === 0) {
      showToast('Seleccione al menos una sección para matricular.', 'warning');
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
                Módulo 4: Centro de Control y Matrícula Manual (Admin)
              </h1>
              <Badge color="blue">CU-37 al CU-46</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitoreo en vivo de Cola 1 FIFO, semáforo de vacantes + Cola 2 de espera y registro manual con excepciones RD.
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
            <BarChart3 className="w-4 h-4" />
            1. Monitoreo y Cola en Vivo (CU-37 al 41)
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
            2. Consulta y Gestión de Vacantes (CU-42, 43)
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
            3. Matrícula Manual y Excepciones (CU-44 al 46)
            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-500 text-white">
              Admin
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: COLA EN VIVO */}
      {activeTab === 'cola' && (
        <div className="space-y-5">
          {/* Banner de Jornada */}
          <div className="bg-[#0A2540] text-white rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-l-4 border-[#D4AF37] shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold">Jornada de Matrícula • Periodo #{idPeriodo}</h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#D4AF37] text-[#0A2540]">
                  PRIORIDAD PPA / FIFO
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Control de turnos sincrónicos sobre <code className="font-mono">v_cola_matricula</code>{' '}
                y atención automática ordenada.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setIngresarModalOpen(true)}
                className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs px-3 py-2 rounded-lg flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4 text-[#D4AF37]" />
                + Ingresar a Cola
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runColaAction(async () => {
                    const { data } = await api.post<ApiResponse>(
                      '/enrollment/cola/atender-siguiente',
                      { idPeriodo, maxEnTurno: 30 }
                    );
                    return data.message || 'Siguiente estudiante llamado a turno.';
                  })
                }
                className="bg-[#D4AF37] hover:bg-amber-400 text-[#0A2540] font-extrabold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5"
              >
                <Zap className="w-4 h-4" />
                Atender Siguiente Turno
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runColaAction(async () => {
                    const { data } = await api.post<ApiResponse>('/enrollment/cola/expirar', {
                      idPeriodo,
                      minutos: 15,
                    });
                    return data.message || 'Turnos expirados procesados.';
                  })
                }
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3 py-2 rounded-lg"
              >
                Expirar &gt;15m
              </button>
            </div>
          </div>

          {/* 4 KPIs reales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="En Turno Activo (CU-37)"
              value={kpis.enTurno}
              accent="blue"
              icon={<UserCheck className="w-5 h-5" />}
              subtext={<span>Atendiendo en matrícula</span>}
            />
            <KpiCard
              label="En Espera en Cola (CU-38)"
              value={kpis.enEspera}
              accent="amber"
              icon={<Hourglass className="w-5 h-5" />}
              subtext={<span>Orden FIFO / Priorizados</span>}
            />
            <KpiCard
              label="Tiempo Medio Espera"
              value={`${kpis.promMin} min`}
              accent="emerald"
              icon={<Timer className="w-5 h-5" />}
              subtext={<span>Calculado desde hora_ingreso</span>}
            />
            <KpiCard
              label="Secciones Críticas (<20%)"
              value={kpis.criticos}
              accent="rose"
              icon={<AlertOctagon className="w-5 h-5" />}
              subtext={
                <button
                  type="button"
                  onClick={() => setActiveTab('vacantes')}
                  className="text-blue-700 font-bold hover:underline"
                >
                  Gestionar vacantes →
                </button>
              }
            />
          </div>

          {/* Tabla Cola Ordenada */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#0A2540]">
                  Cola Sincrónica de Matrícula (v_cola_matricula)
                </h3>
                <Badge color="blue">{filteredCola.length} registros</Badge>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={colaSearch}
                  onChange={(e) => setColaSearch(e.target.value)}
                  placeholder="Buscar por código o nombre..."
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100/70 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 text-center">Pos.</th>
                    <th className="py-3 px-4">Estudiante & Código</th>
                    <th className="py-3 px-4 text-center">PPA Anterior</th>
                    <th className="py-3 px-4 text-center">Ingreso / Espera</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                    <th className="py-3 px-4 text-right">Acción Administrativa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCola.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No hay estudiantes registrados en la cola de este periodo.
                      </td>
                    </tr>
                  ) : (
                    filteredCola.map((c) => (
                      <tr key={c.id_cola} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-center font-mono font-extrabold text-blue-700">
                          #{c.posicion}
                          {c.priorizado === 1 && (
                            <span className="block text-[9px] text-amber-700 font-black">
                              PRIORIZADO
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 block">{c.estudiante}</span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {c.codigo_universitario}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold">
                          {c.promedio_semestre_anterior ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-slate-600">
                          <div>{c.hora_ingreso?.slice(11, 16) || '—'}</div>
                          <div className="text-[10px] text-slate-400">
                            {c.minutos_espera} min
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge color={colaStatusColor(c.estado_cola)} dot>
                            {c.estado_cola}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          {c.estado_cola === 'EN_ESPERA' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runColaAction(async () => {
                                  const { data } = await api.post<ApiResponse>(
                                    '/enrollment/cola/priorizar',
                                    { idEstudiante: c.id_estudiante, idPeriodo }
                                  );
                                  return data.message || 'Turno priorizado.';
                                })
                              }
                              className="px-2.5 py-1 rounded bg-[#0A2540] hover:bg-[#123963] text-white font-bold text-[11px] inline-flex items-center gap-1"
                            >
                              <Zap className="w-3 h-3 text-[#D4AF37]" />
                              Priorizar
                            </button>
                          )}
                          {(c.estado_cola === 'EN_TURNO' || c.estado_cola === 'EN_ESPERA') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runColaAction(async () => {
                                  const { data } = await api.post<ApiResponse>(
                                    '/enrollment/cola/finalizar',
                                    { idCola: c.id_cola }
                                  );
                                  return data.message || 'Turno finalizado.';
                                })
                              }
                              className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                            >
                              Finalizar
                            </button>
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
                Consulta y Disponibilidad de Vacantes (CU-42 / CU-43)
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
          {/* Bloque 1: Selector de Estudiante */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0A2540]">
                  Bloque 1: Identificar Estudiante para Matrícula Manual (CU-44)
                </h3>
                <p className="text-xs text-slate-500">
                  Consulte la oferta del estudiante o gestione su matrícula existente con excepciones RD.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={manualEstId}
                  onChange={(e) => setManualEstId(Number(e.target.value))}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold min-w-[280px]"
                >
                  {estudiantes.map((e) => (
                    <option key={e.id_estudiante} value={e.id_estudiante}>
                      {e.codigo_universitario} - {e.estudiante} ({e.estado_academico})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => loadManualStudent(manualEstId)}
                  className="px-3.5 py-2 bg-[#0A2540] text-white text-xs font-bold rounded-lg"
                >
                  Consultar
                </button>
              </div>
            </div>

            {manualStudentInfo && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-extrabold text-slate-900 text-sm">
                    {manualStudentInfo.estudiante}
                  </span>
                  <span className="ml-2 font-mono font-bold text-blue-700">
                    {manualStudentInfo.codigo_universitario}
                  </span>
                  <p className="text-slate-600 mt-0.5">
                    {manualStudentInfo.escuela} • {manualStudentInfo.codigo_plan} • Ciclo{' '}
                    {manualStudentInfo.ciclo_actual} • PPA:{' '}
                    <strong>{manualStudentInfo.promedio_ponderado}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge color={manualStudentInfo.apto_medico ? 'emerald' : 'rose'}>
                    {manualStudentInfo.apto_medico ? 'Apto Médico' : 'Sin Apto Médico'}
                  </Badge>
                  <Badge
                    color={
                      Number(manualStudentInfo.saldo_deuda_pendiente) > 0 ? 'amber' : 'emerald'
                    }
                  >
                    Deuda: S/. {Number(manualStudentInfo.saldo_deuda_pendiente || 0).toFixed(2)}
                  </Badge>
                  <Badge color="blue">
                    Límite:{' '}
                    {manualOferta?.estudiante?.creditos_permitidos ?? 22} Cr.
                  </Badge>
                </div>
              </div>
            )}
          </div>

          {manualLoading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
              Cargando expediente de matrícula...
            </div>
          ) : manualConsulta?.cabecera ? (
            /* Matrícula ya existente en el periodo */
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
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
                          : manualConsulta.cabecera.estado_matricula === 'ANULADA'
                          ? 'rose'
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
                    Aplicar Excepción RD (CU-45)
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
                  {manualConsulta.cabecera.estado_matricula !== 'ANULADA' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAnularMatricula}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold"
                    >
                      Anular Matrícula
                    </button>
                  )}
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
          ) : (
            /* Bloque 2: Registro Completo de Nueva Matrícula Manual con Excepciones */
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-[#0A2540]">
                    Bloque 2: Registro Directo de Matrícula Manual y Autorizaciones (CU-44 / CU-46)
                  </h3>
                  <p className="text-xs text-slate-500">
                    El estudiante aún no tiene matrícula en el periodo. Seleccione las secciones y autorice excepciones si corresponde.
                  </p>
                </div>
                <div className="text-xs font-bold bg-blue-50 text-[#0A2540] px-3 py-1.5 rounded-lg border border-blue-200">
                  Seleccionados: {selectedSecciones.length} cursos ({selectedCreditsSum} Cr. / Máx:{' '}
                  {manualOferta?.estudiante?.creditos_permitidos ?? 22})
                </div>
              </div>

              {/* Opciones de Bypass Administrativo */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-amber-50/60 border border-amber-200 rounded-xl p-4 text-xs">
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

              {/* Tabla de Secciones Ofertadas */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 font-bold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">Sel.</th>
                      <th className="py-2.5 px-3">Ciclo / Curso</th>
                      <th className="py-2.5 px-3">Sección & Horario</th>
                      <th className="py-2.5 px-3 text-center">Créd.</th>
                      <th className="py-2.5 px-3 text-center">Vacantes</th>
                      <th className="py-2.5 px-3 text-center">Prerreq.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(manualOferta?.oferta || []).map((o) => {
                      const checked = selectedSecciones.includes(o.id_seccion);
                      return (
                        <tr
                          key={o.id_seccion}
                          onClick={() => toggleSeccionManual(o.id_seccion)}
                          className={`cursor-pointer hover:bg-blue-50/40 ${
                            checked ? 'bg-blue-50/70' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="rounded text-blue-700"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-900">
                              {o.codigo_curso} - {o.curso}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              Ciclo {o.ciclo} • {o.tipo}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-blue-800">
                              Sec. {o.codigo_seccion} ({o.codigo_aula})
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {o.horario_resumen}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">{o.creditos}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold">
                            <span
                              className={
                                o.vacantes_libres > 0 ? 'text-emerald-700' : 'text-rose-600'
                              }
                            >
                              {o.vacantes_libres} libres
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <Badge color={o.cumple_prerrequisitos === 1 ? 'emerald' : 'amber'}>
                              {o.cumple_prerrequisitos === 1 ? 'Cumple' : 'Pendiente'}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy || selectedSecciones.length === 0}
                  onClick={handleRegistrarManual}
                  className="px-5 py-2.5 bg-[#0A2540] hover:bg-[#123963] disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow flex items-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                  Registrar Matrícula Manual ({selectedCreditsSum} Cr.)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Ingresar a Cola */}
      <Modal
        open={ingresarModalOpen}
        onClose={() => setIngresarModalOpen(false)}
        title="Ingresar / Priorizar Estudiante en Cola 1"
        accent="navy"
      >
        <form onSubmit={handleIngresarCola} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Estudiante *</label>
            <select
              value={ingresarEstId}
              onChange={(e) => setIngresarEstId(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
            >
              {estudiantes.map((e) => (
                <option key={e.id_estudiante} value={e.id_estudiante}>
                  {e.codigo_universitario} - {e.estudiante}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIngresarModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-[#0A2540] text-white font-bold rounded-lg"
            >
              Ingresar a Cola
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Ampliar Cupos */}
      <Modal
        open={ampliarModalOpen}
        onClose={() => setAmpliarModalOpen(false)}
        title="Ajuste de Vacantes Extra (CU-43)"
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
              Al ampliar las vacantes, <code className="font-mono">sp_guardar_seccion_horario</code>{' '}
              promueve automáticamente a los alumnos en Lista de Espera (Cola 2).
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
        title="Aplicar Excepción Administrativa con RD (CU-45)"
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
                <option value="BYPASS_CRUCE">BYPASS_CRUCE</option>
                <option value="BYPASS_DEUDA">BYPASS_DEUDA</option>
                <option value="BYPASS_MEDICO">BYPASS_MEDICO</option>
                <option value="AMPLIACION_CREDITOS">AMPLIACION_CREDITOS</option>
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

          {excepForm.tipoExcepcion === 'AMPLIACION_CREDITOS' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Créditos Adicionales
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={excepForm.creditosExtra}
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
>>>>>>> origin/main
