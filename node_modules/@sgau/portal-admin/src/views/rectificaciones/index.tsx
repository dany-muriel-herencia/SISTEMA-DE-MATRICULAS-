import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GitPullRequest,
  Search,
  RefreshCw,
  Plus,
  Trash2,
  ArrowRightLeft,
  BookOpen,
  History,
  Calendar,
  Clock,
  Loader2,
  AlertCircle,
  UserCheck,
  CheckCircle2,
  Undo2,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type {
  BloqueHorarioRow,
  EstudianteRow,
  KardexResponse,
  MallaCursoRow,
  MatriculaConsultaResponse,
  MatriculaCursoDetalle,
  OfertaCursoRow,
  OfertaEstudianteResponse,
} from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';

interface PendingRectMove {
  uid: string;
  tipoMovimiento: 'AGREGAR' | 'RETIRO' | 'CAMBIO_SECCION';
  idSeccionOrigen?: number;
  idSeccionDestino?: number;
  codigoCurso: string;
  cursoNombre: string;
  creditos: number;
  seccionOrigen?: string;
  seccionDestino?: string;
  turnoDestino?: string;
  aulaDestino?: string;
}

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

export const RectificacionesView: React.FC = () => {
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const { showToast } = useToastStore();

  const [loading, setLoading] = useState(false);

  // Catálogos base del periodo
  const [estudiantes, setEstudiantes] = useState<EstudianteRow[]>([]);
  const [bloquesPeriodo, setBloquesPeriodo] = useState<BloqueHorarioRow[]>([]);

  // Workstation del estudiante seleccionado
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<EstudianteRow | null>(null);
  const [loadingWorkstation, setLoadingWorkstation] = useState(false);
  const [ofertaData, setOfertaData] = useState<OfertaEstudianteResponse | null>(null);
  const [matriculaData, setMatriculaData] = useState<MatriculaConsultaResponse | null>(null);
  const [ofertaFilter, setOfertaFilter] = useState('');
  const [pendingMoves, setPendingMoves] = useState<PendingRectMove[]>([]);
  const [rectObservaciones, setRectObservaciones] = useState('');

  const [submittingAction, setSubmittingAction] = useState(false);

  // Modal Cambio de Sección
  const [cambioModal, setCambioModal] = useState<{
    open: boolean;
    idSeccionOrigen: number;
    cursoNombre: string;
    codigoCurso: string;
    idSeccionDestino: number;
  }>({ open: false, idSeccionOrigen: 0, cursoNombre: '', codigoCurso: '', idSeccionDestino: 0 });

  // Modales académicos de consulta (Malla / Kárdex)
  const [mallaModalOpen, setMallaModalOpen] = useState(false);
  const [mallaRows, setMallaRows] = useState<MallaCursoRow[]>([]);
  const [loadingMalla, setLoadingMalla] = useState(false);

  const [kardexModalOpen, setKardexModalOpen] = useState(false);
  const [kardexData, setKardexData] = useState<KardexResponse | null>(null);
  const [loadingKardex, setLoadingKardex] = useState(false);

  const periodoObj = useMemo(
    () => periodos.find((p) => p.id_periodo === selectedPeriodoId) ?? null,
    [periodos, selectedPeriodoId]
  );

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [estRes, blqRes] = await Promise.all([
        api.get<ApiResponse<EstudianteRow[]>>('/students'),
        selectedPeriodoId
          ? api.get<ApiResponse<BloqueHorarioRow[]>>(`/schedules/bloques/${selectedPeriodoId}`)
          : Promise.resolve({ data: { data: [] as BloqueHorarioRow[] } }),
      ]);
      setEstudiantes(estRes.data.data ?? []);
      setBloquesPeriodo(blqRes.data.data ?? []);
    } catch (err) {
      showToast(extractApiError(err, 'Error al cargar datos de rectificaciones.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodoId, showToast]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadStudentWorkstation = useCallback(
    async (est: EstudianteRow, resetDraft = true) => {
      if (!selectedPeriodoId) {
        showToast('Seleccione un periodo académico.', 'warning');
        return;
      }
      setSelectedStudent(est);
      if (resetDraft) {
        setPendingMoves([]);
        setRectObservaciones('');
      }
      setLoadingWorkstation(true);
      try {
        const [ofRes, matRes] = await Promise.all([
          api.get<ApiResponse<OfertaEstudianteResponse>>(
            `/enrollment/oferta/${est.id_estudiante}/${selectedPeriodoId}`
          ),
          api.get<ApiResponse<MatriculaConsultaResponse>>(
            `/enrollment/consultar/${est.id_estudiante}/${selectedPeriodoId}`
          ),
        ]);
        setOfertaData(ofRes.data.data ?? null);
        setMatriculaData(matRes.data.data ?? null);
      } catch (err) {
        showToast(extractApiError(err, 'No se pudo cargar la estación del estudiante.'), 'error');
      } finally {
        setLoadingWorkstation(false);
      }
    },
    [selectedPeriodoId, showToast]
  );

  const handleOpenMalla = async () => {
    if (!selectedStudent) return;
    setMallaModalOpen(true);
    setLoadingMalla(true);
    try {
      const { data } = await api.get<ApiResponse<MallaCursoRow[]>>(
        `/academic/planes/${selectedStudent.id_plan}/malla`
      );
      setMallaRows(data.data ?? []);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar la malla curricular.'), 'error');
    } finally {
      setLoadingMalla(false);
    }
  };

  const handleOpenKardex = async () => {
    if (!selectedStudent) return;
    setKardexModalOpen(true);
    setLoadingKardex(true);
    try {
      const { data } = await api.get<ApiResponse<KardexResponse>>(
        `/students/${selectedStudent.id_estudiante}/kardex`
      );
      setKardexData(data.data ?? null);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar el kárdex del estudiante.'), 'error');
    } finally {
      setLoadingKardex(false);
    }
  };

  const queueAgregar = (o: OfertaCursoRow) => {
    setPendingMoves((prev) => {
      if (prev.some((m) => m.tipoMovimiento === 'AGREGAR' && m.idSeccionDestino === o.id_seccion)) {
        return prev;
      }
      const withoutSameCourseAdd = prev.filter(
        (m) => !(m.tipoMovimiento === 'AGREGAR' && m.codigoCurso === o.codigo_curso)
      );
      return [
        ...withoutSameCourseAdd,
        {
          uid: `ADD-${o.id_seccion}-${Date.now()}`,
          tipoMovimiento: 'AGREGAR',
          idSeccionDestino: o.id_seccion,
          codigoCurso: o.codigo_curso,
          cursoNombre: o.curso,
          creditos: Number(o.creditos),
          seccionDestino: o.codigo_seccion,
          turnoDestino: o.turno,
          aulaDestino: o.codigo_aula,
        },
      ];
    });
  };

  const queueRetiro = (c: MatriculaCursoDetalle) => {
    setPendingMoves((prev) => {
      if (prev.some((m) => m.tipoMovimiento === 'RETIRO' && m.idSeccionOrigen === c.id_seccion)) {
        return prev;
      }
      const cleaned = prev.filter((m) => m.idSeccionOrigen !== c.id_seccion);
      return [
        ...cleaned,
        {
          uid: `RET-${c.id_seccion}-${Date.now()}`,
          tipoMovimiento: 'RETIRO',
          idSeccionOrigen: c.id_seccion,
          codigoCurso: c.codigo_curso,
          cursoNombre: c.nombre_curso,
          creditos: Number(c.creditos),
          seccionOrigen: c.codigo_seccion,
        },
      ];
    });
  };

  const removePendingMove = (uid: string) => {
    setPendingMoves((prev) => prev.filter((m) => m.uid !== uid));
  };

  const clearPendingMoves = () => {
    setPendingMoves([]);
    setRectObservaciones('');
  };

  const handleConfirmCambioSeccion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cambioModal.idSeccionDestino) {
      showToast('Seleccione la sección de destino.', 'warning');
      return;
    }
    const dest = ofertaData?.oferta.find((o) => o.id_seccion === cambioModal.idSeccionDestino);
    const orig = matriculaData?.cursos.find((c) => c.id_seccion === cambioModal.idSeccionOrigen);
    if (!dest) {
      showToast('No se encontró la sección de destino seleccionada.', 'error');
      return;
    }

    setPendingMoves((prev) => {
      const cleaned = prev.filter((m) => m.idSeccionOrigen !== cambioModal.idSeccionOrigen);
      return [
        ...cleaned,
        {
          uid: `CAM-${cambioModal.idSeccionOrigen}-${Date.now()}`,
          tipoMovimiento: 'CAMBIO_SECCION',
          idSeccionOrigen: cambioModal.idSeccionOrigen,
          idSeccionDestino: dest.id_seccion,
          codigoCurso: cambioModal.codigoCurso,
          cursoNombre: cambioModal.cursoNombre,
          creditos: Number(orig?.creditos ?? dest.creditos),
          seccionOrigen: orig?.codigo_seccion,
          seccionDestino: dest.codigo_seccion,
          turnoDestino: dest.turno,
          aulaDestino: dest.codigo_aula,
        },
      ];
    });
    setCambioModal({ open: false, idSeccionOrigen: 0, cursoNombre: '', codigoCurso: '', idSeccionDestino: 0 });
  };

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return estudiantes.slice(0, 8);
    return estudiantes
      .filter(
        (e) =>
          e.codigo_universitario.toLowerCase().includes(q) ||
          e.dni.includes(q) ||
          e.estudiante.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [estudiantes, studentQuery]);

  const cicloObjetivo = Number(
    ofertaData?.estudiante?.ciclo_objetivo ??
      ofertaData?.estudiante?.ciclo_actual ??
      selectedStudent?.ciclo_actual ??
      1
  );

  const creditosBaseCiclo = Number(
    ofertaData?.estudiante?.creditos_base_ciclo ??
      ofertaData?.estudiante?.creditos_permitidos ??
      22
  );
  const creditosBonoMerito = Number(ofertaData?.estudiante?.creditos_bono_merito ?? 0);

  const ofertaFiltered = useMemo(() => {
    const list = (ofertaData?.oferta ?? []).filter((o) => Number(o.ya_aprobado ?? 0) !== 1);
    const q = ofertaFilter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.codigo_curso.toLowerCase().includes(q) ||
        o.curso.toLowerCase().includes(q) ||
        o.docente.toLowerCase().includes(q)
    );
  }, [ofertaData, ofertaFilter]);

  const enrolledSectionIds = useMemo(
    () => new Set((matriculaData?.cursos ?? []).filter((c) => c.estado_curso !== 'RETIRADO').map((c) => c.id_seccion)),
    [matriculaData]
  );

  const effectiveEnrolledSectionIds = useMemo(() => {
    const next = new Set(enrolledSectionIds);
    pendingMoves.forEach((m) => {
      if ((m.tipoMovimiento === 'RETIRO' || m.tipoMovimiento === 'CAMBIO_SECCION') && m.idSeccionOrigen) {
        next.delete(m.idSeccionOrigen);
      }
    });
    pendingMoves.forEach((m) => {
      if ((m.tipoMovimiento === 'AGREGAR' || m.tipoMovimiento === 'CAMBIO_SECCION') && m.idSeccionDestino) {
        next.add(m.idSeccionDestino);
      }
    });
    return next;
  }, [enrolledSectionIds, pendingMoves]);

  const effectiveCredits = useMemo(() => {
    let total = Number(matriculaData?.cabecera?.total_creditos ?? 0);
    pendingMoves.forEach((m) => {
      if (m.tipoMovimiento === 'RETIRO') total -= Number(m.creditos);
      if (m.tipoMovimiento === 'AGREGAR') total += Number(m.creditos);
    });
    return Math.max(0, total);
  }, [matriculaData, pendingMoves]);

  const creditosMax = Number(ofertaData?.estudiante?.creditos_permitidos ?? 22);

  const studentScheduleBlocks = useMemo(
    () => bloquesPeriodo.filter((b) => effectiveEnrolledSectionIds.has(b.id_seccion)),
    [bloquesPeriodo, effectiveEnrolledSectionIds]
  );

  const conflictingBlockIds = useMemo(() => {
    const conflicts = new Set<number>();
    for (let i = 0; i < studentScheduleBlocks.length; i += 1) {
      const a = studentScheduleBlocks[i];
      const aIni = toMinutes(a.hora_inicio);
      const aFin = toMinutes(a.hora_fin);
      for (let j = i + 1; j < studentScheduleBlocks.length; j += 1) {
        const b = studentScheduleBlocks[j];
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
  }, [studentScheduleBlocks]);

  const handleConfirmarRectificacion = async () => {
    const idMatricula =
      matriculaData?.cabecera?.id_matricula ?? ofertaData?.estudiante?.id_matricula ?? null;
    if (!idMatricula) {
      showToast('El estudiante no posee una matrícula activa en este periodo.', 'warning');
      return;
    }
    if (pendingMoves.length === 0) {
      showToast('Agrega al menos un movimiento de rectificación antes de confirmar.', 'warning');
      return;
    }
    if (conflictingBlockIds.size > 0) {
      showToast('Resuelva los cruces horarios antes de confirmar la rectificación.', 'error');
      return;
    }
    if (effectiveCredits > creditosMax) {
      showToast(`La rectificación excede el límite de ${creditosMax} créditos.`, 'error');
      return;
    }

    const orderPriority: Record<PendingRectMove['tipoMovimiento'], number> = {
      RETIRO: 0,
      CAMBIO_SECCION: 1,
      AGREGAR: 2,
    };
    const ordered = [...pendingMoves].sort(
      (a, b) => orderPriority[a.tipoMovimiento] - orderPriority[b.tipoMovimiento]
    );

    setSubmittingAction(true);
    const appliedUids = new Set<string>();
    const obsText = rectObservaciones.trim() || 'Rectificación presencial en Dirección de Escuela';

    try {
      for (const move of ordered) {
        const { data } = await api.post<ApiResponse<{ id_rectificacion?: number; idRectificacion?: number }>>(
          '/rectification/solicitar',
          {
            idMatricula,
            tipoMovimiento: move.tipoMovimiento,
            idSeccionOrigen: move.idSeccionOrigen ?? null,
            idSeccionDestino: move.idSeccionDestino ?? null,
          }
        );

        const idRect = data.data?.id_rectificacion ?? data.data?.idRectificacion ?? null;
        if (idRect) {
          await api.post('/rectification/aprobar', {
            idRectificacion: idRect,
            observaciones: obsText,
          });
        }
        appliedUids.add(move.uid);
      }

      setPendingMoves([]);
      setRectObservaciones('');
      showToast(
        `Rectificación confirmada y aplicada correctamente (${ordered.length} cambio(s)).`,
        'success'
      );
      await loadBase();
      if (selectedStudent) await loadStudentWorkstation(selectedStudent, true);
    } catch (err) {
      if (appliedUids.size > 0) {
        setPendingMoves((prev) => prev.filter((m) => !appliedUids.has(m.uid)));
        await loadBase();
        if (selectedStudent) await loadStudentWorkstation(selectedStudent, false);
      }
      showToast(extractApiError(err, 'No se pudo completar toda la rectificación.'), 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const alternativeSectionsForCambio = useMemo(() => {
    if (!cambioModal.open || !ofertaData) return [];
    return ofertaData.oferta.filter(
      (o) =>
        o.codigo_curso === cambioModal.codigoCurso &&
        o.id_seccion !== cambioModal.idSeccionOrigen
    );
  }, [cambioModal, ofertaData]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-unjbg-navy/70">
            <GitPullRequest className="w-4 h-4" />
            Rectificaciones de Matrícula (Atención Presencial)
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Estación de Rectificaciones y Horario Académico
          </h1>
          <p className="text-sm text-slate-500">
            Gestión presencial directa por estudiante para agregar, retirar o cambiar sección manteniendo reglas académicas y límites de créditos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadBase();
            if (selectedStudent) loadStudentWorkstation(selectedStudent);
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Estudiante en Estación"
          value={selectedStudent ? selectedStudent.codigo_universitario : 'Sin seleccionar'}
          subtext={selectedStudent ? selectedStudent.estudiante : 'Busque por código, DNI o apellido'}
          icon={<UserCheck className="w-5 h-5" />}
          accent="navy"
        />
        <KpiCard
          label="Créditos Matriculados"
          value={
            selectedStudent
              ? `${effectiveCredits} / ${creditosMax}`
              : '0 / 22'
          }
          subtext={
            selectedStudent
              ? pendingMoves.length > 0
                ? `${pendingMoves.length} cambio(s) por confirmar`
                : creditosBonoMerito > 0
                  ? `Base ${creditosBaseCiclo} + ${creditosBonoMerito} mérito`
                  : `Tope ciclo ${creditosBaseCiclo}`
              : matriculaData?.cabecera?.nro_constancia ?? 'Sin ficha activa'
          }
          icon={<BookOpen className="w-5 h-5" />}
          accent="blue"
        />
        <KpiCard
          label="Cursos Activos en Ficha"
          value={(matriculaData?.cursos ?? []).filter((c) => c.estado_curso !== 'RETIRADO').length}
          subtext="Bloques reflejados en horario"
          icon={<Calendar className="w-5 h-5" />}
          accent="emerald"
        />
        <KpiCard
          label="Periodo de Atención"
          value={periodoObj?.codigo_periodo ?? 'Activo'}
          subtext={periodoObj?.estado ?? 'ACTIVO'}
          icon={<GitPullRequest className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      {/* Estación de Rectificación Presencial */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="p-5 space-y-5">
            {/* Buscador de estudiante */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Buscar estudiante por código universitario, DNI o apellidos..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-unjbg-navy"
                  />
                </div>
                {selectedStudent && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenMalla}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <BookOpen className="w-4 h-4 text-unjbg-navy" />
                      Ver Malla
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenKardex}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <History className="w-4 h-4 text-unjbg-navy" />
                      Ver Kárdex
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {filteredStudents.map((est) => {
                  const active = selectedStudent?.id_estudiante === est.id_estudiante;
                  return (
                    <button
                      key={est.id_estudiante}
                      type="button"
                      onClick={() => loadStudentWorkstation(est)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        active
                          ? 'bg-unjbg-navy text-white border-unjbg-navy shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-unjbg-navy/50'
                      }`}
                    >
                      <span className="font-mono font-bold mr-1.5">{est.codigo_universitario}</span>
                      {est.estudiante}
                    </button>
                  );
                })}
              </div>
            </div>

            {!selectedStudent ? (
              <div className="p-12 rounded-2xl border border-dashed border-slate-200 text-center text-slate-500">
                <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                Seleccione un estudiante arriba para cargar su oferta académica, cursos matriculados y horario semanal.
              </div>
            ) : loadingWorkstation ? (
              <div className="p-12 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                Cargando ficha académica de {selectedStudent.estudiante}...
              </div>
            ) : (
              <>
                {/* Barra de estado del estudiante */}
                <div className="rounded-2xl border border-unjbg-navy/15 bg-unjbg-navy/[0.03] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-unjbg-navy text-white">
                        {selectedStudent.codigo_universitario}
                      </span>
                      <h2 className="text-base font-extrabold text-slate-900">{selectedStudent.estudiante}</h2>
                      <Badge color={selectedStudent.estado_academico === 'REGULAR' ? 'emerald' : 'amber'}>
                        {selectedStudent.estado_academico}
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {selectedStudent.escuela} · Ciclo {selectedStudent.ciclo_actual} · Plan {selectedStudent.codigo_plan}
                      {ofertaData?.estudiante?.promedio_semestre_anterior !== null &&
                        ofertaData?.estudiante?.promedio_semestre_anterior !== undefined && (
                          <span>
                            {' · Prom. ant.: '}
                            <strong className="font-mono text-slate-700">
                              {Number(ofertaData.estudiante.promedio_semestre_anterior).toFixed(2)}
                            </strong>
                          </span>
                        )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    {matriculaData?.cabecera ? (
                      <>
                        <div className="bg-white px-3 py-2 rounded-xl border border-slate-200">
                          <span className="text-slate-400 block uppercase font-bold text-[10px]">Constancia</span>
                          <span className="font-mono font-bold text-unjbg-navy">
                            {matriculaData.cabecera.nro_constancia} ({matriculaData.cabecera.estado_matricula})
                          </span>
                        </div>
                        <div className="bg-white px-3 py-2 rounded-xl border border-slate-200">
                          <span className="text-slate-400 block uppercase font-bold text-[10px]">Créditos</span>
                          <span className="font-extrabold text-slate-900">
                            {effectiveCredits} / {creditosMax}
                          </span>
                          <span className="ml-1.5 text-[10px] font-semibold text-slate-500">
                            {creditosBonoMerito > 0
                              ? `(Base ${creditosBaseCiclo} + ${creditosBonoMerito} mérito)`
                              : `(Base ciclo ${creditosBaseCiclo})`}
                          </span>
                        </div>
                        {pendingMoves.length > 0 && (
                          <Badge color="amber" dot>
                            {pendingMoves.length} cambio(s) por confirmar
                          </Badge>
                        )}
                      </>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                        <AlertCircle className="w-4 h-4" />
                        Sin matrícula registrada en este periodo. Registre primero en Centro de Matrícula.
                      </div>
                    )}
                  </div>
                </div>

                {/* BENTO GRID 12 COLUMNAS */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  {/* IZQUIERDA: OFERTA DE CURSOS (5 cols) */}
                  <div className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white flex flex-col overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Oferta Académica Disponible ({ofertaFiltered.length})
                        </h3>
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={ofertaFilter}
                          onChange={(e) => setOfertaFilter(e.target.value)}
                          placeholder="Filtrar curso, código o docente..."
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-unjbg-navy"
                        />
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                      {ofertaFiltered.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                          No hay cursos en la oferta para mostrar.
                        </div>
                      ) : (
                        ofertaFiltered.map((o) => {
                          const pendingAddMove = pendingMoves.find(
                            (m) => m.tipoMovimiento === 'AGREGAR' && m.idSeccionDestino === o.id_seccion
                          );
                          const alreadyEnrolled =
                            !pendingAddMove && effectiveEnrolledSectionIds.has(o.id_seccion);
                          const hasVacantes = Number(o.vacantes_libres) > 0;
                          const cumplePrereq = Number(o.cumple_prerrequisitos) === 1;
                          const replacedAddCredits = pendingMoves
                            .filter((m) => m.tipoMovimiento === 'AGREGAR' && m.codigoCurso === o.codigo_curso)
                            .reduce((s, m) => s + Number(m.creditos), 0);
                          const excedeCreditos =
                            !pendingAddMove &&
                            effectiveCredits - replacedAddCredits + Number(o.creditos) > creditosMax;
                          const vecesDesapr = Number(o.veces_desaprobado ?? 0);
                          const isAdelanto = o.ciclo > cicloObjetivo && vecesDesapr === 0;
                          return (
                            <div
                              key={o.id_seccion}
                              className={`p-3.5 transition space-y-2 ${
                                pendingAddMove ? 'bg-emerald-50/70' : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                      {o.codigo_curso}
                                    </span>
                                    <Badge color="blue">Sec. {o.codigo_seccion}</Badge>
                                    {pendingAddMove && <Badge color="emerald">Por agregar</Badge>}
                                    {vecesDesapr > 0 && (
                                      <Badge color="rose">
                                        Jalado · {vecesDesapr === 1 ? '2da vez' : '3ra+ vez'}
                                      </Badge>
                                    )}
                                    {isAdelanto && <Badge color="amber">Adelanto</Badge>}
                                    {excedeCreditos && !alreadyEnrolled && (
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
                                  <div className="text-[11px] font-mono text-unjbg-navy mt-0.5">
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
                                  {pendingAddMove ? (
                                    <button
                                      type="button"
                                      disabled={submittingAction}
                                      onClick={() => removePendingMove(pendingAddMove.uid)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold hover:bg-rose-100"
                                    >
                                      <Undo2 className="w-3 h-3" />
                                      Deshacer
                                    </button>
                                  ) : alreadyEnrolled ? (
                                    <Badge color="purple">Ya inscrito</Badge>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={
                                        submittingAction ||
                                        !hasVacantes ||
                                        !cumplePrereq ||
                                        excedeCreditos ||
                                        !matriculaData?.cabecera
                                      }
                                      title={excedeCreditos ? `Supera el tope de ${creditosMax} créditos` : undefined}
                                      onClick={() => queueAgregar(o)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-unjbg-navy text-white text-[11px] font-bold hover:bg-unjbg-navy/90 disabled:opacity-45"
                                    >
                                      <Plus className="w-3 h-3" />
                                      Agregar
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

                  {/* DERECHA: HORARIO SEMANAL Y TABLA DE CURSOS INSCRITOS (7 cols) */}
                  <div className="xl:col-span-7 space-y-5">
                    {/* Horario semanal real */}
                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-unjbg-navy" />
                          Horario Semanal Actual ({studentScheduleBlocks.length} bloques)
                        </h3>
                        {conflictingBlockIds.size > 0 && (
                          <Badge color="rose" dot>
                            Cruce horario detectado
                          </Badge>
                        )}
                      </div>

                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {DIAS_SEMANA.map((dia) => {
                          const dayBlocks = studentScheduleBlocks
                            .filter((b) => b.dia_semana === dia)
                            .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
                          return (
                            <div key={dia} className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 min-h-[110px]">
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-unjbg-navy border-b border-slate-200 pb-1 mb-2">
                                {DIA_SHORT[dia] ?? dia} ({dayBlocks.length})
                              </div>
                              <div className="space-y-1.5">
                                {dayBlocks.length === 0 ? (
                                  <div className="text-[11px] text-slate-400 italic py-2">Sin clases</div>
                                ) : (
                                  dayBlocks.map((b) => {
                                    const hasConflict = conflictingBlockIds.has(b.id_horario);
                                    return (
                                      <div
                                        key={b.id_horario}
                                        className={`p-2 rounded-lg border-l-4 border shadow-xs ${
                                          hasConflict
                                            ? 'bg-rose-50 border-rose-200 border-l-rose-600'
                                            : 'bg-white border-slate-200 border-l-unjbg-navy'
                                        }`}
                                      >
                                        <div
                                          className={`text-[10px] font-mono font-bold ${
                                            hasConflict ? 'text-rose-700' : 'text-unjbg-navy'
                                          }`}
                                        >
                                          {hhmm(b.hora_inicio)} – {hhmm(b.hora_fin)} · {b.codigo_aula}
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-800 leading-tight mt-0.5">
                                          {b.codigo_curso} ({b.codigo_seccion})
                                        </div>
                                        <div className="text-[10px] text-slate-500 truncate">{b.curso}</div>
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

                    {/* Cursos inscritos con Retirar / Cambio de Sección */}
                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Cursos Actualmente Matriculados ({(matriculaData?.cursos ?? []).length})
                        </h3>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-2.5">Curso</th>
                              <th className="px-4 py-2.5">Sección / Aula</th>
                              <th className="px-4 py-2.5 text-center">Créd.</th>
                              <th className="px-4 py-2.5">Estado</th>
                              <th className="px-4 py-2.5 text-right">Rectificar</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(matriculaData?.cursos ?? []).length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                  El estudiante no tiene cursos en su ficha de matrícula.
                                </td>
                              </tr>
                            ) : (
                              (matriculaData?.cursos ?? []).map((c) => {
                                const retired = c.estado_curso === 'RETIRADO';
                                const pendingMove = pendingMoves.find(
                                  (m) => m.idSeccionOrigen === c.id_seccion
                                );
                                return (
                                  <tr
                                    key={c.id_detalle}
                                    className={
                                      retired
                                        ? 'opacity-50 bg-slate-50'
                                        : pendingMove?.tipoMovimiento === 'RETIRO'
                                          ? 'bg-rose-50/70'
                                          : pendingMove?.tipoMovimiento === 'CAMBIO_SECCION'
                                            ? 'bg-blue-50/70'
                                            : 'hover:bg-slate-50'
                                    }
                                  >
                                    <td className="px-4 py-2.5">
                                      <div className="font-bold text-slate-900">{c.nombre_curso}</div>
                                      <div className="font-mono text-[11px] text-slate-500">{c.codigo_curso}</div>
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="font-bold text-slate-800">Sec. {c.codigo_seccion}</span>
                                      {pendingMove?.tipoMovimiento === 'CAMBIO_SECCION' && (
                                        <span className="ml-1.5 text-[11px] font-bold text-blue-700">
                                          → Sec. {pendingMove.seccionDestino}
                                        </span>
                                      )}
                                      <div className="text-[11px] text-slate-500">
                                        {c.turno} · {c.codigo_aula}
                                      </div>
                                    </td>
                                    <td className="px-4 py-2.5 text-center font-bold">{c.creditos}</td>
                                    <td className="px-4 py-2.5">
                                      {pendingMove?.tipoMovimiento === 'RETIRO' ? (
                                        <Badge color="rose">Por retirar</Badge>
                                      ) : pendingMove?.tipoMovimiento === 'CAMBIO_SECCION' ? (
                                        <Badge color="blue">Cambio de sección</Badge>
                                      ) : (
                                        <Badge color={retired ? 'rose' : 'emerald'}>{c.estado_curso}</Badge>
                                      )}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      {!retired && (
                                        <div className="flex items-center justify-end gap-1.5">
                                          {pendingMove ? (
                                            <button
                                              type="button"
                                              disabled={submittingAction}
                                              onClick={() => removePendingMove(pendingMove.uid)}
                                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold hover:bg-slate-100"
                                            >
                                              <Undo2 className="w-3 h-3" />
                                              Deshacer
                                            </button>
                                          ) : (
                                            <>
                                              <button
                                                type="button"
                                                disabled={submittingAction}
                                                onClick={() =>
                                                  setCambioModal({
                                                    open: true,
                                                    idSeccionOrigen: c.id_seccion,
                                                    cursoNombre: c.nombre_curso,
                                                    codigoCurso: c.codigo_curso,
                                                    idSeccionDestino: 0,
                                                  })
                                                }
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 font-bold hover:bg-blue-100"
                                                title="Cambiar de sección"
                                              >
                                                <ArrowRightLeft className="w-3 h-3" />
                                                Sección
                                              </button>
                                              <button
                                                type="button"
                                                disabled={submittingAction}
                                                onClick={() => queueRetiro(c)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                                                title="Retirar curso"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                                Retirar
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                            {pendingMoves
                              .filter((m) => m.tipoMovimiento === 'AGREGAR')
                              .map((m) => (
                                <tr key={m.uid} className="bg-emerald-50/70">
                                  <td className="px-4 py-2.5">
                                    <div className="font-bold text-slate-900">{m.cursoNombre}</div>
                                    <div className="font-mono text-[11px] text-slate-500">{m.codigoCurso}</div>
                                  </td>
                                  <td className="px-4 py-2.5">
                                    <span className="font-bold text-emerald-800">Sec. {m.seccionDestino}</span>
                                    <div className="text-[11px] text-slate-500">
                                      {m.turnoDestino} · {m.aulaDestino}
                                    </div>
                                  </td>
                                  <td className="px-4 py-2.5 text-center font-bold">{m.creditos}</td>
                                  <td className="px-4 py-2.5">
                                    <Badge color="emerald">Por agregar</Badge>
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    <button
                                      type="button"
                                      disabled={submittingAction}
                                      onClick={() => removePendingMove(m.uid)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-white text-rose-700 font-bold hover:bg-rose-50"
                                    >
                                      <Undo2 className="w-3 h-3" />
                                      Quitar
                                    </button>
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Panel de Confirmación de Rectificación */}
                    {matriculaData?.cabecera && (
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-extrabold text-slate-900">
                              Resumen y Confirmación de Rectificación
                            </h3>
                            <p className="text-xs text-slate-500">
                              {pendingMoves.length === 0
                                ? 'Agregue, retire o cambie secciones arriba y luego confirme la rectificación.'
                                : `${pendingMoves.length} movimiento(s) listo(s) para aplicar · Proyección: ${effectiveCredits} / ${creditosMax} cr.`}
                            </p>
                          </div>
                          {pendingMoves.length > 0 && (
                            <button
                              type="button"
                              disabled={submittingAction}
                              onClick={clearPendingMoves}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                            >
                              Descartar cambios
                            </button>
                          )}
                        </div>

                        {pendingMoves.length > 0 && (
                          <div className="space-y-2">
                            {pendingMoves.map((m) => (
                              <div
                                key={m.uid}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Badge
                                    color={
                                      m.tipoMovimiento === 'AGREGAR'
                                        ? 'emerald'
                                        : m.tipoMovimiento === 'RETIRO'
                                          ? 'rose'
                                          : 'blue'
                                    }
                                  >
                                    {m.tipoMovimiento === 'CAMBIO_SECCION' ? 'CAMBIO SECCIÓN' : m.tipoMovimiento}
                                  </Badge>
                                  <span className="font-mono font-bold text-slate-700">{m.codigoCurso}</span>
                                  <span className="font-semibold text-slate-900">{m.cursoNombre}</span>
                                  {m.tipoMovimiento === 'CAMBIO_SECCION' && (
                                    <span className="text-slate-600">
                                      (Sec. {m.seccionOrigen} → Sec. {m.seccionDestino})
                                    </span>
                                  )}
                                  {m.tipoMovimiento === 'AGREGAR' && (
                                    <span className="text-slate-600">(Sec. {m.seccionDestino})</span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  disabled={submittingAction}
                                  onClick={() => removePendingMove(m.uid)}
                                  className="text-rose-600 hover:text-rose-800 font-bold"
                                >
                                  Quitar
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                          <input
                            type="text"
                            value={rectObservaciones}
                            onChange={(e) => setRectObservaciones(e.target.value)}
                            placeholder="Observaciones / Motivo de rectificación (opcional)"
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-unjbg-navy"
                          />
                          <button
                            type="button"
                            disabled={
                              submittingAction ||
                              pendingMoves.length === 0 ||
                              conflictingBlockIds.size > 0 ||
                              effectiveCredits > creditosMax
                            }
                            onClick={handleConfirmarRectificacion}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A2540] hover:bg-[#133B66] disabled:opacity-50 text-white text-xs font-extrabold shadow-sm shrink-0"
                          >
                            {submittingAction ? (
                              <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                            )}
                            Confirmar Rectificación ({pendingMoves.length})
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
      </div>

      {/* MODAL CAMBIO DE SECCIÓN */}
      <Modal
        open={cambioModal.open}
        onClose={() =>
          setCambioModal({ open: false, idSeccionOrigen: 0, cursoNombre: '', codigoCurso: '', idSeccionDestino: 0 })
        }
        title="Cambio de Sección"
        subtitle={`${cambioModal.codigoCurso} — ${cambioModal.cursoNombre}`}
        icon={<ArrowRightLeft className="w-5 h-5" />}
        accent="blue"
        size="md"
      >
        <form onSubmit={handleConfirmCambioSeccion} className="space-y-4">
          {alternativeSectionsForCambio.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              No existen otras secciones ofertadas para este curso en el periodo seleccionado.
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nueva Sección de Destino</label>
              <select
                required
                value={cambioModal.idSeccionDestino}
                onChange={(e) => setCambioModal((p) => ({ ...p, idSeccionDestino: Number(e.target.value) }))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value={0}>-- Seleccione sección destino --</option>
                {alternativeSectionsForCambio.map((alt) => (
                  <option key={alt.id_seccion} value={alt.id_seccion} disabled={alt.vacantes_libres <= 0}>
                    Sec. {alt.codigo_seccion} ({alt.turno}) · {alt.docente} · {alt.vacantes_libres} vac. libres
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() =>
                setCambioModal({
                  open: false,
                  idSeccionOrigen: 0,
                  cursoNombre: '',
                  codigoCurso: '',
                  idSeccionDestino: 0,
                })
              }
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingAction || alternativeSectionsForCambio.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-unjbg-navy text-white text-sm font-bold disabled:opacity-50"
            >
              {submittingAction && <Loader2 className="w-4 h-4 animate-spin" />}
              Agregar Cambio al Borrador
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL MALLA CURRICULAR */}
      <Modal
        open={mallaModalOpen}
        onClose={() => setMallaModalOpen(false)}
        title="Malla Curricular de Referencia"
        subtitle={selectedStudent ? `Plan ${selectedStudent.codigo_plan} — ${selectedStudent.nombre_plan}` : undefined}
        icon={<BookOpen className="w-5 h-5" />}
        accent="navy"
        size="xl"
      >
        {loadingMalla ? (
          <div className="py-10 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            Cargando malla curricular...
          </div>
        ) : (
          <div className="max-h-[65vh] overflow-y-auto overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Ciclo</th>
                  <th className="px-3 py-2.5">Código</th>
                  <th className="px-3 py-2.5">Asignatura</th>
                  <th className="px-3 py-2.5 text-center">Cr.</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5">Prerrequisitos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mallaRows.map((m) => (
                  <tr key={m.id_malla} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-bold text-unjbg-navy">{m.ciclo_romano}</td>
                    <td className="px-3 py-2 font-mono font-bold">{m.codigo_curso}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800">{m.curso}</td>
                    <td className="px-3 py-2 text-center font-bold">{m.creditos}</td>
                    <td className="px-3 py-2">
                      <Badge color={m.tipo === 'OBLIGATORIO' ? 'blue' : 'purple'}>{m.tipo}</Badge>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-500">
                      {m.prerrequisitos_codigos || 'Ninguno'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* MODAL KÁRDEX */}
      <Modal
        open={kardexModalOpen}
        onClose={() => setKardexModalOpen(false)}
        title="Historial Académico (Kárdex)"
        subtitle={selectedStudent ? `${selectedStudent.codigo_universitario} · ${selectedStudent.estudiante}` : undefined}
        icon={<History className="w-5 h-5" />}
        accent="navy"
        size="xl"
      >
        {loadingKardex ? (
          <div className="py-10 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            Cargando kárdex...
          </div>
        ) : (
          <div className="max-h-[65vh] overflow-y-auto overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Periodo</th>
                  <th className="px-3 py-2.5">Código</th>
                  <th className="px-3 py-2.5">Curso</th>
                  <th className="px-3 py-2.5 text-center">Cr.</th>
                  <th className="px-3 py-2.5 text-center">Nota Final</th>
                  <th className="px-3 py-2.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(kardexData?.historial ?? []).map((h, idx) => (
                  <tr key={`${h.codigo_periodo}-${h.codigo_curso}-${idx}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-bold">{h.codigo_periodo}</td>
                    <td className="px-3 py-2 font-mono">{h.codigo_curso}</td>
                    <td className="px-3 py-2 font-semibold text-slate-800">{h.curso}</td>
                    <td className="px-3 py-2 text-center font-bold">{h.creditos}</td>
                    <td className="px-3 py-2 text-center font-mono font-extrabold">
                      {h.nota_final ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        color={
                          h.estado === 'APROBADO'
                            ? 'emerald'
                            : h.estado === 'DESAPROBADO'
                              ? 'rose'
                              : 'amber'
                        }
                      >
                        {h.estado}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(kardexData?.historial ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      El estudiante aún no registra historial cerrado en el kárdex.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default RectificacionesView;
