import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Landmark,
  HelpCircle,
  BookOpen,
  BadgeCheck,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Headphones,
  ShieldCheck,
  GraduationCap,
  Shield,
  Calendar,
  Pin,
  Loader2,
  KeyRound,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse, PeriodoAcademico } from '../../types/api';
import { EscudoUNJBG } from '../../components/ui/EscudoUNJBG';
import { Modal } from '../../components/ui/Modal';

export const StudentLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, loading } = useAuthStore();
  const showToast = useToastStore((s) => s.showToast);

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [periodoActivo, setPeriodoActivo] = useState<PeriodoAcademico | null>(null);
  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let mounted = true;
    api
      .get<ApiResponse<PeriodoAcademico | null>>('/academic/periodos/activo')
      .then((res) => {
        if (mounted && res.data?.ok && res.data.data) {
          setPeriodoActivo(res.data.data);
        }
      })
      .catch(() => {
        // Fallback elegante si la API está apagada
      });
    return () => {
      mounted = false;
    };
  }, []);

  const performLogin = async (id: string, pass: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const res = await login(id, pass);
    if (!res.ok) {
      const msg = res.error || 'Credenciales incorrectas. Verifique su código y contraseña.';
      setErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }

    setSuccessMsg('Credenciales validadas. Redirigiendo a tu matrícula...');
    showToast('Bienvenido al Portal del Estudiante UNJBG.', 'success');
    window.setTimeout(() => navigate('/', { replace: true }), 450);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identificador, password);
  };

  const handleDemoStudent = async () => {
    const demoCode = '2024-119001';
    const demoPass = 'Est2026*';
    setIdentificador(demoCode);
    setPassword(demoPass);
    await performLogin(demoCode, demoPass);
  };

  const formatShortDate = (raw?: string) => {
    if (!raw) return 'Según cronograma vigente';
    const d = new Date(raw.replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#faf8ff] text-[#131b2e]">
      {/* TopNavBar Institucional */}
      <header className="w-full bg-white border-b border-slate-200 shadow-xs sticky top-0 z-40">
        <div className="w-full flex justify-between items-center px-6 md:px-10 h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1d4ed8] text-white flex items-center justify-center shadow-xs">
              <Landmark className="w-5 h-5" />
            </div>
            <span className="text-base md:text-lg font-bold text-[#131b2e] tracking-tight">
              UNJBG Portal Académico
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Mesa de Ayuda ESIS / DASA',
                  body: 'Si tienes inconvenientes con tu matrícula o acceso, escribe a soporte.intranet@unjbg.edu.pe indicando tu código universitario y DNI.',
                })
              }
              className="hover:text-[#0A2540] transition-colors"
            >
              Mesa de Ayuda
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Guía de Acceso Estudiantil',
                  body: 'Ingresa con tu Código Universitario (ej. 2024-119001) o tu correo institucional @unjbg.edu.pe y tu contraseña asignada.',
                })
              }
              className="hover:text-[#0A2540] transition-colors"
            >
              Guía de Acceso
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Reglamento de Matrícula UNJBG',
                  body: 'La inscripción de asignaturas respeta la malla curricular vigente, prerrequisitos aprobados, límite de créditos por rendimiento y cero cruces horarios.',
                })
              }
              className="hover:text-[#0A2540] transition-colors"
            >
              Reglamento
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Soporte ESIS · OTI',
                  body: 'Atención de Lunes a Viernes de 08:00 a 18:00 hrs en Dirección de Servicios Académicos y OTI (Ciudad Universitaria).',
                })
              }
              className="hover:text-[#0A2540] transition-colors"
            >
              Soporte
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Ayuda Rápida',
                  body: 'Verifica estar habilitado en Tesorería antes de confirmar tu matrícula. Ante bloqueo de cuenta (3 intentos fallidos), solicita desbloqueo en OTI.',
                })
              }
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
              title="Ayuda"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Manual de Usuario - Matrícula Online',
                  body: '1. Inicia sesión con tu código universitario. 2. Revisa tu ficha financiera y créditos permitidos. 3. Selecciona tus secciones sin cruce horario. 4. Confirma e imprime tu Constancia Oficial con QR.',
                })
              }
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0037b0] hover:bg-blue-50 rounded-lg border border-slate-200 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Manual de Usuario
            </button>
          </div>
        </div>
      </header>

      {/* Split Layout 40% Formulario / 60% Identidad Institucional */}
      <main className="flex-1 w-full flex flex-col lg:flex-row">
        {/* Panel Izquierdo: 40% */}
        <section className="w-full lg:w-[40%] bg-white flex flex-col justify-between p-6 sm:p-10 lg:p-12 xl:p-14 border-r border-slate-200">
          <div className="max-w-md w-full mx-auto my-auto py-4">
            <div className="mb-5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#EFF6FF] text-[#1d4ed8] text-xs font-bold tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1d4ed8]" />
                UNJBG - MATRÍCULA ONLINE
              </span>
            </div>

            <div className="mb-7">
              <h1 className="text-2xl md:text-3xl font-extrabold text-[#131b2e] tracking-tight leading-tight">
                Bienvenido al Sistema de Matrícula
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Ingresa tus credenciales académicas para gestionar tu matrícula
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="studentCode"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5"
                >
                  Código de Estudiante o Correo
                </label>
                <div className="relative">
                  <BadgeCheck className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studentCode"
                    type="text"
                    autoComplete="username"
                    required
                    value={identificador}
                    onChange={(e) => setIdentificador(e.target.value)}
                    placeholder="Ej. 2024-119001 o est.jperez@unjbg.edu.pe"
                    className="w-full pl-11 pr-3.5 py-2.5 bg-white text-slate-900 border border-slate-300 rounded-lg text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="studentPass"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wider"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studentPass"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-11 pr-11 py-2.5 bg-white text-slate-900 border border-slate-300 rounded-lg text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Alternar visibilidad de contraseña"
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <div className="text-right pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-xs font-semibold text-[#0037b0] hover:underline transition-colors"
                  >
                    ¿Ha olvidado su contraseña?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group w-full h-11 bg-[#1d4ed8] hover:bg-[#1e40af] active:scale-[0.99] disabled:opacity-70 text-white text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Autenticando...</span>
                  </>
                ) : (
                  <>
                    <span>Ingresar</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>

            {/* Accesos Rápidos de Demostración */}
            <div className="mt-6 pt-5 border-t border-slate-200 text-center space-y-2.5">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Demostración Interactiva (Seed BD):
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDemoStudent}
                  className="px-3 py-2 bg-[#0037b0] hover:bg-[#1e40af] text-white text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <GraduationCap className="w-4 h-4" />
                  Acceso Estudiante (2024-119001)
                </button>
                <a
                  href="http://localhost:5174"
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg border border-slate-300 flex items-center justify-center gap-1.5 transition-all"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0A2540]" />
                  Ir a Portal Admin
                </a>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Mesa de Ayuda ESIS',
                  body: 'Atención estudiantil de Lunes a Viernes de 08:00 a 18:00 hrs. Correo: soporte.intranet@unjbg.edu.pe',
                })
              }
              className="inline-flex items-center gap-1.5 hover:text-[#0037b0] transition-colors font-medium"
            >
              <Headphones className="w-4 h-4" />
              Mesa de Ayuda ESIS
            </button>
            <span className="text-[11px] font-medium text-slate-400">SGAU v4.0 Matrícula</span>
          </div>
        </section>

        {/* Panel Derecho: 60% Identidad Institucional y Anuncios */}
        <section
          className="w-full lg:w-[60%] text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14 relative overflow-hidden"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 25%, rgba(212, 175, 55, 0.16), transparent 45%), radial-gradient(circle at 85% 75%, rgba(37, 99, 235, 0.25), transparent 50%), linear-gradient(160deg, #0A2540 0%, #0d2f52 55%, #061627 100%)',
          }}
        >
          <div className="flex flex-col items-center text-center max-w-xl mx-auto my-auto z-10 w-full">
            <div className="mb-5 p-3.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 shadow-2xl">
              <EscudoUNJBG className="w-20 h-24" />
            </div>

            <h2 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight">
              Universidad Nacional Jorge Basadre Grohmann
            </h2>
            <div className="mt-2.5 inline-flex items-center gap-2.5">
              <span className="h-px w-6 bg-[#D97706]" />
              <p className="text-xs sm:text-sm text-[#FEF3C7] tracking-wider uppercase font-semibold">
                Portal Oficial de Matrícula Universitaria
              </p>
              <span className="h-px w-6 bg-[#D97706]" />
            </div>

            {/* Cards Glassmorphism con datos reales del Periodo Activo */}
            <div className="w-full mt-8 space-y-4 text-left">
              <div className="p-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 backdrop-blur-md transition-all shadow-lg relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-[#D97706]" />
                <div className="flex items-start gap-3.5 pl-1.5">
                  <Calendar className="w-5 h-5 text-[#FEF3C7] shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="text-sm md:text-base font-bold text-white">
                        Proceso de Matrícula y Rectificación{' '}
                        {periodoActivo?.codigo_periodo || '2026-II'}
                      </h3>
                      <span className="px-2.5 py-0.5 text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] rounded-md">
                        {periodoActivo?.estado === 'ACTIVO' ? 'EN CURSO' : 'VIGENTE'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {periodoActivo
                        ? `Ventana de matrícula regular habilitada hasta el ${formatShortDate(
                            periodoActivo.fin_matricula
                          )} · Rectificaciones hasta el ${formatShortDate(
                            periodoActivo.fin_rectificacion
                          )}.`
                        : 'El cronograma por escuelas profesionales se encuentra activo en el módulo de matrícula universitaria.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 backdrop-blur-md transition-all shadow-lg relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-[#1D4ED8]" />
                <div className="flex items-start gap-3.5 pl-1.5">
                  <Pin className="w-5 h-5 text-[#93c5fd] shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="text-sm md:text-base font-bold text-white">
                        Horarios de atención de Mesa de Ayuda y soporte ESIS
                      </h3>
                      <span className="px-2.5 py-0.5 text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] rounded-md">
                        LUN - VIE
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Atención continua de 08:00 a 18:00 hrs para incidencias de autenticación, verificación de pagos TUPA y convalidaciones.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="w-full pt-6 mt-6 border-t border-white/15 flex flex-wrap items-center justify-between text-xs sm:text-sm text-slate-200 gap-3 z-10">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#FEF3C7]" />
              <span className="font-medium">Sesión Protegida JWT</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              <span className="font-medium">Licenciamiento Institucional SUNEDU</span>
            </div>
          </div>
        </section>
      </main>

      {/* Modal Olvidó Contraseña (OTI) */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Recuperar Contraseña Estudiantil"
        subtitle="Oficina de Tecnologías de la Información (OTI)"
        accent="gold"
        icon={
          <div className="w-10 h-10 rounded-full bg-amber-50 text-[#B89726] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
        }
        footer={
          <button
            type="button"
            onClick={() => setForgotOpen(false)}
            className="px-4 py-2 bg-[#0A2540] text-white text-xs font-bold rounded-lg hover:bg-[#123963]"
          >
            Entendido
          </button>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed">
          Para restablecer tu clave institucional o desbloquear tu cuenta tras 3 intentos fallidos, acércate a la{' '}
          <strong className="text-[#0A2540]">Dirección de Servicios Académicos / OTI</strong> con tu DNI y código universitario, o escribe a{' '}
          <span className="font-mono text-[#0037b0]">soporte.intranet@unjbg.edu.pe</span>.
        </p>
      </Modal>

      {/* Modal Informativo */}
      <Modal
        open={Boolean(infoModal)}
        onClose={() => setInfoModal(null)}
        title={infoModal?.title || ''}
        accent="navy"
        footer={
          <button
            type="button"
            onClick={() => setInfoModal(null)}
            className="px-4 py-2 bg-[#0A2540] text-white text-xs font-bold rounded-lg hover:bg-[#123963]"
          >
            Entendido
          </button>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed">{infoModal?.body}</p>
      </Modal>
    </div>
  );
};
