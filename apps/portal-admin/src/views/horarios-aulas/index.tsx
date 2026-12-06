import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  DoorOpen,
  Building2,
  ShieldCheck,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Search,
  Edit3,
  Trash2,
  Clock,
  Users,
  Download,
  Loader2,
  Zap,
  FilterX,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import { downloadCsv } from '../../utils/exportCsv';
import type { ApiResponse } from '../../types/api';
import type {
  AulaRow,
  BloqueHorarioRow,
  CruceValidationResult,
  DocenteRow,
  FacultadEscuelaRow,
  MallaCursoRow,
  PlanEstudioRow,
  SeccionVacanteRow,
} from '../../types/modules';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { KpiCard } from '../../components/ui/KpiCard';
import { Modal } from '../../components/ui/Modal';

type HorarioTab = 'grilla' | 'ocupacion' | 'aulas';

const DAYS: BloqueHorarioRow['dia_semana'][] = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
];

const SLOTS = [
  { label: '07:00 - 09:00', ini: '07:00', fin: '09:00' },
  { label: '09:00 - 11:00', ini: '09:00', fin: '11:00' },
  { label: '11:00 - 13:00', ini: '11:00', fin: '13:00' },
  { label: '14:00 - 16:00', ini: '14:00', fin: '16:00' },
  { label: '16:00 - 18:00', ini: '16:00', fin: '18:00' },
  { label: '18:00 - 20:00', ini: '18:00', fin: '20:00' },
  { label: '20:00 - 22:00', ini: '20:00', fin: '22:00' },
];

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function overlaps(aIni: string, aFin: string, bIni: string, bFin: string): boolean {
  return timeToMinutes(aIni) < timeToMinutes(bFin) && timeToMinutes(aFin) > timeToMinutes(bIni);
}

function aulaStatusColor(estado: string): BadgeColor {
  const e = estado.toUpperCase();
  if (e === 'DISPONIBLE') return 'emerald';
  if (e === 'MANTENIMIENTO') return 'amber';
  return 'rose';
}

