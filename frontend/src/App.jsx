import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import RutaProtegida from './components/RutaProtegida';
import LayoutPrincipal from './components/LayoutPrincipal';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import FunerariasPage from './pages/FunerariasPage';
import UsuariosPage from './pages/UsuariosPage';
import TitularesPage from './pages/TitularesPage';
import AfiliadosPage from './pages/AfiliadosPage';
import PagosPage from './pages/PagosPage';
import PlanesServicioPage from './pages/PlanesServicioPage';
import RutasInteligentesPage from './pages/RutasInteligentesPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/"
            element={
              <RutaProtegida>
                <LayoutPrincipal />
              </RutaProtegida>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route
              path="funerarias"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN_GENERAL']}>
                  <FunerariasPage />
                </RutaProtegida>
              }
            />
            <Route
              path="usuarios"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN_GENERAL', 'ADMIN_FUNERARIA']}>
                  <UsuariosPage />
                </RutaProtegida>
              }
            />
            <Route
              path="planes-servicio"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN_GENERAL', 'ADMIN_FUNERARIA']}>
                  <PlanesServicioPage />
                </RutaProtegida>
              }
            />
            <Route path="titulares" element={<TitularesPage />} />
            <Route path="afiliados" element={<AfiliadosPage />} />
            <Route path="pagos" element={<PagosPage />} />
            <Route
              path="rutas-inteligentes"
              element={
                <RutaProtegida rolesPermitidos={['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR']}>
                  <RutasInteligentesPage />
                </RutaProtegida>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}