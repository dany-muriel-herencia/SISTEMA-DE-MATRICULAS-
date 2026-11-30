import { create } from 'zustand';
import { api } from '../services/api';
import type { ApiResponse, PeriodoAcademico } from '../types/api';

interface PeriodState {
  periodos: PeriodoAcademico[];
  periodoActivo: PeriodoAcademico | null;
  selectedPeriodoId: number | null;
  loading: boolean;
  fetchPeriodos: () => Promise<void>;
  setSelectedPeriodoId: (id: number) => void;
}

export const usePeriodStore = create<PeriodState>((set, get) => ({
  periodos: [],
  periodoActivo: null,
  selectedPeriodoId: null,
  loading: false,

  fetchPeriodos: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const [resAll, resAct] = await Promise.all([
        api.get<ApiResponse<PeriodoAcademico[]>>('/academic/periodos'),
        api.get<ApiResponse<PeriodoAcademico | null>>('/academic/periodos/activo'),
      ]);
      const periodos = resAll.data?.data ?? [];
      const activo = resAct.data?.data ?? periodos.find((p) => p.estado === 'ACTIVO') ?? periodos[0] ?? null;
      set((state) => ({
        periodos,
        periodoActivo: activo,
        selectedPeriodoId: state.selectedPeriodoId ?? activo?.id_periodo ?? null,
        loading: false,
      }));
    } catch {
      set({ loading: false });
    }
  },

  setSelectedPeriodoId: (id) => set({ selectedPeriodoId: id }),
}));
