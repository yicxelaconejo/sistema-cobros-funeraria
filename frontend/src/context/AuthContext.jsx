import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(() => {
    try {
      const guardado = localStorage.getItem('usuario');
      return guardado ? JSON.parse(guardado) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [cargando, setCargando] = useState(true);

  const cerrarSesion = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setToken(null);
    setUsuario(null);
  }, []);

  useEffect(() => {
    const verificarSesion = async () => {
      if (!token) {
        setCargando(false);
        return;
      }
      try {
        const { data } = await api.get('/auth/perfil');
        if (data?.ok && data?.data) {
          setUsuario(data.data);
          localStorage.setItem('usuario', JSON.stringify(data.data));
        }
      } catch {
        cerrarSesion();
      } finally {
        setCargando(false);
      }
    };

    verificarSesion();
  }, [token, cerrarSesion]);

  const iniciarSesion = async (correo, password) => {
    const { data } = await api.post('/auth/login', { correo, password });
    if (data?.ok && data?.token) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('usuario', JSON.stringify(data.usuario));
      setToken(data.token);
      setUsuario(data.usuario);
    }
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        usuario,
        token,
        cargando,
        estaAutenticado: Boolean(token && usuario),
        iniciarSesion,
        cerrarSesion
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
};