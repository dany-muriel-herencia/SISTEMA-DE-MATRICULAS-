import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'sgau_student_token';
export const USER_STORAGE_KEY = 'sgau_student_user';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = String(error?.config?.url ?? '');
    if (error?.response?.status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown, fallback = 'Ocurrió un error al comunicarse con el servidor.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; mensaje?: string } | undefined;
    if (data?.message) return data.message;
    if (data?.mensaje) return data.mensaje;
    if (error.code === 'ECONNABORTED') return 'El servidor tardó demasiado en responder.';
    if (!error.response) return 'No se pudo conectar con la API PHP (verifique que backend esté activo en :8000).';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
