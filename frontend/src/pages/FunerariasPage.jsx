import { useEffect, useState, useCallback } from 'react';
import clsx from 'clsx';
import api from '../api/axios';

const ESTADO_INICIAL = {
  nombreComercial: '',
  razonSocial: '',
  nit: '',
  fechaConstitucion: '',
  telefono: '',
  correo: '',
  direccion: '',
  municipio: '',
  departamento: 'Cauca',
  estado: 'ACTIVA'
};

export default function FunerariasPage() {
  const [funerarias, setFunerarias] = useState([]);
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [erroresCampo, setErroresCampo] = useState([]);

  const cargarFunerarias = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const resp = await api.get('/funerarias');
      setFunerarias(resp.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudieron cargar las funerarias.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarFunerarias();
  }, [cargarFunerarias]);

  const limpiarMensajes = () => {
    setMensaje('');
    setError('');
    setErroresCampo([]);
  };

  const abrirNuevo = () => {
    setEditandoId(null);
    setForm(ESTADO_INICIAL);
    limpiarMensajes();
    setMostrarForm(true);
  };

  const abrirEditar = (item) => {
    setEditandoId(item._id);
    const fechaFormateada = item.fechaConstitucion
      ? String(item.fechaConstitucion).slice(0, 10)
      : '';
    setForm({
      nombreComercial: item.nombreComercial || item.nombre || '',
      razonSocial: item.razonSocial || '',
      nit: item.nit || '',
      fechaConstitucion: fechaFormateada,
      telefono: item.telefono || '',
      correo: item.correo || '',
      direccion: item.direccion || '',
      municipio: item.municipio || item.ciudad || '',
      departamento: item.departamento || 'Cauca',
      estado: item.estado || 'ACTIVA'
    });
    limpiarMensajes();
    setMostrarForm(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    limpiarMensajes();
    try {
      if (editandoId) {
        await api.put(`/funerarias/${editandoId}`, form);
        setMensaje('Funeraria actualizada correctamente.');
      } else {
        await api.post('/funerarias', form);
        setMensaje('Funeraria registrada correctamente.');
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(ESTADO_INICIAL);
      await cargarFunerarias();
    } catch (err) {
      const data = err.response?.data;
      setError(data?.mensaje || 'Error al guardar la funeraria.');
      setErroresCampo(Array.isArray(data?.errores) ? data.errores : []);
    } finally {
      setGuardando(false);
    }
  };

  const erroresDe = (campo) =>
    erroresCampo.filter((item) => item.campo === campo).map((item) => item.mensaje);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Funerarias</h2>
          <p className="page-subtitle">Administración de entidades funerarias y sedes registradas</p>
        </div>
        <button type="button" onClick={abrirNuevo} className="btn btn-primary">
          + Nueva funeraria
        </button>
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && (
        <div className="alert alert-error">
          <div><strong>{error}</strong></div>
          {erroresCampo.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: '18px' }}>
              {erroresCampo.map((errItem, idx) => (
                <li key={`${errItem.campo}-${idx}`}>
                  <strong>{errItem.campo}:</strong> {errItem.mensaje}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mostrarForm && (
        <div className="card" style={{ marginBottom: '22px' }}>
          <h3 className="topbar-title" style={{ marginBottom: '16px' }}>
            {editandoId ? 'Editar funeraria' : 'Registrar nueva funeraria'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="fun-nombreComercial">Nombre comercial</label>
                <input
                  id="fun-nombreComercial"
                  name="nombreComercial"
                  type="text"
                  required
                  value={form.nombreComercial}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Funeraria San Bernabé"
                />
                {erroresDe('nombreComercial').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-razonSocial">Razón social</label>
                <input
                  id="fun-razonSocial"
                  name="razonSocial"
                  type="text"
                  required
                  value={form.razonSocial}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Servicios Funerarios San Bernabé S.A.S."
                />
                {erroresDe('razonSocial').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-nit">NIT</label>
                <input
                  id="fun-nit"
                  name="nit"
                  type="text"
                  required
                  value={form.nit}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="900123456-7"
                />
                {erroresDe('nit').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-fechaConstitucion">Fecha de constitución</label>
                <input
                  id="fun-fechaConstitucion"
                  name="fechaConstitucion"
                  type="date"
                  required
                  value={form.fechaConstitucion}
                  onChange={handleChange}
                  className="form-input"
                />
                {erroresDe('fechaConstitucion').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-municipio">Municipio</label>
                <input
                  id="fun-municipio"
                  name="municipio"
                  type="text"
                  required
                  value={form.municipio}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Popayán"
                />
                {erroresDe('municipio').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-departamento">Departamento</label>
                <input
                  id="fun-departamento"
                  name="departamento"
                  type="text"
                  required
                  value={form.departamento}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Cauca"
                />
                {erroresDe('departamento').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-telefono">Teléfono</label>
                <input
                  id="fun-telefono"
                  name="telefono"
                  type="text"
                  value={form.telefono}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="3100000000"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-correo">Correo electrónico</label>
                <input
                  id="fun-correo"
                  name="correo"
                  type="email"
                  value={form.correo}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="contacto@funeraria.com"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fun-estado">Estado</label>
                <select
                  id="fun-estado"
                  name="estado"
                  value={form.estado}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="ACTIVA">ACTIVA</option>
                  <option value="INACTIVA">INACTIVA</option>
                  <option value="SUSPENDIDA">SUSPENDIDA</option>
                </select>
                {erroresDe('estado').map((m, i) => (
                  <small key={i} className="kpi-meta" style={{ color: 'var(--danger)' }}>{m}</small>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="fun-direccion">Dirección</label>
              <input
                id="fun-direccion"
                name="direccion"
                type="text"
                value={form.direccion}
                onChange={handleChange}
                className="form-input"
                placeholder="Cra. 6 # 12-34"
              />
            </div>

            <div className="input-row">
              <button type="submit" disabled={guardando} className="btn btn-primary">
                {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear funeraria'}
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
          <div className="empty-state">Cargando funerarias...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre comercial</th>
                  <th>NIT</th>
                  <th>Municipio</th>
                  <th>Departamento</th>
                  <th>Teléfono</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {funerarias.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      No hay funerarias registradas.
                    </td>
                  </tr>
                ) : (
                  funerarias.map((item) => (
                    <tr key={item._id}>
                      <td><strong>{item.nombreComercial || item.nombre}</strong></td>
                      <td>{item.nit}</td>
                      <td>{item.municipio || item.ciudad || '-'}</td>
                      <td>{item.departamento || '-'}</td>
                      <td>{item.telefono || '-'}</td>
                      <td>
                        <span className={clsx('badge', `badge-${(item.estado || '').toLowerCase()}`)}>
                          {item.estado}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => abrirEditar(item)}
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