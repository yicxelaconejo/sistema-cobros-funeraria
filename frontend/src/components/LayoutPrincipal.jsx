import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';

export default function LayoutPrincipal() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { usuario, cerrarSesion } = useAuth();

  const handleLogout = () => {
    cerrarSesion();
    navigate('/login', { replace: true });
  };

  const rol = usuario?.rol;

  const menuItems = [
    { texto: 'Dashboard', ruta: '/', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'] },
    { texto: 'Funerarias', ruta: '/funerarias', roles: ['ADMIN_GENERAL'] },
    { texto: 'Usuarios', ruta: '/usuarios', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA'] },
    { texto: 'Planes y Servicios', ruta: '/planes-servicio', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA'] },
    { texto: 'Titulares', ruta: '/titulares', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'] },
    { texto: 'Afiliados', ruta: '/afiliados', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'] },
    { texto: 'Pagos y Cartera', ruta: '/pagos', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'] },
    { texto: 'Rutas Inteligentes', ruta: '/rutas-inteligentes', roles: ['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'] }
  ].filter((item) => item.roles.includes(rol));

  const tituloActual =
    menuItems.find((i) =>
      i.ruta === '/' ? location.pathname === '/' : location.pathname.startsWith(i.ruta)
    )?.texto || 'Panel Principal';

  return (
    <div className="app-shell">
      <aside className={clsx('sidebar', menuAbierto && 'open')}>
        <div>
          <div className="sidebar-brand">Funeraria &amp; Cobros</div>
          <div className="sidebar-user">
            <div className="sidebar-user-name">
              {usuario?.nombre} {usuario?.apellido}
            </div>
            <span className="sidebar-user-role">{rol || 'USUARIO'}</span>
          </div>

          <nav className="sidebar-nav">
            {menuItems.map((item) => {
              const activa =
                item.ruta === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.ruta);

              return (
                <button
                  key={item.ruta}
                  type="button"
                  onClick={() => {
                    navigate(item.ruta);
                    setMenuAbierto(false);
                  }}
                  className={clsx('nav-item', activa && 'active')}
                >
                  {item.texto}
                </button>
              );
            })}
          </nav>
        </div>

        <button type="button" onClick={handleLogout} className="btn btn-danger-soft btn-full">
          Cerrar sesión
        </button>
      </aside>
      <div
        className={clsx('sidebar-backdrop', menuAbierto && 'open')}
        onClick={() => setMenuAbierto(false)}
      />

      <div className="main-area">
        <header className="topbar">
          <h1 className="topbar-title">{tituloActual}</h1>
          <button
            type="button"
            onClick={() => setMenuAbierto((prev) => !prev)}
            className="btn btn-secondary btn-sm mobile-menu-btn"
          >
            {menuAbierto ? 'Cerrar menú' : 'Menú'}
          </button>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}