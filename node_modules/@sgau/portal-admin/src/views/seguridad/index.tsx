import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  PieChart,
  Search,
  FilterX,
  UserPlus,
  History,
  Eye,
  EyeOff,
  Edit3,
  KeyRound,
  Shield,
  ShieldCheck,
  GraduationCap,
  BookUser,
  Loader2,
  BadgeCheck,
  Mail,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import type { ApiResponse } from '../../types/api';
import type { AuditoriaRow, RolItem, SeguridadKpis, UsuarioRow } from '../../types/modules';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';

interface UsuariosPayload {
  usuarios: UsuarioRow[];
  kpis: SeguridadKpis;
}

interface UserFormState {
  idUsuario: number | null;
  codigo: string;
  dni: string;
  apellidos: string;
  nombres: string;
  email: string;
  password: string;
  idRol: number;
  estado: 'ACTIVO' | 'INACTIVO' | 'BLOQUEADO';
}

const INITIAL_FORM: UserFormState = {
  idUsuario: null,
  codigo: '',
  dni: '',
  apellidos: '',
  nombres: '',
  email: '',
  password: '',
  idRol: 1,
  estado: 'ACTIVO',
};

function rolBadgeColor(nombreRol: string): BadgeColor {
  const r = nombreRol.toUpperCase();
  if (r.includes('ADMIN')) return 'blue';
  if (r.includes('DOCENTE')) return 'purple';
  if (r.includes('ESTUDIANTE')) return 'emerald';
  return 'slate';
}

function getInitials(nombres?: string, apellidos?: string): string {
  const a = (nombres || '').trim()[0] || '';
  const b = (apellidos || '').trim()[0] || '';
  return (a + b).toUpperCase() || 'US';
}

