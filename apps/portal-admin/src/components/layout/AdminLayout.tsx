import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  Clock,
  CreditCard,
  BarChart3,
  FileEdit,
  ChevronLeft,
  ChevronRight,
  LogOut,
  HelpCircle,
  Bell,
  Calendar,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { usePeriodStore } from '../../store/periodStore';
import { useToastStore } from '../../store/toastStore';
import { EscudoUNJBG } from '../ui/EscudoUNJBG';

interface NavModule {
  id: string;
  path: string;
  label: string;
  breadcrumbSection: string;
  breadcrumbTitle: string;
  icon: React.ReactNode;
}

const MODULES: NavModule[] = [
  {
    id: 'seguridad',
    path: '/seguridad',
    label: '1. Seguridad y Usuarios',
    breadcrumbSection: 'Seguridad',
    breadcrumbTitle: 'Control de Usuarios, Roles y Auditoría',
    icon: <ShieldCheck className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'estudiantes',
    path: '/estudiantes',
    label: '2. Estudiantes',
    breadcrumbSection: 'Estudiantes',
    breadcrumbTitle: 'Directorio, Kárdex y Resoluciones',
    icon: <GraduationCap className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'academico',
    path: '/academico',
    label: '3. Gestión Académica',
    breadcrumbSection: 'Gestión Académica',
    breadcrumbTitle: 'Facultades, Planes, Malla y Periodos',
    icon: <BookOpen className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'matricula',
    path: '/matricula',
    label: '4. Matrículas (Admin)',
    breadcrumbSection: 'Matrículas',
    breadcrumbTitle: 'Vacantes, Lista de Espera y Matrícula Manual',
    icon: <ClipboardCheck className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'horarios',
    path: '/horarios',
    label: '5. Horarios y Aulas',
    breadcrumbSection: 'Infraestructura',
    breadcrumbTitle: 'Horarios, Aulas y Control de Cruces',
    icon: <Clock className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'pagos',
    path: '/pagos',
    label: '6. Pagos y Tesorería',
    breadcrumbSection: 'Tesorería',
    breadcrumbTitle: 'Gestión de Pagos, TUPA y Comprobantes QR',
    icon: <CreditCard className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'reportes',
    path: '/reportes',
    label: '7. Reportes y Analítica',
    breadcrumbSection: 'Reportes',
    breadcrumbTitle: 'Padrón, Nóminas, Actas SHA-256 y Demanda',
    icon: <BarChart3 className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'rectificacion',
    path: '/rectificacion',
    label: '8. Rectificación',
    breadcrumbSection: 'Matrículas',
    breadcrumbTitle: 'Estación de Rectificación de Matrícula',
    icon: <FileEdit className="w-[18px] h-[18px] shrink-0" />,
  },
];

