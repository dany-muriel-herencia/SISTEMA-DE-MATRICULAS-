import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GitPullRequest,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  ArrowRightLeft,
  BookOpen,
  History,
  Unlock,
  Calendar,
  Clock,
  Loader2,
  AlertCircle,
  UserCheck,
  Sparkles,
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
  OfertaCursoRow,
  OfertaEstudianteResponse,
  RectificacionPendienteRow,
} from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';

type TabRect = 'bandeja' | 'workstation';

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

const MOV_BADGE: Record<string, BadgeColor> = {
  AGREGAR: 'emerald',
  RETIRAR: 'rose',
  CAMBIO_SECCION: 'blue',
};

function hhmm(timeStr: string): string {
  return (timeStr || '').slice(0, 5);
}

export const RectificacionesView: React.FC = () => {
  const { selectedPeriodoId, periodos } = usePeriodStore();
  const { showToast } = useToastStore();

  const [activeTab, setActiveTab] = useState<TabRect>('bandeja');
  const [loading, setLoading] = useState(false);

  // Cola 3 y catálogos base
  const [pendientes, setPendientes] = useState<RectificacionPendienteRow[]>([]);
  const [estudiantes, setEstudiantes] = useState<EstudianteRow[]>([]);
  const [bloquesPeriodo, setBloquesPeriodo] = useState<BloqueHorarioRow[]>([]);

  // Workstation del estudiante seleccionado
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<EstudianteRow | null>(null);
  const [loadingWorkstation, setLoadingWorkstation] = useState(false);
  const [ofertaData, setOfertaData] = useState<OfertaEstudianteResponse | null>(null);
  const [matriculaData, setMatriculaData] = useState<MatriculaConsultaResponse | null>(null);
  const [ofertaFilter, setOfertaFilter] = useState('');

  // Opción para aprobar en el acto tras solicitar
  const [autoAprobar, setAutoAprobar] = useState(true);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Modal Dictamen Cola 3 (Aprobar / Rechazar)
  const [dictamenModal, setDictamenModal] = useState<{
    open: boolean;
    mode: 'aprobar' | 'rechazar';
    item: RectificacionPendienteRow | null;
    observaciones: string;
  }>({ open: false, mode: 'aprobar', item: null, observaciones: '' });

  // Modal Cambio de Sección
  const [cambioModal, setCambioModal] = useState<{
    open: boolean;
    idSeccionOrigen: number;
    cursoNombre: string;
    codigoCurso: string;
    idSeccionDestino: number;
  }>({ open: false, idSeccionOrigen: 0, cursoNombre: '', codigoCurso: '', idSeccionDestino: 0 });

  // Modal Sobrevacante (Ampliar cupo)
  const [liberarModal, setLiberarModal] = useState<{
    open: boolean;
    oferta: OfertaCursoRow | null;
    extra: string;
  }>({ open: false, oferta: null, extra: '2' });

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
      const [pendRes, estRes, blqRes] = await Promise.all([
        api.get<ApiResponse<RectificacionPendienteRow[]>>('/rectification/pendientes', {
          params: selectedPeriodoId ? { idPeriodo: selectedPeriodoId } : {},
        }),
        api.get<ApiResponse<EstudianteRow[]>>('/students'),
        selectedPeriodoId
          ? api.get<ApiResponse<BloqueHorarioRow[]>>(`/schedules/bloques/${selectedPeriodoId}`)
          : Promise.resolve({ data: { data: [] as BloqueHorarioRow[] } }),
      ]);
      setPendientes(pendRes.data.data ?? []);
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
    async (est: EstudianteRow) => {
      if (!selectedPeriodoId) {
        showToast('Seleccione un periodo académico.', 'warning');
        return;
      }
      setSelectedStudent(est);
      setActiveTab('workstation');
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

  const openWorkstationById = async (idEstudiante: number) => {
    const found = estudiantes.find((e) => e.id_estudiante === idEstudiante);
    if (found) {
      await loadStudentWorkstation(found);
    } else {
      showToast('Estudiante no encontrado en el padrón cargado.', 'warning');
    }
  };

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

  const handleDictamenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictamenModal.item) return;
    if (dictamenModal.mode === 'rechazar' && !dictamenModal.observaciones.trim()) {
      showToast('Debe indicar el motivo del rechazo en observaciones.', 'warning');
      return;
    }
    setSubmittingAction(true);
    try {
      const url =
        dictamenModal.mode === 'aprobar' ? '/rectification/aprobar' : '/rectification/rechazar';
      const { data } = await api.post<ApiResponse<unknown>>(url, {
        idRectificacion: dictamenModal.item.id_rectificacion,
        observaciones:
          dictamenModal.observaciones.trim() ||
          (dictamenModal.mode === 'aprobar' ? 'Aprobado en Dirección de Escuela' : ''),
      });
      showToast(
        data.message ||
          (dictamenModal.mode === 'aprobar'
            ? 'Rectificación aprobada y aplicada a matrícula.'
            : 'Rectificación rechazada.'),
        'success'
      );
      setDictamenModal({ open: false, mode: 'aprobar', item: null, observaciones: '' });
      await loadBase();
      if (selectedStudent) await loadStudentWorkstation(selectedStudent);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo procesar la rectificación.'), 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const executeSolicitarMovimiento = async (payload: {
    tipoMovimiento: 'AGREGAR' | 'RETIRAR' | 'CAMBIO_SECCION';
    idSeccionOrigen?: number | null;
    idSeccionDestino?: number | null;
  }) => {
    const idMatricula =
      matriculaData?.cabecera?.id_matricula ?? ofertaData?.estudiante?.id_matricula ?? null;
    if (!idMatricula) {
      showToast('El estudiante no posee una matrícula activa en este periodo.', 'warning');
      return;
    }

    setSubmittingAction(true);
    try {
      const { data } = await api.post<ApiResponse<{ id_rectificacion?: number; idRectificacion?: number }>>(
        '/rectification/solicitar',
        {
          idMatricula,
          tipoMovimiento: payload.tipoMovimiento,
          idSeccionOrigen: payload.idSeccionOrigen ?? null,
          idSeccionDestino: payload.idSeccionDestino ?? null,
        }
      );

      const idRect = data.data?.id_rectificacion ?? data.data?.idRectificacion ?? null;
      if (autoAprobar && idRect) {
        await api.post('/rectification/aprobar', {
          idRectificacion: idRect,
          observaciones: 'Aprobación directa desde Estación de Rectificación',
        });
        showToast('Movimiento registrado y aprobado automáticamente.', 'success');
      } else {
        showToast(data.message || 'Solicitud ingresada a Cola 3 de Rectificaciones.', 'success');
      }

      await loadBase();
      if (selectedStudent) await loadStudentWorkstation(selectedStudent);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo procesar el movimiento de rectificación.'), 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmCambioSeccion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cambioModal.idSeccionDestino) {
      showToast('Seleccione la sección de destino.', 'warning');
      return;
    }
    await executeSolicitarMovimiento({
      tipoMovimiento: 'CAMBIO_SECCION',
      idSeccionOrigen: cambioModal.idSeccionOrigen,
      idSeccionDestino: cambioModal.idSeccionDestino,
    });
    setCambioModal({ open: false, idSeccionOrigen: 0, cursoNombre: '', codigoCurso: '', idSeccionDestino: 0 });
  };

  const handleAmpliarVacantes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liberarModal.oferta) return;
    const extraNum = Number(liberarModal.extra);
    if (isNaN(extraNum) || extraNum <= 0) {
      showToast('Ingrese un número válido de vacantes adicionales.', 'warning');
      return;
    }
    setSubmittingAction(true);
    try {
      const { data } = await api.post<ApiResponse<unknown>>('/schedules/secciones/guardar', {
        modo: 'AMPLIAR_VACANTES',
        idSeccion: liberarModal.oferta.id_seccion,
        vacantesExtra: extraNum,
      });
      showToast(data.message || 'Sobrevacante habilitada exitosamente.', 'success');
      setLiberarModal({ open: false, oferta: null, extra: '2' });
      if (selectedStudent) await loadStudentWorkstation(selectedStudent);
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo ampliar el cupo de la sección.'), 'error');
    } finally {
      setSubmittingAction(false);
    }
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

  const ofertaFiltered = useMemo(() => {
    const list = ofertaData?.oferta ?? [];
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

  const studentScheduleBlocks = useMemo(
    () => bloquesPeriodo.filter((b) => enrolledSectionIds.has(b.id_seccion)),
    [bloquesPeriodo, enrolledSectionIds]
  );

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
            Módulo 8 · Rectificaciones de Matrícula (Cola 3 FIFO)
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Gestión de Rectificaciones y Horario Académico
          </h1>
          <p className="text-sm text-slate-500">
            Atención secuencial de solicitudes (Agregar, Retirar, Cambio de Sección) y estación integral del estudiante.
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
          Sincronizar Cola 3
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Solicitudes en Cola 3"
          value={pendientes.length}
          subtext={`Periodo ${periodoObj?.codigo_periodo ?? 'Activo'}`}
          icon={<GitPullRequest className="w-5 h-5" />}
          accent="amber"
        />
        <KpiCard
          label="Estudiante en Estación"
          value={selectedStudent ? selectedStudent.codigo_universitario : 'Sin seleccionar'}
          subtext={selectedStudent ? selectedStudent.estudiante : 'Seleccione desde Cola 3 o buscador'}
          icon={<UserCheck className="w-5 h-5" />}
          accent="navy"
        />
        <KpiCard
          label="Créditos Matriculados"
          value={`${matriculaData?.cabecera?.total_creditos ?? 0} / ${ofertaData?.estudiante?.creditos_permitidos ?? 22}`}
          subtext={matriculaData?.cabecera?.nro_constancia ?? 'Sin ficha activa'}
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
      </div>

      {/* Contenedor Principal con Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('bandeja')}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition ${
                activeTab === 'bandeja'
                  ? 'border-unjbg-navy text-unjbg-navy bg-white rounded-t-xl'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <GitPullRequest className="w-4 h-4" />
              Bandeja Cola 3 ({pendientes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('workstation')}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition ${
                activeTab === 'workstation'
                  ? 'border-unjbg-navy text-unjbg-navy bg-white rounded-t-xl'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Estación de Rectificación
            </button>
          </div>

          {activeTab === 'workstation' && (
            <label className="inline-flex items-center gap-2 pb-2 text-xs font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAprobar}
                onChange={(e) => setAutoAprobar(e.target.checked)}
                className="rounded border-slate-300 text-unjbg-navy focus:ring-unjbg-navy"
              />
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Aprobar movimiento inmediatamente al registrar
            </label>
          )}
        </div>

        {/* TAB 1: BANDEJA COLA 3 */}
        {activeTab === 'bandeja' && (
          <div className="p-5">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Turno Cola 3</th>
                    <th className="px-4 py-3">Acta</th>
                    <th className="px-4 py-3">Estudiante</th>
                    <th className="px-4 py-3">Tipo Movimiento</th>
                    <th className="px-4 py-3">Sección Origen / Destino</th>
                    <th className="px-4 py-3">Fecha Solicitud</th>
                    <th className="px-4 py-3 text-right">Dictamen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading && pendientes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                        Consultando Cola 3 de rectificaciones...
                      </td>
                    </tr>
                  ) : pendientes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        No hay solicitudes pendientes en Cola 3 para el periodo {periodoObj?.codigo_periodo ?? 'seleccionado'}.
                        Usa la pestaña <strong>Estación de Rectificación</strong> para ejecutar cambios directos.
                      </td>
                    </tr>
                  ) : (
                    pendientes.map((item) => (
                      <tr key={item.id_rectificacion} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-unjbg-navy/10 text-unjbg-navy font-extrabold text-xs">
                            #{item.orden_cola}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">{item.nro_acta}</td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{item.estudiante}</div>
                          <div className="text-xs font-mono text-slate-500">{item.codigo_universitario}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge color={MOV_BADGE[item.tipo_movimiento] ?? 'slate'} dot>
                            {item.tipo_movimiento}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-600">
                          {item.seccion_origen ? `Orig #${item.seccion_origen}` : '—'}
                          {' → '}
                          {item.seccion_destino ? `Dest #${item.seccion_destino}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-500">{item.fecha_inicio}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openWorkstationById(item.id_estudiante)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-unjbg-navy hover:bg-slate-50"
                            >
                              Inspeccionar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDictamenModal({
                                  open: true,
                                  mode: 'aprobar',
                                  item,
                                  observaciones: 'Procedente según verificación académica.',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aprobar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDictamenModal({
                                  open: true,
                                  mode: 'rechazar',
                                  item,
                                  observaciones: '',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Rechazar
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

        {/* TAB 2: ESTACIÓN DE RECTIFICACIÓN */}
        {activeTab === 'workstation' && (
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
                            {matriculaData.cabecera.total_creditos} / {ofertaData?.estudiante?.creditos_permitidos ?? 22}
                          </span>
                        </div>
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
                          const alreadyEnrolled = Number(o.ya_inscrito) === 1 || enrolledSectionIds.has(o.id_seccion);
                          const hasVacantes = Number(o.vacantes_libres) > 0;
                          const cumplePrereq = Number(o.cumple_prerrequisitos) === 1;
                          return (
                            <div key={o.id_seccion} className="p-3.5 hover:bg-slate-50/80 transition space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                      {o.codigo_curso}
                                    </span>
                                    <Badge color="blue">Sec. {o.codigo_seccion}</Badge>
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
                                  {!hasVacantes && (
                                    <button
                                      type="button"
                                      onClick={() => setLiberarModal({ open: true, oferta: o, extra: '2' })}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold hover:bg-amber-100"
                                    >
                                      <Unlock className="w-3 h-3" />
                                      Sobrevacante
                                    </button>
                                  )}

                                  {alreadyEnrolled ? (
                                    <Badge color="purple">Ya inscrito</Badge>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={
                                        submittingAction ||
                                        !hasVacantes ||
                                        !matriculaData?.cabecera
                                      }
                                      onClick={() =>
                                        executeSolicitarMovimiento({
                                          tipoMovimiento: 'AGREGAR',
                                          idSeccionDestino: o.id_seccion,
                                        })
                                      }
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
                      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-unjbg-navy" />
                          Horario Semanal Actual ({studentScheduleBlocks.length} bloques)
                        </h3>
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
                                  dayBlocks.map((b) => (
                                    <div
                                      key={b.id_horario}
                                      className="p-2 rounded-lg bg-white border-l-4 border-l-unjbg-navy border border-slate-200 shadow-xs"
                                    >
                                      <div className="text-[10px] font-mono font-bold text-unjbg-navy">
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
                                return (
                                  <tr key={c.id_detalle} className={retired ? 'opacity-50 bg-slate-50' : 'hover:bg-slate-50'}>
                                    <td className="px-4 py-2.5">
                                      <div className="font-bold text-slate-900">{c.nombre_curso}</div>
                                      <div className="font-mono text-[11px] text-slate-500">{c.codigo_curso}</div>
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="font-bold text-slate-800">Sec. {c.codigo_seccion}</span>
                                      <div className="text-[11px] text-slate-500">
                                        {c.turno} · {c.codigo_aula}
                                      </div>
                                    </td>
                                    <td className="px-4 py-2.5 text-center font-bold">{c.creditos}</td>
                                    <td className="px-4 py-2.5">
                                      <Badge color={retired ? 'rose' : 'emerald'}>{c.estado_curso}</Badge>
                                    </td>
                                    <td className="px-4 py-2.5">
                                      {!retired && (
                                        <div className="flex items-center justify-end gap-1.5">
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
                                            onClick={() =>
                                              executeSolicitarMovimiento({
                                                tipoMovimiento: 'RETIRAR',
                                                idSeccionOrigen: c.id_seccion,
                                              })
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                                            title="Retirar curso"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                            Retirar
                                          </button>
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* MODAL DICTAMEN COLA 3 */}
      <Modal
        open={dictamenModal.open}
        onClose={() => setDictamenModal({ open: false, mode: 'aprobar', item: null, observaciones: '' })}
        title={dictamenModal.mode === 'aprobar' ? 'Aprobar Rectificación' : 'Rechazar Rectificación'}
        subtitle={dictamenModal.item ? `Acta ${dictamenModal.item.nro_acta} · ${dictamenModal.item.estudiante}` : undefined}
        icon={
          dictamenModal.mode === 'aprobar' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600" />
          )
        }
        accent={dictamenModal.mode === 'aprobar' ? 'navy' : 'gold'}
        size="md"
      >
        <form onSubmit={handleDictamenSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Observaciones / Sustento de Resolución {dictamenModal.mode === 'rechazar' ? '*' : ''}
            </label>
            <textarea
              rows={3}
              required={dictamenModal.mode === 'rechazar'}
              value={dictamenModal.observaciones}
              onChange={(e) => setDictamenModal((p) => ({ ...p, observaciones: e.target.value }))}
              placeholder="Ingrese el sustento académico de la resolución..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-unjbg-navy"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDictamenModal({ open: false, mode: 'aprobar', item: null, observaciones: '' })}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingAction}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-white text-sm font-bold disabled:opacity-60 ${
                dictamenModal.mode === 'aprobar'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {submittingAction && <Loader2 className="w-4 h-4 animate-spin" />}
              {dictamenModal.mode === 'aprobar' ? 'Aprobar y Aplicar' : 'Confirmar Rechazo'}
            </button>
          </div>
        </form>
      </Modal>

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
              Ejecutar Cambio
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL AMPLIAR CUPOS (SOBREVACANTE) */}
      <Modal
        open={liberarModal.open}
        onClose={() => setLiberarModal({ open: false, oferta: null, extra: '2' })}
        title="Habilitar Sobrevacante"
        subtitle={
          liberarModal.oferta
            ? `${liberarModal.oferta.codigo_curso} Sec. ${liberarModal.oferta.codigo_seccion} — ${liberarModal.oferta.curso}`
            : undefined
        }
        icon={<Unlock className="w-5 h-5" />}
        accent="gold"
        size="sm"
      >
        <form onSubmit={handleAmpliarVacantes} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Vacantes Extraordinarias a Sumar</label>
            <input
              type="number"
              min={1}
              max={30}
              required
              value={liberarModal.extra}
              onChange={(e) => setLiberarModal((p) => ({ ...p, extra: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLiberarModal({ open: false, oferta: null, extra: '2' })}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingAction}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700"
            >
              {submittingAction && <Loader2 className="w-4 h-4 animate-spin" />}
              Ampliar Cupo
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
