import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Users,
  FileCheck2,
  TrendingUp,
  Wallet,
  RefreshCw,
  Download,
  Printer,
  ShieldCheck,
  Save,
  Lock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  ActaEvaluacionResponse,
  EstudianteRow,
  FacultadEscuelaRow,
  MorosoPeriodoRow,
  NominaEstudianteRow,
  RendimientoCursoRow,
  ResumenFinancieroResponse,
  SeccionVacanteRow,
} from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { QrVisual } from '../../components/ui/QrVisual';
import { EscudoUNJBG } from '../../components/ui/EscudoUNJBG';
import { downloadCsv } from '../../utils/exportCsv';

type TabReportes = 'estudiantes' | 'actas' | 'analitica' | 'caja';

const COND_BADGE: Record<string, BadgeColor> = {
  APROBADO: 'emerald',
  DESAPROBADO: 'rose',
  EN_CURSO: 'amber',
};

const SEMAFORO_BADGE: Record<string, BadgeColor> = {
  LLENA: 'rose',
  CRITICO: 'amber',
  DISPONIBLE: 'emerald',
};

function formatCurrency(val: number | string | null | undefined): string {
  const n = Number(val ?? 0);
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const AnaliticaView: React.FC = () => {
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const { showToast } = useToastStore();

  const [activeTab, setActiveTab] = useState<TabReportes>('estudiantes');
  const [loading, setLoading] = useState(false);

  // Datos principales
  const [padron, setPadron] = useState<EstudianteRow[]>([]);
  const [facultades, setFacultades] = useState<FacultadEscuelaRow[]>([]);
  const [vacantes, setVacantes] = useState<SeccionVacanteRow[]>([]);
  const [demanda, setDemanda] = useState<SeccionVacanteRow[]>([]);
  const [rendimiento, setRendimiento] = useState<RendimientoCursoRow[]>([]);
  const [morosos, setMorosos] = useState<MorosoPeriodoRow[]>([]);
  const [resumenFin, setResumenFin] = useState<ResumenFinancieroResponse | null>(null);

  // Filtros Padrón
  const [padronEstado, setPadronEstado] = useState('');
  const [padronEscuela, setPadronEscuela] = useState('');

  // Sección seleccionada para Nómina & Acta
  const [selectedSeccionId, setSelectedSeccionId] = useState<number>(0);
  const [nominaRows, setNominaRows] = useState<NominaEstudianteRow[]>([]);
  const [actaData, setActaData] = useState<ActaEvaluacionResponse | null>(null);
  const [loadingSeccionData, setLoadingSeccionData] = useState(false);

  // Edición de notas en Acta CU-51
  const [gradeEdits, setGradeEdits] = useState<
    Record<number, { teoria: string; practica: string; final: string }>
  >({});
  const [savingGradeId, setSavingGradeId] = useState<number | null>(null);

  // Cierre de Semestre (Cursor #2)
  const [cierreModalOpen, setCierreModalOpen] = useState(false);
  const [executingCierre, setExecutingCierre] = useState(false);

  const periodoObj = useMemo(
    () => periodos.find((p) => p.id_periodo === selectedPeriodoId) ?? null,
    [periodos, selectedPeriodoId]
  );

  const escuelasList = useMemo(() => {
    const map = new Map<number, string>();
    facultades.forEach((f) => {
      if (f.id_escuela && f.escuela) {
        map.set(f.id_escuela, `${f.codigo_escuela ?? ''} — ${f.escuela}`);
      }
    });
    return Array.from(map.entries()).map(([id_escuela, nombre]) => ({ id_escuela, nombre }));
  }, [facultades]);

  const loadGeneralReports = useCallback(async () => {
    setLoading(true);
    try {
      const paramsPadron: Record<string, string> = {};
      if (padronEstado) paramsPadron.estado = padronEstado;
      if (padronEscuela) paramsPadron.idEscuela = padronEscuela;

      const [padRes, facRes, vacRes, demRes, renRes, morRes, finRes] = await Promise.all([
        api.get<ApiResponse<EstudianteRow[]>>('/reporting/padron', { params: paramsPadron }),
        api.get<ApiResponse<FacultadEscuelaRow[]>>('/academic/facultades'),
        selectedPeriodoId
          ? api.get<ApiResponse<SeccionVacanteRow[]>>(`/schedules/vacantes/${selectedPeriodoId}`)
          : Promise.resolve({ data: { data: [] as SeccionVacanteRow[] } }),
        selectedPeriodoId
          ? api.get<ApiResponse<SeccionVacanteRow[]>>(`/reporting/demanda/${selectedPeriodoId}`)
          : Promise.resolve({ data: { data: [] as SeccionVacanteRow[] } }),
        selectedPeriodoId
          ? api.get<ApiResponse<RendimientoCursoRow[]>>(`/reporting/rendimiento/${selectedPeriodoId}`)
          : Promise.resolve({ data: { data: [] as RendimientoCursoRow[] } }),
        selectedPeriodoId
          ? api.get<ApiResponse<MorosoPeriodoRow[]>>(`/reporting/morosos/${selectedPeriodoId}`)
          : Promise.resolve({ data: { data: [] as MorosoPeriodoRow[] } }),
        api.get<ApiResponse<ResumenFinancieroResponse>>('/finance/resumen', {
          params: selectedPeriodoId ? { idPeriodo: selectedPeriodoId } : {},
        }),
      ]);

      setPadron(padRes.data.data ?? []);
      setFacultades(facRes.data.data ?? []);
      const vacList = vacRes.data.data ?? [];
      setVacantes(vacList);
      setDemanda(demRes.data.data ?? vacList);
      setRendimiento(renRes.data.data ?? []);
      setMorosos(morRes.data.data ?? []);
      setResumenFin(finRes.data.data ?? null);

      if (vacList.length > 0 && !vacList.some((v) => v.id_seccion === selectedSeccionId)) {
        setSelectedSeccionId(vacList[0].id_seccion);
      }
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar reportes y analítica.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [padronEstado, padronEscuela, selectedPeriodoId, selectedSeccionId, showToast]);

  useEffect(() => {
    loadGeneralReports();
  }, [loadGeneralReports]);

  const loadSeccionNominaAndActa = useCallback(async () => {
    if (!selectedSeccionId) {
      setNominaRows([]);
      setActaData(null);
      return;
    }
    setLoadingSeccionData(true);
    try {
      const [nomRes, actRes] = await Promise.all([
        api.get<ApiResponse<{ idSeccion: number; totalMatriculados: number; estudiantes: NominaEstudianteRow[] }>>(
          `/reporting/nomina/${selectedSeccionId}`
        ),
        api.get<ApiResponse<ActaEvaluacionResponse>>(`/reporting/actas/${selectedSeccionId}`),
      ]);
      setNominaRows(nomRes.data.data?.estudiantes ?? []);
      const acta = actRes.data.data ?? null;
      setActaData(acta);

      const initialEdits: Record<number, { teoria: string; practica: string; final: string }> = {};
      (acta?.registros ?? []).forEach((r) => {
        initialEdits[r.id_detalle] = {
          teoria: r.nota_teoria !== null && r.nota_teoria !== undefined ? String(r.nota_teoria) : '',
          practica: r.nota_practica !== null && r.nota_practica !== undefined ? String(r.nota_practica) : '',
          final: r.nota_final !== null && r.nota_final !== undefined ? String(r.nota_final) : '',
        };
      });
      setGradeEdits(initialEdits);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar la nómina o acta de la sección.'), 'error');
    } finally {
      setLoadingSeccionData(false);
    }
  }, [selectedSeccionId, showToast]);

  useEffect(() => {
    loadSeccionNominaAndActa();
  }, [loadSeccionNominaAndActa]);

  const selectedSeccionMeta = useMemo(
    () => vacantes.find((v) => v.id_seccion === selectedSeccionId) ?? null,
    [vacantes, selectedSeccionId]
  );

  const handleGradeChange = (idDetalle: number, field: 'teoria' | 'practica' | 'final', val: string) => {
    setGradeEdits((prev) => {
      const current = prev[idDetalle] ?? { teoria: '', practica: '', final: '' };
      const updated = { ...current, [field]: val };
      if ((field === 'teoria' || field === 'practica') && updated.teoria !== '' && updated.practica !== '') {
        const t = Number(updated.teoria);
        const p = Number(updated.practica);
        if (!isNaN(t) && !isNaN(p)) {
          updated.final = Math.round((t + p) / 2).toString();
        }
      }
      return { ...prev, [idDetalle]: updated };
    });
  };

  const handleSaveGrade = async (idDetalle: number) => {
    const edit = gradeEdits[idDetalle];
    if (!edit) return;
    const payload: Record<string, unknown> = { idDetalle };
    if (edit.teoria !== '') payload.notaTeoria = Number(edit.teoria);
    if (edit.practica !== '') payload.notaPractica = Number(edit.practica);
    if (edit.final !== '') payload.notaFinal = Number(edit.final);

    if (payload.notaFinal === undefined && payload.notaTeoria === undefined && payload.notaPractica === undefined) {
      showToast('Ingrese al menos una calificación válida (0 - 20).', 'warning');
      return;
    }

    setSavingGradeId(idDetalle);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/reporting/notas/registrar', payload);
      showToast(data.message || 'Nota registrada y SHA-256 actualizado.', 'success');
      await loadSeccionNominaAndActa();
      await loadGeneralReports();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo registrar la calificación.'), 'error');
    } finally {
      setSavingGradeId(null);
    }
  };

  const handleCierreSemestre = async () => {
    if (!selectedPeriodoId) {
      showToast('Seleccione un periodo académico primero.', 'warning');
      return;
    }
    setExecutingCierre(true);
    try {
      const { data } = await api.post<ApiResponse<{ totalProcesados?: number; mensaje?: string }>>(
        '/reporting/cierre-semestre',
        { idPeriodo: selectedPeriodoId }
      );
      showToast(data.message || 'Cierre de semestre (Cursor #2) ejecutado correctamente.', 'success');
      setCierreModalOpen(false);
      await loadGeneralReports();
      await loadSeccionNominaAndActa();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo completar el cierre de semestre.'), 'error');
    } finally {
      setExecutingCierre(false);
    }
  };

  // KPIs calculados
  const padronRegulares = useMemo(
    () => padron.filter((p) => p.estado_academico === 'REGULAR').length,
    [padron]
  );

  const avgOcupacion = useMemo(() => {
    if (demanda.length === 0) return 0;
    const sum = demanda.reduce((acc, d) => acc + Number(d.porcentaje_ocupacion ?? 0), 0);
    return Math.round(sum / demanda.length);
  }, [demanda]);

  const avgRendimiento = useMemo(() => {
    const valid = rendimiento.filter((r) => r.promedio_curso !== null && r.promedio_curso !== undefined);
    if (valid.length === 0) return '—';
    const avg = valid.reduce((acc, r) => acc + Number(r.promedio_curso), 0) / valid.length;
    return avg.toFixed(2);
  }, [rendimiento]);

  // Exports CSV
  const exportPadronCsv = () => {
    if (padron.length === 0) return;
    downloadCsv(
      'padron_estudiantes_unjbg.csv',
      ['Código', 'DNI', 'Apellidos y Nombres', 'Escuela', 'Plan', 'Ciclo', 'Estado', 'Promedio', 'Créditos Aprobados', 'Deuda Pendiente'],
      padron.map((e) => [
        e.codigo_universitario,
        e.dni,
        e.estudiante,
        e.escuela,
        e.codigo_plan,
        e.ciclo_actual,
        e.estado_academico,
        e.promedio_ponderado,
        e.creditos_aprobados,
        e.saldo_deuda_pendiente,
      ])
    );
  };

  const exportNominaCsv = () => {
    if (nominaRows.length === 0) return;
    downloadCsv(
      `nomina_${selectedSeccionMeta?.codigo_curso ?? 'sec'}_${selectedSeccionMeta?.codigo_seccion ?? ''}.csv`,
      ['Constancia', 'Código', 'DNI', 'Estudiante', 'Escuela', 'Origen', 'Estado', 'Condición Financiera'],
      nominaRows.map((n) => [
        n.nro_constancia,
        n.codigo_universitario,
        n.dni,
        n.estudiante,
        n.escuela,
        n.origen,
        n.estado,
        n.estado_financiero ?? '',
      ])
    );
  };

  const exportDemandaCsv = () => {
    if (demanda.length === 0) return;
    downloadCsv(
      `demanda_cursos_${periodoObj?.codigo_periodo ?? 'periodo'}.csv`,
      ['Código', 'Curso', 'Sección', 'Docente', 'Capacidad', 'Ocupadas', 'Libres', 'Lista Espera', '% Ocupación', 'Semáforo'],
      demanda.map((d) => [
        d.codigo_curso,
        d.curso,
        d.codigo_seccion,
        d.docente,
        d.capacidad_total,
        d.vacantes_ocupadas,
        d.vacantes_disponibles,
        d.en_lista_espera,
        d.porcentaje_ocupacion,
        d.semaforo_vacantes,
      ])
    );
  };

  const exportRendimientoCsv = () => {
    if (rendimiento.length === 0) return;
    downloadCsv(
      `rendimiento_cursos_${periodoObj?.codigo_periodo ?? 'periodo'}.csv`,
      ['Código', 'Curso', 'Sección', 'Docente', 'Inscritos', 'Aprobados', 'Desaprobados', 'En Curso', 'Promedio'],
      rendimiento.map((r) => [
        r.codigo_curso,
        r.curso,
        r.codigo_seccion,
        r.docente,
        r.total_inscritos,
        r.aprobados,
        r.desaprobados,
        r.en_curso,
        r.promedio_curso ?? '',
      ])
    );
  };

  const exportMorososCsv = () => {
    if (morosos.length === 0) return;
    downloadCsv(
      `reporte_morosos_${periodoObj?.codigo_periodo ?? 'periodo'}.csv`,
      ['Código', 'DNI', 'Estudiante', 'Escuela', 'Deuda Periodo', 'Pagado', 'Saldo Pendiente', 'Estado Financiero'],
      morosos.map((m) => [
        m.codigo_universitario,
        m.dni,
        m.estudiante,
        m.escuela,
        m.monto_deuda_periodo,
        m.monto_pagado_periodo,
        m.saldo_pendiente_periodo,
        m.estado_financiero,
      ])
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-unjbg-navy/70">
            <BarChart3 className="w-4 h-4" />
            Módulo 7 · Reportes Institucionales, Actas SHA-256 y Cierre
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Inteligencia Académica y Documentación Oficial
          </h1>
          <p className="text-sm text-slate-500">
            Padrón CU-49, Nóminas CU-50, Actas de Evaluación con firma SHA-256 CU-51, Demanda, Rendimiento y Cierre de Semestre (Cursor #2).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCierreModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-700 text-white text-sm font-bold shadow-sm hover:bg-rose-800 transition"
          >
            <Lock className="w-4 h-4" />
            Cierre de Semestre (Cursor #2)
          </button>
          <button
            type="button"
            onClick={() => {
              loadGeneralReports();
              loadSeccionNominaAndActa();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Padrón de Estudiantes"
          value={padron.length}
          subtext={`${padronRegulares} estudiantes regulares`}
          icon={<Users className="w-5 h-5" />}
          accent="navy"
        />
        <KpiCard
          label="Ocupación de Vacantes"
          value={`${avgOcupacion}%`}
          subtext={`${vacantes.length} secciones en ${periodoObj?.codigo_periodo ?? 'periodo'}`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="blue"
        />
        <KpiCard
          label="Promedio Global Actas"
          value={avgRendimiento}
          subtext={`${rendimiento.length} secciones evaluadas`}
          icon={<FileCheck2 className="w-5 h-5" />}
          accent="emerald"
        />
        <KpiCard
          label="Recaudación vs Morosidad"
          value={formatCurrency(resumenFin?.kpis.monto_recaudado)}
          subtext={`${morosos.length} estudiantes con deuda pendiente`}
          icon={<Wallet className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      {/* Tabs Container */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'estudiantes' as const, label: 'Padrón y Nóminas (CU-49/50)', icon: Users },
              { id: 'actas' as const, label: 'Actas SHA-256 y Notas (CU-51)', icon: ShieldCheck },
              { id: 'analitica' as const, label: 'Demanda y Rendimiento (CU-53/54)', icon: TrendingUp },
              { id: 'caja' as const, label: 'Recaudación y Morosos (CU-55)', icon: Wallet },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap ${
                    active
                      ? 'border-unjbg-navy text-unjbg-navy bg-white rounded-t-xl'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: PADRÓN & NÓMINAS */}
        {activeTab === 'estudiantes' && (
          <div className="p-5 space-y-8">
            {/* Padrón CU-49 */}
            <div className="space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Padrón General de Estudiantes (CU-49)</h2>
                  <p className="text-xs text-slate-500">Listado oficial filtrado por escuela y estado académico.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={padronEscuela}
                    onChange={(e) => setPadronEscuela(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">Todas las Escuelas</option>
                    {escuelasList.map((e) => (
                      <option key={e.id_escuela} value={e.id_escuela}>
                        {e.nombre}
                      </option>
                    ))}
                  </select>
                  <select
                    value={padronEstado}
                    onChange={(e) => setPadronEstado(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">Todos los Estados</option>
                    <option value="REGULAR">REGULAR</option>
                    <option value="OBSERVADO">OBSERVADO</option>
                    <option value="EGRESADO">EGRESADO</option>
                    <option value="RETIRADO">RETIRADO</option>
                  </select>
                  <button
                    type="button"
                    onClick={exportPadronCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV Padrón
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[340px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Código / DNI</th>
                      <th className="px-4 py-2.5">Estudiante</th>
                      <th className="px-4 py-2.5">Escuela Profesional</th>
                      <th className="px-4 py-2.5 text-center">Ciclo</th>
                      <th className="px-4 py-2.5 text-center">Prom.</th>
                      <th className="px-4 py-2.5 text-center">Avance</th>
                      <th className="px-4 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {padron.map((e) => (
                      <tr key={e.id_estudiante} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono">
                          <div className="font-bold text-slate-900">{e.codigo_universitario}</div>
                          <div className="text-[11px] text-slate-400">DNI {e.dni}</div>
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{e.estudiante}</td>
                        <td className="px-4 py-2.5 text-slate-600">{e.escuela}</td>
                        <td className="px-4 py-2.5 text-center font-bold">{e.ciclo_actual}</td>
                        <td className="px-4 py-2.5 text-center font-mono font-bold">
                          {Number(e.promedio_ponderado).toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-center">{e.avance_porcentual}%</td>
                        <td className="px-4 py-2.5">
                          <Badge color={e.estado_academico === 'REGULAR' ? 'emerald' : 'amber'}>
                            {e.estado_academico}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Nóminas CU-50 */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Nómina Oficial de Matriculados por Sección (CU-50)</h2>
                  <p className="text-xs text-slate-500">Seleccione una sección ofertada para generar su lista oficial.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedSeccionId}
                    onChange={(e) => setSelectedSeccionId(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white min-w-[300px]"
                  >
                    {vacantes.map((v) => (
                      <option key={v.id_seccion} value={v.id_seccion}>
                        {v.codigo_curso} — {v.curso} (Sec. {v.codigo_seccion} · {v.vacantes_ocupadas} matriculados)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={exportNominaCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV Nómina
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-unjbg-navy text-white text-xs font-bold hover:bg-unjbg-navy/90"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-4 py-2.5">Código</th>
                      <th className="px-4 py-2.5">Estudiante</th>
                      <th className="px-4 py-2.5">Escuela</th>
                      <th className="px-4 py-2.5">N° Constancia</th>
                      <th className="px-4 py-2.5">Origen</th>
                      <th className="px-4 py-2.5">Situación Financiera</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingSeccionData ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1" />
                          Cargando nómina...
                        </td>
                      </tr>
                    ) : nominaRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          No hay estudiantes matriculados en esta sección todavía.
                        </td>
                      </tr>
                    ) : (
                      nominaRows.map((n, idx) => (
                        <tr key={n.id_detalle} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono text-slate-400">{idx + 1}</td>
                          <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{n.codigo_universitario}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{n.estudiante}</td>
                          <td className="px-4 py-2.5 text-slate-600">{n.escuela}</td>
                          <td className="px-4 py-2.5 font-mono text-unjbg-navy">{n.nro_constancia}</td>
                          <td className="px-4 py-2.5">
                            <Badge color="blue">{n.origen}</Badge>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge color={n.estado_financiero === 'MOROSO' ? 'rose' : 'emerald'}>
                              {n.estado_financiero || 'AL_DIA'}
                            </Badge>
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

        {/* TAB 2: ACTAS SHA-256 Y CALIFICACIONES (CU-51) */}
        {activeTab === 'actas' && (
          <div className="p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Acta Oficial de Evaluación y Registro de Notas (CU-51)
                </h2>
                <p className="text-xs text-slate-500">
                  Registre o actualice notas finales; cada acta genera sello criptográfico SHA-256 verificable.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedSeccionId}
                  onChange={(e) => setSelectedSeccionId(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white min-w-[300px]"
                >
                  {vacantes.map((v) => (
                    <option key={v.id_seccion} value={v.id_seccion}>
                      {v.codigo_curso} — {v.curso} (Sec. {v.codigo_seccion} · {v.docente})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-unjbg-navy text-white text-xs font-bold hover:bg-unjbg-navy/90"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir Acta Oficial
                </button>
              </div>
            </div>

            {actaData && (
              <div className="print-area rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3">
                    <EscudoUNJBG className="w-12 h-12" />
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-unjbg-navy">
                        {actaData.titulo}
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {selectedSeccionMeta
                          ? `${selectedSeccionMeta.codigo_curso} — ${selectedSeccionMeta.curso} (Sección ${selectedSeccionMeta.codigo_seccion})`
                          : `Sección #${actaData.idSeccion}`}
                      </div>
                      <div className="text-xs text-slate-500">
                        Docente: {selectedSeccionMeta?.docente ?? '—'} · Emisión: {actaData.fechaEmision}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    <QrVisual value={actaData.hashCriptograficoSha256} size={64} />
                    <div className="max-w-[240px]">
                      <div className="text-[10px] font-extrabold uppercase text-slate-500">
                        Firma Digital SHA-256
                      </div>
                      <div className="text-[10px] font-mono break-all text-unjbg-navy mt-0.5">
                        {actaData.hashCriptograficoSha256}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5">Código</th>
                        <th className="px-3 py-2.5">Estudiante</th>
                        <th className="px-3 py-2.5 text-center">Nota Teoría</th>
                        <th className="px-3 py-2.5 text-center">Nota Práctica</th>
                        <th className="px-3 py-2.5 text-center">Nota Final</th>
                        <th className="px-3 py-2.5">Condición</th>
                        <th className="px-3 py-2.5 text-right">Guardar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {actaData.registros.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                            No hay alumnos inscritos en esta sección para calificar.
                          </td>
                        </tr>
                      ) : (
                        actaData.registros.map((reg) => {
                          const edit = gradeEdits[reg.id_detalle] ?? { teoria: '', practica: '', final: '' };
                          const isSaving = savingGradeId === reg.id_detalle;
                          return (
                            <tr key={reg.id_detalle} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 font-mono font-bold text-slate-800">
                                {reg.codigo_universitario}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-slate-900">{reg.estudiante}</td>
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  step={0.5}
                                  value={edit.teoria}
                                  onChange={(e) => handleGradeChange(reg.id_detalle, 'teoria', e.target.value)}
                                  className="w-16 text-center px-2 py-1 rounded-lg border border-slate-200 font-mono"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  step={0.5}
                                  value={edit.practica}
                                  onChange={(e) => handleGradeChange(reg.id_detalle, 'practica', e.target.value)}
                                  className="w-16 text-center px-2 py-1 rounded-lg border border-slate-200 font-mono"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  step={0.5}
                                  value={edit.final}
                                  onChange={(e) => handleGradeChange(reg.id_detalle, 'final', e.target.value)}
                                  className="w-16 text-center px-2 py-1 rounded-lg border border-unjbg-navy/30 font-mono font-extrabold text-unjbg-navy"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <Badge color={COND_BADGE[reg.condicion_rendimiento] ?? 'slate'} dot>
                                  {reg.condicion_rendimiento}
                                </Badge>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSaveGrade(reg.id_detalle)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-60"
                                >
                                  {isSaving ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Save className="w-3.5 h-3.5" />
                                  )}
                                  Grabar
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DEMANDA & RENDIMIENTO */}
        {activeTab === 'analitica' && (
          <div className="p-5 space-y-8">
            {/* Demanda CU-53 */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Análisis de Demanda y Saturación de Cupos (CU-53)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Porcentaje de ocupación real e impacto de Lista de Espera (Cola 2) por sección.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportDemandaCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV Demanda
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Asignatura / Sección</th>
                      <th className="px-4 py-2.5">Docente</th>
                      <th className="px-4 py-2.5 text-center">Ocupación</th>
                      <th className="px-4 py-2.5 text-center">Cola 2</th>
                      <th className="px-4 py-2.5 w-48">Barra de Saturación</th>
                      <th className="px-4 py-2.5">Semáforo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {demanda.map((d) => {
                      const pct = Math.min(100, Math.round(Number(d.porcentaje_ocupacion ?? 0)));
                      return (
                        <tr key={d.id_seccion} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <div className="font-bold text-slate-900">
                              {d.codigo_curso} — {d.curso}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Sec. {d.codigo_seccion} · {d.turno} · {d.codigo_aula}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{d.docente}</td>
                          <td className="px-4 py-2.5 text-center font-mono font-bold">
                            {d.vacantes_ocupadas} / {d.capacidad_total}
                          </td>
                          <td className="px-4 py-2.5 text-center font-bold text-amber-700">
                            {d.en_lista_espera}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct >= 100
                                      ? 'bg-rose-600'
                                      : pct >= 80
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-600'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-mono font-bold w-9 text-right">{pct}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge color={SEMAFORO_BADGE[d.semaforo_vacantes] ?? 'slate'} dot>
                              {d.semaforo_vacantes}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Rendimiento CU-54 */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Rendimiento Académico por Curso (CU-54)</h2>
                  <p className="text-xs text-slate-500">Distribución de aprobados, desaprobados y promedio por sección.</p>
                </div>
                <button
                  type="button"
                  onClick={exportRendimientoCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV Rendimiento
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Curso / Sección</th>
                      <th className="px-4 py-2.5">Docente</th>
                      <th className="px-4 py-2.5 text-center">Inscritos</th>
                      <th className="px-4 py-2.5 text-center text-emerald-700">Aprobados</th>
                      <th className="px-4 py-2.5 text-center text-rose-700">Desaprobados</th>
                      <th className="px-4 py-2.5 text-center text-amber-700">En Curso</th>
                      <th className="px-4 py-2.5 text-right">Promedio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rendimiento.map((r, idx) => (
                      <tr key={`${r.codigo_curso}-${r.codigo_seccion}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-slate-900">
                            {r.codigo_curso} — {r.curso}
                          </div>
                          <div className="text-[11px] text-slate-500">Sección {r.codigo_seccion}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{r.docente}</td>
                        <td className="px-4 py-2.5 text-center font-bold">{r.total_inscritos}</td>
                        <td className="px-4 py-2.5 text-center font-bold text-emerald-700">{r.aprobados}</td>
                        <td className="px-4 py-2.5 text-center font-bold text-rose-600">{r.desaprobados}</td>
                        <td className="px-4 py-2.5 text-center font-bold text-amber-600">{r.en_curso}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-extrabold text-unjbg-navy">
                          {r.promedio_curso !== null && r.promedio_curso !== undefined
                            ? Number(r.promedio_curso).toFixed(2)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: RECAUDACIÓN Y MOROSOS (CU-55) */}
        {activeTab === 'caja' && (
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 p-4 bg-slate-50/70">
                <div className="text-xs font-bold uppercase text-slate-400">Monto Total Emitido</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {formatCurrency(resumenFin?.kpis.monto_total_emitido)}
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200 p-4 bg-emerald-50/50">
                <div className="text-xs font-bold uppercase text-emerald-700">Recaudación Efectiva</div>
                <div className="text-2xl font-extrabold text-emerald-800 mt-1">
                  {formatCurrency(resumenFin?.kpis.monto_recaudado)}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200 p-4 bg-rose-50/50">
                <div className="text-xs font-bold uppercase text-rose-700">Cartera Pendiente / Morosa</div>
                <div className="text-2xl font-extrabold text-rose-800 mt-1">
                  {formatCurrency(resumenFin?.kpis.monto_pendiente)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Reporte Consolidado de Morosos (CU-55)</h2>
                <p className="text-xs text-slate-500">Estudiantes con saldo vencido o pendiente en {periodoObj?.codigo_periodo ?? 'el periodo'}.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportMorososCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV Morosos
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-unjbg-navy text-white text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Código</th>
                    <th className="px-4 py-2.5">Estudiante</th>
                    <th className="px-4 py-2.5">Escuela</th>
                    <th className="px-4 py-2.5 text-right">Emitido</th>
                    <th className="px-4 py-2.5 text-right">Pagado</th>
                    <th className="px-4 py-2.5 text-right">Saldo Pendiente</th>
                    <th className="px-4 py-2.5">Condición</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {morosos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        Sin estudiantes morosos en este periodo.
                      </td>
                    </tr>
                  ) : (
                    morosos.map((m) => (
                      <tr key={m.id_estudiante} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold">{m.codigo_universitario}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{m.estudiante}</td>
                        <td className="px-4 py-2.5 text-slate-600">{m.escuela}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatCurrency(m.monto_deuda_periodo)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-700">
                          {formatCurrency(m.monto_pagado_periodo)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-600">
                          {formatCurrency(m.saldo_pendiente_periodo)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge color={Number(m.tiene_deuda_vencida) === 1 ? 'rose' : 'amber'}>
                            {m.estado_financiero}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL CIERRE DE SEMESTRE (CURSOR #2) */}
      <Modal
        open={cierreModalOpen}
        onClose={() => setCierreModalOpen(false)}
        title="Ejecutar Cierre Oficial de Semestre (Cursor #2)"
        subtitle={`Periodo: ${periodoObj?.codigo_periodo ?? 'No seleccionado'}`}
        icon={<Lock className="w-5 h-5 text-rose-600" />}
        accent="gold"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed flex gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong>Acción crítica (Cursor #2):</strong> Recorre todas las matrículas del periodo, consolida las
              calificaciones finales en el historial académico, recalcula los promedios ponderados y actualiza la
              condición académica (REGULAR / OBSERVADO / EGRESADO) de cada estudiante.
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCierreModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={executingCierre}
              onClick={handleCierreSemestre}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-700 text-white text-sm font-bold hover:bg-rose-800 disabled:opacity-60"
            >
              {executingCierre ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              Confirmar Cierre de Semestre
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AnaliticaView;
