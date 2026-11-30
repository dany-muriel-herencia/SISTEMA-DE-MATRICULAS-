import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from './store/authStore';
import { AdminLayout } from './components/layout/AdminLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { AdminLoginPage } from './views/login/AdminLoginPage';

const SeguridadView = lazy(() => import('./views/seguridad').then((m) => ({ default: m.SeguridadView })));
const EstudiantesView = lazy(() => import('./views/estudiantes').then((m) => ({ default: m.EstudiantesView })));
const AcademicoView = lazy(() => import('./views/academico').then((m) => ({ default: m.AcademicoView })));
const CentroMatriculaView = lazy(() =>
  import('./views/centro-matricula').then((m) => ({ default: m.CentroMatriculaView }))
);
const HorariosAulasView = lazy(() =>
  import('./views/horarios-aulas').then((m) => ({ default: m.HorariosAulasView }))
);
const TesoreriaView = lazy(() => import('./views/tesoreria').then((m) => ({ default: m.TesoreriaView })));
const AnaliticaView = lazy(() => import('./views/analitica').then((m) => ({ default: m.AnaliticaView })));
const RectificacionesView = lazy(() =>
  import('./views/rectificaciones').then((m) => ({ default: m.RectificacionesView }))
);

const RequireAdminAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const withSuspense = (el: React.ReactElement) => (
  <Suspense
    fallback={
      <div className="py-24 text-center text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
        Cargando módulo...
      </div>
    }
  >
    {el}
  </Suspense>
);

export const App: React.FC = () => (
  <BrowserRouter>
    <ToastContainer />
    <Routes>
      <Route path="/login" element={<AdminLoginPage />} />
      <Route
        path="/"
        element={
          <RequireAdminAuth>
            <AdminLayout />
          </RequireAdminAuth>
        }
      >
        <Route index element={<Navigate to="/seguridad" replace />} />
        <Route path="seguridad" element={withSuspense(<SeguridadView />)} />
        <Route path="estudiantes" element={withSuspense(<EstudiantesView />)} />
        <Route path="academico" element={withSuspense(<AcademicoView />)} />
        <Route path="matricula" element={withSuspense(<CentroMatriculaView />)} />
        <Route path="horarios" element={withSuspense(<HorariosAulasView />)} />
        <Route path="pagos" element={withSuspense(<TesoreriaView />)} />
        <Route path="reportes" element={withSuspense(<AnaliticaView />)} />
        <Route path="rectificacion" element={withSuspense(<RectificacionesView />)} />
      </Route>
      <Route path="*" element={<Navigate to="/seguridad" replace />} />
    </Routes>
  </BrowserRouter>
);

export default App;