export const HorariosAulasView: React.FC = () => {
  const showToast = useToastStore((s) => s.showToast);
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const idPeriodo = selectedPeriodoId ?? periodos[0]?.id_periodo ?? 2;

  const [activeTab, setActiveTab] = useState<HorarioTab>('grilla');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [bloques, setBloques] = useState<BloqueHorarioRow[]>([]);
  const [secciones, setSecciones] = useState<SeccionVacanteRow[]>([]);
  const [aulas, setAulas] = useState<AulaRow[]>([]);
  const [docentes, setDocentes] = useState<DocenteRow[]>([]);
  const [facultades, setFacultades] = useState<{ id_facultad: number; codigo_facultad: string; nombre: string }[]>([]);
  const [escuelas, setEscuelas] = useState<{ id_escuela: number; id_facultad: number; codigo_escuela: string; nombre: string }[]>([]);
  const [planes, setPlanes] = useState<PlanEstudioRow[]>([]);
  const [cursosMalla, setCursosMalla] = useState<MallaCursoRow[]>([]);

  // Filtros Tab 1
  const [filterFacultad, setFilterFacultad] = useState<string>('ALL');
  const [filterEscuela, setFilterEscuela] = useState<string>('ALL');
  const [filterPlan, setFilterPlan] = useState<string>('ALL');
  const [filterCiclo, setFilterCiclo] = useState<string>('ALL');
  const [filterSeccionCod, setFilterSeccionCod] = useState<string>('ALL');
  const [conflictSummary, setConflictSummary] = useState<string[]>([]);

  // Filtros Tab 2 (Ocupación Aula)
  const [filterAulaFacultadTab2, setFilterAulaFacultadTab2] = useState<string>('ALL');
  const [filterAulaTipo, setFilterAulaTipo] = useState<string>('ALL');
  const [selectedAulaId, setSelectedAulaId] = useState<number>(0);

  // Filtros Tab 3 (Catálogo Aulas)
  const [aulaQuery, setAulaQuery] = useState('');
  const [aulaFacultadFilter, setAulaFacultadFilter] = useState('ALL');
  const [aulaEstadoFilter, setAulaEstadoFilter] = useState('ALL');

  // Modal Aula
  const [aulaModalOpen, setAulaModalOpen] = useState(false);
  const [aulaForm, setAulaForm] = useState({
    idAula: 0,
    idFacultad: 1,
    codigoAula: '',
    nombre: '',
    tipo: 'TEORIA' as 'TEORIA' | 'LABORATORIO' | 'VIRTUAL',
    aforoMaximo: 40,
    equipamiento: '',
    estado: 'DISPONIBLE' as 'DISPONIBLE' | 'MANTENIMIENTO' | 'CLAUSURADO',
  });

  // Modal Sección
  const [secModalOpen, setSecModalOpen] = useState(false);
  const [secModalPlanId, setSecModalPlanId] = useState<number>(0);
  const [loadingMalla, setLoadingMalla] = useState(false);
  const [secForm, setSecForm] = useState({
    idSeccion: 0,
    idCurso: 1,
    idAula: 1,
    idDocente: 4,
    codigoSeccion: 'A',
    turno: 'MANANA' as 'MANANA' | 'TARDE' | 'NOCHE',
    vacantesTotal: 30,
    vacantesExtra: 0,
  });

  // Modal Bloque Horario
  const [bloqueModalOpen, setBloqueModalOpen] = useState(false);
  const [bloqueForm, setBloqueForm] = useState({
    editingIdHorario: 0,
    idSeccion: 0,
    diaSemana: 'LUNES' as BloqueHorarioRow['dia_semana'],
    horaInicio: '07:00',
    horaFin: '09:00',
  });
  const [cruceCheck, setCruceCheck] = useState<CruceValidationResult | null>(null);
  const [checkingCruce, setCheckingCruce] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rBloq, rVac, rAul, rDoc, rFac, rPlanes] = await Promise.all([
        api.get<ApiResponse<BloqueHorarioRow[]>>(`/schedules/bloques/${idPeriodo}`),
        api.get<ApiResponse<SeccionVacanteRow[]>>(`/schedules/vacantes/${idPeriodo}`),
        api.get<ApiResponse<AulaRow[]>>('/schedules/aulas'),
        api.get<ApiResponse<DocenteRow[]>>('/schedules/docentes'),
        api.get<ApiResponse<FacultadEscuelaRow[]>>('/academic/facultades'),
        api.get<ApiResponse<PlanEstudioRow[]>>('/academic/planes'),
      ]);

      if (rBloq.data?.ok && rBloq.data.data) setBloques(rBloq.data.data);
      if (rVac.data?.ok && rVac.data.data) setSecciones(rVac.data.data);
      if (rAul.data?.ok && rAul.data.data) {
        setAulas(rAul.data.data);
        if (rAul.data.data.length > 0 && selectedAulaId === 0) {
          setSelectedAulaId(rAul.data.data[0].id_aula);
        }
      }
      if (rDoc.data?.ok && rDoc.data.data) setDocentes(rDoc.data.data);

      if (rFac.data?.ok && rFac.data.data) {
        const seenFac = new Map<number, { id_facultad: number; codigo_facultad: string; nombre: string }>();
        const seenEsc = new Map<number, { id_escuela: number; id_facultad: number; codigo_escuela: string; nombre: string }>();
        for (const row of rFac.data.data) {
          if (!seenFac.has(row.id_facultad)) {
            seenFac.set(row.id_facultad, {
              id_facultad: row.id_facultad,
              codigo_facultad: row.codigo_facultad,
              nombre: row.facultad,
            });
          }
          if (row.id_escuela && row.escuela && !seenEsc.has(row.id_escuela)) {
            seenEsc.set(row.id_escuela, {
              id_escuela: row.id_escuela,
              id_facultad: row.id_facultad,
              codigo_escuela: row.codigo_escuela || '',
              nombre: row.escuela,
            });
          }
        }
        setFacultades(Array.from(seenFac.values()));
        setEscuelas(Array.from(seenEsc.values()));
      }

      if (rPlanes.data?.ok && rPlanes.data.data) {
        setPlanes(rPlanes.data.data);
        if (rPlanes.data.data.length > 0) {
          const targetPlanId = secModalPlanId || rPlanes.data.data[0].id_plan;
          if (!secModalPlanId) setSecModalPlanId(targetPlanId);
          const rMalla = await api.get<ApiResponse<MallaCursoRow[]>>(
            `/academic/planes/${targetPlanId}/malla`
          );
          if (rMalla.data?.ok && rMalla.data.data) {
            setCursosMalla(rMalla.data.data);
          }
        }
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar la programación horaria.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [idPeriodo, selectedAulaId, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Detección local de conflictos para botón "Validar Cruces del Periodo"
  const runDetectConflicts = () => {
    const conflicts: string[] = [];
    for (let i = 0; i < bloques.length; i++) {
      for (let j = i + 1; j < bloques.length; j++) {
        const a = bloques[i];
        const b = bloques[j];
        if (a.dia_semana !== b.dia_semana) continue;
        if (!overlaps(a.hora_inicio, a.hora_fin, b.hora_inicio, b.hora_fin)) continue;
        if (a.id_aula === b.id_aula) {
          conflicts.push(
            `Cruce de Aula (${a.codigo_aula}) el ${a.dia_semana} ${a.hora_inicio}-${a.hora_fin}: ${a.codigo_curso} (${a.codigo_seccion}) vs ${b.codigo_curso} (${b.codigo_seccion})`
          );
        } else if (a.id_docente === b.id_docente) {
          conflicts.push(
            `Cruce de Docente (${a.docente}) el ${a.dia_semana} ${a.hora_inicio}-${a.hora_fin}: ${a.codigo_curso} vs ${b.codigo_curso}`
          );
        }
      }
    }
    setConflictSummary(conflicts);
    if (conflicts.length === 0) {
      showToast('Validación completada: 0 cruces de aula o docente en el periodo.', 'success');
    } else {
      showToast(`Se detectaron ${conflicts.length} cruce(s) de horario.`, 'warning');
    }
  };

  const availableEscuelas = useMemo(() => {
    if (filterFacultad === 'ALL') return escuelas;
    return escuelas.filter((e) => String(e.id_facultad) === filterFacultad);
  }, [escuelas, filterFacultad]);

  const availablePlanes = useMemo(() => {
    if (filterEscuela !== 'ALL') {
      return planes.filter((p) => String(p.id_escuela) === filterEscuela);
    }
    if (filterFacultad !== 'ALL') {
      const escIds = new Set(availableEscuelas.map((e) => e.id_escuela));
      return planes.filter((p) => escIds.has(p.id_escuela));
    }
    return planes;
  }, [planes, filterEscuela, filterFacultad, availableEscuelas]);

  const matchesAcademicScope = useCallback(
    (item: {
      id_facultad?: number | null;
      id_escuela?: number | null;
      id_plan?: number | null;
    }) => {
      if (filterFacultad !== 'ALL' && String(item.id_facultad ?? '') !== filterFacultad) {
        return false;
      }
      if (filterEscuela !== 'ALL' && String(item.id_escuela ?? '') !== filterEscuela) {
        return false;
      }
      if (filterPlan !== 'ALL' && String(item.id_plan ?? '') !== filterPlan) {
        return false;
      }
      return true;
    },
    [filterFacultad, filterEscuela, filterPlan]
  );

  const handleFacultadChange = (val: string) => {
    setFilterFacultad(val);
    setFilterEscuela('ALL');
    setFilterPlan('ALL');
    setFilterCiclo('ALL');
    setFilterSeccionCod('ALL');
  };

  const handleEscuelaChange = (val: string) => {
    setFilterEscuela(val);
    setFilterPlan('ALL');
    setFilterCiclo('ALL');
    setFilterSeccionCod('ALL');
  };

  const handlePlanChange = (val: string) => {
    setFilterPlan(val);
    setFilterCiclo('ALL');
    setFilterSeccionCod('ALL');
  };

  const resetTab1Filters = () => {
    setFilterFacultad('ALL');
    setFilterEscuela('ALL');
    setFilterPlan('ALL');
    setFilterCiclo('ALL');
    setFilterSeccionCod('ALL');
  };

  const hasActiveTab1Filters =
    filterFacultad !== 'ALL' ||
    filterEscuela !== 'ALL' ||
    filterPlan !== 'ALL' ||
    filterCiclo !== 'ALL' ||
    filterSeccionCod !== 'ALL';

  const filteredBloques = useMemo(() => {
    return bloques.filter((b) => {
      if (!matchesAcademicScope(b)) return false;
      if (filterCiclo !== 'ALL' && String(b.ciclo) !== filterCiclo) return false;
      if (filterSeccionCod !== 'ALL' && b.codigo_seccion !== filterSeccionCod) return false;
      return true;
    });
  }, [bloques, matchesAcademicScope, filterCiclo, filterSeccionCod]);

  const filteredSecciones = useMemo(() => {
    return secciones.filter((s) => {
      if (!matchesAcademicScope(s)) return false;
      if (filterCiclo !== 'ALL' && String(s.ciclo ?? '') !== filterCiclo) return false;
      if (filterSeccionCod !== 'ALL' && s.codigo_seccion !== filterSeccionCod) return false;
      return true;
    });
  }, [secciones, matchesAcademicScope, filterCiclo, filterSeccionCod]);

  const filteredAulasTab2 = useMemo(() => {
    return aulas.filter((a) => {
      if (filterAulaFacultadTab2 !== 'ALL' && String(a.id_facultad) !== filterAulaFacultadTab2) {
        return false;
      }
      if (filterAulaTipo !== 'ALL' && a.tipo !== filterAulaTipo) {
        return false;
      }
      return true;
    });
  }, [aulas, filterAulaFacultadTab2, filterAulaTipo]);

  const activeAula = useMemo(
    () =>
      filteredAulasTab2.find((a) => a.id_aula === selectedAulaId) ||
      filteredAulasTab2[0] ||
      null,
    [filteredAulasTab2, selectedAulaId]
  );

  const bloquesDeAula = useMemo(() => {
    if (!activeAula) return [];
    return bloques.filter((b) => b.id_aula === activeAula.id_aula);
  }, [bloques, activeAula]);

  const horasOcupadasAula = useMemo(() => {
    const mins = bloquesDeAula.reduce(
      (acc, b) => acc + Math.max(0, timeToMinutes(b.hora_fin) - timeToMinutes(b.hora_inicio)),
      0
    );
    return (mins / 60).toFixed(1);
  }, [bloquesDeAula]);

  const filteredAulasCatalogo = useMemo(() => {
    const q = aulaQuery.trim().toLowerCase();
    return aulas.filter((a) => {
      if (aulaFacultadFilter !== 'ALL' && String(a.id_facultad) !== aulaFacultadFilter) {
        return false;
      }
      if (aulaEstadoFilter !== 'ALL' && a.estado !== aulaEstadoFilter) return false;
      if (!q) return true;
      return (
        a.codigo_aula.toLowerCase().includes(q) ||
        a.nombre.toLowerCase().includes(q) ||
        (a.equipamiento || '').toLowerCase().includes(q)
      );
    });
  }, [aulas, aulaQuery, aulaFacultadFilter, aulaEstadoFilter]);

  // Modales
  const openAulaModal = (a?: AulaRow) => {
    setAulaForm({
      idAula: a?.id_aula || 0,
      idFacultad: a?.id_facultad || facultades[0]?.id_facultad || 1,
      codigoAula: a?.codigo_aula || '',
      nombre: a?.nombre || '',
      tipo: a?.tipo || 'TEORIA',
      aforoMaximo: a?.aforo_maximo || 40,
      equipamiento: a?.equipamiento || '',
      estado: a?.estado || 'DISPONIBLE',
    });
    setAulaModalOpen(true);
  };

  const handleSaveAula = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        idFacultad: aulaForm.idFacultad,
        codigoAula: aulaForm.codigoAula.trim().toUpperCase(),
        nombre: aulaForm.nombre.trim(),
        tipo: aulaForm.tipo,
        aforoMaximo: aulaForm.aforoMaximo,
        equipamiento: aulaForm.equipamiento.trim(),
        estado: aulaForm.estado,
      };
      if (aulaForm.idAula > 0) payload.idAula = aulaForm.idAula;

      const { data } = await api.post<ApiResponse>('/schedules/aulas/guardar', payload);
      showToast(data.message || 'Ambiente guardado correctamente.', 'success');
      setAulaModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar el ambiente.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const loadMallaForPlan = async (planId: number, fallbackCursoId?: number) => {
    setSecModalPlanId(planId);
    setLoadingMalla(true);
    try {
      const rMalla = await api.get<ApiResponse<MallaCursoRow[]>>(
        `/academic/planes/${planId}/malla`
      );
      if (rMalla.data?.ok && rMalla.data.data) {
        setCursosMalla(rMalla.data.data);
        setSecForm((prev) => ({
          ...prev,
          idCurso: fallbackCursoId ?? rMalla.data.data?.[0]?.id_curso ?? prev.idCurso,
        }));
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar la malla del plan seleccionado.'), 'error');
    } finally {
      setLoadingMalla(false);
    }
  };

  const openSeccionModal = (sec?: SeccionVacanteRow) => {
    const defAula = aulas.find((a) => a.estado === 'DISPONIBLE')?.id_aula || 1;
    const preferredPlan =
      sec?.id_plan ||
      (filterPlan !== 'ALL' ? Number(filterPlan) : 0) ||
      secModalPlanId ||
      planes[0]?.id_plan ||
      0;

    setSecForm({
      idSeccion: sec?.id_seccion || 0,
      idCurso: sec?.id_curso || cursosMalla[0]?.id_curso || 1,
      idAula: sec?.id_aula || defAula,
      idDocente: sec?.id_docente || docentes[0]?.id_docente || 4,
      codigoSeccion: sec?.codigo_seccion || 'A',
      turno: sec?.turno || 'MANANA',
      vacantesTotal: sec?.vacantes_total || 30,
      vacantesExtra: sec?.vacantes_extra || 0,
    });
    if (preferredPlan > 0 && preferredPlan !== secModalPlanId) {
      void loadMallaForPlan(preferredPlan, sec?.id_curso);
    }
    setSecModalOpen(true);
  };

  const handleSaveSeccion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        accion: 'GUARDAR_SECCION',
        idPeriodo,
        idCurso: secForm.idCurso,
        idAula: secForm.idAula,
        idDocente: secForm.idDocente,
        codigoSeccion: secForm.codigoSeccion.trim().toUpperCase(),
        turno: secForm.turno,
        vacantesTotal: secForm.vacantesTotal,
        vacantesExtra: secForm.vacantesExtra,
      };
      if (secForm.idSeccion > 0) payload.idSeccion = secForm.idSeccion;

      const { data } = await api.post<ApiResponse>('/schedules/secciones/guardar', payload);
      showToast(data.message || 'Sección guardada correctamente.', 'success');
      setSecModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar la sección.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openBloqueModal = (opts: {
    bloque?: BloqueHorarioRow;
    dia?: BloqueHorarioRow['dia_semana'];
    ini?: string;
    fin?: string;
    idSeccion?: number;
  }) => {
    setCruceCheck(null);
    if (opts.bloque) {
      setBloqueForm({
        editingIdHorario: opts.bloque.id_horario,
        idSeccion: opts.bloque.id_seccion,
        diaSemana: opts.bloque.dia_semana,
        horaInicio: opts.bloque.hora_inicio,
        horaFin: opts.bloque.hora_fin,
      });
    } else {
      setBloqueForm({
        editingIdHorario: 0,
        idSeccion: opts.idSeccion || secciones[0]?.id_seccion || 0,
        diaSemana: opts.dia || 'LUNES',
        horaInicio: opts.ini || '07:00',
        horaFin: opts.fin || '09:00',
      });
    }
    setBloqueModalOpen(true);
  };

  const handleCheckCruce = async () => {
    const sec = secciones.find((s) => s.id_seccion === bloqueForm.idSeccion);
    if (!sec) {
      showToast('Seleccione una sección válida.', 'warning');
      return;
    }
    setCheckingCruce(true);
    try {
      const { data } = await api.post<ApiResponse<CruceValidationResult>>(
        '/schedules/validar-cruce-aula-docente',
        {
          idPeriodo,
          idAula: sec.id_aula,
          idDocente: sec.id_docente,
          diaSemana: bloqueForm.diaSemana,
          horaInicio: `${bloqueForm.horaInicio}:00`,
          horaFin: `${bloqueForm.horaFin}:00`,
          idSeccionIgnorar: sec.id_seccion,
        }
      );
      if (data?.ok && data.data) {
        setCruceCheck(data.data);
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo verificar el cruce.'), 'error');
    } finally {
      setCheckingCruce(false);
    }
  };

  const handleAddBloque = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bloqueForm.idSeccion) {
      showToast('Seleccione una sección primero.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload =
        bloqueForm.editingIdHorario > 0
          ? {
              accion: 'EDITAR_HORARIO',
              idHorario: bloqueForm.editingIdHorario,
              idSeccion: bloqueForm.idSeccion,
              diaSemana: bloqueForm.diaSemana,
              horaInicio: `${bloqueForm.horaInicio}:00`,
              horaFin: `${bloqueForm.horaFin}:00`,
            }
          : {
              accion: 'AGREGAR_HORARIO',
              idSeccion: bloqueForm.idSeccion,
              diaSemana: bloqueForm.diaSemana,
              horaInicio: `${bloqueForm.horaInicio}:00`,
              horaFin: `${bloqueForm.horaFin}:00`,
            };
      const { data } = await api.post<ApiResponse>('/schedules/secciones/guardar', payload);
      showToast(
        data.message ||
          (bloqueForm.editingIdHorario > 0
            ? 'Bloque horario actualizado.'
            : 'Bloque horario programado.'),
        'success'
      );
      setBloqueModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar el bloque horario.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBloque = async (idHorario: number) => {
    setSaving(true);
    try {
      const { data } = await api.post<ApiResponse>('/schedules/secciones/guardar', {
        accion: 'ELIMINAR_HORARIO',
        idHorario,
      });
      showToast(data.message || 'Bloque horario eliminado.', 'success');
      setBloqueModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo eliminar el bloque.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportHorarios = () => {
    downloadCsv(
      `distribucion_horaria_periodo_${idPeriodo}.csv`,
      ['Facultad', 'Escuela', 'Plan', 'Día', 'Inicio', 'Fin', 'Curso', 'Código', 'Sección', 'Aula', 'Docente', 'Ocupados/Cap'],
      filteredBloques.map((b) => [
        b.codigo_facultad || '',
        b.codigo_escuela || '',
        b.codigo_plan || '',
        b.dia_semana,
        b.hora_inicio,
        b.hora_fin,
        b.curso,
        b.codigo_curso,
        b.codigo_seccion,
        b.codigo_aula,
        b.docente,
        `${b.vacantes_ocupadas}/${b.vacantes_total + b.vacantes_extra}`,
      ])
    );
    showToast('Distribución horaria exportada a CSV.', 'success');
  };

  const availableCycles = useMemo(() => {
    const s = new Set<number>(
      bloques.filter((b) => matchesAcademicScope(b)).map((b) => b.ciclo).filter(Boolean)
    );
    return Array.from(s).sort((a, b) => a - b);
  }, [bloques, matchesAcademicScope]);

  const availableSecCodes = useMemo(() => {
    const s = new Set<string>(
      secciones
        .filter(
          (sec) =>
            matchesAcademicScope(sec) &&
            (filterCiclo === 'ALL' || String(sec.ciclo ?? '') === filterCiclo)
        )
        .map((sec) => sec.codigo_seccion)
    );
    return Array.from(s).sort();
  }, [secciones, matchesAcademicScope, filterCiclo]);

  return (
    <div className="space-y-6">
      {/* Header + 3 Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 px-6 pt-5 pb-0 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-[#0A2540] tracking-tight">
                Módulo 5: Horarios, Aulas y Presencialidad
              </h1>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
                CU-32 / CU-33 / RN-07
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Matriz horaria semanal, ocupación por ambiente físico y detección automática de cruces de aula y docente.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportHorarios}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs shrink-0"
          >
            <Download className="w-4 h-4 text-blue-700" />
            Exportar Distribución CSV
          </button>
        </div>

        <nav className="flex items-center gap-2 overflow-x-auto text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('grilla')}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 whitespace-nowrap transition ${
              activeTab === 'grilla'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            1. Horarios por Ciclo y Secciones
            {conflictSummary.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-800">
                {conflictSummary.length} cruce(s)
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ocupacion')}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 whitespace-nowrap transition ${
              activeTab === 'ocupacion'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            2. Ocupación por Ambiente / Aula
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('aulas')}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 whitespace-nowrap transition ${
              activeTab === 'aulas'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building2 className="w-4 h-4" />
            3. Registro de Aulas y Laboratorios
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700">
              {aulas.length} aulas
            </span>
          </button>
        </nav>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
          Cargando horarios, secciones y aulas...
        </div>
      ) : (
        <>
          {/* TAB 1: GRILLA HORARIA Y SECCIONES */}
          {activeTab === 'grilla' && (
            <div className="space-y-4">
              {/* Banner RN-07 */}
              <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 text-blue-900 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-6 h-6 text-blue-700 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase text-blue-950">
                      Norma Técnica RN-07 & Control de Aforo Presencial
                    </p>
                    <p className="text-xs text-blue-800">
                      Todas las secciones validan disponibilidad física del aula y ausencia de traslape docente mediante{' '}
                      <code className="font-mono">fn_detectar_cruce_aula_docente</code>.
                    </p>
                  </div>
                </div>
                <Badge color="blue">Periodo ID #{idPeriodo}</Badge>
              </div>

              {/* Barra de Filtros y Acciones */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-600">Facultad:</span>
                    <select
                      value={filterFacultad}
                      onChange={(e) => handleFacultadChange(e.target.value)}
                      className="py-1.5 px-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold max-w-[180px]"
                    >
                      <option value="ALL">Todas las Facultades</option>
                      {facultades.map((f) => (
                        <option key={f.id_facultad} value={String(f.id_facultad)}>
                          {f.codigo_facultad} — {f.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-600">Escuela:</span>
                    <select
                      value={filterEscuela}
                      onChange={(e) => handleEscuelaChange(e.target.value)}
                      className="py-1.5 px-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold max-w-[200px]"
                    >
                      <option value="ALL">Todas las Escuelas</option>
                      {availableEscuelas.map((esc) => (
                        <option key={esc.id_escuela} value={String(esc.id_escuela)}>
                          {esc.codigo_escuela} — {esc.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-600">Plan:</span>
                    <select
                      value={filterPlan}
                      onChange={(e) => handlePlanChange(e.target.value)}
                      className="py-1.5 px-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold max-w-[160px]"
                    >
                      <option value="ALL">Todos los Planes</option>
                      {availablePlanes.map((p) => (
                        <option key={p.id_plan} value={String(p.id_plan)}>
                          {p.codigo_plan}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-600">Ciclo:</span>
                    <select
                      value={filterCiclo}
                      onChange={(e) => setFilterCiclo(e.target.value)}
                      className="py-1.5 px-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                    >
                      <option value="ALL">Todos los Ciclos</option>
                      {availableCycles.map((c) => (
                        <option key={c} value={String(c)}>
                          Ciclo {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-600">Sección:</span>
                    <select
                      value={filterSeccionCod}
                      onChange={(e) => setFilterSeccionCod(e.target.value)}
                      className="py-1.5 px-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                    >
                      <option value="ALL">Todas</option>
                      {availableSecCodes.map((cod) => (
                        <option key={cod} value={cod}>
                          Sección {cod}
                        </option>
                      ))}
                    </select>
                  </div>

                  {hasActiveTab1Filters && (
                    <button
                      type="button"
                      onClick={resetTab1Filters}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                    >
                      <FilterX className="w-3.5 h-3.5" />
                      Limpiar
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={runDetectConflicts}
                    className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Zap className="w-4 h-4 text-amber-600" />
                    Validar Cruces del Periodo
                  </button>
                  <button
                    type="button"
                    onClick={() => openBloqueModal({})}
                    className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Programar Bloque
                  </button>
                  <button
                    type="button"
                    onClick={() => openSeccionModal()}
                    className="px-3.5 py-2 rounded-lg bg-[#0A2540] hover:bg-[#123963] text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 text-[#D4AF37]" />
                    Nueva Sección
                  </button>
                </div>
              </div>

              {/* Banner de Cruces si existen */}
              {conflictSummary.length > 0 && (
                <div className="border-2 border-rose-500 bg-rose-50 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-rose-900 font-extrabold text-xs">
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                    SE DETECTARON {conflictSummary.length} CRUCE(S) EN EL PERIODO:
                  </div>
                  <ul className="list-disc pl-6 text-xs text-rose-800 space-y-0.5">
                    {conflictSummary.map((msg, idx) => (
                      <li key={idx}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Grilla Semanal */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                    Matriz Horaria Semanal ({filteredBloques.length} bloques visibles)
                  </span>
                  <span className="text-xs text-blue-700 font-semibold">
                    Haga clic en un bloque para editar/eliminar o en una franja vacía para programar
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse min-w-[900px] text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                        <th className="py-2.5 px-3 w-28 text-center border-r border-slate-200">
                          FRANJA
                        </th>
                        {DAYS.map((day) => (
                          <th
                            key={day}
                            className="py-2.5 px-2 text-center border-r border-slate-200 w-1/6"
                          >
                            {day}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {SLOTS.map((slot) => (
                        <tr key={slot.label} className="min-h-[84px]">
                          <td className="text-center font-mono font-bold text-slate-600 border-r border-slate-200 bg-slate-50/70 py-3 px-2">
                            {slot.label}
                          </td>
                          {DAYS.map((day) => {
                            const matches = filteredBloques.filter(
                              (b) =>
                                b.dia_semana === day &&
                                overlaps(b.hora_inicio, b.hora_fin, slot.ini, slot.fin)
                            );
                            return (
                              <td
                                key={day}
                                className="p-1.5 border-r border-slate-200 align-top min-w-[140px]"
                              >
                                <div className="space-y-1.5">
                                  {matches.map((b) => (
                                    <button
                                      key={b.id_horario}
                                      type="button"
                                      onClick={() => openBloqueModal({ bloque: b })}
                                      className="w-full text-left p-2 bg-blue-50/90 hover:bg-blue-100 border-l-4 border-blue-600 rounded-lg transition shadow-2xs"
                                    >
                                      <p className="font-bold text-blue-950 truncate">
                                        {b.codigo_curso} ({b.codigo_seccion})
                                      </p>
                                      <p className="text-[11px] text-slate-700 truncate font-medium">
                                        {b.curso}
                                      </p>
                                      <div className="flex items-center justify-between text-[10px] text-blue-800 mt-1">
                                        <span className="font-mono font-bold">{b.codigo_aula}</span>
                                        <span>
                                          {b.hora_inicio}-{b.hora_fin}
                                        </span>
                                      </div>
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openBloqueModal({
                                        dia: day,
                                        ini: slot.ini,
                                        fin: slot.fin,
                                      })
                                    }
                                    className="w-full py-1.5 border border-dashed border-slate-200 rounded-lg text-[10px] text-slate-400 hover:text-blue-700 hover:border-blue-300 transition"
                                  >
                                    + Asignar
                                  </button>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tabla Secciones del Periodo */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#0A2540] uppercase tracking-wider">
                    Secciones Programadas del Periodo ({filteredSecciones.length}
                    {filteredSecciones.length !== secciones.length ? ` de ${secciones.length}` : ''})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4">Curso / Sección</th>
                        <th className="py-2.5 px-4">Docente</th>
                        <th className="py-2.5 px-4">Aula Asignada</th>
                        <th className="py-2.5 px-4">Horario Semanal</th>
                        <th className="py-2.5 px-4 text-center">Vacantes</th>
                        <th className="py-2.5 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSecciones.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No hay secciones que coincidan con los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        filteredSecciones.map((s) => (
                          <tr key={s.id_seccion} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4">
                              <span className="font-bold text-slate-900">
                                {s.codigo_curso} - {s.curso}
                              </span>
                              <span className="block text-[11px] text-blue-700 font-semibold">
                                Sección {s.codigo_seccion} • Turno {s.turno}
                                {s.ciclo ? ` • Ciclo ${s.ciclo}` : ''}
                                {s.codigo_escuela ? ` • ${s.codigo_escuela}` : ''}
                                {s.codigo_plan ? ` (${s.codigo_plan})` : ''}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">{s.docente}</td>
                            <td className="py-2.5 px-4">
                              <span className="font-mono font-bold text-slate-800">
                                {s.codigo_aula}
                              </span>
                              <span className="block text-[10px] text-slate-500">
                                Aforo: {s.aforo_maximo}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-[11px] font-mono text-slate-600">
                              {!s.horario_semanal || s.horario_semanal === 'Sin horario' ? (
                                <Badge color="amber" dot>
                                  Sin horario asignado
                                </Badge>
                              ) : (
                                s.horario_semanal
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-center font-mono font-bold">
                              {s.vacantes_ocupadas} / {s.capacidad_total}
                            </td>
                            <td className="py-2.5 px-4 text-right space-x-1.5">
                              <button
                                type="button"
                                onClick={() => openBloqueModal({ idSeccion: s.id_seccion })}
                                className="px-2 py-1 text-[11px] font-semibold bg-blue-50 text-blue-700 rounded border border-blue-200 hover:bg-blue-100"
                              >
                                + Bloque
                              </button>
                              <button
                                type="button"
                                onClick={() => openSeccionModal(s)}
                                className="px-2 py-1 text-[11px] font-semibold bg-slate-100 text-slate-700 rounded border border-slate-200 hover:bg-slate-200"
                              >
                                Editar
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

          {/* TAB 2: OCUPACIÓN POR AMBIENTE / AULA */}
          {activeTab === 'ocupacion' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-end gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Filtrar por Facultad
                  </label>
                  <select
                    value={filterAulaFacultadTab2}
                    onChange={(e) => setFilterAulaFacultadTab2(e.target.value)}
                    className="text-xs font-semibold py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="ALL">Todas las Facultades</option>
                    {facultades.map((f) => (
                      <option key={f.id_facultad} value={String(f.id_facultad)}>
                        {f.codigo_facultad} — {f.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Filtrar por Tipo
                  </label>
                  <select
                    value={filterAulaTipo}
                    onChange={(e) => setFilterAulaTipo(e.target.value)}
                    className="text-xs font-semibold py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="ALL">Todos los Tipos</option>
                    <option value="TEORIA">TEORIA</option>
                    <option value="LABORATORIO">LABORATORIO</option>
                    <option value="VIRTUAL">VIRTUAL</option>
                  </select>
                </div>

                <div className="flex-1 min-w-[260px]">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Seleccionar Ambiente Universitario
                  </label>
                  <select
                    value={activeAula?.id_aula || ''}
                    onChange={(e) => setSelectedAulaId(Number(e.target.value))}
                    className="w-full text-xs font-bold py-2 px-3 bg-blue-50/60 border border-blue-300 rounded-lg text-blue-950"
                  >
                    {filteredAulasTab2.map((a) => (
                      <option key={a.id_aula} value={a.id_aula}>
                        {a.codigo_aula} — {a.nombre} ({a.tipo}, Aforo: {a.aforo_maximo})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!activeAula ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                  No hay ambientes registrados que coincidan con la facultad y tipo seleccionados.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <KpiCard
                      label="Aforo Normado (RN-07)"
                      value={`${activeAula.aforo_maximo} est.`}
                      accent="navy"
                      icon={<Users className="w-5 h-5" />}
                      subtext={<span>Tipo: {activeAula.tipo}</span>}
                    />
                    <KpiCard
                      label="Horas Ocupadas"
                      value={`${horasOcupadasAula} hrs`}
                      accent="blue"
                      icon={<Clock className="w-5 h-5" />}
                      subtext={<span>Semanales en periodo activo</span>}
                    />
                    <KpiCard
                      label="Bloques Asignados"
                      value={bloquesDeAula.length}
                      accent="emerald"
                      icon={<CalendarDays className="w-5 h-5" />}
                      subtext={<span>Franjas programadas</span>}
                    />
                    <KpiCard
                      label="Estado Operativo"
                      value={activeAula.estado}
                      accent={activeAula.estado === 'DISPONIBLE' ? 'emerald' : 'amber'}
                      icon={<CheckCircle2 className="w-5 h-5" />}
                      subtext={
                        <span className="truncate">
                          {activeAula.equipamiento || 'Equipamiento estándar'}
                        </span>
                      }
                    />
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                      <span className="font-bold text-xs text-slate-800 uppercase">
                        Matriz de Ocupación: {activeAula.codigo_aula} ({activeAula.nombre})
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse min-w-[850px] text-xs">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                            <th className="py-2.5 px-3 w-28 text-center border-r border-slate-200">
                              HORARIO
                            </th>
                            {DAYS.map((day) => (
                              <th
                                key={day}
                                className="py-2.5 px-2 text-center border-r border-slate-200 w-1/6"
                              >
                                {day}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {SLOTS.map((slot) => (
                            <tr key={slot.label} className="h-20">
                              <td className="text-center font-mono font-bold text-slate-600 border-r border-slate-200 bg-slate-50/70">
                                {slot.label}
                              </td>
                              {DAYS.map((day) => {
                                const found = bloquesDeAula.find(
                                  (b) =>
                                    b.dia_semana === day &&
                                    overlaps(b.hora_inicio, b.hora_fin, slot.ini, slot.fin)
                                );
                                return (
                                  <td
                                    key={day}
                                    className="p-1.5 border-r border-slate-200 align-top"
                                  >
                                    {found ? (
                                      <div className="h-full p-2 bg-blue-50 border-l-4 border-blue-600 rounded flex flex-col justify-between">
                                        <p className="font-bold text-blue-950 truncate">
                                          {found.curso}
                                        </p>
                                        <p className="text-[10px] text-blue-800">
                                          {found.codigo_curso} • Sec. {found.codigo_seccion}
                                        </p>
                                        <p className="text-[10px] text-slate-600 truncate">
                                          {found.docente}
                                        </p>
                                      </div>
                                    ) : (
                                      <div className="h-full p-2 bg-emerald-50/60 border border-dashed border-emerald-300 rounded flex flex-col justify-between">
                                        <span className="text-[11px] font-bold text-emerald-700">
                                          Disponible
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openBloqueModal({
                                              dia: day,
                                              ini: slot.ini,
                                              fin: slot.fin,
                                            })
                                          }
                                          className="text-[10px] px-2 py-0.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-bold self-start"
                                        >
                                          + Programar
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: REGISTRO Y GESTIÓN DE AULAS (CU-32) */}
          {activeTab === 'aulas' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={aulaQuery}
                      onChange={(e) => setAulaQuery(e.target.value)}
                      placeholder="Buscar código, nombre o equipamiento..."
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  <select
                    value={aulaFacultadFilter}
                    onChange={(e) => setAulaFacultadFilter(e.target.value)}
                    className="py-2 px-3 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                  >
                    <option value="ALL">Todas las Facultades</option>
                    {facultades.map((f) => (
                      <option key={f.id_facultad} value={String(f.id_facultad)}>
                        {f.codigo_facultad} — {f.nombre}
                      </option>
                    ))}
                  </select>
                  <select
                    value={aulaEstadoFilter}
                    onChange={(e) => setAulaEstadoFilter(e.target.value)}
                    className="py-2 px-3 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                  >
                    <option value="ALL">Todos los Estados</option>
                    <option value="DISPONIBLE">DISPONIBLE</option>
                    <option value="MANTENIMIENTO">MANTENIMIENTO</option>
                    <option value="CLAUSURADO">CLAUSURADO</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => openAulaModal()}
                  className="px-4 py-2 bg-[#0A2540] hover:bg-[#123963] text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4 text-[#D4AF37]" />
                  + Registrar Aula / Laboratorio
                </button>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                      <th className="py-3 px-4">Código</th>
                      <th className="py-3 px-4">Ambiente / Ubicación</th>
                      <th className="py-3 px-4">Facultad</th>
                      <th className="py-3 px-4">Tipo</th>
                      <th className="py-3 px-4 text-center">Aforo Máx.</th>
                      <th className="py-3 px-4">Equipamiento</th>
                      <th className="py-3 px-4 text-center">Estado</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAulasCatalogo.map((a) => (
                      <tr key={a.id_aula} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-blue-700">
                          {a.codigo_aula}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{a.nombre}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{a.codigo_facultad}</td>
                        <td className="py-3 px-4">
                          <Badge color="blue">{a.tipo}</Badge>
                        </td>
                        <td className="py-3 px-4 text-center font-bold font-mono">
                          {a.aforo_maximo}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{a.equipamiento || '—'}</td>
                        <td className="py-3 px-4 text-center">
                          <Badge color={aulaStatusColor(a.estado)} dot>
                            {a.estado}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openAulaModal(a)}
                            className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Guardar Aula */}
      <Modal
        open={aulaModalOpen}
        onClose={() => setAulaModalOpen(false)}
        title={
          aulaForm.idAula
            ? 'Editar Aula o Laboratorio (CU-32)'
            : 'Registrar Aula o Laboratorio (CU-32 / RN-07)'
        }
        accent="navy"
      >
        <form onSubmit={handleSaveAula} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Facultad *</label>
              <select
                value={aulaForm.idFacultad}
                onChange={(e) => setAulaForm({ ...aulaForm, idFacultad: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                {facultades.map((f) => (
                  <option key={f.id_facultad} value={f.id_facultad}>
                    {f.codigo_facultad} - {f.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Código Aula *</label>
              <input
                type="text"
                required
                value={aulaForm.codigoAula}
                onChange={(e) =>
                  setAulaForm({ ...aulaForm, codigoAula: e.target.value.toUpperCase() })
                }
                placeholder="LAB-303"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nombre / Pabellón *</label>
            <input
              type="text"
              required
              value={aulaForm.nombre}
              onChange={(e) => setAulaForm({ ...aulaForm, nombre: e.target.value })}
              placeholder="Ej: Laboratorio de Software 303 - Pabellón FAIN"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tipo</label>
              <select
                value={aulaForm.tipo}
                onChange={(e) =>
                  setAulaForm({
                    ...aulaForm,
                    tipo: e.target.value as 'TEORIA' | 'LABORATORIO' | 'VIRTUAL',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                <option value="TEORIA">TEORIA</option>
                <option value="LABORATORIO">LABORATORIO</option>
                <option value="VIRTUAL">VIRTUAL</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Aforo Máximo *</label>
              <input
                type="number"
                min={5}
                max={300}
                required
                value={aulaForm.aforoMaximo}
                onChange={(e) => setAulaForm({ ...aulaForm, aforoMaximo: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estado</label>
              <select
                value={aulaForm.estado}
                onChange={(e) =>
                  setAulaForm({
                    ...aulaForm,
                    estado: e.target.value as 'DISPONIBLE' | 'MANTENIMIENTO' | 'CLAUSURADO',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                <option value="DISPONIBLE">DISPONIBLE</option>
                <option value="MANTENIMIENTO">MANTENIMIENTO</option>
                <option value="CLAUSURADO">CLAUSURADO</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Equipamiento</label>
            <input
              type="text"
              value={aulaForm.equipamiento}
              onChange={(e) => setAulaForm({ ...aulaForm, equipamiento: e.target.value })}
              placeholder="Ej: 30 PCs i7, Proyector 4K, Pizarra interactiva"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAulaModalOpen(false)}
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
              Guardar Ambiente
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Crear / Editar Sección */}
      <Modal
        open={secModalOpen}
        onClose={() => setSecModalOpen(false)}
        title={secForm.idSeccion ? 'Editar Sección Académica' : 'Crear Nueva Sección Académica'}
        subtitle="Valida aforo máximo del aula y asignación docente"
        accent="navy"
      >
        <form onSubmit={handleSaveSeccion} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Plan de Estudios *</label>
            <select
              disabled={secForm.idSeccion > 0 || loadingMalla}
              value={secModalPlanId}
              onChange={(e) => void loadMallaForPlan(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold disabled:bg-slate-100"
            >
              {planes.map((p) => (
                <option key={p.id_plan} value={p.id_plan}>
                  {p.codigo_plan} — {p.escuela}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Asignatura * {loadingMalla && <span className="text-blue-600">(Cargando...)</span>}
            </label>
            <select
              disabled={secForm.idSeccion > 0 || loadingMalla}
              value={secForm.idCurso}
              onChange={(e) => setSecForm({ ...secForm, idCurso: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold disabled:bg-slate-100"
            >
              {cursosMalla.map((c) => (
                <option key={c.id_curso} value={c.id_curso}>
                  Ciclo {c.ciclo_romano} • {c.codigo_curso} - {c.curso}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Aula Física *</label>
              <select
                value={secForm.idAula}
                onChange={(e) => setSecForm({ ...secForm, idAula: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                {aulas
                  .filter((a) => a.estado === 'DISPONIBLE' || a.id_aula === secForm.idAula)
                  .map((a) => (
                    <option key={a.id_aula} value={a.id_aula}>
                      {a.codigo_aula} (Aforo {a.aforo_maximo}) - {a.nombre}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Docente Titular *</label>
              <select
                value={secForm.idDocente}
                onChange={(e) => setSecForm({ ...secForm, idDocente: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                {docentes.map((d) => (
                  <option key={d.id_docente} value={d.id_docente}>
                    {d.nombre_completo} ({d.codigo_usuario})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sección *</label>
              <input
                type="text"
                maxLength={5}
                required
                value={secForm.codigoSeccion}
                onChange={(e) =>
                  setSecForm({ ...secForm, codigoSeccion: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Turno</label>
              <select
                value={secForm.turno}
                onChange={(e) =>
                  setSecForm({
                    ...secForm,
                    turno: e.target.value as 'MANANA' | 'TARDE' | 'NOCHE',
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              >
                <option value="MANANA">MANANA</option>
                <option value="TARDE">TARDE</option>
                <option value="NOCHE">NOCHE</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vacantes Total *</label>
              <input
                type="number"
                min={1}
                max={200}
                required
                value={secForm.vacantesTotal}
                onChange={(e) =>
                  setSecForm({ ...secForm, vacantesTotal: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vacantes Extra</label>
              <input
                type="number"
                min={0}
                max={50}
                value={secForm.vacantesExtra}
                onChange={(e) =>
                  setSecForm({ ...secForm, vacantesExtra: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSecModalOpen(false)}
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
              Guardar Sección
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Agregar / Editar / Eliminar Bloque Horario */}
      <Modal
        open={bloqueModalOpen}
        onClose={() => setBloqueModalOpen(false)}
        title={
          bloqueForm.editingIdHorario > 0
            ? 'Editar / Eliminar Bloque Horario'
            : 'Programar Nuevo Bloque Horario (CU-33)'
        }
        subtitle="Verificación en vivo contra fn_detectar_cruce_aula_docente"
        accent="blue"
      >
        <form onSubmit={handleAddBloque} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sección *</label>
            <select
              value={bloqueForm.idSeccion}
              onChange={(e) => {
                setBloqueForm({ ...bloqueForm, idSeccion: Number(e.target.value) });
                setCruceCheck(null);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
            >
              {secciones.map((s) => (
                <option key={s.id_seccion} value={s.id_seccion}>
                  {s.codigo_curso} ({s.codigo_seccion}) - {s.curso} | {s.codigo_aula} |{' '}
                  {s.docente}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Día *</label>
              <select
                value={bloqueForm.diaSemana}
                onChange={(e) => {
                  setBloqueForm({
                    ...bloqueForm,
                    diaSemana: e.target.value as BloqueHorarioRow['dia_semana'],
                  });
                  setCruceCheck(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Hora Inicio *</label>
              <input
                type="time"
                required
                value={bloqueForm.horaInicio}
                onChange={(e) => {
                  setBloqueForm({ ...bloqueForm, horaInicio: e.target.value });
                  setCruceCheck(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Hora Fin *</label>
              <input
                type="time"
                required
                value={bloqueForm.horaFin}
                onChange={(e) => {
                  setBloqueForm({ ...bloqueForm, horaFin: e.target.value });
                  setCruceCheck(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Verificación en vivo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={handleCheckCruce}
              disabled={checkingCruce}
              className="px-3 py-1.5 bg-white hover:bg-blue-50 border border-blue-300 text-blue-700 font-bold rounded-lg flex items-center gap-1.5 shrink-0"
            >
              {checkingCruce ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              Verificar Cruce Aula/Docente
            </button>

            {cruceCheck && (
              <span
                className={`text-xs font-bold flex items-center gap-1 ${
                  cruceCheck.tieneCruce ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {cruceCheck.tieneCruce ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                {cruceCheck.mensaje}
              </span>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            <div>
              {bloqueForm.editingIdHorario > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteBloque(bloqueForm.editingIdHorario)}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar Bloque
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBloqueModalOpen(false)}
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
                Guardar Bloque
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default HorariosAulasView;
