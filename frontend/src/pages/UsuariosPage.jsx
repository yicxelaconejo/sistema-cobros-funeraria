import { useEffect, useState, useCallback } from 'react';
import clsx from 'clsx';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ESTADO_INICIAL = {
  nombre: '',
  apellido: '',
  correo: '',
  password: '',
  telefono: '',
  rol: 'COBRADOR',
  funeraria: '',
  activo: true
};

const extraerLista = (resp, claveAnidada) => {
  const payload = resp?.data;
  if (Array.isArray(payload?.data)) return payload.data;
  if (claveAnidada && Array.isArray(payload?.data?.[claveAnidada])) {
    return payload.data[claveAnidada];
  }
  if (Array.isArray(payload)) return payload;
  return [];
};

const obtenerNombreFuneraria = (fun) => {
  if (!fun) return '';
  if (typeof fun === 'string') return fun;
  return fun.nombreComercial || fun.razonSocial || fun.nombre || fun._id || '';
};

export default function UsuariosPage() {
  const { usuario } = useAuth();
  const esAdminGeneral = usuario?.rol === 'ADMIN_GENERAL';

  const [usuarios, setUsuarios] = useState([]);
  const [funerarias, setFunerarias] = useState([]);
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const peticiones = [api.get('/usuarios')];
      if (esAdminGeneral) {
        peticiones.push(api.get('/funerarias'));
      }
      const [usrResp, funResp] = await Promise.all(peticiones);
      setUsuarios(extraerLista(usrResp, 'usuarios'));
      if (funResp) {
        setFunerarias(extraerLista(funResp, 'funerarias'));
      }
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudieron cargar los usuarios.');
    } finally {
      setCargando(false);
    }
  }, [esAdminGeneral]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const abrirNuevo = () => {
    setEditandoId(null);
    setForm({
      ...ESTADO_INICIAL,
      funeraria: !esAdminGeneral && usuario?.funeraria ? usuario.funeraria : ''
    });
    setMensaje('');
    setError('');
    setMostrarForm(true);
  };

  const abrirEditar = (usr) => {
    setEditandoId(usr._id);
    setForm({
      nombre: usr.nombre || '',
      apellido: usr.apellido || '',
      correo: usr.correo || '',
      password: '',
      telefono: usr.telefono || '',
      rol: usr.rol || 'COBRADOR',
      funeraria: usr.funeraria?._id || usr.funeraria || '',
      activo: usr.activo !== false
    });
    setMensaje('');
    setError('');
    setMostrarForm(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');

    const payload = { ...form };
    if (editandoId && !payload.password) {
      delete payload.password;
    }
    if (!payload.funeraria) {
      delete payload.funeraria;
    }

    try {
      if (editandoId) {
        await api.put(`/usuarios/${editandoId}`, payload);
        setMensaje('Usuario actualizado correctamente.');
      } else {
        await api.post('/usuarios', payload);
        setMensaje('Usuario creado correctamente.');
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(ESTADO_INICIAL);
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || 'Error al guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Usuarios</h2>
          <p className="page-subtitle">Gestión de administradores y cobradores del sistema</p>
        </div>
        <button type="button" onClick={abrirNuevo} className="btn btn-primary">
          + Nuevo usuario
        </button>
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {mostrarForm && (
        <div className="card" style={{ marginBottom: '22px' }}>
          <h3 className="topbar-title" style={{ marginBottom: '16px' }}>
            {editandoId ? 'Editar usuario' : 'Registrar nuevo usuario'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="usr-nombre">Nombre</label>
                <input
                  id="usr-nombre"
                  name="nombre"
                  type="text"
                  required
                  value={form.nombre}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="usr-apellido">Apellido</label>
                <input
                  id="usr-apellido"
                  name="apellido"
                  type="text"
                  required
                  value={form.apellido}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="usr-correo">Correo electrónico</label>
                <input
                  id="usr-correo"
                  name="correo"
                  type="email"
                  required
                  value={form.correo}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="usr-password">
                  Contraseña {editandoId && '(dejar en blanco para mantener)'}
                </label>
                <input
                  id="usr-password"
                  name="password"
                  type="password"
                  required={!editandoId}
                  value={form.password}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="••••••••"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="usr-telefono">Teléfono</label>
                <input
                  id="usr-telefono"
                  name="telefono"
                  type="text"
                  value={form.telefono}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="usr-rol">Rol</label>
                <select
                  id="usr-rol"
                  name="rol"
                  value={form.rol}
                  onChange={handleChange}
                  className="form-select"
                >
                  {esAdminGeneral && <option value="ADMIN_GENERAL">ADMIN_GENERAL</option>}
                  <option value="ADMIN_FUNERARIA">ADMIN_FUNERARIA</option>
                  <option value="COBRADOR">COBRADOR</option>
                </select>
              </div>

              {esAdminGeneral && (
                <div className="form-group">
                  <label className="form-label" htmlFor="usr-funeraria">Funeraria asignada</label>
                  <select
                    id="usr-funeraria"
                    name="funeraria"
                    value={form.funeraria}
                    onChange={handleChange}
                    className="form-select"
                  >
                    <option value="">-- Sin asignar / Global --</option>
                    {funerarias.map((f) => (
                      <option key={f._id} value={f._id}>
                        {obtenerNombreFuneraria(f)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="form-group">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  name="activo"
                  checked={form.activo}
                  onChange={handleChange}
                />
                Usuario activo
              </label>
            </div>

            <div className="input-row">
              <button type="submit" disabled={guardando} className="btn btn-primary">
                {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear usuario'}
              </button>
              <button
                type="button"
                onClick={() => setMostrarForm(false)}
                className="btn btn-secondary"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {cargando ? (
          <div className="empty-state">Cargando usuarios...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre completo</th>
                  <th>Correo</th>
                  <th>Teléfono</th>
                  <th>Rol</th>
                  <th>Funeraria</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      No hay usuarios registrados.
                    </td>
                  </tr>
                ) : (
                  usuarios.map((usr) => (
                    <tr key={usr._id}>
                      <td><strong>{usr.nombre} {usr.apellido}</strong></td>
                      <td>{usr.correo}</td>
                      <td>{usr.telefono || '-'}</td>
                      <td><span className="badge badge-planificada">{usr.rol}</span></td>
                      <td>{obtenerNombreFuneraria(usr.funeraria) || '-'}</td>
                      <td>
                        <span className={clsx('badge', usr.activo !== false ? 'badge-activo' : 'badge-inactivo')}>
                          {usr.activo !== false ? 'ACTIVO' : 'INACTIVO'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => abrirEditar(usr)}
                          className="btn btn-secondary btn-sm"
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}