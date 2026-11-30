import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import { EscudoUNJBG } from '../ui/EscudoUNJBG';

export const StudentLayout: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const showToast = useToastStore((s) => s.showToast);

  const initials = user
    ? `${user.apellidos?.[0] || ''}${user.nombres?.[0] || ''}`.toUpperCase() || 'ES'
    : 'ES';
  const fullName = user
    ? `${user.apellidos} ${user.nombres}`.trim().toUpperCase()
    : 'ESTUDIANTE UNJBG';
  const studentCode = user?.codigo_universitario || user?.codigo_usuario || '—';

  const handleLogout = async () => {
    await logout();
    showToast('Sesión cerrada correctamente.', 'info');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F8] text-slate-800">
      {/* Franja Lateral Institucional del Portal Estudiante */}
      <div className="w-3 md:w-4 bg-[#0A2540] shrink-0 flex flex-col justify-between items-center py-4 border-r border-[#D4AF37]/50 shadow-md z-30 no-print">
        <div className="w-1.5 h-12 bg-[#D4AF37] rounded-full opacity-80" />
        <div className="w-1.5 h-1.5 rounded-full bg-white/40 mb-2" />
      </div>

      {/* Contenedor Principal */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header Institucional */}
        <header className="bg-white border-b border-slate-300 shadow-xs h-16 w-full flex items-center justify-between px-4 md:px-6 shrink-0 z-20 no-print">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex items-center gap-2.5 bg-[#0A2540] pl-2 pr-3 py-1.5 rounded-lg shadow-xs border border-[#D4AF37]/40 shrink-0">
              <div className="w-1 h-7 bg-[#D4AF37] rounded-full" />
              <div className="w-8 h-8 bg-white rounded p-0.5 flex items-center justify-center">
                <EscudoUNJBG className="w-full h-full" />
              </div>
              <div className="hidden md:block border-l border-white/20 pl-2 text-left">
                <span className="text-[10px] font-extrabold text-[#D4AF37] tracking-widest uppercase block leading-none">
                  UNJBG
                </span>
                <span className="text-[9px] text-white/80 font-mono">TACNA</span>
              </div>
            </div>

            <div className="border-l border-slate-300 pl-3 min-w-0">
              <h1 className="text-xs sm:text-sm md:text-base font-extrabold text-[#0A2540] tracking-tight uppercase truncate">
                SISTEMA DE MATRÍCULA Y REGISTRO ACADÉMICO
              </h1>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                Universidad Nacional Jorge Basadre Grohmann • Portal Pregrado
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-900 leading-tight uppercase">
                {fullName}
              </div>
              <div className="flex items-center justify-end gap-1.5 mt-0.5">
                <span className="text-[10px] font-mono text-slate-500">
                  Cód: {studentCode}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#0A2540] text-amber-300 text-[9px] font-extrabold tracking-wider border border-[#D4AF37]/50">
                  ALUMNOS PREGRADO
                </span>
              </div>
            </div>

            <div className="w-9 h-9 rounded-full bg-[#0A2540] text-[#D4AF37] font-black flex items-center justify-center text-xs shadow-xs border-2 border-[#D4AF37]">
              {initials}
            </div>

            <div className="border-l border-slate-200 pl-2.5">
              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar Sesión"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors text-xs font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden md:inline-block">Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
