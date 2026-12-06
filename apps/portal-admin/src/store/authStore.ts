import { create } from 'zustand';
import { api, extractApiError, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api';
import type { ApiResponse, AuthUser, LoginPayload } from '../types/api';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (identificador: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  hydrate: () => void;
}

const ALLOWED_ADMIN_ROLES = new Set(['ADMINISTRADOR', 'DOCENTE']);

function readStoredUser(): { token: string | null; user: AuthUser | null } {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!token || !raw) return { token: null, user: null };
  try {
    const user = JSON.parse(raw) as AuthUser;
    if (!ALLOWED_ADMIN_ROLES.has(String(user.nombre_rol || '').toUpperCase())) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      return { token: null, user: null };
    }
    return { token, user };
  } catch {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    return { token: null, user: null };
  }
}

const initial = readStoredUser();

export const useAuthStore = create<AuthState>((set) => ({
  token: initial.token,
  user: initial.user,
  isAuthenticated: Boolean(initial.token && initial.user),
  loading: false,

  hydrate: () => {
    const next = readStoredUser();
    set({
      token: next.token,
      user: next.user,
      isAuthenticated: Boolean(next.token && next.user),
    });
  },

  login: async (identificador, password) => {
    set({ loading: true });
    try {
      const { data } = await api.post<ApiResponse<LoginPayload>>('/auth/login', {
        correo: identificador.trim(),
        identificador: identificador.trim(),
        password,
      });

      if (!data.ok || !data.data?.token || !data.data?.usuario) {
        set({ loading: false });
        return { ok: false, error: data.message || 'Credenciales inválidas.' };
      }

      const { token, usuario } = data.data;
      const rol = String(usuario.nombre_rol || '').toUpperCase();
      if (!ALLOWED_ADMIN_ROLES.has(rol)) {
        set({ loading: false });
        return {
          ok: false,
          error: 'Esta cuenta pertenece a un Estudiante. Ingrese por el Portal del Estudiante (puerto 5173).',
        };
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(usuario));
      set({ token, user: usuario, isAuthenticated: true, loading: false });
      return { ok: true };
    } catch (error) {
      set({ loading: false });
      return { ok: false, error: extractApiError(error, 'Error al iniciar sesión.') };
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Cierre local garantizado aunque falle la red
    } finally {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      set({ token: null, user: null, isAuthenticated: false });
    }
  },
}));
