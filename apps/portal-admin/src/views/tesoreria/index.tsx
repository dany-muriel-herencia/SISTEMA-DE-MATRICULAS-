import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  CreditCard,
  AlertTriangle,
  Users,
  Receipt,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  Printer,
  Download,
  Building2,
  FileText,
  Sparkles,
  Loader2,
  Edit3,
  Eye,
  Banknote,
  Landmark,
  ArrowRightLeft,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  ComprobanteRow,
  ConceptoPagoRow,
  DeudaEstudianteRow,
  FacultadEscuelaRow,
  MorosoPeriodoRow,
  ResumenFinancieroResponse,
  SeguimientoPagoRow,
} from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';
import { QrVisual } from '../../components/ui/QrVisual';
import { EscudoUNJBG } from '../../components/ui/EscudoUNJBG';
import { downloadCsv } from '../../utils/exportCsv';

type TabTesoreria = 'seguimiento' | 'conceptos' | 'liquidaciones';

const ESTADO_BADGE: Record<string, BadgeColor> = {
  PAGADO: 'emerald',
  PENDIENTE: 'amber',
  VENCIDO: 'rose',
  FRACCIONADO: 'blue',
  ANULADO: 'slate',
};

const TIPO_CONCEPTO_BADGE: Record<string, BadgeColor> = {
  MATRICULA: 'blue',
  TRAMITE: 'purple',
  PENALIDAD: 'rose',
  CONSTANCIA: 'amber',
};

function formatCurrency(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function defaultDueDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toISOString().slice(0, 10);
}

