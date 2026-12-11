import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
  UserPlus,
  ArrowLeftRight,
  PauseCircle,
  Download,
  Search,
  FilterX,
  BookOpenCheck,
  Edit3,
  FileSignature,
  HeartPulse,
  BadgeCheck,
  Loader2,
  X,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import { downloadCsv } from '../../utils/exportCsv';
import type { ApiResponse } from '../../types/api';
import type {
  EstudianteRow,
  FacultadEscuelaRow,
  FichaMedica,
  KardexResponse,
  MallaCursoRow,
  PlanEstudioRow,
} from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';

interface StudentFormState {
  idEstudiante: number | null;
  nombres: string;
  apellidos: string;
  dni: string;
  email: string;
  password: string;
  idEscuela: number;
  idPlan: number;
  anioIngreso: number;
  modalidadIngreso: string;
  cicloActual: number;
  grupoSanguineo: string;
  pesoKg: string;
  tallaM: string;
  alergias: string;
  antecedentesMedicos: string;
  contactoEmergenciaNombre: string;
  contactoEmergenciaTelefono: string;
  aptoMedico: boolean;
  fechaExamen: string;
}

interface ResolutionFormState {
  idEstudiante: number;
  tipoResolucion:
    | 'TRASLADO'
    | 'CONVALIDACION'
    | 'AMPLIACION_CREDITOS'
    | 'REINCORPORACION'
    | 'EXCEPCION_MATRICULA';
  numeroDoc: string;
  fechaEfecto: string;
  nuevoEstado: '' | 'REGULAR' | 'OBSERVADO' | 'EGRESADO' | 'RETIRADO';
  nuevaEscuela: number;
  nuevoPlan: number;
  descripcion: string;
}

function statusBadgeColor(status: string): BadgeColor {
  const s = status.toUpperCase();
  if (s === 'REGULAR') return 'emerald';
  if (s === 'OBSERVADO') return 'amber';
  if (s === 'EGRESADO') return 'purple';
  if (s === 'RETIRADO') return 'rose';
  return 'slate';
}

function initialsOf(nombres: string, apellidos: string): string {
  return (
    `${(apellidos || '').trim()[0] || ''}${(nombres || '').trim()[0] || ''}`.toUpperCase() ||
    'ES'
  );
}

