import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  AlertTriangle,
  Users,
  Receipt,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  Printer,
  Download,
  FileText,
  Sparkles,
  Loader2,
  Edit3,
  Eye,
  Banknote,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  ComprobanteRow,
  ConceptoPagoRow,
  DeudaEstudianteRow,
  EstudianteRow,
  FacultadEscuelaRow,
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

type TabTesoreria = 'seguimiento' | 'conceptos';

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

const PAGE_SIZE = 50;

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
  const [facultades, setFacultades] = useState<FacultadEscuelaRow[]>([]);

  // Filtros
  const [searchQ, setSearchQ] = useState('');
  const [debouncedSearchQ, setDebouncedSearchQ] = useState('');
  const [filterFacultad, setFilterFacultad] = useState<string>('');
  const [filterEscuela, setFilterEscuela] = useState<string>('');
  const [filterEstado, setFilterEstado] = useState<string>('CON_DEUDA');
  const [currentPage, setCurrentPage] = useState(1);

  // Modal Cobro Individual / Buscar Alumno
  const [individualModalOpen, setIndividualModalOpen] = useState(false);
  const [studentQuery, setStudentQuery] = useState('');
  const [studentResults, setStudentResults] = useState<EstudianteRow[]>([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<EstudianteRow | null>(null);
  const [individualConceptoId, setIndividualConceptoId] = useState<number>(0);
  const [individualFechaVenc, setIndividualFechaVenc] = useState<string>(defaultDueDate());
  const [savingIndividual, setSavingIndividual] = useState(false);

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

  const facultadesList = useMemo(() => {
    const map = new Map<number, string>();
    facultades.forEach((f) => {
      if (f.id_facultad && f.facultad) {
        map.set(f.id_facultad, `${f.codigo_facultad ?? ''} — ${f.facultad}`);
      }
    });
    return Array.from(map.entries()).map(([id_facultad, nombre]) => ({ id_facultad, nombre }));
  }, [facultades]);

  const escuelasList = useMemo(() => {
    const map = new Map<number, string>();
    facultades.forEach((f) => {
      if (filterFacultad && String(f.id_facultad) !== filterFacultad) return;
      if (f.id_escuela && f.escuela) {
        map.set(f.id_escuela, `${f.codigo_escuela ?? ''} — ${f.escuela}`);
      }
    });
    return Array.from(map.entries()).map(([id_escuela, nombre]) => ({ id_escuela, nombre }));
  }, [facultades, filterFacultad]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQ(searchQ.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQ]);

  const loadCatalogos = useCallback(async () => {
    try {
      const [concRes, facRes] = await Promise.all([
        api.get<ApiResponse<ConceptoPagoRow[]>>('/finance/conceptos?todos=1'),
        api.get<ApiResponse<FacultadEscuelaRow[]>>('/academic/facultades'),
      ]);
      const concList = concRes.data.data ?? [];
      setConceptos(concList);
      if (concList.length > 0) {
        const firstActive = concList.find((c) => Number(c.vigente) === 1) ?? concList[0];
        setCuotaConceptoId((prev) => (prev === 0 ? firstActive.id_concepto : prev));
        setIndividualConceptoId((prev) => (prev === 0 ? firstActive.id_concepto : prev));
      }
      setFacultades(facRes.data.data ?? []);
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar catálogos de tesorería.'), 'error');
    }
  }, [showToast]);

  const loadSeguimientoYResumen = useCallback(async () => {
    setLoading(true);
    try {
      const paramsRes: Record<string, string | number> = {};
      if (selectedPeriodoId) paramsRes.idPeriodo = selectedPeriodoId;
      if (filterFacultad) paramsRes.idFacultad = filterFacultad;
      if (filterEscuela) paramsRes.idEscuela = filterEscuela;

      const paramsSeg: Record<string, string | number> = { ...paramsRes };
      if (filterEstado !== 'ALL') paramsSeg.estado = filterEstado;
      if (debouncedSearchQ) paramsSeg.q = debouncedSearchQ;

      const [resumenRes, segRes] = await Promise.all([
        api.get<ApiResponse<ResumenFinancieroResponse>>('/finance/resumen', { params: paramsRes }),
        api.get<ApiResponse<SeguimientoPagoRow[]>>('/finance/seguimiento', { params: paramsSeg }),
      ]);

      setResumen(resumenRes.data.data ?? null);
      setSeguimiento(segRes.data.data ?? []);
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar datos financieros.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodoId, filterFacultad, filterEscuela, filterEstado, debouncedSearchQ, showToast]);

  const loadBaseData = useCallback(async () => {
    await Promise.all([loadCatalogos(), loadSeguimientoYResumen()]);
  }, [loadCatalogos, loadSeguimientoYResumen]);

  useEffect(() => {
    loadCatalogos();
  }, [loadCatalogos]);

  useEffect(() => {
    setCurrentPage(1);
    loadSeguimientoYResumen();
  }, [loadSeguimientoYResumen]);

  useEffect(() => {
    if (!individualModalOpen) return;
    const q = studentQuery.trim();
    if (q.length < 2) {
      setStudentResults([]);
      setSearchingStudents(false);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingStudents(true);
      try {
        const { data } = await api.get<ApiResponse<EstudianteRow[]>>('/students', {
          params: { q },
        });
        setStudentResults((data.data ?? []).slice(0, 15));
      } catch {
        setStudentResults([]);
      } finally {
        setSearchingStudents(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [individualModalOpen, studentQuery]);

  const totalPages = Math.max(1, Math.ceil(seguimiento.length / PAGE_SIZE));
  const paginatedSeguimiento = useMemo(
    () => seguimiento.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [seguimiento, currentPage]
  );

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
      await loadSeguimientoYResumen();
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
      await loadSeguimientoYResumen();
    } catch (err) {
      showToast(extractApiError(err, 'Error al ejecutar la generación masiva de cuotas.'), 'error');
    } finally {
      setGeneratingCuotas(false);
    }
  };

  const openIndividualModal = () => {
    setStudentQuery('');
    setStudentResults([]);
    setSelectedStudent(null);
    setIndividualFechaVenc(defaultDueDate());
    setIndividualModalOpen(true);
  };

  const handleEmitirIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      showToast('Busque y seleccione un estudiante primero.', 'warning');
      return;
    }
    if (!selectedPeriodoId) {
      showToast('Seleccione un periodo académico en la barra superior.', 'warning');
      return;
    }
    if (!individualConceptoId) {
      showToast('Seleccione un concepto TUPA vigente.', 'warning');
      return;
    }
    setSavingIndividual(true);
    try {
      const { data } = await api.post<ApiResponse<{ idDeuda?: number }>>('/finance/deudas/emitir', {
        idEstudiante: selectedStudent.id_estudiante,
        idConcepto: individualConceptoId,
        idPeriodo: selectedPeriodoId,
        fechaVencimiento: individualFechaVenc,
      });
      showToast(data.message || 'Orden de pago emitida al estudiante.', 'success');
      setIndividualModalOpen(false);
      await loadSeguimientoYResumen();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo emitir la orden de pago.'), 'error');
    } finally {
      setSavingIndividual(false);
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
      await loadCatalogos();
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
      await loadCatalogos();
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

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-unjbg-navy/70">
            <Wallet className="w-4 h-4" />
            Tesorería y Pagos
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Gestión de Pagos y Comprobantes
          </h1>
          <p className="text-sm text-slate-500">
            Seguimiento de deudas, emisión de cuotas y registro de pagos en ventanilla.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openIndividualModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-unjbg-navy/30 bg-white text-unjbg-navy text-sm font-bold shadow-sm hover:bg-slate-50 transition"
          >
            <UserPlus className="w-4 h-4" />
            Cobro Individual / Alumno
          </button>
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
          label="Estudiantes con Deuda"
          value={resumen?.kpis.estudiantes_con_deuda ?? 0}
          subtext={`${(resumen?.kpis.pagos_pendientes ?? 0) + (resumen?.kpis.pagos_vencidos ?? 0)} cuotas con saldo en ${periodoActualObj?.codigo_periodo ?? 'todos'}`}
          icon={<Users className="w-5 h-5" />}
          accent="navy"
        />
      </div>

      {/* Pestañas */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'seguimiento' as const, label: 'Seguimiento y Cobros', icon: Receipt },
              { id: 'conceptos' as const, label: 'Conceptos de Pago', icon: FileText },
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
            <div className="flex flex-col xl:flex-row xl:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Buscar por código, DNI, nombre completo, N° comprobante o N° operación..."
                  className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-unjbg-navy/20 focus:border-unjbg-navy outline-none"
                />
                {searchQ && (
                  <button
                    type="button"
                    onClick={() => setSearchQ('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <select
                value={filterFacultad}
                onChange={(e) => {
                  setFilterFacultad(e.target.value);
                  setFilterEscuela('');
                }}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white min-w-[180px] max-w-[240px]"
              >
                <option value="">Todas las Facultades</option>
                {facultadesList.map((fac) => (
                  <option key={fac.id_facultad} value={fac.id_facultad}>
                    {fac.nombre}
                  </option>
                ))}
              </select>
              <select
                value={filterEscuela}
                onChange={(e) => setFilterEscuela(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white min-w-[200px] max-w-[250px]"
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
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-medium"
              >
                <option value="CON_DEUDA">Solo con deuda pendiente</option>
                <option value="ALL">Todos los estados</option>
                <option value="PENDIENTE">Pendiente (por vencer)</option>
                <option value="VENCIDO">Vencido</option>
                <option value="FRACCIONADO">Fraccionado</option>
                <option value="PAGADO">Pagado</option>
              </select>
              <button
                type="button"
                onClick={handleExportSeguimiento}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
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
                        <p className="font-medium text-slate-600">
                          {filterEstado === 'CON_DEUDA'
                            ? 'No hay estudiantes con deuda pendiente en los filtros actuales.'
                            : 'No se encontraron registros de pagos o deudas para los filtros aplicados.'}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                          {filterEstado === 'CON_DEUDA' && (
                            <button
                              type="button"
                              onClick={() => setFilterEstado('ALL')}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Ver todos los estados (incl. pagados)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={openIndividualModal}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-unjbg-navy text-white text-xs font-bold hover:bg-unjbg-navy/90"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Emitir Cobro Individual
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedSeguimiento.map((row) => (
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

            {seguimiento.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                <div>
                  Mostrando{' '}
                  <strong className="text-slate-800">{(currentPage - 1) * PAGE_SIZE + 1}</strong>–
                  <strong className="text-slate-800">
                    {Math.min(currentPage * PAGE_SIZE, seguimiento.length)}
                  </strong>{' '}
                  de <strong className="text-slate-800">{seguimiento.length}</strong> registros
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Anterior
                  </button>
                  <span className="font-mono text-slate-700 px-1">
                    Página {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Siguiente
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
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

      {/* MODAL: EMITIR COBRO INDIVIDUAL / BUSCAR ALUMNO */}
      <Modal
        open={individualModalOpen}
        onClose={() => setIndividualModalOpen(false)}
        title="Cobro Individual y Consulta de Alumno"
        subtitle={`Periodo objetivo: ${periodoActualObj?.codigo_periodo ?? 'No seleccionado'}`}
        icon={<UserPlus className="w-5 h-5" />}
        accent="navy"
        size="md"
      >
        <form onSubmit={handleEmitirIndividual} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Buscar estudiante (código, DNI o nombre)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentQuery}
                onChange={(e) => {
                  setStudentQuery(e.target.value);
                  setSelectedStudent(null);
                }}
                placeholder="Escriba al menos 2 caracteres (ej. 2024-119001 o Pérez)..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-unjbg-navy/20 focus:border-unjbg-navy outline-none"
              />
            </div>

            {searchingStudents && (
              <div className="mt-2 text-xs text-slate-500 flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Buscando en el padrón...
              </div>
            )}

            {!selectedStudent && studentResults.length > 0 && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                {studentResults.map((st) => (
                  <button
                    key={st.id_estudiante}
                    type="button"
                    onClick={() => setSelectedStudent(st)}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50/70 transition flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">{st.estudiante}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {st.codigo_universitario} · DNI {st.dni} · {st.escuela}
                      </div>
                    </div>
                    <Badge color={Number(st.saldo_deuda_pendiente) > 0 ? 'amber' : 'emerald'}>
                      {Number(st.saldo_deuda_pendiente) > 0
                        ? `Deuda S/ ${Number(st.saldo_deuda_pendiente).toFixed(2)}`
                        : 'Sin deuda'}
                    </Badge>
                  </button>
                ))}
              </div>
            )}

            {!selectedStudent &&
              !searchingStudents &&
              studentQuery.trim().length >= 2 &&
              studentResults.length === 0 && (
                <div className="mt-2 text-xs text-slate-500 italic">
                  No se encontraron estudiantes con ese criterio.
                </div>
              )}
          </div>

          {selectedStudent && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-unjbg-navy">
                  {selectedStudent.estudiante}
                </div>
                <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                  {selectedStudent.codigo_universitario} · DNI {selectedStudent.dni}
                </div>
                <div className="text-[11px] text-slate-500">{selectedStudent.escuela}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIndividualModalOpen(false);
                  openStudentDrawer(
                    selectedStudent.id_estudiante,
                    selectedStudent.estudiante,
                    selectedStudent.codigo_universitario,
                    selectedStudent.escuela
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-unjbg-navy text-xs font-bold hover:bg-slate-100 shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                Ver Estado de Cuenta
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Concepto TUPA a emitir</label>
            <select
              value={individualConceptoId}
              onChange={(e) => setIndividualConceptoId(Number(e.target.value))}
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
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Fecha límite de vencimiento
            </label>
            <input
              type="date"
              required
              value={individualFechaVenc}
              onChange={(e) => setIndividualFechaVenc(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIndividualModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingIndividual || !selectedStudent}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold hover:bg-unjbg-navy/90 disabled:opacity-60"
            >
              {savingIndividual && <Loader2 className="w-4 h-4 animate-spin" />}
              Emitir Orden de Pago
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: GENERAR CUOTAS MASIVAS */}
      <Modal
        open={cuotasModalOpen}
        onClose={() => setCuotasModalOpen(false)}
        title="Emisión Masiva de Cuotas"
        subtitle={`Periodo objetivo: ${periodoActualObj?.codigo_periodo ?? 'No seleccionado'}`}
        icon={<Sparkles className="w-5 h-5" />}
        accent="gold"
        size="md"
      >
        <form onSubmit={handleGenerarCuotas} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            Recorre el padrón de estudiantes regulares activos y genera la orden de pago correspondiente si aún no ha sido emitida en el periodo.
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