export const AdminLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const { user, logout } = useAuthStore();
  const { periodos, selectedPeriodoId, setSelectedPeriodoId, fetchPeriodos } = usePeriodStore();
  const showToast = useToastStore((s) => s.showToast);

  useEffect(() => {
    fetchPeriodos();
  }, [fetchPeriodos]);

  const activeModule =
    MODULES.find((m) => location.pathname.startsWith(m.path)) || MODULES[0];

  const initials = user
    ? `${user.nombres?.[0] || ''}${user.apellidos?.[0] || ''}`.toUpperCase() || 'AD'
    : 'AD';
  const fullName = user ? `${user.nombres} ${user.apellidos}`.trim() : 'Administrador';

  const handleLogout = async () => {
    await logout();
    showToast('Sesión cerrada correctamente.', 'info');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-800">
      {/* Sidebar Retráctil Unificado (#07182e, 260px <-> 72px) */}
      <aside
        className={`fixed top-0 left-0 h-screen bg-[#07182e] text-slate-200 flex flex-col justify-between z-40 border-r border-slate-800 shadow-2xl transition-all duration-300 select-none ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        {/* Marca + Botón Colapsar */}
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-3.5 border-b border-slate-800/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow shrink-0 border border-[#D4AF37]/40">
                <EscudoUNJBG className="w-full h-full" />
              </div>
              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-white text-sm tracking-wide leading-none">
                      UNJBG
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 leading-none">
                      SIGA
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 truncate mt-0.5">
                    Portal Institucional
                  </span>
                  <span className="text-[10px] text-[#D4AF37] font-semibold tracking-wider uppercase truncate">
                    SGAU • FAIN / ESIS
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? 'Expandir menú' : 'Colapsar menú'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <ChevronLeft
                className={`w-4 h-4 transition-transform duration-300 ${
                  collapsed ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {/* 8 Módulos Oficiales */}
          <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400/80">
                Módulos del Sistema
              </div>
            )}
            {MODULES.map((mod) => (
              <NavLink
                key={mod.id}
                to={mod.path}
                title={mod.label}
                className={({ isActive }) =>
                  `flex items-center ${
                    collapsed ? 'justify-center px-2' : 'justify-between px-3'
                  } py-2.5 rounded-xl text-xs transition-all group ${
                    isActive
                      ? 'bg-[#2563EB] text-white font-bold shadow-md shadow-blue-900/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                        }
                      >
                        {mod.icon}
                      </span>
                      {!collapsed && <span className="truncate">{mod.label}</span>}
                    </div>
                    {!collapsed && isActive && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-emerald-400/30 shrink-0" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Footer Usuario + Cerrar Sesión */}
        <div className="p-3 border-t border-slate-800/80 bg-[#051325] space-y-2.5">
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-1'}`}>
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-xs ring-2 ring-white/15">
                {initials}
              </div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#051325]" />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">{fullName}</p>
                <p className="text-[11px] text-emerald-400 font-medium truncate">
                  {user?.nombre_rol || 'ADMINISTRADOR'} • En línea
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar Sesión"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-700/80 bg-white/5 text-slate-300 hover:text-white hover:bg-rose-500/20 hover:border-rose-500/40 transition-colors text-xs font-semibold"
          >
            <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
            {!collapsed && <span>Cerrar Sesión</span>}
          </button>
        </div>
      </aside>

      {/* Área Principal con offset del Sidebar */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-300 ${
          collapsed ? 'pl-[72px]' : 'pl-[260px]'
        }`}
      >
        {/* Topbar Institucional */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 flex items-center justify-between gap-4 shadow-xs no-print">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium min-w-0">
            <span className="text-slate-600 hidden sm:inline">Portal Administrativo</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 hidden sm:inline shrink-0" />
            <span className="text-[#0A2540] font-semibold truncate">
              {activeModule.breadcrumbSection}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-bold text-[#1d4ed8] truncate">
              {activeModule.breadcrumbTitle}
            </span>
          </div>

          {/* Controles Derechos */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Selector Global de Periodo Académico */}
            <div className="hidden md:flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
              <Calendar className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <select
                aria-label="Periodo Académico"
                value={selectedPeriodoId ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id > 0) setSelectedPeriodoId(id);
                }}
                className="bg-transparent text-xs font-bold text-amber-900 focus:outline-none cursor-pointer pr-1"
              >
                {periodos.length === 0 ? (
                  <option value="">Semestre 2026-II</option>
                ) : (
                  periodos.map((p) => (
                    <option key={p.id_periodo} value={p.id_periodo}>
                      Semestre {p.codigo_periodo} ({p.estado})
                    </option>
                  ))
                )}
              </select>
            </div>

            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              API PHP PDO Activa
            </span>

            <button
              type="button"
              onClick={() => showToast('Sistema auditado sin alertas críticas pendientes.', 'info')}
              title="Notificaciones"
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
            </button>

            <button
              type="button"
              onClick={() =>
                showToast(
                  'Soporte OTI / ESIS: soporte.siga@unjbg.edu.pe • Anexo 2045',
                  'info'
                )
              }
              title="Ayuda Institucional"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            <div className="hidden sm:flex items-center gap-2 pl-1">
              <div className="w-8 h-8 rounded-full bg-[#0A2540] text-[#D4AF37] border border-[#D4AF37]/60 flex items-center justify-center font-bold text-xs">
                {initials}
              </div>
              <div className="text-left">
                <span className="block text-xs font-bold text-slate-800 leading-none">
                  {user?.codigo_usuario || 'ADM-001'}
                </span>
                <span className="text-[10px] text-slate-500">{user?.nombre_rol || 'ADMIN'}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Contenido de Módulos */}
        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
