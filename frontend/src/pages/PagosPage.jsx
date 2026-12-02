import { useEffect, useState, useCallback, useMemo } from 'react';
import clsx from 'clsx';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ESTADO_INICIAL = {
  titular: '',
  cobrador: '',
  numeroCuota: '1',
  valor: '',
  fechaVencimiento: '',
  estado: 'PENDIENTE',
  fechaPago: '',
  observacion: ''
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

const aNumeroSeguro = (valor, fallback = 0) => {
  if (valor === undefined || valor === null || valor === '') return fallback;
  const num = Number(valor);
  return Number.isFinite(num) ? num : fallback;
};

const formatearMoneda = (valor) => {
  const num = aNumeroSeguro(valor, 0);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(num);
};

const formatearFecha = (fechaIso) => {
  if (!fechaIso) return '-';
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return String(fechaIso).slice(0, 10);
  return fecha.toLocaleDateString('es-CO');
};

export default function PagosPage() {
  const { usuario } = useAuth();
  const puedeEliminar =
    usuario?.rol === 'ADMIN_GENERAL' || usuario?.rol === 'ADMIN_FUNERARIA';

  const [pagos, setPagos] = useState([]);
  const [resumenApi, setResumenApi] = useState(null);
  const [titulares, setTitulares] = useState([]);
  const [cobradores, setCobradores] = useState([]);

  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroTitular, setFiltroTitular] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const [form, setForm] = useState(ESTADO_INICIAL);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [procesandoId, setProcesandoId] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [erroresCampo, setErroresCampo] = useState([]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const paramsPagos = {};
      if (filtroEstado) paramsPagos.estado = filtroEstado;
      if (filtroTitular) paramsPagos.titularId = filtroTitular;

      const paramsResumen = {};
      if (filtroTitular) paramsResumen.titularId = filtroTitular;

      const [pagResp, resResp, titResp, usrResp] = await Promise.all([
        api.get('/pagos', { params: paramsPagos }),
        api.get('/pagos/resumen', { params: paramsResumen }).catch(() => null),
        api.get('/titulares'),
        api.get('/usuarios').catch(() => ({ data: { data: [] } }))
      ]);

      setPagos(extraerLista(pagResp, 'pagos'));
      setResumenApi(resResp?.data?.data || null);
      setTitulares(extraerLista(titResp, 'titulares'));

      const listaUsuarios = extraerLista(usrResp, 'usuarios');
      const soloCobradores = listaUsuarios.filter(
        (u) => u.rol === 'COBRADOR' || u.rol === 'ADMIN_FUNERARIA'
      );
      setCobradores(soloCobradores.length > 0 ? soloCobradores : listaUsuarios);
    } catch (err) {
      setError(
        err.response?.data?.mensaje || 'No se pudo cargar la cartera de pagos.'
      );
    } finally {
      setCargando(false);
    }
  }, [filtroEstado, filtroTitular]);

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
    const hoyIso = new Date().toISOString().slice(0, 10);
    setForm({
      ...ESTADO_INICIAL,
      titular: filtroTitular || (titulares[0]?._id ?? ''),
      cobrador: usuario?.rol === 'COBRADOR' ? usuario._id : '',
      numeroCuota: '1',
      fechaVencimiento: hoyIso
    });
    limpiarMensajes();
    setMostrarForm(true);
  };

  const abrirEditar = (pago) => {
    setEditandoId(pago._id);
    setForm({
      titular: pago.titular?._id || pago.titular || '',
      cobrador: pago.cobrador?._id || pago.cobrador || '',
      numeroCuota: pago.numeroCuota ? String(pago.numeroCuota) : '1',
      valor: pago.valor !== undefined && pago.valor !== null ? String(pago.valor) : '',
      fechaVencimiento: pago.fechaVencimiento
        ? String(pago.fechaVencimiento).slice(0, 10)
        : '',
      estado: pago.estado || 'PENDIENTE',
      fechaPago: pago.fechaPago ? String(pago.fechaPago).slice(0, 10) : '',
      observacion: pago.observacion || ''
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

    const payload = {
      titular: form.titular,
      cobrador: form.cobrador || null,
      numeroCuota: Math.max(1, aNumeroSeguro(form.numeroCuota, 1)),
      valor: aNumeroSeguro(form.valor, 0),
      fechaVencimiento: form.fechaVencimiento,
      estado: form.estado,
      observacion: form.observacion
    };
    if (form.fechaPago) {
      payload.fechaPago = form.fechaPago;
    }

    try {
      if (editandoId) {
        await api.put(`/pagos/${editandoId}`, payload);
        setMensaje('Pago actualizado y saldo del plan sincronizado.');
      } else {
        await api.post('/pagos', payload);
        setMensaje('Registro de pago creado y saldo del plan sincronizado.');
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(ESTADO_INICIAL);
      await cargarDatos();
    } catch (err) {
      const data = err.response?.data;
      setError(data?.mensaje || 'Error al guardar el pago.');
      setErroresCampo(Array.isArray(data?.errores) ? data.errores : []);
    } finally {
      setGuardando(false);
    }
  };

  const marcarComoPagado = async (pago) => {
    setProcesandoId(pago._id);
    limpiarMensajes();
    try {
      await api.put(`/pagos/${pago._id}`, {
        estado: 'PAGADO',
        fechaPago: new Date().toISOString()
      });
      setMensaje('Pago marcado como PAGADO y descontado del plan.');
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo marcar el pago como pagado.');
    } finally {
      setProcesandoId(null);
    }
  };

  const handleEliminar = async (id) => {
    setProcesandoId(id);
    limpiarMensajes();
    try {
      await api.delete(`/pagos/${id}`);
      setMensaje('Registro de pago eliminado y saldo del plan recalculado.');
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo eliminar el pago.');
    } finally {
      setProcesandoId(null);
    }
  };

  const obtenerTitularObj = (pago) => {
    const ref = pago.titular;
    if (!ref) return null;
    if (typeof ref === 'object') return ref;
    return titulares.find((t) => t._id === ref) || null;
  };

  const obtenerNombreTitular = (pago) => {
    const tit = obtenerTitularObj(pago);
    if (!tit) return '-';
    return `${tit.nombres || ''} ${tit.apellidos || ''}`.trim() || '-';
  };

  const obtenerNombreCobrador = (pago) => {
    const ref = pago.cobrador;
    if (!ref) return '-';
    if (typeof ref === 'object') {
      return `${ref.nombre || ''} ${ref.apellido || ''}`.trim() || '-';
    }
    const encontrado = cobradores.find((c) => c._id === ref);
    return encontrado
      ? `${encontrado.nombre || ''} ${encontrado.apellido || ''}`.trim()
      : '-';
  };

  const kpis = useMemo(() => {
    const calculado = pagos.reduce(
      (acc, p) => {
        const val = aNumeroSeguro(p.valor, 0);
        acc.totalValor += val;
        if (p.estado === 'PAGADO') {
          acc.recaudado += val;
        } else if (p.estado === 'VENCIDO') {
          acc.vencido += val;
        } else {
          acc.pendiente += val;
        }
        return acc;
      },
      { totalValor: 0, recaudado: 0, pendiente: 0, vencido: 0 }
    );

    if (!resumenApi || typeof resumenApi !== 'object') {
      return calculado;
    }

    const candidatoRecaudado =
      resumenApi.totalRecaudado ??
      resumenApi.recaudado ??
      resumenApi.pagado ??
      resumenApi.montoPagado;

    const candidatoPendiente =
      resumenApi.totalPendiente ??
      resumenApi.pendiente ??
      resumenApi.montoPendiente;

    const candidatoVencido =
      resumenApi.totalVencido ??
      resumenApi.vencido ??
      resumenApi.montoVencido;

    return {
      recaudado: aNumeroSeguro(candidatoRecaudado, calculado.recaudado),
      pendiente: aNumeroSeguro(candidatoPendiente, calculado.pendiente),
      vencido: aNumeroSeguro(candidatoVencido, calculado.vencido)
    };
  }, [pagos, resumenApi]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return pagos;
    return pagos.filter((p) => {
      const tit = obtenerTitularObj(p);
      const nomTit = obtenerNombreTitular(p).toLowerCase();
      const docTit = String(tit?.numeroDocumento || '').toLowerCase();
      const nomCob = obtenerNombreCobrador(p).toLowerCase();
      const obs = String(p.observacion || '').toLowerCase();
      const cuotaStr = `cuota ${p.numeroCuota || 1}`;
      return (
        nomTit.includes(q) ||
        docTit.includes(q) ||
        nomCob.includes(q) ||
        obs.includes(q) ||
        cuotaStr.includes(q)
      );
    });
  }, [pagos, busqueda, titulares, cobradores]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Pagos y Cartera</h2>
          <p className="page-subtitle">
            Control de cuotas mensuales, descuento de plan, vencimientos y cartera
          </p>
        </div>
        <button type="button" onClick={abrirNuevo} className="btn btn-primary">
          + Nuevo pago / cuota
        </button>
      </div>

      <div className="form-grid-2" style={{ marginBottom: '20px' }}>
        <div className="card">
          <div className="kpi-meta">Total recaudado (PAGADO)</div>
          <div className="topbar-title" style={{ marginTop: '6px' }}>
            {formatearMoneda(kpis.recaudado)}
          </div>
        </div>
        <div className="card">
          <div className="kpi-meta">Pendiente y vencido por cobrar</div>
          <div className="topbar-title" style={{ marginTop: '6px' }}>
            {formatearMoneda(kpis.pendiente + kpis.vencido)}
          </div>
          <small className="kpi-meta">
            Pendiente: {formatearMoneda(kpis.pendiente)} · Vencido/Atrasado:{' '}
            {formatearMoneda(kpis.vencido)}
          </small>
        </div>
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && (
        <div className="alert alert-error">
          <div>
            <strong>{error}</strong>
          </div>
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
            {editandoId ? 'Editar registro de pago' : 'Registrar nueva cuota / pago'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="pago-titular">
                  Titular
                </label>
                <select
                  id="pago-titular"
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
                <label className="form-label" htmlFor="pago-numeroCuota">
                  Número de cuota
                </label>
                <input
                  id="pago-numeroCuota"
                  name="numeroCuota"
                  type="number"
                  min={1}
                  value={form.numeroCuota}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pago-cobrador">
                  Cobrador asignado (opcional)
                </label>
                <select
                  id="pago-cobrador"
                  name="cobrador"
                  value={form.cobrador}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="">-- Sin asignar / Automático --</option>
                  {cobradores.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.nombre} {c.apellido} ({c.rol})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pago-valor">
                  Valor (COP)
                </label>
                <input
                  id="pago-valor"
                  name="valor"
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={form.valor}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej: 20000"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pago-fechaVencimiento">
                  Fecha de vencimiento
                </label>
                <input
                  id="pago-fechaVencimiento"
                  name="fechaVencimiento"
                  type="date"
                  required
                  value={form.fechaVencimiento}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pago-estado">
                  Estado
                </label>
                <select
                  id="pago-estado"
                  name="estado"
                  value={form.estado}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="PENDIENTE">PENDIENTE</option>
                  <option value="PAGADO">PAGADO</option>
                  <option value="VENCIDO">VENCIDO (ATRASADO)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pago-fechaPago">
                  Fecha de pago (opcional)
                </label>
                <input
                  id="pago-fechaPago"
                  name="fechaPago"
                  type="date"
                  value={form.fechaPago}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pago-observacion">
                Observación
              </label>
              <input
                id="pago-observacion"
                name="observacion"
                type="text"
                value={form.observacion}
                onChange={handleChange}
                className="form-input"
                placeholder="Ej: Cuota 1 de 5 - Plan Familiar..."
              />
            </div>

            <div className="input-row">
              <button type="submit" disabled={guardando} className="btn btn-primary">
                {guardando
                  ? 'Guardando...'
                  : editandoId
                  ? 'Guardar cambios'
                  : 'Registrar pago'}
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
        <div
          className="page-header"
          style={{ marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}
        >
          <div className="input-row" style={{ flex: 1, minWidth: '240px', flexWrap: 'wrap' }}>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="form-input"
              style={{ maxWidth: '260px' }}
              placeholder="Buscar titular, cuota o cobrador..."
            />

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="form-select"
              style={{ maxWidth: '190px' }}
            >
              <option value="">Todos los estados</option>
              <option value="PENDIENTE">PENDIENTE</option>
              <option value="VENCIDO">VENCIDO / ATRASADO</option>
              <option value="PAGADO">PAGADO / FINALIZADO</option>
            </select>

            <select
              value={filtroTitular}
              onChange={(e) => setFiltroTitular(e.target.value)}
              className="form-select"
              style={{ maxWidth: '250px' }}
            >
              <option value="">Todos los titulares</option>
              {titulares.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.nombres} {t.apellidos}
                </option>
              ))}
            </select>
          </div>
          <span className="kpi-meta">{filtrados.length} registros</span>
        </div>

        {cargando ? (
          <div className="empty-state">Cargando pagos y cartera...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Titular / Plan</th>
                  <th>Cuota y Valor</th>
                  <th>Vencimiento</th>
                  <th>Fecha pago</th>
                  <th>Cobrador</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      No hay registros de pago que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  filtrados.map((pago) => {
                    const estaPagado = pago.estado === 'PAGADO';
                    const tit = obtenerTitularObj(pago);
                    const tienePlan = aNumeroSeguro(tit?.plan?.valorTotal, 0) > 0;
                    const estadoVisual = estaPagado
                      ? 'FINALIZADO'
                      : pago.estado === 'VENCIDO'
                      ? 'ATRASADO'
                      : 'PENDIENTE';

                    return (
                      <tr key={pago._id}>
                        <td>
                          <div>
                            <strong>{obtenerNombreTitular(pago)}</strong>
                          </div>
                          {tienePlan && (
                            <small className="kpi-meta" style={{ display: 'block' }}>
                              Saldo plan:{' '}
                              {formatearMoneda(
                                tit.plan.saldoPendiente ?? tit.plan.valorTotal
                              )}
                            </small>
                          )}
                          {pago.observacion && (
                            <small className="kpi-meta">{pago.observacion}</small>
                          )}
                        </td>
                        <td>
                          <div>
                            <strong>{formatearMoneda(pago.valor)}</strong>
                          </div>
                          <small className="kpi-meta">
                            Cuota #{pago.numeroCuota || 1}
                          </small>
                        </td>
                        <td>{formatearFecha(pago.fechaVencimiento)}</td>
                        <td>{formatearFecha(pago.fechaPago)}</td>
                        <td>{obtenerNombreCobrador(pago)}</td>
                        <td>
                          <span
                            className={clsx(
                              'badge',
                              `badge-${String(pago.estado || 'PENDIENTE').toLowerCase()}`
                            )}
                          >
                            {pago.estado || 'PENDIENTE'} · {estadoVisual}
                          </span>
                        </td>
                        <td>
                          <div className="input-row" style={{ gap: '6px', flexWrap: 'wrap' }}>
                            {!estaPagado && (
                              <button
                                type="button"
                                disabled={procesandoId === pago._id}
                                onClick={() => marcarComoPagado(pago)}
                                className="btn btn-primary btn-sm"
                              >
                                Marcar pagado
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => abrirEditar(pago)}
                              className="btn btn-secondary btn-sm"
                            >
                              Editar
                            </button>
                            {puedeEliminar && (
                              <button
                                type="button"
                                disabled={procesandoId === pago._id}
                                onClick={() => handleEliminar(pago._id)}
                                className="btn btn-danger-soft btn-sm"
                              >
                                Eliminar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}