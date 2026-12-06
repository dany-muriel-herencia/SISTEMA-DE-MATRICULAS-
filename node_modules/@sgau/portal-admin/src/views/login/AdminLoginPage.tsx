import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  BadgeCheck,
  Shield,
  HelpCircle,
  Globe,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  GraduationCap,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import { EscudoUNJBG } from '../../components/ui/EscudoUNJBG';
import { Modal } from '../../components/ui/Modal';

const REMEMBER_ADMIN_KEY = 'sgau_admin_remember_ident';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, loading } = useAuthStore();
  const showToast = useToastStore((s) => s.showToast);

  const [identificador, setIdentificador] = useState<string>(
    () => localStorage.getItem(REMEMBER_ADMIN_KEY) || ''
  );
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState<boolean>(
    () => Boolean(localStorage.getItem(REMEMBER_ADMIN_KEY))
  );
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/seguridad', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const performLogin = async (id: string, pass: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const res = await login(id, pass);
    if (!res.ok) {
      const msg = res.error || 'Credenciales incorrectas. Verifique e intente nuevamente.';
      setErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }

    if (remember) {
      localStorage.setItem(REMEMBER_ADMIN_KEY, id.trim());
    } else {
      localStorage.removeItem(REMEMBER_ADMIN_KEY);
    }

    setSuccessMsg('Iniciando sesión segura en el Backoffice SGAU UNJBG...');
    showToast('Bienvenido al Backoffice Institucional UNJBG.', 'success');
    window.setTimeout(() => navigate('/seguridad', { replace: true }), 450);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identificador, password);
  };

  const handleDemoLogin = async () => {
    const demoUser = 'admin.siga@unjbg.edu.pe';
    const demoPass = 'Admin123*';
    setIdentificador(demoUser);
    setPassword(demoPass);
    await performLogin(demoUser, demoPass);
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between text-slate-800 relative overflow-x-hidden"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 20%, rgba(212, 175, 55, 0.14), transparent 45%), radial-gradient(circle at 80% 80%, rgba(29, 78, 216, 0.22), transparent 50%), linear-gradient(135deg, #0A2540 0%, #0d2f52 50%, #061627 100%)',
      }}
    >
      {/* Barra Superior Institucional */}
      <header className="w-full py-4 px-6 md:px-12 flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center p-1 shadow-sm">
            <EscudoUNJBG className="w-full h-full" />
          </div>
          <div>
            <span className="text-white font-bold tracking-tight text-sm md:text-base block leading-none">
              UNJBG · SIGA / SGAU
            </span>
            <span className="text-white/70 text-xs font-medium">
              Backoffice Administrativo · FAIN / ESIS
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs md:text-sm text-white/80">
          <a
            href="https://unjbg.edu.pe"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 hover:text-[#D4AF37] transition-colors"
          >
            <Globe className="w-4 h-4" />
            Portal Web UNJBG
          </a>
          <span className="hidden sm:inline text-white/30">|</span>
          <button
            type="button"
            onClick={() =>
              setInfoModal({
                title: 'Mesa de Ayuda y Soporte OTI / DTIC',
                body: 'Si presenta dificultades para ingresar con su cuenta administrativa o docente, comuníquese con la Oficina de Tecnologías de la Información (OTI) o escriba a soporte.siga@unjbg.edu.pe indicando su código de usuario.',
              })
            }
            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg border border-white/15 backdrop-blur-sm transition-all text-xs font-medium"
          >
            <HelpCircle className="w-4 h-4 text-[#D4AF37]" />
            Mesa de Ayuda
          </button>
        </div>
      </header>

      {/* Tarjeta Central de Login */}
      <main className="w-full flex-1 flex items-center justify-center px-4 py-8 z-10">
        <div className="max-w-md w-full bg-white rounded-2xl border-t-4 border-[#D4AF37] shadow-[0_25px_50px_-12px_rgba(6,22,39,0.55)] p-8 relative">
          {/* Cabecera */}
          <div className="text-center mb-5">
            <div className="mx-auto w-20 h-20 mb-3 rounded-full p-2 bg-slate-50 ring-1 ring-slate-200 shadow-md flex items-center justify-center">
              <EscudoUNJBG className="w-14 h-14" />
            </div>
            <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 mb-1">
              Universidad Nacional Jorge Basadre Grohmann
            </p>
            <h1 className="text-2xl font-extrabold text-[#0A2540] tracking-tight">
              Portal Administrativo
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Intranet Institucional · Personal Administrativo y Docente
            </p>
          </div>

          {/* Banner de Alcance */}
          <div className="mb-5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-[#0A2540]">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span>Módulo de Seguridad · Acceso Autorizado</span>
          </div>

          {/* Banners dinámicos */}
          {errorMsg && (
            <div className="mb-4 p-3 bg-rose-50 border-l-4 border-rose-500 rounded-r-lg text-xs text-rose-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Error de autenticación</p>
                <p className="mt-0.5 text-rose-700">{errorMsg}</p>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 bg-emerald-50 border-l-4 border-emerald-500 rounded-r-lg text-xs text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">¡Credenciales Validadas!</p>
                <p className="mt-0.5 text-emerald-700">{successMsg}</p>
              </div>
            </div>
          )}

          {/* Formulario */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="adminIdent"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Correo Institucional o Código
              </label>
              <div className="relative">
                <BadgeCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="adminIdent"
                  type="text"
                  autoComplete="username"
                  required
                  value={identificador}
                  onChange={(e) => setIdentificador(e.target.value)}
                  placeholder="Ej: admin.siga@unjbg.edu.pe o ADM-001"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:bg-white focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="adminPass"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="adminPass"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:bg-white focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  title="Mostrar / Ocultar contraseña"
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4 text-[#D4AF37]" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-600 hover:text-slate-800">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 text-[#0A2540] bg-slate-100 border-slate-300 rounded focus:ring-[#0A2540]/30"
                />
                <span>Recordar usuario en este equipo</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-[#0A2540] font-semibold hover:text-[#B89726] hover:underline transition-colors"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#0A2540] hover:bg-[#123963] active:bg-[#061627] disabled:opacity-70 text-white font-bold py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 text-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                    <span>Autenticando credenciales...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-[#D4AF37]" />
                    <span>Acceder al Sistema Administrativo</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-center">
              <div className="inline-flex items-start justify-center gap-1.5 text-[11px] text-slate-500 leading-relaxed">
                <Shield className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <span>
                  Acceso restringido para personal administrativo, directivo y docente autorizado SIGA / OTI. Sesión auditada.
                </span>
              </div>
            </div>
          </form>

          {/* Caja de Demostración Rápida */}
          <div className="mt-5 pt-4 border-t border-slate-200 text-center space-y-2.5">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Acceso de Demostración (Seed BD)
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoLogin}
                className="px-3 py-2 bg-[#0A2540] hover:bg-[#123963] text-white text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                Acceso Directo Admin
              </button>
              <a
                href="http://localhost:5173"
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg border border-slate-300 flex items-center justify-center gap-1.5 transition-all"
              >
                <GraduationCap className="w-4 h-4 text-blue-600" />
                Ir a Portal Estudiante
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* Pie Institucional */}
      <footer className="w-full py-4 px-6 text-center text-white/80 z-10 space-y-1.5">
        <p className="text-xs font-medium tracking-wide">
          © 2026 UNJBG · Oficina de Tecnologías de la Información (OTI) · FAIN / ESIS
        </p>
        <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-1 text-xs text-white/70">
          <button
            type="button"
            onClick={() =>
              setInfoModal({
                title: 'Términos y Condiciones',
                body: 'El acceso a la Intranet de la UNJBG es estrictamente confidencial e intransferible. Todo intento de acceso o modificación queda registrado en la bitácora de auditoría.',
              })
            }
            className="hover:text-[#D4AF37] transition-colors"
          >
            Términos y Condiciones
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() =>
              setInfoModal({
                title: 'Reglamento Académico UNJBG',
                body: 'La gestión de matrículas, notas y rectificaciones se rige bajo el Reglamento General de Matrícula de Pregrado UNJBG y normativa vigente de licenciamiento SUNEDU.',
              })
            }
            className="hover:text-[#D4AF37] transition-colors"
          >
            Reglamento Académico
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() =>
              setInfoModal({
                title: 'Soporte Técnico OTI',
                body: 'Horario de atención: Lunes a Viernes de 08:00 a 18:00 hrs. Correo: soporte.siga@unjbg.edu.pe | Anexo 2045.',
              })
            }
            className="hover:text-[#D4AF37] transition-colors"
          >
            Soporte Técnico OTI
          </button>
        </div>
      </footer>

      {/* Modal Informativo Recuperación de Contraseña (B4 -> OTI) */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Restablecimiento de Credenciales"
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
        <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
          <p>
            Por políticas de seguridad institucional, el restablecimiento de contraseñas del personal administrativo y docente se gestiona directamente desde el módulo de{' '}
            <strong className="text-[#0A2540]">Seguridad y Usuarios</strong> o presencialmente en OTI.
          </p>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
            <p className="font-bold text-slate-800">Canales de Atención OTI:</p>
            <p>• Correo: soporte.siga@unjbg.edu.pe</p>
            <p>• Horario: Lunes a Viernes, 08:00 a 18:00 hrs</p>
            <p>• Nota: Tras 3 intentos fallidos la cuenta se bloquea automáticamente.</p>
          </div>
        </div>
      </Modal>

      {/* Modal Informativo Genérico */}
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