export const SeguridadView: React.FC = () => {
  const navigate = useNavigate();
  const showToast = useToastStore((s) => s.showToast);

  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [kpis, setKpis] = useState<SeguridadKpis>({
    total_usuarios: 0,
    activos: 0,
    inactivos: 0,
    bloqueados: 0,
    administradores: 0,
    docentes: 0,
    estudiantes: 0,
  });
  const [roles, setRoles] = useState<RolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filtros
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modal Crear/Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<UserFormState>(INITIAL_FORM);
  const [showPass, setShowPass] = useState(false);

  // Drawer Bitácora
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [auditTarget, setAuditTarget] = useState<UsuarioRow | null>(null);
  const [auditRows, setAuditRows] = useState<AuditoriaRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditModuleFilter, setAuditModuleFilter] = useState('ALL');

  const fetchUsuarios = useCallback(async () => {
    setLoading(true);
    try {
      const [resUsers, resRoles] = await Promise.all([
        api.get<ApiResponse<UsuariosPayload>>('/auth/usuarios'),
        api.get<ApiResponse<RolItem[]>>('/auth/roles'),
      ]);
      if (resUsers.data?.ok && resUsers.data.data) {
        setUsuarios(resUsers.data.data.usuarios || []);
        setKpis(resUsers.data.data.kpis);
      }
      if (resRoles.data?.ok && resRoles.data.data) {
        setRoles(resRoles.data.data);
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar el padrón de seguridad.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchUsuarios();
  }, [fetchUsuarios]);

  const filteredUsuarios = useMemo(() => {
    const q = query.trim().toLowerCase();
    return usuarios.filter((u) => {
      if (roleFilter !== 'ALL' && String(u.id_rol) !== roleFilter) return false;
      if (statusFilter !== 'ALL' && u.estado !== statusFilter) return false;
      if (!q) return true;
      return (
        u.dni.toLowerCase().includes(q) ||
        u.codigo_usuario.toLowerCase().includes(q) ||
        u.nombre_completo.toLowerCase().includes(q) ||
        u.email_institucional.toLowerCase().includes(q)
      );
    });
  }, [usuarios, query, roleFilter, statusFilter]);

  const pctActivas = kpis.total_usuarios
    ? ((kpis.activos / kpis.total_usuarios) * 100).toFixed(1)
    : '0.0';
  const totalInactivas = kpis.inactivos + kpis.bloqueados;
  const pctInactivas = kpis.total_usuarios
    ? ((totalInactivas / kpis.total_usuarios) * 100).toFixed(1)
    : '0.0';

  const openCreateModal = () => {
    const defaultRole =
      roles.find((r) => !r.nombre_rol.toUpperCase().includes('ESTUDIANTE'))?.id_rol ||
      roles[0]?.id_rol ||
      1;
    setForm({
      ...INITIAL_FORM,
      idRol: defaultRole,
    });
    setShowPass(false);
    setModalOpen(true);
  };

  const openEditModal = (u: UsuarioRow) => {
    setForm({
      idUsuario: u.id_usuario,
      codigo: u.codigo_usuario,
      dni: u.dni,
      apellidos: u.apellidos,
      nombres: u.nombres,
      email: u.email_institucional,
      password: '',
      idRol: u.id_rol,
      estado: u.estado,
    });
    setShowPass(false);
    setModalOpen(true);
  };

  const autoGenerateEmail = () => {
    const nom = form.nombres.trim().toLowerCase().split(/\s+/)[0] || '';
    const ape = form.apellidos.trim().toLowerCase().split(/\s+/)[0] || '';
    if (!nom || !ape) {
      showToast('Ingrese primero nombres y apellidos para autogenerar el correo.', 'warning');
      return;
    }
    const clean = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');
    setForm((prev) => ({
      ...prev,
      email: `${clean(nom)[0] || ''}${clean(ape)}@unjbg.edu.pe`,
    }));
  };

  const generateSecurePassword = () => {
    const num = Math.floor(1000 + Math.random() * 9000);
    setForm((prev) => ({ ...prev, password: `Unjbg${num}*` }));
    setShowPass(true);
  };

  const validateDniLocal = () => {
    if (!/^\d{8}$/.test(form.dni.trim())) {
      showToast('El DNI debe contener exactamente 8 dígitos numéricos.', 'warning');
      return;
    }
    showToast(`DNI ${form.dni.trim()} con formato válido (8 dígitos).`, 'success');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{8}$/.test(form.dni.trim())) {
      showToast('El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
      return;
    }
    if (!form.idUsuario && form.password.trim().length < 6) {
      showToast('Para registrar un nuevo usuario ingrese una contraseña de al menos 6 caracteres.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        codigo: form.codigo.trim(),
        dni: form.dni.trim(),
        apellidos: form.apellidos.trim(),
        nombres: form.nombres.trim(),
        email: form.email.trim(),
        idRol: form.idRol,
        estado: form.estado,
      };
      if (form.password.trim() !== '') {
        payload.password = form.password.trim();
      }
      if (form.idUsuario) {
        payload.idUsuario = form.idUsuario;
      }

      const { data } = await api.post<ApiResponse>('/auth/usuarios/guardar', payload);
      showToast(data.message || 'Usuario guardado correctamente.', 'success');
      setModalOpen(false);
      await fetchUsuarios();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo guardar el usuario.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEstado = async (u: UsuarioRow) => {
    const nextEstado = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    try {
      const { data } = await api.put<ApiResponse>(`/auth/usuarios/${u.id_usuario}/estado`, {
        estado: nextEstado,
      });
      showToast(data.message || `Estado actualizado a ${nextEstado}.`, 'success');
      await fetchUsuarios();
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cambiar el estado del usuario.'), 'error');
    }
  };

  const openAuditDrawer = async (targetUser: UsuarioRow | null) => {
    setAuditTarget(targetUser);
    setAuditModuleFilter('ALL');
    setDrawerOpen(true);
    setAuditLoading(true);
    try {
      const { data } = await api.get<ApiResponse<AuditoriaRow[]>>('/auth/auditoria', {
        params: { limite: 120 },
      });
      if (data?.ok && data.data) {
        setAuditRows(data.data);
      }
    } catch (err) {
      showToast(extractApiError(err, 'No se pudo cargar la bitácora de auditoría.'), 'error');
    } finally {
      setAuditLoading(false);
    }
  };

  const filteredAudit = useMemo(() => {
    return auditRows.filter((row) => {
      if (auditTarget) {
        const matchesUser =
          row.id_usuario === auditTarget.id_usuario ||
          (row.tabla_afectada === 'usuarios' && row.id_registro === auditTarget.id_usuario);
        if (!matchesUser) return false;
      }
      if (auditModuleFilter !== 'ALL' && row.modulo !== auditModuleFilter) {
        return false;
      }
      return true;
    });
  }, [auditRows, auditTarget, auditModuleFilter]);

  const roleIcon = (nombreRol: string) => {
    const r = nombreRol.toUpperCase();
    if (r.includes('ADMIN')) return <ShieldCheck className="w-5 h-5 text-blue-600" />;
    if (r.includes('DOCENTE')) return <BookUser className="w-5 h-5 text-purple-600" />;
    return <GraduationCap className="w-5 h-5 text-emerald-600" />;
  };

  return (
    <div className="space-y-6">
      {/* Header del Módulo */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl md:text-2xl font-extrabold text-[#0A2540] tracking-tight">
              Módulo de Seguridad - Gestión de Cuentas, Roles y Auditoría
            </h1>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
              CU-03 al CU-07
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-500 mt-1">
            Universidad Nacional Jorge Basadre Grohmann (UNJBG) • Administración centralizada de identidades institucionales, permisos y auditoría forense.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openAuditDrawer(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg font-semibold shadow-xs transition active:scale-95 text-xs sm:text-sm"
          >
            <History className="w-4 h-4 text-blue-700" />
            Ver Bitácora de Auditoría
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 bg-[#0A2540] hover:bg-[#123963] text-white px-4 py-2.5 rounded-lg shadow-sm text-xs sm:text-sm font-semibold transition active:scale-95"
          >
            <UserPlus className="w-4 h-4 text-[#D4AF37]" />
            + Registrar Usuario
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Usuarios Totales"
          value={kpis.total_usuarios}
          accent="navy"
          icon={<Users className="w-5 h-5" />}
          subtext={
            <>
              <BadgeCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Padrón institucional unificado UNJBG</span>
            </>
          }
        />
        <KpiCard
          label="Cuentas Activas"
          value={kpis.activos}
          accent="emerald"
          icon={<CheckCircle2 className="w-5 h-5" />}
          subtext={
            <>
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded">
                {pctActivas}% Activas
              </span>
              <span>Acceso validado</span>
            </>
          }
        />
        <KpiCard
          label="Inactivas / Bloqueadas"
          value={totalInactivas}
          accent="amber"
          icon={<AlertTriangle className="w-5 h-5" />}
          subtext={
            <>
              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[11px] font-bold rounded">
                {pctInactivas}% ({kpis.bloqueados} bloq.)
              </span>
              <span>Auditoría / OTI</span>
            </>
          }
        />
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-indigo-600" />
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">
              Distribución por Rol
            </p>
            <PieChart className="w-4 h-4 text-slate-400" />
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <div className="bg-emerald-50 text-emerald-900 border border-emerald-200/70 rounded px-2 py-1.5 font-medium text-center">
              <span className="block text-[10px] text-emerald-700">Estudiantes</span>
              <strong className="text-sm font-extrabold">{kpis.estudiantes}</strong>
            </div>
            <div className="bg-purple-50 text-purple-900 border border-purple-200/70 rounded px-2 py-1.5 font-medium text-center">
              <span className="block text-[10px] text-purple-700">Docentes</span>
              <strong className="text-sm font-extrabold">{kpis.docentes}</strong>
            </div>
            <div className="bg-blue-50 text-blue-900 border border-blue-200/70 rounded px-2 py-1.5 font-medium text-center">
              <span className="block text-[10px] text-blue-700">Admins</span>
              <strong className="text-sm font-extrabold">{kpis.administradores}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar de Búsqueda y Filtros */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por DNI, Nombres, Código o Correo institucional (@unjbg.edu.pe)..."
            className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#0A2540] focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-slate-500">Rol:</label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="border border-slate-300 rounded-lg text-xs py-2 px-3 text-slate-700 bg-white focus:outline-none focus:border-[#0A2540]"
            >
              <option value="ALL">Todos los Roles</option>
              {roles.map((r) => (
                <option key={r.id_rol} value={String(r.id_rol)}>
                  {r.nombre_rol}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-slate-500">Estado:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-lg text-xs py-2 px-3 text-slate-700 bg-white focus:outline-none focus:border-[#0A2540]"
            >
              <option value="ALL">Todos</option>
              <option value="ACTIVO">Activo</option>
              <option value="INACTIVO">Inactivo</option>
              <option value="BLOQUEADO">Bloqueado</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setQuery('');
              setRoleFilter('ALL');
              setStatusFilter('ALL');
            }}
            title="Restablecer filtros"
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
          >
            <FilterX className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabla Principal de Usuarios */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">DNI</th>
                <th className="py-3 px-4">Usuario & Nombres</th>
                <th className="py-3 px-4">Correo Institucional</th>
                <th className="py-3 px-4">Rol Asignado</th>
                <th className="py-3 px-4 text-center">Estado (CU-06)</th>
                <th className="py-3 px-4">Última Operación</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
                    Cargando padrón de seguridad...
                  </td>
                </tr>
              ) : filteredUsuarios.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No se encontraron usuarios con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredUsuarios.map((u) => {
                  const isActivo = u.estado === 'ACTIVO';
                  const isBloqueado = u.estado === 'BLOQUEADO';
                  return (
                    <tr
                      key={u.id_usuario}
                      className={`hover:bg-slate-50 transition-colors ${
                        !isActivo ? 'bg-slate-50/60' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 text-xs">
                        {u.dni}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#0A2540]/10 text-[#0A2540] flex items-center justify-center font-bold text-xs shrink-0">
                            {getInitials(u.nombres, u.apellidos)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 leading-tight text-xs sm:text-sm">
                              {u.nombre_completo}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {u.codigo_usuario}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                        {u.email_institucional}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge color={rolBadgeColor(u.nombre_rol)} dot>
                          {u.nombre_rol}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isActivo}
                            onClick={() => handleToggleEstado(u)}
                            title={
                              isBloqueado
                                ? 'Desbloquear y activar cuenta'
                                : isActivo
                                ? 'Desactivar cuenta'
                                : 'Activar cuenta'
                            }
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                              isActivo ? 'bg-emerald-600' : isBloqueado ? 'bg-rose-500' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                isActivo ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-bold ${
                              isActivo
                                ? 'text-emerald-700'
                                : isBloqueado
                                ? 'text-rose-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {u.estado}
                          </span>
                        </label>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">
                        <div className="font-medium text-slate-700">
                          {u.ultima_operacion || 'SIN_EVENTOS'}
                        </div>
                        <div className="text-[11px]">
                          {u.fecha_ultima_operacion || '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAuditDrawer(u)}
                            title="Consultar Auditoría del Usuario (CU-07)"
                            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="Editar / Asignar Rol (CU-05)"
                            className="p-1.5 rounded-lg hover:bg-blue-100 text-blue-700 transition"
                          >
                            <Edit3 className="w-4 h-4" />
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

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Mostrando <strong>{filteredUsuarios.length}</strong> de{' '}
            <strong>{usuarios.length}</strong> registros en el sistema
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Vista SQL: v_usuarios_seguridad
          </span>
        </div>
      </div>

      {/* Modal Crear / Editar Usuario */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          form.idUsuario
            ? 'Editar Usuario y Asignación de Rol (CU-04 / CU-05)'
            : 'Registrar Usuario y Asignar Rol (CU-04 / CU-05)'
        }
        subtitle="Gestión oficial de credenciales institucionales @unjbg.edu.pe"
        size="xl"
        accent="navy"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                DNI / Documento de Identidad *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={8}
                  required
                  value={form.dni}
                  onChange={(e) => setForm({ ...form, dni: e.target.value.replace(/\D/g, '') })}
                  placeholder="8 dígitos..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0A2540]"
                />
                <button
                  type="button"
                  onClick={validateDniLocal}
                  className="bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 font-semibold px-3 py-2 rounded-lg text-xs whitespace-nowrap flex items-center gap-1"
                >
                  <BadgeCheck className="w-4 h-4" />
                  Verificar DNI
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cód. Usuario *{' '}
                {form.idUsuario && (
                  <span className="text-[10px] font-normal text-slate-400">(solo lectura)</span>
                )}
              </label>
              <input
                type="text"
                required
                readOnly={Boolean(form.idUsuario)}
                value={form.codigo}
                onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                placeholder="Ej: ADM-004 o DOC-208"
                className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none ${
                  form.idUsuario
                    ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-50 focus:bg-white focus:border-[#0A2540]'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Apellidos Completos *
              </label>
              <input
                type="text"
                required
                value={form.apellidos}
                onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
                placeholder="Ej: Condori Mamani"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0A2540]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombres *</label>
              <input
                type="text"
                required
                value={form.nombres}
                onChange={(e) => setForm({ ...form, nombres: e.target.value })}
                placeholder="Ej: María Elena"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0A2540]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Correo Electrónico Institucional *
              </label>
              <button
                type="button"
                onClick={autoGenerateEmail}
                className="text-[11px] font-semibold text-blue-700 hover:underline"
              >
                Autogenerar @unjbg.edu.pe
              </button>
            </div>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="usuario@unjbg.edu.pe"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0A2540]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {form.idUsuario ? 'Nueva Contraseña (opcional)' : 'Contraseña Temporal *'}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required={!form.idUsuario}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={form.idUsuario ? 'Dejar vacío para conservar actual' : 'Mínimo 6 caracteres'}
                  className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0A2540]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={generateSecurePassword}
              className="py-2 px-3 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
            >
              <KeyRound className="w-4 h-4 text-[#D4AF37]" />
              Autogenerar Clave
            </button>
          </div>

          {/* Tarjetas de Selección de Rol */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Asignar Perfil y Rol Reglamentario (CU-05) *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {roles.map((r) => {
                const selected = form.idRol === r.id_rol;
                const isEstRole = r.nombre_rol.toUpperCase().includes('ESTUDIANTE');
                const editingExistingStudent = Boolean(
                  form.idUsuario &&
                    roles.find((x) => x.id_rol === form.idRol)?.nombre_rol.toUpperCase().includes('ESTUDIANTE')
                );
                const disabledCard =
                  (isEstRole && !editingExistingStudent) ||
                  (editingExistingStudent && !isEstRole);

                return (
                  <button
                    key={r.id_rol}
                    type="button"
                    disabled={disabledCard}
                    onClick={() => {
                      if (!disabledCard) setForm({ ...form, idRol: r.id_rol });
                    }}
                    className={`p-3 rounded-xl border-2 text-left transition-all flex flex-col gap-1 ${
                      disabledCard
                        ? 'border-slate-200 bg-slate-100/80 opacity-60 cursor-not-allowed'
                        : selected
                        ? 'border-[#0A2540] bg-blue-50/60 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      {roleIcon(r.nombre_rol)}
                      {selected && <CheckCircle2 className="w-4 h-4 text-[#0A2540]" />}
                    </div>
                    <span className="font-bold text-xs text-slate-900 mt-1">{r.nombre_rol}</span>
                    <span className="text-[11px] text-slate-500 leading-tight">
                      {isEstRole && !editingExistingStudent
                        ? 'Alta exclusiva en Módulo Estudiantes'
                        : r.descripcion || 'Perfil reglamentario UNJBG'}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-blue-50/80 border border-blue-200 px-3 py-2 text-[11px] text-blue-900">
              <span>
                Los estudiantes se registran en el <strong>Módulo Estudiantes</strong> (con escuela, plan y ficha médica).
              </span>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  navigate('/estudiantes');
                }}
                className="font-bold text-blue-700 hover:underline shrink-0"
              >
                Ir a Estudiantes →
              </button>
            </div>
          </div>

          {form.idUsuario && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estado de Cuenta</label>
              <select
                value={form.estado}
                onChange={(e) =>
                  setForm({
                    ...form,
                    estado: e.target.value as 'ACTIVO' | 'INACTIVO' | 'BLOQUEADO',
                  })
                }
                className="w-full sm:w-56 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="ACTIVO">ACTIVO</option>
                <option value="INACTIVO">INACTIVO</option>
                <option value="BLOQUEADO">BLOQUEADO</option>
              </select>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#0A2540] hover:bg-[#123963] disabled:opacity-70 text-white text-xs font-bold rounded-lg shadow flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {form.idUsuario ? 'Guardar Cambios' : 'Registrar Usuario'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Drawer de Bitácora Forense (CU-07) */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          auditTarget
            ? `Auditoría de ${auditTarget.nombre_completo}`
            : 'Bitácora General de Auditoría Forense'
        }
        subtitle={
          auditTarget
            ? `${auditTarget.codigo_usuario} • ${auditTarget.email_institucional}`
            : 'Eventos recientes registrados por SPs y Triggers de seguridad'
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Shield className="w-4 h-4 text-[#0A2540]" />
              <span>
                Mostrando <strong>{filteredAudit.length}</strong> eventos
              </span>
            </div>
            <select
              value={auditModuleFilter}
              onChange={(e) => setAuditModuleFilter(e.target.value)}
              className="border border-slate-300 rounded-lg text-xs py-1.5 px-2.5 bg-white font-semibold text-slate-700"
            >
              <option value="ALL">Todos los Módulos</option>
              <option value="AUTH">AUTH</option>
              <option value="SEGURIDAD">SEGURIDAD</option>
              <option value="ESTUDIANTES">ESTUDIANTES</option>
              <option value="ACADEMICO">ACADEMICO</option>
              <option value="MATRICULA">MATRICULA</option>
              <option value="HORARIOS">HORARIOS</option>
              <option value="FINANZAS">FINANZAS</option>
              <option value="RECTIFICACION">RECTIFICACION</option>
            </select>
          </div>

          {auditLoading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0A2540]" />
              Consultando bitácora de auditoría...
            </div>
          ) : filteredAudit.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
              No hay registros de auditoría para este criterio.
            </div>
          ) : (
            <div className="relative pl-4 border-l-2 border-slate-200 space-y-3">
              {filteredAudit.map((ev) => (
                <div
                  key={ev.id_auditoria}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs relative"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0A2540] ring-4 ring-white absolute -left-[22px] top-4" />
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <Badge color="blue">{ev.modulo}</Badge>
                      <span className="font-bold text-slate-900">{ev.accion}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{ev.fecha_hora}</span>
                  </div>
                  <p className="text-slate-700 mt-1.5 leading-relaxed">{ev.detalle}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Tabla: <code className="font-mono">{ev.tabla_afectada}</code> #
                      {ev.id_registro ?? '—'}
                    </span>
                    <span>Actor: {ev.codigo_usuario || 'SISTEMA'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
};

export default SeguridadView;
