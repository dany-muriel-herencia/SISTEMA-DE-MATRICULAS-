import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { StudentLayout } from './components/layout/StudentLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { StudentLoginPage } from './views/login/StudentLoginPage';
import { StudentHomePage } from './views/matricula/StudentHomePage';

const RequireStudentAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export const App: React.FC = () => (
  <BrowserRouter>
    <ToastContainer />
    <Routes>
      <Route path="/login" element={<StudentLoginPage />} />
      <Route
        path="/"
        element={
          <RequireStudentAuth>
            <StudentLayout />
          </RequireStudentAuth>
        }
      >
        <Route index element={<StudentHomePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </BrowserRouter>
);

export default App;