export const EstudiantesView: React.FC = () => {
  const showToast = useToastStore((s) => s.showToast);

  const [estudiantes, setEstudiantes] = useState<EstudianteRow[]>([]);
  const [escuelas, setEscuelas] = useState<
    { id_escuela: number; codigo_escuela: string; nombre: string }[]
  >([]);
  const [planes, setPlanes] = useState<PlanEstudioRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filtros
  const [query, setQuery] = useState('');
  const [filterEscuela, setFilterEscuela] = useState('ALL');
  const [filterPlan, setFilterPlan] = useState('ALL');
  const [filterEstado, setFilterEstado] = useState('ALL');

  // Drawer Kárdex + Ficha Médica
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'kardex' | 'gestion' | 'ficha'>('kardex');
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [kardex, setKardex] = useState<KardexResponse | null>(null);
  const [fichaMedica, setFichaMedica] = useState<FichaMedica | null>(null);
  const [drawerMalla, setDrawerMalla] = useState<MallaCursoRow[]>([]);
  const [drawerCicloFilter, setDrawerCicloFilter] = useState<string>('ALL');
  const [savingHistCourseId, setSavingHistCourseId] = useState<number | null>(null);

  // Modal Alta/Edición Estudiante
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentForm, setStudentForm] = useState<StudentFormState>({
    idEstudiante: null,
    nombres: '',
    apellidos: '',
    dni: '',
    email: '',
    password: '',
    idEscuela: 1,
    idPlan: 1,
    anioIngreso: new Date().getFullYear(),
    modalidadIngreso: 'EXAMEN ORDINARIO',
    cicloActual: 1,
    grupoSanguineo: 'O+',
    pesoKg: '65',
    tallaM: '1.70',
    alergias: 'Ninguna',
    antecedentesMedicos: '',
    contactoEmergenciaNombre: '',
    contactoEmergenciaTelefono: '',
    aptoMedico: true,
    fechaExamen: new Date().toISOString().slice(0, 10),
  });

  // Modal Resolución / Movilidad
  const [resModalOpen, setResModalOpen] = useState(false);
  const [resModalTitle, setResModalTitle] = useState('Aplicar Resolución Académica');
  const [resForm, setResForm] = useState<ResolutionFormState>({
    idEstudiante: 0,
    tipoResolucion: 'TRASLADO',
    numeroDoc: '',
    fechaEfecto: new Date().toISOString().slice(0, 10),
    nuevoEstado: '',
    nuevaEscuela: 1,
    nuevoPlan: 1,
    descripcion: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [resEst, resFac, resPlanes] = await Promise.all([
        api.get<ApiResponse<EstudianteRow[]>>('/students'),
        api.get<ApiResponse<FacultadEscuelaRow[]>>('/academic/facultades'),
        api.get<ApiResponse<PlanEstudioRow[]>>('/academic/planes'),
      ]);

      if (resEst.data?.ok && resEst.data.data) {
        setEstudiantes(resEst.data.data);
      }

      if (resFac.data?.ok && resFac.data.data) {
        const mapEsc = new Map<
          number,
          { id_escuela: number; codigo_escuela: string; nombre: string }
        >();
        for (const r of resFac.data.data) {
          if (r.id_escuela && r.escuela && !mapEsc.has(r.id_escuela)) {
            mapEsc.set(r.id_escuela, {
              id_escuela: r.id_escuela,
              codigo_escuela: r.codigo_escuela || '',
              nombre: r.escuela,
            });
          }
        }
        setEscuelas(Array.from(mapEsc.values()));
      }

      if (resPlanes.data?.ok && resPlanes.data.data) {
        setPlanes(resPlanes.data.data);
      }
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar directorio de estudiantes.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kpis = useMemo(() => {
    const total = estudiantes.length;
    const regulares = estudiantes.filter((e) => e.estado_academico === 'REGULAR').length;
    const obsRet = estudiantes.filter(
      (e) => e.estado_academico === 'OBSERVADO' || e.estado_academico === 'RETIRADO'
    ).length;
    const egresados = estudiantes.filter((e) => e.estado_academico === 'EGRESADO').length;
    return { total, regulares, obsRet, egresados };
  }, [estudiantes]);

  const filteredEstudiantes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return estudiantes.filter((e) => {
      if (filterEscuela !== 'ALL' && String(e.id_escuela) !== filterEscuela) return false;
      if (filterPlan !== 'ALL' && String(e.id_plan) !== filterPlan) return false;
      if (filterEstado !== 'ALL' && e.estado_academico !== filterEstado) return false;
      if (!q) return true;
      return (
        e.codigo_universitario.toLowerCase().includes(q) ||
        e.dni.toLowerCase().includes(q) ||
        e.estudiante.toLowerCase().includes(q) ||
        e.email_institucional.toLowerCase().includes(q)
      );
    });
  }, [estudiantes, query, filterEscuela, filterPlan, filterEstado]);

  const openKardexDrawer = async (est: EstudianteRow) => {
    setDrawerTab('kardex');
    setDrawerCicloFilter('ALL');
    setDrawerOpen(true);
    setDrawerLoading(true);
    setKardex(null);
    setFichaMedica(null);
    setDrawerMalla([]);
    try {
      const [resK, resF, resM] = await Promise.all([
        api.get<ApiResponse<KardexResponse>>(`/students/${est.id_estudiante}/kardex`),
        api.get<ApiResponse<FichaMedica | null>>(`/students/${est.id_estudiante}/ficha-medica`),
        api.get<ApiResponse<MallaCursoRow[]>>(`/academic/planes/${est.id_plan}/malla`),
      ]);
      if (resK.data?.ok && resK.data.data) setKardex(resK.data.data);
      if (resF.data?.ok) setFichaMedica(resF.data.data ?? null);
      if (resM.data?.ok && resM.data.data) setDrawerMalla(resM.data.data);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo obtener el kárdex del estudiante.'), 'error');
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleUpdateCourseHistory = async (
    idCurso: number,
    estado: 'APROBADO' | 'DESAPROBADO' | 'PENDIENTE',
    notaFinal?: number
  ) => {
    if (!kardex) return;
    setSavingHistCourseId(idCurso);
    try {
      const { data } = await api.post<ApiResponse>(`/students/${kardex.id_estudiante}/historial`, {
        idCurso,
        estado,
        notaFinal,
      });
      showToast(data.message || 'Historial actualizado.', 'success');
      const resK = await api.get<ApiResponse<KardexResponse>>(
        `/students/${kardex.id_estudiante}/kardex`
      );
      if (resK.data?.ok && resK.data.data) setKardex(resK.data.data);
      await loadData();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo actualizar el historial del curso.'), 'error');
    } finally {
      setSavingHistCourseId(null);
    }
  };

  const openCreateStudent = () => {
    const firstEsc = escuelas[0]?.id_escuela || 1;
    const firstPlan =
      planes.find((p) => p.id_escuela === firstEsc)?.id_plan || 0;
    setStudentForm({
      idEstudiante: null,
      nombres: '',
      apellidos: '',
      dni: '',
      email: '',
      password: '',
      idEscuela: firstEsc,
      idPlan: firstPlan,
      anioIngreso: new Date().getFullYear(),
      modalidadIngreso: 'EXAMEN ORDINARIO',
      cicloActual: 1,
      grupoSanguineo: 'O+',
      pesoKg: '65',
      tallaM: '1.70',
      alergias: 'Ninguna',
      antecedentesMedicos: '',
      contactoEmergenciaNombre: '',
      contactoEmergenciaTelefono: '',
      aptoMedico: true,
      fechaExamen: new Date().toISOString().slice(0, 10),
    });
    setStudentModalOpen(true);
  };

  const openEditStudent = async (est: EstudianteRow) => {
    let fm: FichaMedica | null = null;
    try {
      const resF = await api.get<ApiResponse<FichaMedica | null>>(
        `/students/${est.id_estudiante}/ficha-medica`
      );
      if (resF.data?.ok) fm = resF.data.data ?? null;
    } catch {
      // Continuar con valores base
    }

    setStudentForm({
      idEstudiante: est.id_estudiante,
      nombres: est.nombres,
      apellidos: est.apellidos,
      dni: est.dni,
      email: est.email_institucional,
      password: '',
      idEscuela: est.id_escuela,
      idPlan: est.id_plan,
      anioIngreso: Number(est.anio_ingreso),
      modalidadIngreso: est.modalidad_ingreso || 'EXAMEN ORDINARIO',
      cicloActual: est.ciclo_actual,
      grupoSanguineo: fm?.grupo_sanguineo || est.grupo_sanguineo || 'O+',
      pesoKg: fm?.peso_kg !== undefined && fm?.peso_kg !== null ? String(fm.peso_kg) : '',
      tallaM: fm?.talla_m !== undefined && fm?.talla_m !== null ? String(fm.talla_m) : '',
      alergias: fm?.alergias || 'Ninguna',
      antecedentesMedicos: fm?.antecedentes_medicos || '',
      contactoEmergenciaNombre: fm?.contacto_emergencia_nombre || '',
      contactoEmergenciaTelefono: fm?.contacto_emergencia_telefono || '',
      aptoMedico: Boolean(fm ? fm.apto_medico : est.apto_medico),
      fechaExamen:
        fm?.fecha_examen || est.fecha_examen || new Date().toISOString().slice(0, 10),
    });
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{8}$/.test(studentForm.dni.trim())) {
      showToast('El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
      return;
    }
    if (!studentForm.idEstudiante && studentForm.password.trim().length < 6) {
      showToast('Ingrese una contraseña inicial de al menos 6 caracteres.', 'error');
      return;
    }

    if (!studentForm.idPlan || planesForStudentForm.length === 0) {
      showToast('La escuela seleccionada no tiene un plan de estudios registrado.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        nombres: studentForm.nombres.trim(),
        apellidos: studentForm.apellidos.trim(),
        dni: studentForm.dni.trim(),
        email: studentForm.email.trim(),
        idEscuela: studentForm.idEscuela,
        idPlan: studentForm.idPlan,
        anioIngreso: studentForm.anioIngreso,
        modalidadIngreso: studentForm.modalidadIngreso,
        cicloActual: studentForm.cicloActual,
        grupoSanguineo: studentForm.grupoSanguineo,
        pesoKg: studentForm.pesoKg ? Number(studentForm.pesoKg) : null,
        tallaM: studentForm.tallaM ? Number(studentForm.tallaM) : null,
        alergias: studentForm.alergias.trim() || 'Ninguna',
        antecedentesMedicos: studentForm.antecedentesMedicos.trim(),
        contactoEmergenciaNombre: studentForm.contactoEmergenciaNombre.trim(),
        contactoEmergenciaTelefono: studentForm.contactoEmergenciaTelefono.trim(),
        aptoMedico: studentForm.aptoMedico ? 1 : 0,
        fechaExamen: studentForm.fechaExamen || null,
      };
      if (studentForm.password.trim() !== '') {
        payload.password = studentForm.password.trim();
      }
      if (studentForm.idEstudiante) {
        payload.idEstudiante = studentForm.idEstudiante;
      }

      const { data } = await api.post<ApiResponse>('/students/guardar', payload);
      showToast(data.message || 'Expediente guardado exitosamente.', 'success');
      setStudentModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar el estudiante.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openResolutionModal = (
    preset: 'TRASLADO' | 'EGRESO' | 'RETIRO',
    target?: EstudianteRow
  ) => {
    const est = target || estudiantes[0];
    if (!est) {
      showToast('No hay estudiantes cargados para aplicar resoluciones.', 'warning');
      return;
    }

    const titleMap = {
      TRASLADO: 'Registrar Cambio de Carrera o Plan (Resolución)',
      EGRESO: 'Registrar Egreso / Convalidación de Estudios',
      RETIRO: 'Registrar Suspensión / Retiro / Observación',
    };

    setResModalTitle(titleMap[preset]);
    setResForm({
      idEstudiante: est.id_estudiante,
      tipoResolucion:
        preset === 'TRASLADO'
          ? 'TRASLADO'
          : preset === 'EGRESO'
          ? 'CONVALIDACION'
          : 'EXCEPCION_MATRICULA',
      numeroDoc: `RD-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
      fechaEfecto: new Date().toISOString().slice(0, 10),
      nuevoEstado: preset === 'EGRESO' ? 'EGRESADO' : preset === 'RETIRO' ? 'RETIRADO' : '',
      nuevaEscuela: est.id_escuela,
      nuevoPlan: est.id_plan,
      descripcion: '',
    });
    setResModalOpen(true);
  };

  const handleSaveResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resForm.idEstudiante || !resForm.numeroDoc.trim()) {
      showToast('Seleccione el estudiante e ingrese el número de resolución.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        tipoResolucion: resForm.tipoResolucion,
        numeroDoc: resForm.numeroDoc.trim(),
        fechaEfecto: resForm.fechaEfecto,
        descripcion: resForm.descripcion.trim(),
      };
      if (resForm.nuevoEstado) payload.nuevoEstado = resForm.nuevoEstado;
      if (resForm.nuevaEscuela) payload.nuevaEscuela = resForm.nuevaEscuela;
      if (resForm.nuevoPlan) payload.nuevoPlan = resForm.nuevoPlan;

      const { data } = await api.post<ApiResponse>(
        `/students/${resForm.idEstudiante}/resolucion`,
        payload
      );
      showToast(data.message || 'Resolución aplicada correctamente.', 'success');
      setResModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo aplicar la resolución.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `padron_estudiantes_unjbg_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Código',
        'DNI',
        'Estudiante',
        'Correo',
        'Escuela',
        'Plan',
        'Ciclo',
        'Créditos Aprobados',
        'Créditos Plan',
        'Avance %',
        'PPA',
        'Estado',
        'Apto Médico',
        'Deuda Pendiente',
      ],
      filteredEstudiantes.map((e) => [
        e.codigo_universitario,
        e.dni,
        e.estudiante,
        e.email_institucional,
        e.escuela,
        e.codigo_plan,
        e.ciclo_actual,
        e.creditos_aprobados,
        e.creditos_plan,
        e.avance_porcentual,
        e.promedio_ponderado,
        e.estado_academico,
        e.apto_medico ? 'SI' : 'NO',
        e.saldo_deuda_pendiente,
      ])
    );
    showToast(`Exportados ${filteredEstudiantes.length} estudiantes a CSV.`, 'success');
  };

  const planesForStudentForm = planes.filter((p) => p.id_escuela === studentForm.idEscuela);
  const planesForResolution = planes.filter((p) => p.id_escuela === resForm.nuevaEscuela);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#0A2540] tracking-tight">
              Directorio y Registro Académico de Estudiantes
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 uppercase">
              CU-08 / CU-10 / CU-16
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Universidad Nacional Jorge Basadre Grohmann (UNJBG) • Expedientes académicos, kárdex, ficha médica y resoluciones de movilidad.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateStudent}
          className="inline-flex items-center gap-2 bg-[#0A2540] hover:bg-[#123963] text-white font-semibold px-4 py-2.5 rounded-lg shadow-sm text-xs sm:text-sm transition active:scale-95 shrink-0"
        >
          <UserPlus className="w-4 h-4 text-[#D4AF37]" />
          + Registrar Nuevo Estudiante
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Registrados"
          value={kpis.total}
          accent="navy"
          icon={<Users className="w-5 h-5" />}
          subtext={<span>Padrón activo en base de datos</span>}
        />
        <KpiCard
          label="Regulares (Activos)"
          value={kpis.regulares}
          accent="emerald"
          icon={<CheckCircle2 className="w-5 h-5" />}
          subtext={
            <>
              <strong className="text-emerald-700">
                {kpis.total ? ((kpis.regulares / kpis.total) * 100).toFixed(1) : '0.0'}%
              </strong>
              <span>habilitados académicamente</span>
            </>
          }
        />
        <KpiCard
          label="Observados / Retirados"
          value={kpis.obsRet}
          accent="amber"
          icon={<AlertTriangle className="w-5 h-5" />}
          subtext={<span>Con seguimiento o resolución</span>}
        />
        <KpiCard
          label="Egresados / Graduados"
          value={kpis.egresados}
          accent="purple"
          icon={<GraduationCap className="w-5 h-5" />}
          subtext={<span>Expedientes de grado</span>}
        />
      </div>

      {/* Barra de Acciones y Filtros */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#0A2540] font-bold text-xs border border-blue-200 inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600" />
              {filteredEstudiantes.length} Estudiantes
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => openResolutionModal('TRASLADO')}
              className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600" />
              Cambio de Carrera / Plan
            </button>
            <button
              type="button"
              onClick={() => openResolutionModal('EGRESO')}
              className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition"
            >
              <GraduationCap className="w-3.5 h-3.5 text-purple-600" />
              Egreso / Convalidación
            </button>
            <button
              type="button"
              onClick={() => openResolutionModal('RETIRO')}
              className="bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 font-semibold inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition"
            >
              <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
              Suspensión / Retiro
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-semibold transition"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 text-xs">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por Código (Ej. 2024-119001), DNI o Apellidos..."
              className="w-full pl-9 pr-8 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm focus:outline-none focus:border-[#0A2540]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">Escuela:</span>
              <select
                value={filterEscuela}
                onChange={(e) => setFilterEscuela(e.target.value)}
                className="py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-xs text-slate-700 font-medium"
              >
                <option value="ALL">Todas las Escuelas</option>
                {escuelas.map((esc) => (
                  <option key={esc.id_escuela} value={String(esc.id_escuela)}>
                    {esc.codigo_escuela} - {esc.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">Plan:</span>
              <select
                value={filterPlan}
                onChange={(e) => setFilterPlan(e.target.value)}
                className="py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-xs text-slate-700 font-medium"
              >
                <option value="ALL">Todos los Planes</option>
                {planes.map((p) => (
                  <option key={p.id_plan} value={String(p.id_plan)}>
                    {p.codigo_plan}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">Estado:</span>
              <select
                value={filterEstado}
                onChange={(e) => setFilterEstado(e.target.value)}
                className="py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-xs text-slate-700 font-medium"
              >
                <option value="ALL">Todos</option>
                <option value="REGULAR">REGULAR</option>
                <option value="OBSERVADO">OBSERVADO</option>
                <option value="EGRESADO">EGRESADO</option>
                <option value="RETIRADO">RETIRADO</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilterEscuela('ALL');
                setFilterPlan('ALL');
                setFilterEstado('ALL');
              }}
              className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100"
              title="Limpiar filtros"
            >
              <FilterX className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabla General de Estudiantes */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Código (CU-08)</th>
                <th className="py-3.5 px-4">Estudiante</th>
                <th className="py-3.5 px-4">Escuela y Plan</th>
                <th className="py-3.5 px-4">Créditos Aprobados</th>
                <th className="py-3.5 px-4 text-center">PPA</th>
                <th className="py-3.5 px-4">Estado / Bienestar</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
                    Cargando padrón de estudiantes...
                  </td>
                </tr>
              ) : filteredEstudiantes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No se encontraron estudiantes con los filtros actuales.
                  </td>
                </tr>
              ) : (
                filteredEstudiantes.map((est) => {
                  const pct = Math.min(100, Math.max(0, Number(est.avance_porcentual || 0)));
                  const ppa = Number(est.promedio_ponderado || 0);
                  const deuda = Number(est.saldo_deuda_pendiente || 0);
                  return (
                    <tr key={est.id_estudiante} className="hover:bg-blue-50/30 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                        <span className="inline-flex items-center gap-1 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {est.codigo_universitario}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-[#0A2540] text-[#D4AF37] flex items-center justify-center font-bold text-xs shrink-0">
                            {initialsOf(est.nombres, est.apellidos)}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => openKardexDrawer(est)}
                              className="font-bold text-slate-900 text-xs sm:text-sm hover:text-blue-700 text-left"
                            >
                              {est.estudiante}
                            </button>
                            <div className="text-[11px] text-slate-500">
                              DNI: <strong className="font-mono text-slate-700">{est.dni}</strong> •{' '}
                              {est.email_institucional}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-800">{est.escuela}</p>
                        <span className="text-[11px] text-slate-500">
                          {est.codigo_plan} • Ciclo {est.ciclo_actual}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="w-36">
                          <div className="flex justify-between text-[11px] font-medium text-slate-600 mb-1">
                            <span>
                              {est.creditos_aprobados} / {est.creditos_plan} Cr.
                            </span>
                            <span className="font-bold text-blue-700">{pct.toFixed(0)}%</span>
                          </div>
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-mono font-bold border ${
                            ppa >= 14
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : ppa >= 11
                              ? 'bg-slate-100 text-slate-800 border-slate-300'
                              : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {ppa.toFixed(2)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <div>
                          <Badge color={statusBadgeColor(est.estado_academico)} dot>
                            {est.estado_academico}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span
                            className={`font-semibold ${
                              est.apto_medico ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {est.apto_medico ? 'Apto Médico' : 'Sin Apto'}
                          </span>
                          {deuda > 0 && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                              Deuda S/. {deuda.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openKardexDrawer(est)}
                            title="Ver Kárdex y Ficha Médica (CU-10)"
                            className="p-1.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-blue-700 transition"
                          >
                            <BookOpenCheck className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStudent(est)}
                            title="Editar Expediente y Ficha (CU-16)"
                            className="p-1.5 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-100 text-slate-700 transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openResolutionModal('TRASLADO', est)}
                            title="Aplicar Resolución / Movilidad"
                            className="p-1.5 rounded-lg border border-slate-200 hover:border-amber-400 hover:bg-amber-50 text-amber-700 transition"
                          >
                            <FileSignature className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer Historia Académica & Ficha Médica */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Historia Académica & Ficha Médica"
        subtitle={
          kardex
            ? `${kardex.codigo_universitario} • ${kardex.estudiante}`
            : 'Consultando expediente...'
        }
        widthClass="max-w-2xl"
      >
        {drawerLoading || !kardex ? (
          <div className="py-12 text-center text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
            Cargando kárdex y ficha médica...
          </div>
        ) : (
          <div className="space-y-4">
            {/* Resumen Alumno */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <h4 className="text-base font-extrabold text-[#0A2540]">{kardex.estudiante}</h4>
                  <p className="text-xs text-slate-600">
                    {kardex.escuela} • {kardex.nombre_plan}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    Código: {kardex.codigo_universitario} • DNI: {kardex.dni}
                  </p>
                </div>
                <Badge color={statusBadgeColor(kardex.estado_academico)} dot>
                  {kardex.estado_academico}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">PPA</span>
                  <strong className="text-base text-[#0A2540] font-mono">
                    {Number(kardex.promedio_ponderado || 0).toFixed(2)}
                  </strong>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">
                    Créditos
                  </span>
                  <strong className="text-base text-blue-700 font-mono">
                    {kardex.creditos_aprobados}/{kardex.creditos_plan}
                  </strong>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">
                    Aprob / Desap
                  </span>
                  <strong className="text-base text-emerald-700 font-mono">
                    {kardex.cursos_aprobados} / {kardex.cursos_desaprobados}
                  </strong>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">
                    Deuda
                  </span>
                  <strong
                    className={`text-base font-mono ${
                      Number(kardex.saldo_deuda_pendiente) > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    S/. {Number(kardex.saldo_deuda_pendiente || 0).toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Tabs dentro del Drawer */}
            <div className="flex border-b border-slate-200 gap-4 text-xs font-bold">
              <button
                type="button"
                onClick={() => setDrawerTab('kardex')}
                className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                  drawerTab === 'kardex'
                    ? 'border-[#0A2540] text-[#0A2540]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BookOpenCheck className="w-4 h-4" />
                Historial de Cursos ({kardex.historial?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('gestion')}
                className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                  drawerTab === 'gestion'
                    ? 'border-[#0A2540] text-[#0A2540]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                Aprobados / Jalados ({drawerMalla.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('ficha')}
                className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                  drawerTab === 'ficha'
                    ? 'border-[#0A2540] text-[#0A2540]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <HeartPulse className="w-4 h-4" />
                Ficha Médica (Bienestar)
              </button>
            </div>

            {drawerTab === 'kardex' ? (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Periodo</th>
                      <th className="py-2.5 px-3">Asignatura</th>
                      <th className="py-2.5 px-2 text-center">Cr.</th>
                      <th className="py-2.5 px-2 text-center">Nota Final</th>
                      <th className="py-2.5 px-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!kardex.historial || kardex.historial.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          El estudiante aún no registra historial en matrículas.
                        </td>
                      </tr>
                    ) : (
                      kardex.historial.map((h, i) => {
                        const nota = h.nota_final !== null && h.nota_final !== undefined ? Number(h.nota_final) : null;
                        return (
                          <tr key={`${h.codigo_periodo}-${h.codigo_curso}-${i}`} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-600">
                              {h.codigo_periodo}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{h.curso}</div>
                              <div className="text-[10px] font-mono text-slate-500">
                                {h.codigo_curso} • Sec. {h.codigo_seccion} ({h.origen})
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center font-bold">{h.creditos}</td>
                            <td className="py-2.5 px-2 text-center font-mono font-bold">
                              {nota !== null ? (
                                <span className={nota >= 10.5 ? 'text-blue-700' : 'text-rose-600'}>
                                  {nota.toFixed(2)}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge color={h.estado === 'RETIRADO' ? 'rose' : 'emerald'}>
                                {h.estado}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : drawerTab === 'gestion' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                  <span className="text-slate-600">
                    Marca cursos como <strong>Aprobado</strong>, <strong>Jalado</strong> o{' '}
                    <strong>Pendiente</strong> para simular arrastres y prerrequisitos.
                  </span>
                  <select
                    value={drawerCicloFilter}
                    onChange={(e) => setDrawerCicloFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value="ALL">Todos los Ciclos</option>
                    {Array.from(new Set(drawerMalla.map((c) => c.ciclo)))
                      .sort((a, b) => a - b)
                      .map((c) => (
                        <option key={c} value={String(c)}>
                          Ciclo {c}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[420px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">Ciclo / Curso</th>
                        <th className="py-2.5 px-2 text-center">Estado Actual</th>
                        <th className="py-2.5 px-3 text-right">Marcar Como</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {drawerMalla
                        .filter(
                          (c) => drawerCicloFilter === 'ALL' || String(c.ciclo) === drawerCicloFilter
                        )
                        .map((c) => {
                          const matches = (kardex.historial ?? []).filter(
                            (h) => h.codigo_curso === c.codigo_curso
                          );
                          const approvedRow = matches.find(
                            (h) =>
                              h.estado === 'CONVALIDADO' ||
                              (h.estado === 'INSCRITO' &&
                                h.nota_final !== null &&
                                h.nota_final !== undefined &&
                                Number(h.nota_final) >= 10.5)
                          );
                          const failedRow = matches.find(
                            (h) =>
                              h.estado === 'INSCRITO' &&
                              h.nota_final !== null &&
                              h.nota_final !== undefined &&
                              Number(h.nota_final) < 10.5
                          );
                          const currentStatus = approvedRow
                            ? 'APROBADO'
                            : failedRow
                            ? 'DESAPROBADO'
                            : 'PENDIENTE';
                          const busy = savingHistCourseId === c.id_curso;

                          return (
                            <tr key={c.id_curso} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3">
                                <div className="font-mono text-[10px] font-bold text-blue-700">
                                  Ciclo {c.ciclo} · {c.codigo_curso} ({c.creditos} cr.)
                                </div>
                                <div className="font-bold text-slate-900">{c.curso}</div>
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                {currentStatus === 'APROBADO' ? (
                                  <Badge color="emerald">
                                    Aprobado{' '}
                                    {approvedRow?.nota_final != null
                                      ? `(${Number(approvedRow.nota_final).toFixed(0)})`
                                      : ''}
                                  </Badge>
                                ) : currentStatus === 'DESAPROBADO' ? (
                                  <Badge color="rose">
                                    Jalado ({Number(failedRow?.nota_final ?? 8).toFixed(0)})
                                  </Badge>
                                ) : (
                                  <Badge color="slate">Pendiente</Badge>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleUpdateCourseHistory(c.id_curso, 'APROBADO', 14)
                                    }
                                    className="px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-bold disabled:opacity-50"
                                  >
                                    Aprobar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleUpdateCourseHistory(c.id_curso, 'DESAPROBADO', 8)
                                    }
                                    className="px-2 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[10px] font-bold disabled:opacity-50"
                                  >
                                    Jalar (08)
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleUpdateCourseHistory(c.id_curso, 'PENDIENTE')
                                    }
                                    className="px-2 py-1 rounded border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 text-[10px] font-bold disabled:opacity-50"
                                  >
                                    Pendiente
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Estado de Aptitud Médica:</span>
                  <Badge color={fichaMedica?.apto_medico ? 'emerald' : 'rose'} dot>
                    {fichaMedica?.apto_medico ? 'APTO MÉDICO VIGENTE' : 'NO APTO / PENDIENTE'}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">
                      Grupo Sanguíneo
                    </span>
                    <strong className="text-sm font-mono text-[#0A2540]">
                      {fichaMedica?.grupo_sanguineo || '—'}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Peso</span>
                    <strong className="text-sm font-mono text-slate-800">
                      {fichaMedica?.peso_kg ? `${fichaMedica.peso_kg} kg` : '—'}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Talla</span>
                    <strong className="text-sm font-mono text-slate-800">
                      {fichaMedica?.talla_m ? `${fichaMedica.talla_m} m` : '—'}
                    </strong>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">
                    Alergias y Observaciones
                  </span>
                  <p className="text-slate-700">{fichaMedica?.alergias || 'Sin registro'}</p>
                </div>
                <div className="text-[11px] text-slate-500 flex justify-between">
                  <span>Último examen médico:</span>
                  <span className="font-mono font-semibold">{fichaMedica?.fecha_examen || '—'}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Modal Nuevo / Editar Estudiante */}
      <Modal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={
          studentForm.idEstudiante
            ? 'Editar Datos del Estudiante y Ficha Médica (CU-16)'
            : 'Registrar Nuevo Estudiante (CU-08)'
        }
        subtitle="Generación automática de código universitario y expediente completo"
        size="xl"
        accent="navy"
      >
        <form onSubmit={handleSaveStudent} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Apellidos *</label>
              <input
                type="text"
                required
                value={studentForm.apellidos}
                onChange={(e) => setStudentForm({ ...studentForm, apellidos: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nombres *</label>
              <input
                type="text"
                required
                value={studentForm.nombres}
                onChange={(e) => setStudentForm({ ...studentForm, nombres: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">DNI (8 dígitos) *</label>
              <input
                type="text"
                maxLength={8}
                required
                value={studentForm.dni}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, dni: e.target.value.replace(/\D/g, '') })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Correo Institucional *
              </label>
              <input
                type="email"
                required
                value={studentForm.email}
                onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                placeholder="est.nombre@unjbg.edu.pe"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {studentForm.idEstudiante ? 'Nueva Clave (opcional)' : 'Contraseña Inicial *'}
              </label>
              <input
                type="password"
                required={!studentForm.idEstudiante}
                value={studentForm.password}
                onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                placeholder={
                  studentForm.idEstudiante ? 'Dejar vacío para mantener' : 'Mínimo 6 caracteres'
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Escuela Profesional *</label>
              <select
                value={studentForm.idEscuela}
                onChange={(e) => {
                  const idEsc = Number(e.target.value);
                  const firstP = planes.find((p) => p.id_escuela === idEsc)?.id_plan || 0;
                  setStudentForm({ ...studentForm, idEscuela: idEsc, idPlan: firstP });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {escuelas.map((esc) => (
                  <option key={esc.id_escuela} value={esc.id_escuela}>
                    {esc.codigo_escuela} - {esc.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Plan de Estudios *</label>
              <select
                value={studentForm.idPlan}
                disabled={planesForStudentForm.length === 0}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, idPlan: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold disabled:bg-slate-100"
              >
                {planesForStudentForm.length === 0 ? (
                  <option value={0}>Sin planes registrados</option>
                ) : (
                  planesForStudentForm.map((p) => (
                    <option key={p.id_plan} value={p.id_plan}>
                      {p.codigo_plan} ({p.estado})
                    </option>
                  ))
                )}
              </select>
              {planesForStudentForm.length === 0 && (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  Esta escuela aún no tiene planes registrados. Cree un plan primero en Módulo Académico.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Modalidad Ingreso</label>
              <select
                value={studentForm.modalidadIngreso}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, modalidadIngreso: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="EXAMEN ORDINARIO">EXAMEN ORDINARIO</option>
                <option value="CEPU">CEPU</option>
                <option value="CNA">CNA</option>
                <option value="TRASLADO INTERNO">TRASLADO INTERNO</option>
                <option value="PRIMEROS PUESTOS">PRIMEROS PUESTOS</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Año Ingreso{' '}
                {studentForm.idEstudiante && (
                  <span className="text-[10px] font-normal text-slate-400">(solo lectura)</span>
                )}
              </label>
              <input
                type="number"
                min={2015}
                max={2030}
                disabled={Boolean(studentForm.idEstudiante)}
                value={studentForm.anioIngreso}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, anioIngreso: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ciclo Actual</label>
              <input
                type="number"
                min={1}
                max={12}
                value={studentForm.cicloActual}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, cicloActual: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Ficha Médica Integrada */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0A2540] flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-rose-600" />
                Ficha Médica y Bienestar Universitario
              </span>
              <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-emerald-700">
                <input
                  type="checkbox"
                  checked={studentForm.aptoMedico}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, aptoMedico: e.target.checked })
                  }
                  className="rounded text-emerald-600"
                />
                Apto Médico Validado
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Grupo Sang.</label>
                <select
                  value={studentForm.grupoSanguineo}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, grupoSanguineo: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Peso (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={studentForm.pesoKg}
                  onChange={(e) => setStudentForm({ ...studentForm, pesoKg: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Talla (m)</label>
                <input
                  type="number"
                  step="0.01"
                  value={studentForm.tallaM}
                  onChange={(e) => setStudentForm({ ...studentForm, tallaM: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Fecha Examen</label>
                <input
                  type="date"
                  value={studentForm.fechaExamen}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, fechaExamen: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Alergias</label>
              <input
                type="text"
                value={studentForm.alergias}
                onChange={(e) => setStudentForm({ ...studentForm, alergias: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Antecedentes Médicos</label>
              <input
                type="text"
                value={studentForm.antecedentesMedicos}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, antecedentesMedicos: e.target.value })
                }
                placeholder="Ej. Asma leve, cirugía previa o Ninguno"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Contacto de Emergencia
                </label>
                <input
                  type="text"
                  value={studentForm.contactoEmergenciaNombre}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      contactoEmergenciaNombre: e.target.value,
                    })
                  }
                  placeholder="Nombre completo del apoderado"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Teléfono de Emergencia
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={studentForm.contactoEmergenciaTelefono}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      contactoEmergenciaTelefono: e.target.value,
                    })
                  }
                  placeholder="Ej. 952123456"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setStudentModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || planesForStudentForm.length === 0}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#123963] disabled:opacity-50 text-white font-bold rounded-lg flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <BadgeCheck className="w-4 h-4 text-[#D4AF37]" />
              Guardar Expediente
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Aplicar Resolución Académica */}
      <Modal
        open={resModalOpen}
        onClose={() => setResModalOpen(false)}
        title={resModalTitle}
        subtitle="Ejecuta sp_aplicar_resolucion_estudiante de forma transaccional"
        size="lg"
        accent="gold"
      >
        <form onSubmit={handleSaveResolution} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Estudiante *</label>
            <select
              value={resForm.idEstudiante}
              onChange={(e) => {
                const id = Number(e.target.value);
                const est = estudiantes.find((x) => x.id_estudiante === id);
                setResForm({
                  ...resForm,
                  idEstudiante: id,
                  nuevaEscuela: est?.id_escuela || resForm.nuevaEscuela,
                  nuevoPlan: est?.id_plan || resForm.nuevoPlan,
                });
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
            >
              {estudiantes.map((e) => (
                <option key={e.id_estudiante} value={e.id_estudiante}>
                  {e.codigo_universitario} - {e.estudiante} ({e.estado_academico})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tipo Resolución *</label>
              <select
                value={resForm.tipoResolucion}
                onChange={(e) =>
                  setResForm({
                    ...resForm,
                    tipoResolucion: e.target.value as ResolutionFormState['tipoResolucion'],
                  })
                }
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                <option value="TRASLADO">TRASLADO</option>
                <option value="CONVALIDACION">CONVALIDACION</option>
                <option value="AMPLIACION_CREDITOS">AMPLIACION_CREDITOS</option>
                <option value="REINCORPORACION">REINCORPORACION</option>
                <option value="EXCEPCION_MATRICULA">EXCEPCION_MATRICULA</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">N° Documento RD *</label>
              <input
                type="text"
                required
                value={resForm.numeroDoc}
                onChange={(e) => setResForm({ ...resForm, numeroDoc: e.target.value })}
                placeholder="RD-2026-001"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fecha Efecto *</label>
              <input
                type="date"
                required
                value={resForm.fechaEfecto}
                onChange={(e) => setResForm({ ...resForm, fechaEfecto: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nuevo Estado Académico
              </label>
              <select
                value={resForm.nuevoEstado}
                onChange={(e) =>
                  setResForm({
                    ...resForm,
                    nuevoEstado: e.target.value as ResolutionFormState['nuevoEstado'],
                  })
                }
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              >
                <option value="">Conservar estado actual</option>
                <option value="REGULAR">REGULAR</option>
                <option value="OBSERVADO">OBSERVADO</option>
                <option value="EGRESADO">EGRESADO</option>
                <option value="RETIRADO">RETIRADO</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Escuela Destino</label>
              <select
                value={resForm.nuevaEscuela}
                onChange={(e) => {
                  const idEsc = Number(e.target.value);
                  const firstP = planes.find((p) => p.id_escuela === idEsc)?.id_plan || 1;
                  setResForm({ ...resForm, nuevaEscuela: idEsc, nuevoPlan: firstP });
                }}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              >
                {escuelas.map((esc) => (
                  <option key={esc.id_escuela} value={esc.id_escuela}>
                    {esc.codigo_escuela} - {esc.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Plan Destino</label>
              <select
                value={resForm.nuevoPlan}
                onChange={(e) => setResForm({ ...resForm, nuevoPlan: Number(e.target.value) })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              >
                {(planesForResolution.length ? planesForResolution : planes).map((p) => (
                  <option key={p.id_plan} value={p.id_plan}>
                    {p.codigo_plan}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Descripción / Sustento de la Resolución *
            </label>
            <textarea
              rows={3}
              required
              value={resForm.descripcion}
              onChange={(e) => setResForm({ ...resForm, descripcion: e.target.value })}
              placeholder="Indique el motivo administrativo o académico de la resolución..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setResModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#123963] disabled:opacity-70 text-white font-bold rounded-lg flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Aplicar Resolución
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default EstudiantesView;
