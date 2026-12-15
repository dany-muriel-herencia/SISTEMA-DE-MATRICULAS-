import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Landmark,
  Layers,
  LayoutGrid,
  CalendarRange,
  Download,
  Search,
  Plus,
  Edit3,
  Link2,
  Loader2,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  X,
  Lock,
  Play,
  Square,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import { downloadCsv } from '../../utils/exportCsv';
import type { ApiResponse, PeriodoAcademico } from '../../types/api';
import type {
  FacultadEscuelaRow,
  MallaCursoRow,
  PlanEstudioRow,
} from '../../types/modules';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';

type TabKey = 'facultades' | 'planes' | 'malla' | 'periodos';

const ROMAN_CYCLES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function toDateTimeLocal(mysqlDt?: string | null): string {
  if (!mysqlDt) return '';
  return mysqlDt.replace(' ', 'T').slice(0, 16);
}

function toMysqlDateTime(dtLocal: string): string {
  if (!dtLocal) return '';
  const norm = dtLocal.replace('T', ' ');
  return norm.length === 16 ? `${norm}:00` : norm;
}

function formatLocalMysqlDt(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function parseWindowState(
  inicio?: string | null,
  fin?: string | null,
  periodEstado?: string
): { label: string; color: BadgeColor; isOpen: boolean } {
  if (periodEstado === 'CERRADO') {
    return { label: 'CERRADA', color: 'rose', isOpen: false };
  }
  const nowMs = Date.now();
  const iniMs = inicio ? new Date(inicio.replace(' ', 'T')).getTime() : NaN;
  const finMs = fin ? new Date(fin.replace(' ', 'T')).getTime() : NaN;
  if (!Number.isNaN(iniMs) && nowMs < iniMs) {
    return { label: 'PROGRAMADA', color: 'blue', isOpen: false };
  }
  if (!Number.isNaN(finMs) && nowMs > finMs) {
    return { label: 'CERRADA', color: 'rose', isOpen: false };
  }
  if (periodEstado !== 'ACTIVO') {
    return { label: 'EN ESPERA DE ACTIVACIÓN', color: 'amber', isOpen: false };
  }
  return { label: 'ABIERTA', color: 'emerald', isOpen: true };
}

function planStatusColor(estado: string): BadgeColor {
  const s = estado.toUpperCase();
  if (s === 'VIGENTE') return 'emerald';
  if (s === 'EN_EXTINCION') return 'amber';
  return 'slate';
}

function periodoStatusColor(estado: string): BadgeColor {
  const s = estado.toUpperCase();
  if (s === 'ACTIVO') return 'emerald';
  if (s === 'PROGRAMADO') return 'blue';
  return 'slate';
}

export const AcademicoView: React.FC = () => {
  const showToast = useToastStore((s) => s.showToast);
  const fetchGlobalPeriodos = usePeriodStore((s) => s.fetchPeriodos);

  const [activeTab, setActiveTab] = useState<TabKey>('malla');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [facRows, setFacRows] = useState<FacultadEscuelaRow[]>([]);
  const [planes, setPlanes] = useState<PlanEstudioRow[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [malla, setMalla] = useState<MallaCursoRow[]>([]);
  const [mallaLoading, setMallaLoading] = useState(false);

  // Filtros
  const [facQuery, setFacQuery] = useState('');
  const [planEscuelaFilter, setPlanEscuelaFilter] = useState('ALL');
  const [selectedEscuelaId, setSelectedEscuelaId] = useState<number>(1);
  const [selectedPlanId, setSelectedPlanId] = useState<number>(1);
  const [mallaTipoFilter, setMallaTipoFilter] = useState<'ALL' | 'OBLIGATORIO' | 'ELECTIVO'>('ALL');

  // Modales
  const [facModalOpen, setFacModalOpen] = useState(false);
  const [facForm, setFacForm] = useState({
    entidad: 'FACULTAD' as 'FACULTAD' | 'ESCUELA',
    idRegistro: 0,
    idPadre: 1,
    codigo: '',
    nombre: '',
    extraTexto: '',
    num1: 5,
  });

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [cierreModal, setCierreModal] = useState<{
    open: boolean;
    periodo: PeriodoAcademico | null;
    confirmCode: string;
  }>({ open: false, periodo: null, confirmCode: '' });
  const [executingCierre, setExecutingCierre] = useState(false);
  const [planForm, setPlanForm] = useState({
    idRegistro: 0,
    idEscuela: 1,
    codigo: '',
    nombrePlan: '',
    anioVigencia: new Date().getFullYear(),
    creditosTotales: 210,
    estado: 'VIGENTE' as 'VIGENTE' | 'EN_EXTINCION' | 'INACTIVO',
  });

  const [cursoModalOpen, setCursoModalOpen] = useState(false);
  const [cursoForm, setCursoForm] = useState({
    idRegistro: 0,
    idPlan: 1,
    codigo: '',
    nombre: '',
    creditos: 4,
    horasTeoria: 3,
    horasPractica: 2,
    ciclo: 1,
    tipo: 'OBLIGATORIO' as 'OBLIGATORIO' | 'ELECTIVO',
    idCursoReq: 0,
  });

  const [periodoModalOpen, setPeriodoModalOpen] = useState(false);
  const [periodoForm, setPeriodoForm] = useState({
    idRegistro: 0,
    codigo: '',
    anio: new Date().getFullYear(),
    semestre: 1,
    fechaInicio: '',
    fechaFin: '',
    inicioMatricula: '',
    finMatricula: '',
    inicioRectificacion: '',
    finRectificacion: '',
    estado: 'PROGRAMADO' as 'PROGRAMADO' | 'ACTIVO' | 'CERRADO',
  });

  const loadStructure = useCallback(async () => {
    setLoading(true);
    try {
      const [rFac, rPlan, rPer] = await Promise.all([
        api.get<ApiResponse<FacultadEscuelaRow[]>>('/academic/facultades?incluirInactivas=1'),
        api.get<ApiResponse<PlanEstudioRow[]>>('/academic/planes'),
        api.get<ApiResponse<PeriodoAcademico[]>>('/academic/periodos'),
      ]);

      if (rFac.data?.ok && rFac.data.data) setFacRows(rFac.data.data);
      if (rPlan.data?.ok && rPlan.data.data) {
        const list = rPlan.data.data;
        setPlanes(list);
        if (list.length > 0 && !list.some((p) => p.id_plan === selectedPlanId)) {
          setSelectedPlanId(list[0].id_plan);
          setSelectedEscuelaId(list[0].id_escuela);
        }
      }
      if (rPer.data?.ok && rPer.data.data) setPeriodos(rPer.data.data);
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar la estructura académica.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedPlanId, showToast]);

  const loadMalla = useCallback(
    async (idPlan: number) => {
      if (!idPlan) return;
      setMallaLoading(true);
      try {
        const { data } = await api.get<ApiResponse<MallaCursoRow[]>>(
          `/academic/planes/${idPlan}/malla`
        );
        if (data?.ok && data.data) {
          setMalla(data.data);
        }
      } catch (err) {
        showToast(extractApiError(err, 'Error al cargar la malla curricular.'), 'error');
      } finally {
        setMallaLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadStructure();
  }, [loadStructure]);

  useEffect(() => {
    if (selectedPlanId > 0) {
      loadMalla(selectedPlanId);
    }
  }, [selectedPlanId, loadMalla]);

  // Agrupación de Facultades y Escuelas
  const groupedFacultades = useMemo(() => {
    const q = facQuery.trim().toLowerCase();
    const map = new Map<
      number,
      {
        id_facultad: number;
        codigo_facultad: string;
        facultad: string;
        decano: string;
        activo: number;
        escuelas: {
          id_escuela: number;
          codigo_escuela: string;
          escuela: string;
          director: string;
        }[];
      }
    >();

    for (const r of facRows) {
      if (!map.has(r.id_facultad)) {
        map.set(r.id_facultad, {
          id_facultad: r.id_facultad,
          codigo_facultad: r.codigo_facultad,
          facultad: r.facultad,
          decano: r.decano || 'Sin asignar',
          activo: r.activo ?? 1,
          escuelas: [],
        });
      }
      if (r.id_escuela && r.escuela) {
        map.get(r.id_facultad)!.escuelas.push({
          id_escuela: r.id_escuela,
          codigo_escuela: r.codigo_escuela || '',
          escuela: r.escuela,
          director: r.director || 'Sin asignar',
        });
      }
    }

    return Array.from(map.values()).filter((f) => {
      if (!q) return true;
      return (
        f.facultad.toLowerCase().includes(q) ||
        f.codigo_facultad.toLowerCase().includes(q) ||
        f.escuelas.some(
          (e) =>
            e.escuela.toLowerCase().includes(q) || e.codigo_escuela.toLowerCase().includes(q)
        )
      );
    });
  }, [facRows, facQuery]);

  const escuelasList = useMemo(() => {
    const seen = new Map<number, { id_escuela: number; codigo_escuela: string; nombre: string }>();
    for (const r of facRows) {
      if (r.id_escuela && r.escuela && !seen.has(r.id_escuela)) {
        seen.set(r.id_escuela, {
          id_escuela: r.id_escuela,
          codigo_escuela: r.codigo_escuela || '',
          nombre: r.escuela,
        });
      }
    }
    return Array.from(seen.values());
  }, [facRows]);

  const filteredPlanes = useMemo(() => {
    if (planEscuelaFilter === 'ALL') return planes;
    return planes.filter((p) => String(p.id_escuela) === planEscuelaFilter);
  }, [planes, planEscuelaFilter]);

  const planesDeEscuela = useMemo(() => {
    const list = planes.filter((p) => p.id_escuela === selectedEscuelaId);
    return list.length > 0 ? list : planes;
  }, [planes, selectedEscuelaId]);

  const filteredMalla = useMemo(() => {
    if (mallaTipoFilter === 'ALL') return malla;
    return malla.filter((c) => c.tipo === mallaTipoFilter);
  }, [malla, mallaTipoFilter]);

  // Handlers de modales
  const openFacModal = (
    entidad: 'FACULTAD' | 'ESCUELA',
    data?: {
      idRegistro: number;
      idPadre?: number;
      codigo: string;
      nombre: string;
      extraTexto: string;
      activo?: number;
    }
  ) => {
    setFacForm({
      entidad,
      idRegistro: data?.idRegistro || 0,
      idPadre: data?.idPadre || groupedFacultades[0]?.id_facultad || 1,
      codigo: data?.codigo || '',
      nombre: data?.nombre || '',
      extraTexto: data?.extraTexto || '',
      num1: entidad === 'FACULTAD' ? (data?.activo ?? 1) : 5,
    });
    setFacModalOpen(true);
  };

  const handleSaveFacOrEscuela = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        entidad: facForm.entidad,
        codigo: facForm.codigo.trim(),
        nombre: facForm.nombre.trim(),
        extraTexto: facForm.extraTexto.trim(),
      };
      if (facForm.idRegistro > 0) payload.idRegistro = facForm.idRegistro;
      if (facForm.entidad === 'ESCUELA') {
        payload.idFacultad = facForm.idPadre;
        payload.duracionAnios = facForm.num1;
      } else {
        payload.activo = facForm.num1;
      }

      const { data } = await api.post<ApiResponse>('/academic/estructura/guardar', payload);
      showToast(data.message || 'Estructura guardada correctamente.', 'success');
      setFacModalOpen(false);
      await loadStructure();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar la entidad.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openPlanModal = (p?: PlanEstudioRow) => {
    setPlanForm({
      idRegistro: p?.id_plan || 0,
      idEscuela: p?.id_escuela || escuelasList[0]?.id_escuela || 1,
      codigo: p?.codigo_plan || '',
      nombrePlan: p?.nombre_plan || '',
      anioVigencia: p?.anio_vigencia || new Date().getFullYear(),
      creditosTotales: p?.creditos_totales || 210,
      estado: p?.estado || 'VIGENTE',
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        entidad: 'PLAN',
        idEscuela: planForm.idEscuela,
        codigo: planForm.codigo.trim(),
        nombrePlan: planForm.nombrePlan.trim(),
        anioVigencia: planForm.anioVigencia,
        creditosTotales: planForm.creditosTotales,
        estado: planForm.estado,
      };
      if (planForm.idRegistro > 0) payload.idRegistro = planForm.idRegistro;

      const { data } = await api.post<ApiResponse>('/academic/estructura/guardar', payload);
      showToast(data.message || 'Plan de estudios guardado.', 'success');
      setPlanModalOpen(false);
      await loadStructure();
    } catch (err) {
      showToast(extractApiError(err, 'Error al guardar plan de estudios.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openCursoModal = (c?: MallaCursoRow, defaultCiclo = 1) => {
    setCursoForm({
      idRegistro: c?.id_curso || 0,
      idPlan: c?.id_plan || selectedPlanId,
      codigo: c?.codigo_curso || '',
      nombre: c?.curso || '',
      creditos: c?.creditos || 4,
      horasTeoria: c?.horas_teoria ?? 3,
      horasPractica: c?.horas_practica ?? 2,
      ciclo: c?.ciclo || defaultCiclo,
      tipo: c?.tipo || 'OBLIGATORIO',
      idCursoReq: 0,
    });
    setCursoModalOpen(true);
  };

  const handleSaveCurso = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        entidad: 'CURSO_MALLA',
        idPlan: cursoForm.idPlan,
        codigo: cursoForm.codigo.trim(),
        nombre: cursoForm.nombre.trim(),
        creditos: cursoForm.creditos,
        horasTeoria: cursoForm.horasTeoria,
        horasPractica: cursoForm.horasPractica,
        ciclo: cursoForm.ciclo,
        tipo: cursoForm.tipo,
      };
      if (cursoForm.idRegistro > 0) payload.idRegistro = cursoForm.idRegistro;
      if (cursoForm.idCursoReq > 0) payload.idCursoReq = cursoForm.idCursoReq;

      const { data } = await api.post<ApiResponse>('/academic/estructura/guardar', payload);
      showToast(data.message || 'Curso guardado en malla curricular.', 'success');
      setCursoModalOpen(false);
      await loadMalla(selectedPlanId);
    } catch (err) {
      showToast(extractApiError(err, 'Error al guardar curso en malla.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openPeriodoModal = (p?: PeriodoAcademico) => {
    const yr = new Date().getFullYear();
    setPeriodoForm({
      idRegistro: p?.id_periodo || 0,
      codigo: p?.codigo_periodo || `${yr}-I`,
      anio: p?.anio || yr,
      semestre: p?.semestre || 1,
      fechaInicio: p?.fecha_inicio || `${yr}-03-16`,
      fechaFin: p?.fecha_fin || `${yr}-07-17`,
      inicioMatricula: toDateTimeLocal(p?.inicio_matricula) || `${yr}-03-01T08:00`,
      finMatricula: toDateTimeLocal(p?.fin_matricula) || `${yr}-03-10T23:59`,
      inicioRectificacion: toDateTimeLocal(p?.inicio_rectificacion) || `${yr}-03-11T08:00`,
      finRectificacion: toDateTimeLocal(p?.fin_rectificacion) || `${yr}-03-15T23:59`,
      estado: p?.estado || 'PROGRAMADO',
    });
    setPeriodoModalOpen(true);
  };

  const handleSavePeriodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      periodoForm.fechaInicio &&
      periodoForm.fechaFin &&
      new Date(periodoForm.fechaFin) <= new Date(periodoForm.fechaInicio)
    ) {
      showToast('La fecha fin de clases debe ser posterior a la fecha de inicio.', 'warning');
      return;
    }
    if (
      periodoForm.inicioMatricula &&
      periodoForm.finMatricula &&
      new Date(periodoForm.finMatricula) <= new Date(periodoForm.inicioMatricula)
    ) {
      showToast('La fecha fin de matrícula debe ser posterior al inicio de matrícula.', 'warning');
      return;
    }
    if (
      periodoForm.inicioRectificacion &&
      periodoForm.finRectificacion &&
      new Date(periodoForm.finRectificacion) <= new Date(periodoForm.inicioRectificacion)
    ) {
      showToast('La fecha fin de rectificación debe ser posterior al inicio de rectificación.', 'warning');
      return;
    }
    if (
      periodoForm.inicioMatricula &&
      periodoForm.finRectificacion &&
      new Date(periodoForm.finRectificacion) < new Date(periodoForm.inicioMatricula)
    ) {
      showToast('El cierre de rectificación no puede ser anterior al inicio de matrícula.', 'warning');
      return;
    }
    if (
      periodoForm.estado === 'ACTIVO' &&
      periodos.some(
        (p) => p.estado === 'ACTIVO' && p.id_periodo !== (periodoForm.idRegistro || 0)
      )
    ) {
      showToast('Ya existe otro periodo ACTIVO. Ciérrelo o cámbielo primero.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        entidad: 'PERIODO',
        codigo: periodoForm.codigo.trim(),
        anio: periodoForm.anio,
        semestre: periodoForm.semestre,
        estado: periodoForm.estado,
        fechaInicio: periodoForm.fechaInicio,
        fechaFin: periodoForm.fechaFin,
        inicioMatricula: toMysqlDateTime(periodoForm.inicioMatricula),
        finMatricula: toMysqlDateTime(periodoForm.finMatricula),
        inicioRectificacion: toMysqlDateTime(periodoForm.inicioRectificacion),
        finRectificacion: toMysqlDateTime(periodoForm.finRectificacion),
      };
      if (periodoForm.idRegistro > 0) payload.idRegistro = periodoForm.idRegistro;

      const { data } = await api.post<ApiResponse>('/academic/estructura/guardar', payload);
      showToast(data.message || 'Periodo académico guardado.', 'success');
      setPeriodoModalOpen(false);
      await Promise.all([loadStructure(), fetchGlobalPeriodos()]);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar el periodo académico.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPeriodoWindow = async (
    per: PeriodoAcademico,
    mode: 'ABRIR_MATRICULA' | 'CERRAR_MATRICULA' | 'ABRIR_RECTIFICACION' | 'CERRAR_RECTIFICACION'
  ) => {
    const now = new Date();
    const nowSql = formatLocalMysqlDt(now);
    const in14DaysSql = formatLocalMysqlDt(new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000));
    const in7DaysSql = formatLocalMysqlDt(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000));

    let nextEstado = per.estado;
    let inicioMatricula = per.inicio_matricula;
    let finMatricula = per.fin_matricula;
    let inicioRectificacion = per.inicio_rectificacion;
    let finRectificacion = per.fin_rectificacion;

    if (mode === 'ABRIR_MATRICULA') {
      if (per.estado === 'PROGRAMADO') {
        const anotherActive = periodos.find(
          (p) => p.estado === 'ACTIVO' && p.id_periodo !== per.id_periodo
        );
        if (anotherActive) {
          showToast(
            `Ya existe otro periodo ACTIVO (${anotherActive.codigo_periodo}). Ciérrelo primero.`,
            'warning'
          );
          return;
        }
        nextEstado = 'ACTIVO';
      }
      inicioMatricula = nowSql;
      if (!finMatricula || new Date(finMatricula.replace(' ', 'T')).getTime() <= now.getTime()) {
        finMatricula = in14DaysSql;
      }
    } else if (mode === 'CERRAR_MATRICULA') {
      finMatricula = formatLocalMysqlDt(new Date(now.getTime() - 1000));
    } else if (mode === 'ABRIR_RECTIFICACION') {
      inicioRectificacion = nowSql;
      if (
        !finRectificacion ||
        new Date(finRectificacion.replace(' ', 'T')).getTime() <= now.getTime()
      ) {
        finRectificacion = in7DaysSql;
      }
    } else if (mode === 'CERRAR_RECTIFICACION') {
      finRectificacion = formatLocalMysqlDt(new Date(now.getTime() - 1000));
    }

    setSaving(true);
    try {
      const { data } = await api.post<ApiResponse>('/academic/estructura/guardar', {
        entidad: 'PERIODO',
        idRegistro: per.id_periodo,
        codigo: per.codigo_periodo,
        anio: per.anio,
        semestre: per.semestre,
        estado: nextEstado,
        fechaInicio: per.fecha_inicio,
        fechaFin: per.fecha_fin,
        inicioMatricula,
        finMatricula,
        inicioRectificacion,
        finRectificacion,
      });
      showToast(data.message || 'Ventana del periodo actualizada.', 'success');
      await Promise.all([loadStructure(), fetchGlobalPeriodos()]);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo actualizar la ventana del periodo.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCierreSemestre = async () => {
    const per = cierreModal.periodo;
    if (!per) return;
    if (cierreModal.confirmCode.trim().toUpperCase() !== per.codigo_periodo.toUpperCase()) {
      showToast(`Escriba ${per.codigo_periodo} para confirmar el cierre.`, 'warning');
      return;
    }
    setExecutingCierre(true);
    try {
      const { data } = await api.post<ApiResponse>('/reporting/cierre-semestre', {
        idPeriodo: per.id_periodo,
      });
      showToast(data.message || `Periodo ${per.codigo_periodo} cerrado correctamente.`, 'success');
      setCierreModal({ open: false, periodo: null, confirmCode: '' });
      await Promise.all([loadStructure(), fetchGlobalPeriodos()]);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cerrar el semestre académico.'), 'error');
    } finally {
      setExecutingCierre(false);
    }
  };

  const handleExportMalla = () => {
    downloadCsv(
      `malla_curricular_plan_${selectedPlanId}.csv`,
      ['Ciclo', 'Código', 'Asignatura', 'Créditos', 'HT', 'HP', 'Total Horas', 'Tipo', 'Prerrequisitos'],
      filteredMalla.map((c) => [
        c.ciclo_romano,
        c.codigo_curso,
        c.curso,
        c.creditos,
        c.horas_teoria,
        c.horas_practica,
        c.total_horas,
        c.tipo,
        c.prerrequisitos_codigos,
      ])
    );
    showToast(`Catálogo exportado (${filteredMalla.length} cursos).`, 'success');
  };

  const eligiblePrereqs = useMemo(
    () =>
      malla.filter(
        (c) => c.ciclo < cursoForm.ciclo && c.id_curso !== cursoForm.idRegistro
      ),
    [malla, cursoForm.ciclo, cursoForm.idRegistro]
  );

  const currentCoursePrereqs = useMemo(() => {
    if (!cursoForm.idRegistro) return [];
    const target = malla.find((c) => c.id_curso === cursoForm.idRegistro);
    if (!target || !target.prerrequisitos_codigos || target.prerrequisitos_codigos === 'NINGUNO') {
      return [];
    }
    const codes = new Set(
      target.prerrequisitos_codigos
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    return malla.filter((c) => codes.has(c.codigo_curso));
  }, [malla, cursoForm.idRegistro]);

  const handleRemovePrereq = async (idCursoReq: number) => {
    if (!cursoForm.idRegistro || !idCursoReq) return;
    setSaving(true);
    try {
      const { data } = await api.post<ApiResponse>('/academic/estructura/guardar', {
        entidad: 'ELIMINAR_PREREQUISITO',
        idRegistro: cursoForm.idRegistro,
        idCursoReq,
      });
      showToast(data.message || 'Prerrequisito eliminado.', 'success');
      await loadMalla(selectedPlanId);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo eliminar el prerrequisito.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const cycleNumbersToShow = useMemo(() => {
    const maxFromMalla = malla.reduce((acc, c) => Math.max(acc, c.ciclo), 4);
    const totalCols = Math.min(10, Math.max(4, maxFromMalla));
    return Array.from({ length: totalCols }, (_, idx) => idx + 1);
  }, [malla]);

  return (
    <div className="space-y-6">
      {/* Header y Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 px-6 pt-5 pb-0 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-[#0A2540] tracking-tight">
                Gestión y Control Curricular
              </h1>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                Estructura Académica
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Administración centralizada de facultades, escuelas profesionales, planes de estudio, mallas por ciclo y periodos académicos UNJBG.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportMalla}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 rounded-lg border border-slate-300 shadow-xs shrink-0"
          >
            <Download className="w-4 h-4 text-slate-500" />
            Exportar Malla CSV
          </button>
        </div>

        {/* 4 Pestañas */}
        <nav className="flex space-x-6 overflow-x-auto text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('facultades')}
            className={`py-3 px-1 border-b-2 flex items-center gap-2 whitespace-nowrap transition-all ${
              activeTab === 'facultades'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Landmark className="w-4 h-4" />
            Facultades y Carreras
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('planes')}
            className={`py-3 px-1 border-b-2 flex items-center gap-2 whitespace-nowrap transition-all ${
              activeTab === 'planes'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            Planes de Estudio
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('malla')}
            className={`py-3 px-1 border-b-2 flex items-center gap-2 whitespace-nowrap transition-all ${
              activeTab === 'malla'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Malla Curricular y Cursos
            <span className="px-1.5 py-0.5 text-[10px] rounded bg-blue-100 text-blue-700 font-bold">
              {malla.length} cursos
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('periodos')}
            className={`py-3 px-1 border-b-2 flex items-center gap-2 whitespace-nowrap transition-all ${
              activeTab === 'periodos'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarRange className="w-4 h-4" />
            Periodos Académicos y Fechas
          </button>
        </nav>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
          Cargando estructura académica...
        </div>
      ) : (
        <>
          {/* TAB 1: FACULTADES Y ESCUELAS */}
          {activeTab === 'facultades' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={facQuery}
                    onChange={(e) => setFacQuery(e.target.value)}
                    placeholder="Buscar facultad o escuela..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openFacModal('FACULTAD')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A2540] hover:bg-[#123963] rounded-lg shadow-xs"
                  >
                    <Plus className="w-4 h-4 text-[#D4AF37]" />
                    Nueva Facultad
                  </button>
                  <button
                    type="button"
                    onClick={() => openFacModal('ESCUELA')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    Nueva Escuela
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {groupedFacultades.map((f) => (
                  <div
                    key={f.id_facultad}
                    className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
                  >
                    <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                          <Cpu className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900">{f.facultad}</h3>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-mono font-semibold border border-blue-200">
                              Cód: {f.codigo_facultad}
                            </span>
                            {f.activo === 0 && (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold border border-rose-200">
                                INACTIVA
                              </span>
                            )}
                            {f.escuelas.length === 0 ? (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold border border-amber-200 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Sin escuelas
                              </span>
                            ) : (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                                {f.escuelas.length} Escuelas
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">Decano: {f.decano}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          openFacModal('FACULTAD', {
                            idRegistro: f.id_facultad,
                            codigo: f.codigo_facultad,
                            nombre: f.facultad,
                            extraTexto: f.decano === 'Sin asignar' ? '' : f.decano,
                            activo: f.activo,
                          })
                        }
                        className="px-3 py-1.5 text-slate-700 hover:text-blue-700 bg-white hover:bg-blue-50 rounded-lg border border-slate-200 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar Facultad
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {f.escuelas.length === 0 ? (
                        <div className="p-4 pl-14 text-xs text-slate-400 italic">
                          Sin escuelas profesionales registradas aún.
                        </div>
                      ) : (
                        f.escuelas.map((esc) => (
                          <div
                            key={esc.id_escuela}
                            className="p-3.5 pl-6 sm:pl-14 flex items-center justify-between gap-3 hover:bg-blue-50/30 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                              <div>
                                <div className="text-xs font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                                  <span>{esc.escuela}</span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                                    {esc.codigo_escuela}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Director: {esc.director}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                openFacModal('ESCUELA', {
                                  idRegistro: esc.id_escuela,
                                  idPadre: f.id_facultad,
                                  codigo: esc.codigo_escuela,
                                  nombre: esc.escuela,
                                  extraTexto:
                                    esc.director === 'Sin asignar' ? '' : esc.director,
                                })
                              }
                              className="px-2.5 py-1 text-slate-600 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 rounded border border-slate-200 text-xs font-semibold flex items-center gap-1 shrink-0"
                            >
                              <Edit3 className="w-3 h-3" />
                              Editar Escuela
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 2: PLANES DE ESTUDIO */}
          {activeTab === 'planes' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Filtrar Escuela:</span>
                  <select
                    value={planEscuelaFilter}
                    onChange={(e) => setPlanEscuelaFilter(e.target.value)}
                    className="text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5"
                  >
                    <option value="ALL">Todas las Escuelas</option>
                    {escuelasList.map((e) => (
                      <option key={e.id_escuela} value={String(e.id_escuela)}>
                        {e.codigo_escuela} - {e.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => openPlanModal()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  + Registrar Plan de Estudios
                </button>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4">Código / Plan</th>
                      <th className="py-3 px-4">Escuela Profesional</th>
                      <th className="py-3 px-4 text-center">Año Vigencia</th>
                      <th className="py-3 px-4 text-center">Créd. Totales</th>
                      <th className="py-3 px-4 text-center">Estado</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPlanes.map((p) => (
                      <tr key={p.id_plan} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#0A2540]">{p.nombre_plan}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-[11px] text-slate-500">
                              {p.codigo_plan}
                            </span>
                            {Number(p.total_cursos ?? 0) === 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                                <AlertTriangle className="w-3 h-3" />
                                Sin malla (0 cursos)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{p.escuela}</td>
                        <td className="py-3 px-4 text-center font-mono font-semibold">
                          {p.anio_vigencia}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-blue-700">
                          {p.creditos_totales} Cr.
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge color={planStatusColor(p.estado)} dot>
                            {p.estado}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEscuelaId(p.id_escuela);
                              setSelectedPlanId(p.id_plan);
                              setActiveTab('malla');
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200"
                          >
                            Ver Malla
                          </button>
                          <button
                            type="button"
                            onClick={() => openPlanModal(p)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-blue-700 bg-slate-100 rounded border border-slate-200"
                          >
                            Editar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: MALLA CURRICULAR Y CURSOS */}
          {activeTab === 'malla' && (
            <section className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Escuela Profesional
                    </label>
                    <select
                      value={selectedEscuelaId}
                      onChange={(e) => {
                        const idEsc = Number(e.target.value);
                        setSelectedEscuelaId(idEsc);
                        const p = planes.find((x) => x.id_escuela === idEsc);
                        if (p) setSelectedPlanId(p.id_plan);
                      }}
                      className="text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-slate-800 min-w-[220px]"
                    >
                      {escuelasList.map((e) => (
                        <option key={e.id_escuela} value={e.id_escuela}>
                          {e.codigo_escuela} - {e.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Plan Curricular Activo
                    </label>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(Number(e.target.value))}
                      className="text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-slate-800 min-w-[220px]"
                    >
                      {planesDeEscuela.map((p) => (
                        <option key={p.id_plan} value={p.id_plan}>
                          {p.codigo_plan} ({p.estado})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Tipo de Curso
                    </label>
                    <select
                      value={mallaTipoFilter}
                      onChange={(e) =>
                        setMallaTipoFilter(
                          e.target.value as 'ALL' | 'OBLIGATORIO' | 'ELECTIVO'
                        )
                      }
                      className="text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-slate-700"
                    >
                      <option value="ALL">Todos</option>
                      <option value="OBLIGATORIO">Obligatorios</option>
                      <option value="ELECTIVO">Electivos</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openCursoModal(undefined, 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs self-start lg:self-center"
                >
                  <Plus className="w-4 h-4" />
                  + Registrar Nuevo Curso
                </button>
              </div>

              {mallaLoading ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
                  Cargando malla curricular...
                </div>
              ) : (
                <div className="flex gap-4 overflow-x-auto pb-4 pt-1">
                  {cycleNumbersToShow.map((cicloNum) => {
                    const cursosCiclo = filteredMalla.filter((c) => c.ciclo === cicloNum);
                    const totalCred = cursosCiclo.reduce((acc, c) => acc + Number(c.creditos), 0);
                    return (
                      <div
                        key={cicloNum}
                        className="w-[275px] shrink-0 flex flex-col bg-slate-200/60 rounded-xl p-3 border border-slate-300/80"
                      >
                        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-300">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded bg-blue-700 text-white font-bold text-[11px] flex items-center justify-center">
                              {ROMAN_CYCLES[cicloNum - 1] || cicloNum}
                            </span>
                            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                              Ciclo {ROMAN_CYCLES[cicloNum - 1] || cicloNum}
                            </h4>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                            {totalCred} Créditos
                          </span>
                        </div>

                        <div className="space-y-2.5 flex-1">
                          {cursosCiclo.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => openCursoModal(undefined, cicloNum)}
                              className="w-full py-6 border-2 border-dashed border-slate-300 rounded-lg text-[11px] font-semibold text-slate-500 hover:border-blue-500 hover:text-blue-700 transition"
                            >
                              + Agregar curso a Ciclo {ROMAN_CYCLES[cicloNum - 1]}
                            </button>
                          ) : (
                            cursosCiclo.map((c) => (
                              <div
                                key={c.id_malla}
                                className="bg-white rounded-lg p-3 border border-slate-200 shadow-xs hover:border-[#0A2540] hover:shadow-md transition-all"
                              >
                                <div className="flex items-center justify-between text-[11px] mb-1">
                                  <span className="font-mono font-bold text-blue-700">
                                    {c.codigo_curso}
                                  </span>
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                      c.tipo === 'OBLIGATORIO'
                                        ? 'bg-slate-100 text-slate-700'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {c.tipo}
                                  </span>
                                </div>
                                <h5 className="text-xs font-bold text-slate-900 leading-snug">
                                  {c.curso}
                                </h5>
                                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                                  <span className="font-medium">
                                    {c.creditos} Cr. • {c.total_horas}h ({c.horas_teoria}T/
                                    {c.horas_practica}P)
                                  </span>
                                </div>
                                <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openCursoModal(c)}
                                    className="text-[11px] text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    Editar
                                  </button>
                                  <span
                                    title={c.prerrequisitos_detalle}
                                    className={`text-[10px] font-semibold flex items-center gap-1 truncate ${
                                      c.total_prerrequisitos > 0
                                        ? 'text-amber-700'
                                        : 'text-emerald-600'
                                    }`}
                                  >
                                    <Link2 className="w-3 h-3 shrink-0" />
                                    {c.prerrequisitos_codigos === 'NINGUNO'
                                      ? 'Sin Req.'
                                      : `Req: ${c.prerrequisitos_codigos}`}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: PERIODOS ACADÉMICOS */}
          {activeTab === 'periodos' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div>
                  <h3 className="text-sm font-bold text-[#0A2540]">
                    Calendario Académico y Ventanas de Matrícula
                  </h3>
                  <p className="text-xs text-slate-500">
                    Solo un periodo académico puede permanecer en estado ACTIVO a la vez.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openPeriodoModal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0A2540] hover:bg-[#123963] rounded-lg shadow-xs"
                >
                  <Plus className="w-4 h-4 text-[#D4AF37]" />
                  + Nuevo Periodo
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {periodos.map((per) => {
                  const matWin = parseWindowState(
                    per.inicio_matricula,
                    per.fin_matricula,
                    per.estado
                  );
                  const recWin = parseWindowState(
                    per.inicio_rectificacion,
                    per.fin_rectificacion,
                    per.estado
                  );
                  return (
                    <div
                      key={per.id_periodo}
                      className={`bg-white rounded-xl border p-5 shadow-xs space-y-4 ${
                        per.estado === 'ACTIVO'
                          ? 'border-emerald-300 ring-1 ring-emerald-200'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-lg font-extrabold text-[#0A2540]">
                            Año {per.anio} · Semestre {per.codigo_periodo}
                          </span>
                          <Badge color={periodoStatusColor(per.estado)} dot>
                            {per.estado}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openPeriodoModal(per)}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded-lg border border-slate-200 flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar Fechas
                          </button>
                          {per.estado === 'ACTIVO' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                setCierreModal({ open: true, periodo: per, confirmCode: '' })
                              }
                              className="px-3 py-1.5 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg flex items-center gap-1.5"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              Cerrar Semestre
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        {/* Bloque 1: Duración del Semestre */}
                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-600 uppercase">
                              Semestre Académico
                            </span>
                            <Badge color={periodoStatusColor(per.estado)}>{per.estado}</Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div>
                              <span className="text-[10px] text-slate-400 uppercase block font-sans font-bold">
                                Inicio
                              </span>
                              <span className="text-slate-900 font-semibold">{per.fecha_inicio}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 uppercase block font-sans font-bold">
                                Fin
                              </span>
                              <span className="text-slate-900 font-semibold">{per.fecha_fin}</span>
                            </div>
                          </div>
                        </div>

                        {/* Bloque 2: Ventana de Matrícula */}
                        <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-blue-800 uppercase">
                              Matrícula
                            </span>
                            <Badge color={matWin.color} dot>
                              {matWin.label}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div>
                              <span className="text-[10px] text-blue-600 uppercase block font-sans font-bold">
                                Inicio
                              </span>
                              <span className="text-slate-900 font-semibold">
                                {per.inicio_matricula?.slice(0, 16)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-blue-600 uppercase block font-sans font-bold">
                                Fin
                              </span>
                              <span className="text-slate-900 font-semibold">
                                {per.fin_matricula?.slice(0, 16)}
                              </span>
                            </div>
                          </div>
                          {per.estado !== 'CERRADO' && (
                            <div className="pt-1 flex justify-end">
                              {matWin.isOpen ? (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleQuickPeriodoWindow(per, 'CERRAR_MATRICULA')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                                >
                                  <Square className="w-3 h-3" />
                                  Cerrar matrícula ahora
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleQuickPeriodoWindow(per, 'ABRIR_MATRICULA')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                >
                                  <Play className="w-3 h-3" />
                                  Aperturar matrícula ahora
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Bloque 3: Ventana de Rectificación */}
                        <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-amber-900 uppercase">
                              Rectificación
                            </span>
                            <Badge color={recWin.color} dot>
                              {recWin.label}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div>
                              <span className="text-[10px] text-amber-700 uppercase block font-sans font-bold">
                                Inicio
                              </span>
                              <span className="text-slate-900 font-semibold">
                                {per.inicio_rectificacion?.slice(0, 16)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-amber-700 uppercase block font-sans font-bold">
                                Fin
                              </span>
                              <span className="text-slate-900 font-semibold">
                                {per.fin_rectificacion?.slice(0, 16)}
                              </span>
                            </div>
                          </div>
                          {per.estado === 'ACTIVO' && (
                            <div className="pt-1 flex justify-end">
                              {recWin.isOpen ? (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    handleQuickPeriodoWindow(per, 'CERRAR_RECTIFICACION')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                                >
                                  <Square className="w-3 h-3" />
                                  Cerrar rectificación ahora
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    handleQuickPeriodoWindow(per, 'ABRIR_RECTIFICACION')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
                                >
                                  <Play className="w-3 h-3" />
                                  Abrir rectificación ahora
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {/* Modal Facultad / Escuela */}
      <Modal
        open={facModalOpen}
        onClose={() => setFacModalOpen(false)}
        title={
          facForm.idRegistro
            ? `Editar ${facForm.entidad === 'FACULTAD' ? 'Facultad' : 'Escuela Profesional'}`
            : `Registrar ${facForm.entidad === 'FACULTAD' ? 'Facultad' : 'Escuela Profesional'}`
        }
        accent="navy"
      >
        <form onSubmit={handleSaveFacOrEscuela} className="space-y-4 text-xs">
          {facForm.entidad === 'ESCUELA' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Facultad *</label>
              <select
                value={facForm.idPadre}
                onChange={(e) => setFacForm({ ...facForm, idPadre: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                {groupedFacultades.map((f) => (
                  <option key={f.id_facultad} value={f.id_facultad}>
                    {f.codigo_facultad} - {f.facultad}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Código *</label>
              <input
                type="text"
                required
                value={facForm.codigo}
                onChange={(e) => setFacForm({ ...facForm, codigo: e.target.value.toUpperCase() })}
                placeholder={facForm.entidad === 'FACULTAD' ? 'FAIN' : 'ESIS'}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Denominación *</label>
              <input
                type="text"
                required
                value={facForm.nombre}
                onChange={(e) => setFacForm({ ...facForm, nombre: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {facForm.entidad === 'FACULTAD' ? 'Decano' : 'Director de Escuela'}
              </label>
              <input
                type="text"
                value={facForm.extraTexto}
                onChange={(e) => setFacForm({ ...facForm, extraTexto: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            {facForm.entidad === 'FACULTAD' ? (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Estado</label>
                <select
                  value={facForm.num1}
                  onChange={(e) => setFacForm({ ...facForm, num1: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                >
                  <option value={1}>Activa</option>
                  <option value={0}>Inactiva</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Duración (años)</label>
                <input
                  type="number"
                  min={3}
                  max={7}
                  value={facForm.num1}
                  onChange={(e) => setFacForm({ ...facForm, num1: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFacModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#123963] text-white font-bold rounded-lg flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Plan de Estudios */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={
          planForm.idRegistro ? 'Editar Plan de Estudios' : 'Registrar Plan de Estudios'
        }
        accent="navy"
      >
        <form onSubmit={handleSavePlan} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Escuela Profesional *</label>
            <select
              value={planForm.idEscuela}
              onChange={(e) => setPlanForm({ ...planForm, idEscuela: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
            >
              {escuelasList.map((e) => (
                <option key={e.id_escuela} value={e.id_escuela}>
                  {e.codigo_escuela} - {e.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Código Plan *</label>
              <input
                type="text"
                required
                value={planForm.codigo}
                onChange={(e) => setPlanForm({ ...planForm, codigo: e.target.value.toUpperCase() })}
                placeholder="ESIS-2026"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Nombre del Plan *</label>
              <input
                type="text"
                required
                value={planForm.nombrePlan}
                onChange={(e) => setPlanForm({ ...planForm, nombrePlan: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Año Vigencia</label>
              <input
                type="number"
                min={2010}
                max={2035}
                value={planForm.anioVigencia}
                onChange={(e) =>
                  setPlanForm({ ...planForm, anioVigencia: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Créditos Totales</label>
              <input
                type="number"
                min={100}
                max={300}
                value={planForm.creditosTotales}
                onChange={(e) =>
                  setPlanForm({ ...planForm, creditosTotales: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estado</label>
              <select
                value={planForm.estado}
                onChange={(e) =>
                  setPlanForm({
                    ...planForm,
                    estado: e.target.value as 'VIGENTE' | 'EN_EXTINCION' | 'INACTIVO',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                <option value="VIGENTE">VIGENTE</option>
                <option value="EN_EXTINCION">EN_EXTINCION</option>
                <option value="INACTIVO">INACTIVO</option>
              </select>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#123963] text-white font-bold rounded-lg flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar Plan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Curso en Malla */}
      <Modal
        open={cursoModalOpen}
        onClose={() => setCursoModalOpen(false)}
        title={
          cursoForm.idRegistro
            ? 'Editar Asignatura Curricular'
            : 'Registrar Nueva Asignatura en Malla'
        }
        accent="blue"
      >
        <form onSubmit={handleSaveCurso} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Código Curso *</label>
              <input
                type="text"
                required
                value={cursoForm.codigo}
                onChange={(e) =>
                  setCursoForm({ ...cursoForm, codigo: e.target.value.toUpperCase() })
                }
                placeholder="ESIS-501"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Nombre de la Asignatura *
              </label>
              <input
                type="text"
                required
                value={cursoForm.nombre}
                onChange={(e) => setCursoForm({ ...cursoForm, nombre: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ciclo</label>
              <select
                value={cursoForm.ciclo}
                onChange={(e) =>
                  setCursoForm({ ...cursoForm, ciclo: Number(e.target.value), idCursoReq: 0 })
                }
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-bold"
              >
                {ROMAN_CYCLES.map((rom, i) => (
                  <option key={rom} value={i + 1}>
                    Ciclo {rom}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Créditos</label>
              <input
                type="number"
                min={1}
                max={10}
                value={cursoForm.creditos}
                onChange={(e) => setCursoForm({ ...cursoForm, creditos: Number(e.target.value) })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">H. Teoría</label>
              <input
                type="number"
                min={0}
                max={10}
                value={cursoForm.horasTeoria}
                onChange={(e) =>
                  setCursoForm({ ...cursoForm, horasTeoria: Number(e.target.value) })
                }
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">H. Práctica</label>
              <input
                type="number"
                min={0}
                max={10}
                value={cursoForm.horasPractica}
                onChange={(e) =>
                  setCursoForm({ ...cursoForm, horasPractica: Number(e.target.value) })
                }
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tipo</label>
              <select
                value={cursoForm.tipo}
                onChange={(e) =>
                  setCursoForm({
                    ...cursoForm,
                    tipo: e.target.value as 'OBLIGATORIO' | 'ELECTIVO',
                  })
                }
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
              >
                <option value="OBLIGATORIO">OBLIGATORIO</option>
                <option value="ELECTIVO">ELECTIVO</option>
              </select>
            </div>
          </div>

          {cursoForm.idRegistro > 0 && currentCoursePrereqs.length > 0 && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Prerrequisitos Actuales (clic en Quitar para desvincular)
              </label>
              <div className="flex flex-wrap gap-2">
                {currentCoursePrereqs.map((pr) => (
                  <span
                    key={pr.id_curso}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold"
                  >
                    <span>
                      {pr.codigo_curso} - {pr.curso}
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRemovePrereq(pr.id_curso)}
                      title="Quitar prerrequisito"
                      className="text-rose-600 hover:text-rose-800 inline-flex items-center gap-0.5 font-bold"
                    >
                      <X className="w-3.5 h-3.5" />
                      Quitar
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Agregar Prerrequisito (solo cursos de ciclos inferiores)
            </label>
            <select
              value={cursoForm.idCursoReq}
              onChange={(e) =>
                setCursoForm({ ...cursoForm, idCursoReq: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            >
              <option value={0}>Ninguno / Sin cambio</option>
              {eligiblePrereqs.map((pr) => (
                <option key={pr.id_curso} value={pr.id_curso}>
                  Ciclo {pr.ciclo_romano} • {pr.codigo_curso} - {pr.curso}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCursoModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar Curso
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Periodo Académico */}
      <Modal
        open={periodoModalOpen}
        onClose={() => setPeriodoModalOpen(false)}
        title={
          periodoForm.idRegistro
            ? 'Editar Periodo Académico'
            : 'Registrar Nuevo Periodo Académico'
        }
        accent="gold"
        size="lg"
      >
        <form onSubmit={handleSavePeriodo} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Código *</label>
              <input
                type="text"
                required
                value={periodoForm.codigo}
                onChange={(e) =>
                  setPeriodoForm({ ...periodoForm, codigo: e.target.value.toUpperCase() })
                }
                placeholder="2026-II"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Año</label>
              <input
                type="number"
                value={periodoForm.anio}
                onChange={(e) =>
                  setPeriodoForm({ ...periodoForm, anio: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Semestre</label>
              <select
                value={periodoForm.semestre}
                onChange={(e) =>
                  setPeriodoForm({ ...periodoForm, semestre: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                <option value={1}>1 (I)</option>
                <option value={2}>2 (II)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estado</label>
              <select
                value={periodoForm.estado}
                onChange={(e) =>
                  setPeriodoForm({
                    ...periodoForm,
                    estado: e.target.value as 'PROGRAMADO' | 'ACTIVO' | 'CERRADO',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
              >
                <option value="PROGRAMADO">PROGRAMADO</option>
                <option value="ACTIVO">ACTIVO</option>
                <option value="CERRADO">CERRADO</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Inicio Clases *</label>
              <input
                type="date"
                required
                value={periodoForm.fechaInicio}
                onChange={(e) => setPeriodoForm({ ...periodoForm, fechaInicio: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fin Clases *</label>
              <input
                type="date"
                required
                value={periodoForm.fechaFin}
                onChange={(e) => setPeriodoForm({ ...periodoForm, fechaFin: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Inicio Matrícula *
              </label>
              <input
                type="datetime-local"
                required
                value={periodoForm.inicioMatricula}
                onChange={(e) =>
                  setPeriodoForm({ ...periodoForm, inicioMatricula: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fin Matrícula *</label>
              <input
                type="datetime-local"
                required
                value={periodoForm.finMatricula}
                onChange={(e) => setPeriodoForm({ ...periodoForm, finMatricula: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Inicio Rectificación *
              </label>
              <input
                type="datetime-local"
                required
                value={periodoForm.inicioRectificacion}
                onChange={(e) =>
                  setPeriodoForm({ ...periodoForm, inicioRectificacion: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Fin Rectificación *
              </label>
              <input
                type="datetime-local"
                required
                value={periodoForm.finRectificacion}
                onChange={(e) =>
                  setPeriodoForm({ ...periodoForm, finRectificacion: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPeriodoModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#123963] text-white font-bold rounded-lg flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
              Guardar Periodo
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirmación Cierre de Semestre */}
      <Modal
        open={cierreModal.open}
        onClose={() => setCierreModal({ open: false, periodo: null, confirmCode: '' })}
        title="Confirmar Cierre Oficial de Semestre"
        subtitle={`Periodo: ${cierreModal.periodo?.codigo_periodo ?? ''}`}
        icon={<Lock className="w-5 h-5 text-rose-600" />}
        accent="gold"
        size="md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex gap-2.5 leading-relaxed">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong>Acción irreversible:</strong> consolida el historial del periodo{' '}
              <strong>{cierreModal.periodo?.codigo_periodo}</strong>, recalcula promedios y cierra
              el semestre para matrículas y rectificaciones.
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Escriba <span className="font-mono font-bold">{cierreModal.periodo?.codigo_periodo}</span>{' '}
              para confirmar *
            </label>
            <input
              type="text"
              value={cierreModal.confirmCode}
              onChange={(e) => setCierreModal((p) => ({ ...p, confirmCode: e.target.value }))}
              placeholder={cierreModal.periodo?.codigo_periodo}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCierreModal({ open: false, periodo: null, confirmCode: '' })}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={
                executingCierre ||
                cierreModal.confirmCode.trim().toUpperCase() !==
                  (cierreModal.periodo?.codigo_periodo ?? '').toUpperCase()
              }
              onClick={handleCierreSemestre}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold"
            >
              {executingCierre ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              Confirmar Cierre de Semestre
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AcademicoView;
