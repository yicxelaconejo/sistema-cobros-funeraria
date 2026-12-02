import { useEffect, useState, useCallback } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ESTADO_INICIAL = {
  titular: '',
  nombres: '',
  apellidos: '',
  parentesco: 'HIJO_A',
  tipoDocumento: 'CC',
  numeroDocumento: '',
  fechaNacimiento: ''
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

const ETIQUETAS_PARENTESCO = {
  CONYUGE: 'Cónyuge',
  HIJO_A: 'Hijo / Hija',
  PADRE: 'Padre',
  MADRE: 'Madre',
  HERMANO_A: 'Hermano / Hermana',
  NIETO_A: 'Nieto / Nieta',
  OTRO: 'Otro'
};

export default function AfiliadosPage() {
  const { usuario } = useAuth();
  const esAdminGeneral = usuario?.rol === 'ADMIN_GENERAL';

  const [afiliados, setAfiliados] = useState([]);
  const [titulares, setTitulares] = useState([]);
  const [filtroTitular, setFiltroTitular] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [erroresCampo, setErroresCampo] = useState([]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [afiResp, titResp] = await Promise.all([
        api.get('/afiliados'),
        api.get('/titulares')
      ]);
      setAfiliados(extraerLista(afiResp, 'afiliados'));
      setTitulares(extraerLista(titResp, 'titulares'));
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudieron cargar los afiliados.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const limpiarMensajes = () => {
    setMensaje('');
    setError('');
    setErroresCampo([]);
  };

  const abrirNuevo = () => {
    setEditandoId(null);
    setForm({
      ...ESTADO_INICIAL,
      titular: filtroTitular || (titulares[0]?._id ?? '')
    });
    limpiarMensajes();
    setMostrarForm(true);
  };

  const abrirEditar = (afi) => {
    setEditandoId(afi._id);
    const fechaFormateada = afi.fechaNacimiento
      ? String(afi.fechaNacimiento).slice(0, 10)
      : '';
    setForm({
      titular: afi.titular?._id || afi.titular || '',
      nombres: afi.nombres || '',
      apellidos: afi.apellidos || '',
      parentesco: afi.parentesco || 'HIJO_A',
      tipoDocumento: afi.tipoDocumento || 'CC',
      numeroDocumento: afi.numeroDocumento || '',
      fechaNacimiento: fechaFormateada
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
        const { titular, ...datosEdicion } = form;
        await api.put(`/afiliados/${editandoId}`, datosEdicion);
        setMensaje('Afiliado actualizado correctamente.');
      } else {
        await api.post('/afiliados', form);
        setMensaje('Afiliado registrado correctamente.');
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(ESTADO_INICIAL);
      await cargarDatos();
    } catch (err) {
      const data = err.response?.data;
      setError(data?.mensaje || 'Error al guardar el afiliado.');
      setErroresCampo(Array.isArray(data?.errores) ? data.errores : []);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id) => {
    limpiarMensajes();
    try {
      await api.delete(`/afiliados/${id}`);
      setMensaje('Afiliado eliminado correctamente.');
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo eliminar el afiliado.');
    }
  };

  const obtenerNombreTitular = (afi) => {
    const ref = afi.titular;
    if (!ref) return '';
    if (typeof ref === 'object') {
      return `${ref.nombres || ''} ${ref.apellidos || ''}`.trim();
    }
    const encontrado = titulares.find((t) => t._id === ref);
    return encontrado
      ? `${encontrado.nombres || ''} ${encontrado.apellidos || ''}`.trim()
      : '';
  };

  const filtrados = afiliados.filter((a) => {
    const idTit = a.titular?._id || a.titular || '';
    if (filtroTitular && idTit !== filtroTitular) return false;

    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    const nombreCompleto = `${a.nombres || ''} ${a.apellidos || ''}`.toLowerCase();
    const doc = String(a.numeroDocumento || '').toLowerCase();
    const nomTit = obtenerNombreTitular(a).toLowerCase();
    return nombreCompleto.includes(q) || doc.includes(q) || nomTit.includes(q);
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Afiliados y Beneficiarios</h2>
          <p className="page-subtitle">
            Registro de beneficiarios asociados a cada titular {esAdminGeneral ? '(vista global)' : ''}
          </p>
        </div>
        <button type="button" onClick={abrirNuevo} className="btn btn-primary">
          + Nuevo afiliado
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
                  <strong>{errItem.campo} :</strong> {errItem.mensaje}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mostrarForm && (
        <div className="card" style={{ marginBottom: '22px' }}>
          <h3 className="topbar-title" style={{ marginBottom: '16px' }}>
            {editandoId ? 'Editar afiliado' : 'Registrar nuevo afiliado'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="afi-titular">Titular</label>
                <select
                  id="afi-titular"
                  name="titular"
                  required
                  disabled={Boolean(editandoId)}
                  value={form.titular}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="">-- Seleccionar titular --</option>
                  {titulares.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.nombres} {t.apellidos} ({t.numeroDocumento})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="afi-parentesco">Parentesco</label>
                <select
                  id="afi-parentesco"
                  name="parentesco"
                  required
                  value={form.parentesco}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="CONYUGE">Cónyuge</option>
                  <option value="HIJO_A">Hijo / Hija</option>
                  <option value="PADRE">Padre</option>
                  <option value="MADRE">Madre</option>
                  <option value="HERMANO_A">Hermano / Hermana</option>
                  <option value="NIETO_A">Nieto / Nieta</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="afi-nombres">Nombres</label>
                <input
                  id="afi-nombres"
                  name="nombres"
                  type="text"
                  required
                  minLength={2}
                  value={form.nombres}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="afi-apellidos">Apellidos</label>
                <input
                  id="afi-apellidos"
                  name="apellidos"
                  type="text"
                  required
                  minLength={2}
                  value={form.apellidos}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="afi-tipoDocumento">Tipo de documento</label>
                <select
                  id="afi-tipoDocumento"
                  name="tipoDocumento"
                  required
                  value={form.tipoDocumento}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="CC">CC</option>
                  <option value="TI">TI</option>
                  <option value="RC">RC</option>
                  <option value="CE">CE</option>
                  <option value="PASAPORTE">PASAPORTE</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="afi-numeroDocumento">Número de documento</label>
                <input
                  id="afi-numeroDocumento"
                  name="numeroDocumento"
                  type="text"
                  required
                  value={form.numeroDocumento}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="afi-fechaNacimiento">Fecha de nacimiento</label>
                <input
                  id="afi-fechaNacimiento"
                  name="fechaNacimiento"
                  type="date"
                  required
                  value={form.fechaNacimiento}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>
            </div>

            <div className="input-row">
              <button type="submit" disabled={guardando} className="btn btn-primary">
                {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear afiliado'}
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
        <div className="page-header" style={{ marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
          <div className="input-row" style={{ flex: 1, minWidth: '240px' }}>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="form-input"
              style={{ maxWidth: '300px' }}
              placeholder="Buscar afiliado, documento o titular..."
            />
            <select
              value={filtroTitular}
              onChange={(e) => setFiltroTitular(e.target.value)}
              className="form-select"
              style={{ maxWidth: '280px' }}
            >
              <option value="">Todos los titulares</option>
              {titulares.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.nombres} {t.apellidos}
                </option>
              ))}
            </select>
          </div>
          <span className="kpi-meta">{filtrados.length} registrados</span>
        </div>

        {cargando ? (
          <div className="empty-state">Cargando afiliados...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Afiliado</th>
                  <th>Documento</th>
                  <th>Parentesco</th>
                  <th>Titular</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-state">
                      No hay afiliados registrados.
                    </td>
                  </tr>
                ) : (
                  filtrados.map((afi) => (
                    <tr key={afi._id}>
                      <td><strong>{afi.nombres} {afi.apellidos}</strong></td>
                      <td>{afi.tipoDocumento ? `${afi.tipoDocumento} ` : ''}{afi.numeroDocumento || '-'}</td>
                      <td>{ETIQUETAS_PARENTESCO[afi.parentesco] || afi.parentesco || '-'}</td>
                      <td>{obtenerNombreTitular(afi) || '-'}</td>
                      <td>
                        <div className="input-row" style={{ gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => abrirEditar(afi)}
                            className="btn btn-secondary btn-sm"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminar(afi._id)}
                            className="btn btn-danger-soft btn-sm"
                          >
                            Eliminar
                          </button>
                        </div>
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