export const TesoreriaView: React.FC = () => {
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const { showToast } = useToastStore();

  const [activeTab, setActiveTab] = useState<TabTesoreria>('seguimiento');
  const [loading, setLoading] = useState(false);

  // Datos principales
  const [resumen, setResumen] = useState<ResumenFinancieroResponse | null>(null);
  const [seguimiento, setSeguimiento] = useState<SeguimientoPagoRow[]>([]);
  const [conceptos, setConceptos] = useState<ConceptoPagoRow[]>([]);
  const [morosos, setMorosos] = useState<MorosoPeriodoRow[]>([]);
  const [facultades, setFacultades] = useState<FacultadEscuelaRow[]>([]);

  // Filtros
  const [searchQ, setSearchQ] = useState('');
  const [filterEscuela, setFilterEscuela] = useState<string>('');
  const [filterEstado, setFilterEstado] = useState<string>('ALL');
  const [morosoSearch, setMorosoSearch] = useState('');

  // Modal Registrar Pago en Ventanilla
  const [pagoModalOpen, setPagoModalOpen] = useState(false);
  const [pagoTarget, setPagoTarget] = useState<{
    idDeuda: number;
    estudiante: string;
    codigo: string;
    concepto: string;
    saldoPendiente: number;
  } | null>(null);
  const [pagoMonto, setPagoMonto] = useState('');
  const [pagoMetodo, setPagoMetodo] = useState<'VENTANILLA' | 'BANCO' | 'TARJETA' | 'TRANSFERENCIA'>('VENTANILLA');
  const [pagoOperacion, setPagoOperacion] = useState('');
  const [savingPago, setSavingPago] = useState(false);

  // Modal Generar Cuotas Masivas (Cursor #1)
  const [cuotasModalOpen, setCuotasModalOpen] = useState(false);
  const [cuotaConceptoId, setCuotaConceptoId] = useState<number>(0);
  const [cuotaFechaVenc, setCuotaFechaVenc] = useState<string>(defaultDueDate());
  const [generatingCuotas, setGeneratingCuotas] = useState(false);

  // Modal Concepto TUPA
  const [conceptoModalOpen, setConceptoModalOpen] = useState(false);
  const [conceptoForm, setConceptoForm] = useState<{
    idConcepto: number | null;
    codigoTupa: string;
    nombre: string;
    monto: string;
    tipo: 'MATRICULA' | 'TRAMITE' | 'PENALIDAD' | 'CONSTANCIA';
    vigente: number;
  }>({
    idConcepto: null,
    codigoTupa: '',
    nombre: '',
    monto: '',
    tipo: 'MATRICULA',
    vigente: 1,
  });
  const [savingConcepto, setSavingConcepto] = useState(false);

  // Modal Comprobante Electrónico QR
  const [comprobanteModalOpen, setComprobanteModalOpen] = useState(false);
  const [comprobantePreview, setComprobantePreview] = useState<{
    numero: string;
    estudiante: string;
    codigoEstudiante: string;
    concepto: string;
    codigoTupa: string;
    monto: number;
    metodo: string;
    nroOperacion: string;
    fechaEmision: string;
    hashQr: string;
  } | null>(null);

  // Drawer Estado de Cuenta del Estudiante
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerStudent, setDrawerStudent] = useState<{
    idEstudiante: number;
    nombre: string;
    codigo: string;
    escuela?: string;
  } | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerDeudas, setDrawerDeudas] = useState<DeudaEstudianteRow[]>([]);
  const [drawerComprobantes, setDrawerComprobantes] = useState<ComprobanteRow[]>([]);

  const periodoActualObj = useMemo(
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

  const loadBaseData = useCallback(async () => {
    setLoading(true);
    try {
      const paramsSeg: Record<string, string | number> = {};
      if (selectedPeriodoId) paramsSeg.idPeriodo = selectedPeriodoId;
      if (filterEscuela) paramsSeg.idEscuela = filterEscuela;
      if (filterEstado !== 'ALL') paramsSeg.estado = filterEstado;
      if (searchQ.trim()) paramsSeg.q = searchQ.trim();

      const [resumenRes, segRes, concRes, facRes, morRes] = await Promise.all([
        api.get<ApiResponse<ResumenFinancieroResponse>>('/finance/resumen', {
          params: selectedPeriodoId ? { idPeriodo: selectedPeriodoId } : {},
        }),
        api.get<ApiResponse<SeguimientoPagoRow[]>>('/finance/seguimiento', { params: paramsSeg }),
        api.get<ApiResponse<ConceptoPagoRow[]>>('/finance/conceptos?todos=1'),
        api.get<ApiResponse<FacultadEscuelaRow[]>>('/academic/facultades'),
        selectedPeriodoId
          ? api.get<ApiResponse<MorosoPeriodoRow[]>>('/finance/morosos', {
              params: { idPeriodo: selectedPeriodoId },
            })
          : Promise.resolve({ data: { data: [] as MorosoPeriodoRow[] } }),
      ]);

      setResumen(resumenRes.data.data ?? null);
      setSeguimiento(segRes.data.data ?? []);
      const concList = concRes.data.data ?? [];
      setConceptos(concList);
      if (concList.length > 0 && cuotaConceptoId === 0) {
        const firstActive = concList.find((c) => Number(c.vigente) === 1) ?? concList[0];
        setCuotaConceptoId(firstActive.id_concepto);
      }
      setFacultades(facRes.data.data ?? []);
      setMorosos(morRes.data.data ?? []);
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar datos financieros.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodoId, filterEscuela, filterEstado, searchQ, cuotaConceptoId, showToast]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  const openStudentDrawer = async (idEstudiante: number, nombre: string, codigo: string, escuela?: string) => {
    setDrawerStudent({ idEstudiante, nombre, codigo, escuela });
    setDrawerOpen(true);
    setDrawerLoading(true);
    try {
      const [deudasRes, compRes] = await Promise.all([
        api.get<ApiResponse<DeudaEstudianteRow[]>>(`/finance/deudas/${idEstudiante}`),
        api.get<ApiResponse<ComprobanteRow[]>>(`/finance/comprobantes/${idEstudiante}`),
      ]);
      setDrawerDeudas(deudasRes.data.data ?? []);
      setDrawerComprobantes(compRes.data.data ?? []);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar el estado de cuenta.'), 'error');
    } finally {
      setDrawerLoading(false);
    }
  };

  const openPagoModal = (
    idDeuda: number,
    estudiante: string,
    codigo: string,
    concepto: string,
    saldoPendiente: number
  ) => {
    setPagoTarget({ idDeuda, estudiante, codigo, concepto, saldoPendiente });
    setPagoMonto(saldoPendiente.toFixed(2));
    setPagoMetodo('VENTANILLA');
    setPagoOperacion(`OP-${Date.now().toString().slice(-6)}`);
    setPagoModalOpen(true);
  };

  const handleRegistrarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pagoTarget) return;
    const montoNum = Number(pagoMonto);
    if (isNaN(montoNum) || montoNum <= 0) {
      showToast('Ingrese un monto válido mayor a 0.', 'warning');
      return;
    }
    setSavingPago(true);
    try {
      const { data } = await api.post<ApiResponse<Record<string, unknown>>>('/finance/pagos/ventanilla', {
        idDeuda: pagoTarget.idDeuda,
        monto: montoNum,
        metodo: pagoMetodo,
        nroOperacion: pagoOperacion.trim() || `VENT-${Date.now()}`,
      });
      showToast(data.message || 'Pago registrado correctamente en caja.', 'success');
      setPagoModalOpen(false);
      await loadBaseData();
      if (drawerOpen && drawerStudent) {
        await openStudentDrawer(drawerStudent.idEstudiante, drawerStudent.nombre, drawerStudent.codigo, drawerStudent.escuela);
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo registrar el pago.'), 'error');
    } finally {
      setSavingPago(false);
    }
  };

  const handleGenerarCuotas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeriodoId) {
      showToast('Seleccione un periodo académico primero.', 'warning');
      return;
    }
    if (!cuotaConceptoId) {
      showToast('Seleccione un concepto TUPA.', 'warning');
      return;
    }
    setGeneratingCuotas(true);
    try {
      const { data } = await api.post<ApiResponse<{ totalAfectados?: number; mensaje?: string }>>(
        '/finance/cuotas/generar',
        {
          idConcepto: cuotaConceptoId,
          idPeriodo: selectedPeriodoId,
          fechaVencimiento: cuotaFechaVenc,
        }
      );
      const afectados = data.data?.totalAfectados;
      showToast(
        data.message ||
          `Emisión masiva completada${typeof afectados === 'number' ? `: ${afectados} cuotas procesadas` : ''}.`,
        'success'
      );
      setCuotasModalOpen(false);
      await loadBaseData();
    } catch (err) {
      showToast(extractApiError(err, 'Error al ejecutar la generación masiva de cuotas.'), 'error');
    } finally {
      setGeneratingCuotas(false);
    }
  };

  const openNuevoConcepto = () => {
    setConceptoForm({
      idConcepto: null,
      codigoTupa: '',
      nombre: '',
      monto: '',
      tipo: 'MATRICULA',
      vigente: 1,
    });
    setConceptoModalOpen(true);
  };

  const openEditarConcepto = (c: ConceptoPagoRow) => {
    setConceptoForm({
      idConcepto: c.id_concepto,
      codigoTupa: c.codigo_tupa,
      nombre: c.nombre,
      monto: String(Number(c.monto)),
      tipo: c.tipo,
      vigente: Number(c.vigente),
    });
    setConceptoModalOpen(true);
  };

  const handleGuardarConcepto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conceptoForm.codigoTupa.trim() || !conceptoForm.nombre.trim()) {
      showToast('Complete el código TUPA y nombre del concepto.', 'warning');
      return;
    }
    const montoNum = Number(conceptoForm.monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      showToast('Ingrese un monto válido mayor a 0.', 'warning');
      return;
    }
    setSavingConcepto(true);
    try {
      const payload: Record<string, unknown> = {
        codigoTupa: conceptoForm.codigoTupa.trim().toUpperCase(),
        nombre: conceptoForm.nombre.trim(),
        monto: montoNum,
        tipo: conceptoForm.tipo,
        vigente: conceptoForm.vigente,
      };
      if (conceptoForm.idConcepto) payload.idConcepto = conceptoForm.idConcepto;
      const { data } = await api.post<ApiResponse<unknown>>('/finance/conceptos/guardar', payload);
      showToast(data.message || 'Concepto TUPA guardado.', 'success');
      setConceptoModalOpen(false);
      await loadBaseData();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar el concepto TUPA.'), 'error');
    } finally {
      setSavingConcepto(false);
    }
  };

  const handleToggleVigente = async (c: ConceptoPagoRow) => {
    try {
      await api.post('/finance/conceptos/guardar', {
        idConcepto: c.id_concepto,
        codigoTupa: c.codigo_tupa,
        nombre: c.nombre,
        monto: Number(c.monto),
        tipo: c.tipo,
        vigente: Number(c.vigente) === 1 ? 0 : 1,
      });
      showToast('Estado de vigencia actualizado.', 'success');
      await loadBaseData();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo actualizar la vigencia.'), 'error');
    }
  };

  const openComprobanteFromSeguimiento = (row: SeguimientoPagoRow) => {
    setComprobantePreview({
      numero: row.numero_comprobante || `B001-${String(row.id_comprobante ?? row.id_pago ?? 0).padStart(6, '0')}`,
      estudiante: row.estudiante,
      codigoEstudiante: row.codigo_universitario,
      concepto: row.concepto,
      codigoTupa: row.codigo_tupa,
      monto: Number(row.monto_pagado ?? row.monto),
      metodo: row.metodo_pago || 'VENTANILLA',
      nroOperacion: row.nro_operacion || 'S/N',
      fechaEmision: row.fecha_pago || new Date().toISOString().slice(0, 16).replace('T', ' '),
      hashQr: row.hash_qr || `UNJBG-COMP-${row.id_comprobante ?? row.id_deuda}`,
    });
    setComprobanteModalOpen(true);
  };

  const handleExportSeguimiento = () => {
    if (seguimiento.length === 0) {
      showToast('No hay registros filtrados para exportar.', 'warning');
      return;
    }
    downloadCsv(
      `tesoreria_seguimiento_${periodoActualObj?.codigo_periodo ?? 'todos'}.csv`,
      ['Código Univ.', 'DNI', 'Estudiante', 'Escuela', 'TUPA', 'Concepto', 'Monto', 'Saldo', 'Vencimiento', 'Estado', 'Comprobante', 'Operación'],
      seguimiento.map((r) => [
        r.codigo_universitario,
        r.dni,
        r.estudiante,
        r.escuela,
        r.codigo_tupa,
        r.concepto,
        r.monto,
        r.saldo_pendiente,
        r.fecha_vencimiento,
        r.estado_visual,
        r.numero_comprobante ?? '',
        r.nro_operacion ?? '',
      ])
    );
  };

  const handleExportMorosos = () => {
    if (morososFiltered.length === 0) {
      showToast('No hay estudiantes morosos para exportar.', 'warning');
      return;
    }
    downloadCsv(
      `morosos_${periodoActualObj?.codigo_periodo ?? 'periodo'}.csv`,
      ['Código Univ.', 'DNI', 'Estudiante', 'Escuela', 'Deuda Periodo', 'Pagado Periodo', 'Saldo Pendiente', 'Estado Financiero'],
      morososFiltered.map((m) => [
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

  const morososFiltered = useMemo(() => {
    const q = morosoSearch.trim().toLowerCase();
    if (!q) return morosos;
    return morosos.filter(
      (m) =>
        m.estudiante.toLowerCase().includes(q) ||
        m.codigo_universitario.toLowerCase().includes(q) ||
        m.dni.includes(q) ||
        m.escuela.toLowerCase().includes(q)
    );
  }, [morosos, morosoSearch]);

  const totalPorMetodo = useMemo(
    () => (resumen?.por_metodo ?? []).reduce((acc, item) => acc + Number(item.total_recaudado), 0),
    [resumen]
  );

  const metodoIcon = (metodo: string) => {
    switch (metodo) {
      case 'BANCO':
        return <Landmark className="w-5 h-5 text-blue-600" />;
      case 'TARJETA':
        return <CreditCard className="w-5 h-5 text-purple-600" />;
      case 'TRANSFERENCIA':
        return <ArrowRightLeft className="w-5 h-5 text-amber-600" />;
      default:
        return <Banknote className="w-5 h-5 text-emerald-600" />;
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-unjbg-navy/70">
            <Wallet className="w-4 h-4" />
            Módulo 6 · Tesorería, Recaudación y TUPA
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Gestión de Pagos y Cierre de Caja
          </h1>
          <p className="text-sm text-slate-500">
            Control financiero en tiempo real, generación masiva de cuotas (Cursor #1) y comprobantes electrónicos con QR.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCuotasModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-unjbg-navy text-white text-sm font-bold shadow-sm hover:bg-unjbg-navy/90 transition"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            Generar Cuotas Masivas
          </button>
          <button
            type="button"
            onClick={loadBaseData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Recaudación Total"
          value={formatCurrency(resumen?.kpis.monto_recaudado)}
          subtext={`${resumen?.kpis.pagos_completados ?? 0} pagos completados`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="emerald"
        />
        <KpiCard
          label="Saldo Pendiente"
          value={formatCurrency(resumen?.kpis.monto_pendiente)}
          subtext={`${resumen?.kpis.pagos_pendientes ?? 0} cuotas por cobrar`}
          icon={<Receipt className="w-5 h-5" />}
          accent="amber"
        />
        <KpiCard
          label="Deudas Vencidas"
          value={resumen?.kpis.pagos_vencidos ?? 0}
          subtext="Requieren regularización o bloqueo"
          icon={<AlertTriangle className="w-5 h-5" />}
          accent="rose"
        />
        <KpiCard
          label="Estudiantes con Deuda Emitida"
          value={resumen?.kpis.total_estudiantes ?? 0}
          subtext={`${resumen?.kpis.total_deudas ?? 0} registros en ${periodoActualObj?.codigo_periodo ?? 'todos'}`}
          icon={<Users className="w-5 h-5" />}
          accent="navy"
        />
      </div>

      {/* Pestañas */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'seguimiento' as const, label: 'Seguimiento de Pagos', icon: Receipt },
              { id: 'conceptos' as const, label: 'Catálogo TUPA', icon: FileText },
              { id: 'liquidaciones' as const, label: 'Cierre de Caja y Morosos', icon: Building2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap ${
                    active
                      ? 'border-unjbg-navy text-unjbg-navy bg-white rounded-t-xl'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: SEGUIMIENTO DE PAGOS */}
        {activeTab === 'seguimiento' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Buscar por código universitario, DNI, estudiante o N° comprobante..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-unjbg-navy/20 focus:border-unjbg-navy outline-none"
                />
              </div>
              <select
                value={filterEscuela}
                onChange={(e) => setFilterEscuela(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white min-w-[210px]"
              >
                <option value="">Todas las Escuelas</option>
                {escuelasList.map((esc) => (
                  <option key={esc.id_escuela} value={esc.id_escuela}>
                    {esc.nombre}
                  </option>
                ))}
              </select>
              <select
                value={filterEstado}
                onChange={(e) => setFilterEstado(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ALL">Todos los estados</option>
                <option value="PAGADO">Pagado</option>
                <option value="PENDIENTE">Pendiente</option>
                <option value="VENCIDO">Vencido</option>
                <option value="FRACCIONADO">Fraccionado</option>
              </select>
              <button
                type="button"
                onClick={handleExportSeguimiento}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
              >
                <Download className="w-4 h-4" />
                CSV
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Estudiante</th>
                    <th className="px-4 py-3">Concepto TUPA</th>
                    <th className="px-4 py-3 text-right">Monto / Saldo</th>
                    <th className="px-4 py-3">Vencimiento</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Comprobante / Op.</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading && seguimiento.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                        Cargando movimientos financieros...
                      </td>
                    </tr>
                  ) : seguimiento.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        No se encontraron registros de pagos o deudas para los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    seguimiento.map((row) => (
                      <tr key={row.id_deuda} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{row.estudiante}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {row.codigo_universitario} · DNI {row.dni}
                          </div>
                          <div className="text-[11px] text-slate-400">{row.escuela}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {row.codigo_tupa}
                            </span>
                            <span className="font-semibold text-slate-800">{row.concepto}</span>
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">Periodo: {row.codigo_periodo}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="font-bold text-slate-900">{formatCurrency(row.monto)}</div>
                          {Number(row.saldo_pendiente) > 0 && (
                            <div className="text-xs font-semibold text-rose-600">
                              Saldo: {formatCurrency(row.saldo_pendiente)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-600">
                          {row.fecha_vencimiento}
                        </td>
                        <td className="px-4 py-3">
                          <Badge color={ESTADO_BADGE[row.estado_visual] ?? 'slate'} dot>
                            {row.estado_visual}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {row.numero_comprobante ? (
                            <div>
                              <div className="font-mono font-bold text-xs text-unjbg-navy">
                                {row.numero_comprobante}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {row.metodo_pago} · {row.nro_operacion}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Sin emisión</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {Number(row.saldo_pendiente) > 0 && row.estado_visual !== 'PAGADO' && (
                              <button
                                type="button"
                                onClick={() =>
                                  openPagoModal(
                                    row.id_deuda,
                                    row.estudiante,
                                    row.codigo_universitario,
                                    row.concepto,
                                    Number(row.saldo_pendiente)
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                Cobrar
                              </button>
                            )}
                            {row.id_comprobante && (
                              <button
                                type="button"
                                onClick={() => openComprobanteFromSeguimiento(row)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                                title="Ver comprobante electrónico"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                openStudentDrawer(
                                  row.id_estudiante,
                                  row.estudiante,
                                  row.codigo_universitario,
                                  row.escuela
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-unjbg-navy text-xs font-semibold hover:bg-slate-50"
                              title="Estado de cuenta del estudiante"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: CATÁLOGO TUPA */}
        {activeTab === 'conceptos' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Tarifario Oficial de Conceptos TUPA</h2>
                <p className="text-xs text-slate-500">
                  Administre tasas de matrícula, certificados, constancias y penalidades vigentes.
                </p>
              </div>
              <button
                type="button"
                onClick={openNuevoConcepto}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold hover:bg-unjbg-navy/90"
              >
                <Plus className="w-4 h-4" />
                Nuevo Concepto TUPA
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {conceptos.map((c) => {
                const isActive = Number(c.vigente) === 1;
                return (
                  <div
                    key={c.id_concepto}
                    className={`rounded-2xl border p-4 transition ${
                      isActive ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-50 border-slate-200/70 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-unjbg-navy/10 text-unjbg-navy">
                          {c.codigo_tupa}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 mt-2">{c.nombre}</h3>
                      </div>
                      <Badge color={TIPO_CONCEPTO_BADGE[c.tipo] ?? 'slate'}>{c.tipo}</Badge>
                    </div>

                    <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
                      <div>
                        <div className="text-[11px] uppercase font-bold text-slate-400">Tarifa</div>
                        <div className="text-xl font-extrabold text-slate-900">{formatCurrency(c.monto)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleVigente(c)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          {isActive ? 'Vigente' : 'Inactivo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditarConcepto(c)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title="Editar concepto"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CIERRE DE CAJA Y MOROSOS */}
        {activeTab === 'liquidaciones' && (
          <div className="p-5 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 mb-3">
                Resumen de Cierre de Caja por Canal de Recaudación ({periodoActualObj?.codigo_periodo ?? 'Global'})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(resumen?.por_metodo ?? []).length === 0 ? (
                  <div className="col-span-full p-6 rounded-xl border border-dashed border-slate-200 text-center text-sm text-slate-500">
                    Aún no existen ingresos confirmados por canales de pago en este periodo.
                  </div>
                ) : (
                  (resumen?.por_metodo ?? []).map((item) => {
                    const pct = totalPorMetodo > 0 ? Math.round((Number(item.total_recaudado) / totalPorMetodo) * 100) : 0;
                    return (
                      <div key={item.metodo_pago} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                            {metodoIcon(item.metodo_pago)}
                          </div>
                          <span className="text-xs font-bold text-slate-500">{pct}% del total</span>
                        </div>
                        <div className="mt-3 text-xs font-bold uppercase text-slate-500">{item.metodo_pago}</div>
                        <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                          {formatCurrency(item.total_recaudado)}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {item.transacciones} transacciones registradas
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                          <div className="h-full bg-unjbg-navy rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Estudiantes con Deuda Pendiente / Morosidad ({morososFiltered.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Consulte el detalle de deudas vencidas para gestionar regularizaciones antes de matrícula.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={morosoSearch}
                      onChange={(e) => setMorosoSearch(e.target.value)}
                      placeholder="Filtrar morosos..."
                      className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-unjbg-navy"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportMorosos}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
                  >
                    <Download className="w-4 h-4" />
                    Exportar CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Estudiante</th>
                      <th className="px-4 py-3">Escuela Profesional</th>
                      <th className="px-4 py-3 text-right">Deuda Emitida</th>
                      <th className="px-4 py-3 text-right">Pagado</th>
                      <th className="px-4 py-3 text-right">Saldo Pendiente</th>
                      <th className="px-4 py-3">Condición</th>
                      <th className="px-4 py-3 text-right">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {morososFiltered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          No hay estudiantes morosos registrados en el periodo seleccionado.
                        </td>
                      </tr>
                    ) : (
                      morososFiltered.map((m) => (
                        <tr key={m.id_estudiante} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{m.estudiante}</div>
                            <div className="text-xs font-mono text-slate-500">
                              {m.codigo_universitario} · DNI {m.dni}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{m.escuela}</td>
                          <td className="px-4 py-3 text-right font-mono">{formatCurrency(m.monto_deuda_periodo)}</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-700">
                            {formatCurrency(m.monto_pagado_periodo)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-rose-600">
                            {formatCurrency(m.saldo_pendiente_periodo)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge color={Number(m.tiene_deuda_vencida) === 1 ? 'rose' : 'amber'} dot>
                              {m.estado_financiero}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                openStudentDrawer(m.id_estudiante, m.estudiante, m.codigo_universitario, m.escuela)
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-unjbg-navy hover:bg-slate-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Estado de Cuenta
                            </button>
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
      </div>

      {/* MODAL: REGISTRAR PAGO EN VENTANILLA */}
      <Modal
        open={pagoModalOpen}
        onClose={() => setPagoModalOpen(false)}
        title="Registrar Pago en Caja / Ventanilla"
        subtitle={pagoTarget ? `${pagoTarget.estudiante} (${pagoTarget.codigo})` : undefined}
        icon={<Banknote className="w-5 h-5" />}
        accent="navy"
        size="md"
      >
        {pagoTarget && (
          <form onSubmit={handleRegistrarPago} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
              <div className="text-xs font-bold uppercase text-slate-400">Concepto a cancelar</div>
              <div className="font-bold text-slate-900 mt-0.5">{pagoTarget.concepto}</div>
              <div className="text-xs text-slate-600 mt-1">
                Saldo actual pendiente:{' '}
                <span className="font-bold text-rose-600">{formatCurrency(pagoTarget.saldoPendiente)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Monto a pagar (S/)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.10"
                  max={pagoTarget.saldoPendiente}
                  required
                  value={pagoMonto}
                  onChange={(e) => setPagoMonto(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Canal de Pago</label>
                <select
                  value={pagoMetodo}
                  onChange={(e) =>
                    setPagoMetodo(e.target.value as 'VENTANILLA' | 'BANCO' | 'TARJETA' | 'TRANSFERENCIA')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="VENTANILLA">Ventanilla Tesorería</option>
                  <option value="BANCO">Banco de la Nación</option>
                  <option value="TARJETA">POS / Tarjeta</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">N° de Operación / Voucher</label>
              <input
                type="text"
                required
                value={pagoOperacion}
                onChange={(e) => setPagoOperacion(e.target.value)}
                placeholder="Ej. OP-902831"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPagoModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPago}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingPago && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirmar Pago y Emitir Boleta
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: GENERAR CUOTAS MASIVAS (CURSOR #1) */}
      <Modal
        open={cuotasModalOpen}
        onClose={() => setCuotasModalOpen(false)}
        title="Emisión Masiva de Cuotas (Cursor #1)"
        subtitle={`Periodo objetivo: ${periodoActualObj?.codigo_periodo ?? 'No seleccionado'}`}
        icon={<Sparkles className="w-5 h-5" />}
        accent="gold"
        size="md"
      >
        <form onSubmit={handleGenerarCuotas} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <strong>Procedimiento almacenado Cursor #1:</strong> Recorre el padrón de estudiantes regulares activos y
            genera de forma idempotente la orden de pago correspondiente si aún no ha sido emitida en el periodo.
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Concepto TUPA a emitir</label>
            <select
              value={cuotaConceptoId}
              onChange={(e) => setCuotaConceptoId(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              required
            >
              {conceptos
                .filter((c) => Number(c.vigente) === 1)
                .map((c) => (
                  <option key={c.id_concepto} value={c.id_concepto}>
                    {c.codigo_tupa} — {c.nombre} ({formatCurrency(c.monto)})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Fecha límite de vencimiento</label>
            <input
              type="date"
              required
              value={cuotaFechaVenc}
              onChange={(e) => setCuotaFechaVenc(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCuotasModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={generatingCuotas}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold hover:bg-unjbg-navy/90 disabled:opacity-60"
            >
              {generatingCuotas && <Loader2 className="w-4 h-4 animate-spin" />}
              Ejecutar Emisión Masiva
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CONCEPTO TUPA */}
      <Modal
        open={conceptoModalOpen}
        onClose={() => setConceptoModalOpen(false)}
        title={conceptoForm.idConcepto ? 'Editar Concepto TUPA' : 'Nuevo Concepto TUPA'}
        icon={<FileText className="w-5 h-5" />}
        accent="navy"
        size="md"
      >
        <form onSubmit={handleGuardarConcepto} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Código TUPA</label>
              <input
                type="text"
                required
                value={conceptoForm.codigoTupa}
                onChange={(e) => setConceptoForm((p) => ({ ...p, codigoTupa: e.target.value }))}
                placeholder="TUPA-010"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tipo</label>
              <select
                value={conceptoForm.tipo}
                onChange={(e) =>
                  setConceptoForm((p) => ({
                    ...p,
                    tipo: e.target.value as 'MATRICULA' | 'TRAMITE' | 'PENALIDAD' | 'CONSTANCIA',
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="MATRICULA">MATRICULA</option>
                <option value="TRAMITE">TRAMITE</option>
                <option value="PENALIDAD">PENALIDAD</option>
                <option value="CONSTANCIA">CONSTANCIA</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nombre del Concepto</label>
            <input
              type="text"
              required
              value={conceptoForm.nombre}
              onChange={(e) => setConceptoForm((p) => ({ ...p, nombre: e.target.value }))}
              placeholder="Ej. Derecho de Matrícula Regular 2026-I"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Monto (S/)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={conceptoForm.monto}
                onChange={(e) => setConceptoForm((p) => ({ ...p, monto: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Vigencia</label>
              <select
                value={conceptoForm.vigente}
                onChange={(e) => setConceptoForm((p) => ({ ...p, vigente: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value={1}>Vigente</option>
                <option value={0}>Inactivo</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConceptoModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingConcepto}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold hover:bg-unjbg-navy/90 disabled:opacity-60"
            >
              {savingConcepto && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar Concepto
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: COMPROBANTE ELECTRÓNICO QR */}
      <Modal
        open={comprobanteModalOpen}
        onClose={() => setComprobanteModalOpen(false)}
        title="Comprobante Electrónico Institucional"
        icon={<Receipt className="w-5 h-5" />}
        accent="navy"
        size="md"
      >
        {comprobantePreview && (
          <div className="space-y-4">
            <div className="print-area border-2 border-slate-200 rounded-2xl p-5 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <EscudoUNJBG className="w-11 h-11" />
                  <div>
                    <div className="text-xs font-extrabold text-unjbg-navy uppercase tracking-wide">
                      Universidad Nacional Jorge Basadre Grohmann
                    </div>
                    <div className="text-[11px] text-slate-500">Dirección de Tesorería y Recaudación</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase font-bold text-slate-400">Boleta Electrónica</div>
                  <div className="text-base font-mono font-extrabold text-unjbg-navy">{comprobantePreview.numero}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-400 uppercase font-bold">Estudiante</div>
                  <div className="font-bold text-slate-900 mt-0.5">{comprobantePreview.estudiante}</div>
                  <div className="font-mono text-slate-500">{comprobantePreview.codigoEstudiante}</div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400 uppercase font-bold">Fecha Emisión</div>
                  <div className="font-mono text-slate-800 mt-0.5">{comprobantePreview.fechaEmision}</div>
                  <div className="text-slate-500">
                    {comprobantePreview.metodo} · Op. {comprobantePreview.nroOperacion}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-slate-500">{comprobantePreview.codigoTupa}</div>
                  <div className="text-sm font-bold text-slate-900">{comprobantePreview.concepto}</div>
                </div>
                <div className="text-lg font-extrabold text-emerald-700">
                  {formatCurrency(comprobantePreview.monto)}
                </div>
              </div>

              <div className="flex items-center gap-4 pt-2 border-t border-dashed border-slate-200">
                <QrVisual value={comprobantePreview.hashQr} size={86} />
                <div className="text-[11px] text-slate-500 space-y-1 flex-1">
                  <div className="font-bold text-slate-700">Verificación Criptográfica</div>
                  <div className="font-mono break-all text-[10px] bg-slate-100 p-1.5 rounded">
                    {comprobantePreview.hashQr}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold hover:bg-unjbg-navy/90"
              >
                <Printer className="w-4 h-4" />
                Imprimir Boleta
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* DRAWER: ESTADO DE CUENTA DEL ESTUDIANTE */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={drawerStudent?.nombre ?? 'Estado de Cuenta'}
        subtitle={drawerStudent ? `${drawerStudent.codigo}${drawerStudent.escuela ? ` · ${drawerStudent.escuela}` : ''}` : undefined}
        widthClass="max-w-xl"
      >
        {drawerLoading ? (
          <div className="py-12 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            Cargando cuenta corriente...
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                Deudas y Cuotas Registradas ({drawerDeudas.length})
              </h3>
              <div className="space-y-2.5">
                {drawerDeudas.map((d) => (
                  <div key={d.id_deuda} className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 bg-slate-100 rounded">
                          {d.codigo_tupa}
                        </span>
                        <span className="text-xs font-mono text-slate-400">{d.codigo_periodo}</span>
                        <Badge color={ESTADO_BADGE[d.estado] ?? 'slate'}>{d.estado}</Badge>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-1">{d.concepto}</div>
                      <div className="text-xs text-slate-500">Vence: {d.fecha_vencimiento}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-extrabold text-slate-900">{formatCurrency(d.monto)}</div>
                      {Number(d.saldo_pendiente) > 0 && (
                        <>
                          <div className="text-xs font-semibold text-rose-600">
                            Pendiente: {formatCurrency(d.saldo_pendiente)}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              drawerStudent &&
                              openPagoModal(
                                d.id_deuda,
                                drawerStudent.nombre,
                                drawerStudent.codigo,
                                d.concepto,
                                Number(d.saldo_pendiente)
                              )
                            }
                            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                          >
                            Cobrar
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {drawerDeudas.length === 0 && (
                  <div className="text-sm text-slate-400 italic">No registra deudas en el sistema.</div>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                Historial de Comprobantes ({drawerComprobantes.length})
              </h3>
              <div className="space-y-2.5">
                {drawerComprobantes.map((c) => (
                  <div key={c.id_comprobante} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-extrabold text-unjbg-navy">{c.numero_comprobante}</div>
                      <div className="text-sm font-semibold text-slate-800">{c.concepto}</div>
                      <div className="text-xs text-slate-500">
                        {c.fecha_emision} · {c.metodo_pago} ({c.nro_operacion})
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-emerald-700">{formatCurrency(c.monto_total)}</div>
                      <button
                        type="button"
                        onClick={() => {
                          setComprobantePreview({
                            numero: c.numero_comprobante,
                            estudiante: drawerStudent?.nombre ?? '',
                            codigoEstudiante: drawerStudent?.codigo ?? '',
                            concepto: c.concepto,
                            codigoTupa: c.codigo_tupa,
                            monto: Number(c.monto_total),
                            metodo: c.metodo_pago,
                            nroOperacion: c.nro_operacion,
                            fechaEmision: c.fecha_emision,
                            hashQr: c.hash_qr || `UNJBG-COMP-${c.id_comprobante}`,
                          });
                          setComprobanteModalOpen(true);
                        }}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-unjbg-navy hover:underline"
                      >
                        <Printer className="w-3.5 h-3.5" /> Ver Boleta
                      </button>
                    </div>
                  </div>
                ))}
                {drawerComprobantes.length === 0 && (
                  <div className="text-sm text-slate-400 italic">No hay comprobantes emitidos aún.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default TesoreriaView;
