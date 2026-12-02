import { useEffect, useState, useCallback } from 'react';
import clsx from 'clsx';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ESTADO_INICIAL = {
  funeraria: '',
  nombre: '',
  descripcion: '',
  valorBase: '',
  beneficiariosIncluidos: '1',
  valorPorBeneficiario: '0',
  periodoPago: 'MENSUAL',
  cuotasPorDefecto: '12',
  carenciaEnfermedadDias: '60',
  tramitesYTraslados: true,
  preparacion: true,
  velacion: true,
  destinoFinal: true,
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

const formatearMoneda = (valor) => {
  const num = Number(valor || 0);
  if (!Number.isFinite(num)) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(num);
};

export default function PlanesServicioPage() {
  const { usuario } = useAuth();
  const esAdminGeneral = usuario?.rol === 'ADMIN_GENERAL';

  const [planes, setPlanes] = useState([]);
  const [funerarias, setFunerarias] = useState([]);
  const [busqueda, setBusqueda] = useState('');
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
      const peticiones = [api.get('/planes-servicio')];
      if (esAdminGeneral) {
        peticiones.push(api.get('/funerarias'));
      }
      const [planResp, funResp] = await Promise.all(peticiones);
      setPlanes(extraerLista(planResp, 'planes'));
      if (funResp) {
        setFunerarias(extraerLista(funResp, 'funerarias'));
      }
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          'No se pudieron cargar los planes y servicios.'
      );
    } finally {
      setCargando(false);
    }
  }, [esAdminGeneral]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const limpiarMensajes = () => {
    setMensaje('');
    setError('');
  };

  const abrirNuevo = () => {
    setEditandoId(null);
    setForm({
      ...ESTADO_INICIAL,
      funeraria: !esAdminGeneral && usuario?.funeraria ? usuario.funeraria : ''
    });
    limpiarMensajes();
    setMostrarForm(true);
  };

  const abrirEditar = (plan) => {
    setEditandoId(plan._id);
    setForm({
      funeraria: plan.funeraria?._id || plan.funeraria || '',
      nombre: plan.nombre || '',
      descripcion: plan.descripcion || '',
      valorBase: plan.valorBase !== undefined ? String(plan.valorBase) : '',
      beneficiariosIncluidos:
        plan.beneficiariosIncluidos !== undefined
          ? String(plan.beneficiariosIncluidos)
          : '1',
      valorPorBeneficiario:
        plan.valorPorBeneficiario !== undefined
          ? String(plan.valorPorBeneficiario)
          : '0',
      periodoPago: plan.periodoPago || 'MENSUAL',
      cuotasPorDefecto:
        plan.cuotasPorDefecto !== undefined ? String(plan.cuotasPorDefecto) : '12',
      carenciaEnfermedadDias:
        plan.carenciaEnfermedadDias !== undefined
          ? String(plan.carenciaEnfermedadDias)
          : '60',
      tramitesYTraslados: plan.etapasIncluidas?.tramitesYTraslados ?? true,
      preparacion: plan.etapasIncluidas?.preparacion ?? true,
      velacion: plan.etapasIncluidas?.velacion ?? true,
      destinoFinal: plan.etapasIncluidas?.destinoFinal ?? true,
      activo: plan.activo !== undefined ? Boolean(plan.activo) : true
    });
    limpiarMensajes();
    setMostrarForm(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const valorBaseNum = Number(form.valorBase || 0);
  const cuotasNum = Math.max(1, Number(form.cuotasPorDefecto || 1));
  const cuotaBaseEstimada =
    valorBaseNum > 0 ? Number((valorBaseNum / cuotasNum).toFixed(2)) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    limpiarMensajes();

    const payload = {
      nombre: form.nombre,
      descripcion: form.descripcion,
      valorBase: valorBaseNum,
      beneficiariosIncluidos: Math.max(0, Number(form.beneficiariosIncluidos || 0)),
      valorPorBeneficiario: Math.max(0, Number(form.valorPorBeneficiario || 0)),
      periodoPago: form.periodoPago,
      cuotasPorDefecto: cuotasNum,
      carenciaEnfermedadDias: Math.max(0, Number(form.carenciaEnfermedadDias || 0)),
      etapasIncluidas: {
        tramitesYTraslados: Boolean(form.tramitesYTraslados),
        preparacion: Boolean(form.preparacion),
        velacion: Boolean(form.velacion),
        destinoFinal: Boolean(form.destinoFinal)
      },
      activo: Boolean(form.activo)
    };

    if (form.funeraria) {
      payload.funeraria = form.funeraria;
    }

    try {
      if (editandoId) {
        await api.put(`/planes-servicio/${editandoId}`, payload);
        setMensaje('Plan / servicio actualizado correctamente.');
      } else {
        await api.post('/planes-servicio', payload);
        setMensaje('Plan / servicio creado correctamente.');
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(ESTADO_INICIAL);
      await cargarDatos();
    } catch (err) {
      setError(
        err.response?.data?.mensaje || 'Error al guardar el plan o servicio.'
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id) => {
    limpiarMensajes();
    try {
      await api.delete(`/planes-servicio/${id}`);
      setMensaje('Plan / servicio eliminado correctamente.');
      await cargarDatos();
    } catch (err) {
      setError(
        err.response?.data?.mensaje || 'No se pudo eliminar el plan o servicio.'
      );
    }
  };

  const filtrados = planes.filter((p) => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    const nom = String(p.nombre || '').toLowerCase();
    const desc = String(p.descripcion || '').toLowerCase();
    const fun = String(p.funeraria?.nombreComercial || '').toLowerCase();
    return nom.includes(q) || desc.includes(q) || fun.includes(q);
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Planes y Servicios Exequiales</h2>
          <p className="page-subtitle">
            Tarifas base, beneficiarios adicionales, periodos de pago y etapas del servicio
          </p>
        </div>
        <button type="button" onClick={abrirNuevo} className="btn btn-primary">
          + Nuevo plan / servicio
        </button>
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {mostrarForm && (
        <div className="card" style={{ marginBottom: '22px' }}>
          <h3 className="topbar-title" style={{ marginBottom: '16px' }}>
            {editandoId ? 'Editar plan / servicio' : 'Crear plan / servicio'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              {esAdminGeneral && (
                <div className="form-group">
                  <label className="form-label" htmlFor="plan-funeraria">
                    Funeraria
                  </label>
                  <select
                    id="plan-funeraria"
                    name="funeraria"
                    required
                    value={form.funeraria}
                    onChange={handleChange}
                    className="form-select"
                  >
                    <option value="">-- Seleccionar funeraria --</option>
                    {funerarias.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.nombreComercial || f.razonSocial || f._id}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="plan-nombre">
                  Nombre del plan o servicio
                </label>
                <input
                  id="plan-nombre"
                  name="nombre"
                  type="text"
                  required
                  value={form.nombre}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej: Plan Familiar Integral"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="plan-valorBase">
                  Valor base del plan (COP)
                </label>
                <input
                  id="plan-valorBase"
                  name="valorBase"
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={form.valorBase}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej: 120000"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="plan-beneficiariosIncluidos">
                  Beneficiarios incluidos en la base
                </label>
                <input
                  id="plan-beneficiariosIncluidos"
                  name="beneficiariosIncluidos"
                  type="number"
                  min={0}
                  value={form.beneficiariosIncluidos}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="plan-valorPorBeneficiario">
                  Adicional por beneficiario extra (COP)
                </label>
                <input
                  id="plan-valorPorBeneficiario"
                  name="valorPorBeneficiario"
                  type="number"
                  min={0}
                  step="any"
                  value={form.valorPorBeneficiario}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej: 15000"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="plan-periodoPago">
                  Periodo de pago
                </label>
                <select
                  id="plan-periodoPago"
                  name="periodoPago"
                  value={form.periodoPago}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="MENSUAL">MENSUAL</option>
                  <option value="TRIMESTRAL">TRIMESTRAL</option>
                  <option value="SEMESTRAL">SEMESTRAL</option>
                  <option value="ANUAL">ANUAL</option>
                  <option value="PERSONALIZADO">PERSONALIZADO</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="plan-cuotasPorDefecto">
                  Número de cuotas para dividir el valor
                </label>
                <input
                  id="plan-cuotasPorDefecto"
                  name="cuotasPorDefecto"
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={form.cuotasPorDefecto}
                  onChange={handleChange}
                  className="form-input"
                />
                {valorBaseNum > 0 && (
                  <small className="kpi-meta">
                    Cuota base estimada: {formatearMoneda(cuotaBaseEstimada)} ({form.periodoPago.toLowerCase()})
                  </small>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="plan-carenciaEnfermedadDias">
                  Carencia enfermedad / natural (días)
                </label>
                <input
                  id="plan-carenciaEnfermedadDias"
                  name="carenciaEnfermedadDias"
                  type="number"
                  min={0}
                  value={form.carenciaEnfermedadDias}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="plan-descripcion">
                Descripción / Cobertura adicional
              </label>
              <input
                id="plan-descripcion"
                name="descripcion"
                type="text"
                value={form.descripcion}
                onChange={handleChange}
                className="form-input"
                placeholder="Ej: Cobertura 24/7, traslado urbano y sala de velación"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Etapas del servicio incluidas</label>
              <div className="input-row" style={{ gap: '16px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    name="tramitesYTraslados"
                    checked={form.tramitesYTraslados}
                    onChange={handleChange}
                  />
                  Trámites y traslados
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    name="preparacion"
                    checked={form.preparacion}
                    onChange={handleChange}
                  />
                  Preparación / tanatopraxia
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    name="velacion"
                    checked={form.velacion}
                    onChange={handleChange}
                  />
                  Velación
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    name="destinoFinal"
                    checked={form.destinoFinal}
                    onChange={handleChange}
                  />
                  Destino final
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    name="activo"
                    checked={form.activo}
                    onChange={handleChange}
                  />
                  Plan activo
                </label>
              </div>
            </div>

            <div className="input-row">
              <button type="submit" disabled={guardando} className="btn btn-primary">
                {guardando
                  ? 'Guardando...'
                  : editandoId
                  ? 'Guardar cambios'
                  : 'Crear plan'}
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
        <div className="page-header" style={{ marginBottom: '16px' }}>
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="form-input"
            style={{ maxWidth: '340px' }}
            placeholder="Buscar plan o funeraria..."
          />
          <span className="kpi-meta">{filtrados.length} planes</span>
        </div>

        {cargando ? (
          <div className="empty-state">Cargando planes y servicios...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Plan / Servicio</th>
                  <th>Valor base y adicional</th>
                  <th>Periodo y cuotas</th>
                  <th>Carencia</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No hay planes o servicios registrados todavía.
                    </td>
                  </tr>
                ) : (
                  filtrados.map((plan) => (
                    <tr key={plan._id}>
                      <td>
                        <div><strong>{plan.nombre}</strong></div>
                        {plan.descripcion && (
                          <small className="kpi-meta">{plan.descripcion}</small>
                        )}
                      </td>
                      <td>
                        <div><strong>{formatearMoneda(plan.valorBase)}</strong></div>
                        <small className="kpi-meta">
                          +{formatearMoneda(plan.valorPorBeneficiario)} / extra (incl.{' '}
                          {plan.beneficiariosIncluidos ?? 1})
                        </small>
                      </td>
                      <td>
                        <div><strong>{plan.periodoPago || 'MENSUAL'}</strong></div>
                        <small className="kpi-meta">
                          {plan.cuotasPorDefecto || 1} cuota(s)
                        </small>
                      </td>
                      <td>{plan.carenciaEnfermedadDias ?? 60} días</td>
                      <td>
                        <span
                          className={clsx(
                            'badge',
                            plan.activo ? 'badge-activo' : 'badge-inactivo'
                          )}
                        >
                          {plan.activo ? 'ACTIVO' : 'INACTIVO'}
                        </span>
                      </td>
                      <td>
                        <div className="input-row" style={{ gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => abrirEditar(plan)}
                            className="btn btn-secondary btn-sm"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminar(plan._id)}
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