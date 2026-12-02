import { useEffect, useState, useCallback, useRef } from 'react';
import clsx from 'clsx';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ESTADO_INICIAL = {
  nombres: '',
  apellidos: '',
  tipoDocumento: 'CC',
  numeroDocumento: '',
  fechaNacimiento: '',
  telefono: '',
  correo: '',
  direccion: '',
  barrio: '',
  municipio: 'Popayán',
  departamento: 'Cauca',
  latitud: '',
  longitud: '',
  funeraria: '',
  cobrador: '',
  estadoAfiliacion: 'ACTIVO',
  planServicioId: '',
  planNombre: 'Plan Previsión',
  planValorTotal: '',
  planPeriodoPago: 'MENSUAL',
  planNumeroCuotas: '1',
  planFechaInicio: ''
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

const extraerMongoId = (valor) => {
  const raw = typeof valor === 'object' && valor !== null ? valor._id : valor;
  const limpio = String(raw || '').trim();
  return /^[a-f\d]{24}$/i.test(limpio) ? limpio : '';
};

const obtenerNombreUsuario = (u) => {
  if (!u || typeof u !== 'object') return '';
  const full = `${u.nombres || ''} ${u.apellidos || ''}`.trim();
  return u.nombre || full || u.correo || u.email || String(u._id || '');
};

const formatearMoneda = (valor) => {
  const num = Number(valor || 0);
  if (Number.isNaN(num)) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(num);
};

export default function TitularesPage() {
  const { usuario } = useAuth();
  const esAdminGeneral = usuario?.rol === 'ADMIN_GENERAL';

  const [titulares, setTitulares] = useState([]);
  const [funerarias, setFunerarias] = useState([]);
  const [planesCatalogo, setPlanesCatalogo] = useState([]);
  const [cobradores, setCobradores] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [erroresCampo, setErroresCampo] = useState([]);

  // Estados para autocompletado de direcciones y geolocalización
  const [consultaDireccion, setConsultaDireccion] = useState('');
  const [sugerencias, setSugerencias] = useState([]);
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  const [obteniendoUbicacion, setObteniendoUbicacion] = useState(false);
  const [avisoGeo, setAvisoGeo] = useState('');
  const timerRef = useRef(null);

  const cargarPlanesCatalogo = useCallback(async () => {
    try {
      const planesResp = await api.get('/planes-servicio');
      const listaPlanes = extraerLista(planesResp, 'planes');
      setPlanesCatalogo(listaPlanes);
      return listaPlanes;
    } catch {
      return [];
    }
  }, []);

  const cargarCobradores = useCallback(async (funerariaFiltro = '') => {
    try {
      const params = { rol: 'COBRADOR' };
      const funId = extraerMongoId(funerariaFiltro);
      if (funId) params.funerariaId = funId;

      const resp = await api.get('/usuarios', { params });
      const lista = extraerLista(resp, 'usuarios').length
        ? extraerLista(resp, 'usuarios')
        : extraerLista(resp, 'cobradores');

      const soloCobradores = lista.filter((u) => {
        if (!u?.rol) return true;
        return String(u.rol).toUpperCase() === 'COBRADOR';
      });
      setCobradores(soloCobradores);
      return soloCobradores;
    } catch {
      setCobradores([]);
      return [];
    }
  }, []);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const peticiones = [
        api.get('/titulares'),
        api.get('/planes-servicio'),
        api.get('/usuarios', { params: { rol: 'COBRADOR' } }).catch(() => ({ data: [] }))
      ];
      if (esAdminGeneral) {
        peticiones.push(api.get('/funerarias'));
      }
      const [titResp, planesResp, cobResp, funResp] = await Promise.all(peticiones);

      setTitulares(extraerLista(titResp, 'titulares'));
      setPlanesCatalogo(extraerLista(planesResp, 'planes'));

      const listaCob = extraerLista(cobResp, 'usuarios').length
        ? extraerLista(cobResp, 'usuarios')
        : extraerLista(cobResp, 'cobradores');
      setCobradores(
        listaCob.filter((u) => !u?.rol || String(u.rol).toUpperCase() === 'COBRADOR')
      );

      if (funResp) {
        setFunerarias(extraerLista(funResp, 'funerarias'));
      }
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudieron cargar los titulares.');
    } finally {
      setCargando(false);
    }
  }, [esAdminGeneral]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const limpiarMensajes = () => {
    setMensaje('');
    setError('');
    setErroresCampo([]);
    setAvisoGeo('');
  };

  const abrirNuevo = async () => {
    setEditandoId(null);
    const hoyIso = new Date().toISOString().slice(0, 10);
    const funInicial = !esAdminGeneral ? extraerMongoId(usuario?.funeraria) : '';
    setForm({
      ...ESTADO_INICIAL,
      funeraria: funInicial,
      cobrador: '',
      planFechaInicio: hoyIso
    });
    setConsultaDireccion('');
    setSugerencias([]);
    limpiarMensajes();
    setMostrarForm(true);

    const tareas = [];
    if (planesCatalogo.length === 0) tareas.push(cargarPlanesCatalogo());
    if (cobradores.length === 0) tareas.push(cargarCobradores(funInicial));
    if (tareas.length > 0) await Promise.all(tareas);
  };

  const abrirEditar = async (tit) => {
    setEditandoId(tit._id);
    const fechaFormateada = tit.fechaNacimiento
      ? String(tit.fechaNacimiento).slice(0, 10)
      : '';
    const fechaPlanFormateada = tit.plan?.fechaInicio
      ? String(tit.plan.fechaInicio).slice(0, 10)
      : '';
    const funTit = extraerMongoId(tit.funeraria);

    setForm({
      nombres: tit.nombres || '',
      apellidos: tit.apellidos || '',
      tipoDocumento: tit.tipoDocumento || 'CC',
      numeroDocumento: tit.numeroDocumento || '',
      fechaNacimiento: fechaFormateada,
      telefono: tit.telefono || '',
      correo: tit.correo || '',
      direccion: tit.direccion || '',
      barrio: tit.barrio || '',
      municipio: tit.municipio || 'Popayán',
      departamento: tit.departamento || 'Cauca',
      latitud: tit.latitud !== undefined && tit.latitud !== null ? String(tit.latitud) : '',
      longitud: tit.longitud !== undefined && tit.longitud !== null ? String(tit.longitud) : '',
      funeraria: funTit,
      cobrador: extraerMongoId(tit.cobrador),
      estadoAfiliacion: tit.estadoAfiliacion || tit.estado || 'ACTIVO',
      planServicioId: extraerMongoId(tit.plan?.planServicio),
      planNombre: tit.plan?.nombre || 'Plan Previsión',
      planValorTotal:
        tit.plan?.valorTotal !== undefined && tit.plan?.valorTotal !== null
          ? String(tit.plan.valorTotal)
          : '',
      planPeriodoPago: tit.plan?.periodoPago || 'MENSUAL',
      planNumeroCuotas:
        tit.plan?.numeroCuotas !== undefined && tit.plan?.numeroCuotas !== null
          ? String(tit.plan.numeroCuotas)
          : '1',
      planFechaInicio: fechaPlanFormateada
    });
    setConsultaDireccion(tit.direccion || '');
    setSugerencias([]);
    limpiarMensajes();
    setMostrarForm(true);

    const tareas = [];
    if (planesCatalogo.length === 0) tareas.push(cargarPlanesCatalogo());
    if (cobradores.length === 0) tareas.push(cargarCobradores(funTit));
    if (tareas.length > 0) await Promise.all(tareas);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const actualizado = { ...prev, [name]: value };
      if (name === 'planNumeroCuotas' && prev.planServicioId) {
        const planElegido = planesCatalogo.find(
          (p) => String(p._id) === String(prev.planServicioId)
        );
        const cuotasNuevas = Math.max(1, Number(value || 1));
        const basePlan = Number(planElegido?.valorBase || 0);
        if (basePlan > 0) {
          actualizado.planValorTotal = String(basePlan * cuotasNuevas);
        }
      }
      return actualizado;
    });
  };

  const handleSeleccionarPlanCatalogo = (planId) => {
    if (!planId) {
      setForm((prev) => ({
        ...prev,
        planServicioId: ''
      }));
      return;
    }

    const planElegido = planesCatalogo.find((p) => String(p._id) === String(planId));
    if (!planElegido) return;

    const funDelPlan = extraerMongoId(planElegido.funeraria);
    const cuotasPlan = Math.max(
      1,
      Number(planElegido.cuotasPorDefecto || form.planNumeroCuotas || 1)
    );
    const valorPorCuota = Number(planElegido.valorBase ?? 0);
    const valorTotalCalculado = valorPorCuota > 0 ? valorPorCuota * cuotasPlan : '';

    setForm((prev) => ({
      ...prev,
      funeraria: prev.funeraria || funDelPlan,
      planServicioId: planElegido._id,
      planNombre: planElegido.nombre || 'Plan Exequial',
      planPeriodoPago: planElegido.periodoPago || 'MENSUAL',
      planNumeroCuotas: String(cuotasPlan),
      planValorTotal:
        valorTotalCalculado !== '' ? String(valorTotalCalculado) : prev.planValorTotal
    }));
  };

  const planesDisponibles = planesCatalogo;

  const planSeleccionadoObj = planesCatalogo.find(
    (p) => String(p._id) === String(form.planServicioId)
  );

  const cobradoresFiltrados = cobradores.filter((c) => {
    const funActiva = extraerMongoId(
      form.funeraria || (!esAdminGeneral ? usuario?.funeraria : '')
    );
    const funCob = extraerMongoId(c.funeraria);
    if (!funActiva || !funCob) return true;
    return funActiva === funCob;
  });

  const buscarDirecciones = (texto) => {
    setConsultaDireccion(texto);
    setForm((prev) => ({ ...prev, direccion: texto }));

    if (timerRef.current) clearTimeout(timerRef.current);

    const limpio = texto.trim();
    if (limpio.length < 3) {
      setSugerencias([]);
      setBuscandoDireccion(false);
      return;
    }

    setBuscandoDireccion(true);
    timerRef.current = setTimeout(async () => {
      try {
        const contextoRegion = [form.municipio, form.departamento, 'Colombia']
          .map((s) => (s || '').trim())
          .filter(Boolean)
          .join(', ');
        const q = limpio.toLowerCase().includes('colombia')
          ? limpio
          : `${limpio}, ${contextoRegion}`;

        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=co&limit=6&q=${encodeURIComponent(q)}`;
        const resp = await fetch(url, {
          headers: { Accept: 'application/json' }
        });
        if (!resp.ok) throw new Error('Error al consultar direcciones');
        const data = await resp.json();
        setSugerencias(Array.isArray(data) ? data : []);
      } catch {
        setSugerencias([]);
      } finally {
        setBuscandoDireccion(false);
      }
    }, 450);
  };

  const seleccionarSugerencia = (item) => {
    const addr = item.address || {};
    const barrioDetectado =
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.hamlet ||
      addr.village ||
      form.barrio;

    const municipioDetectado =
      addr.city ||
      addr.town ||
      addr.municipality ||
      addr.county ||
      form.municipio;

    const departamentoDetectado = addr.state || form.departamento;

    const calle = addr.road || addr.pedestrian || addr.path || '';
    const numero = addr.house_number ? ` # ${addr.house_number}` : '';
    const direccionCorta = calle
      ? `${calle}${numero}`
      : item.display_name.split(',').slice(0, 2).join(',').trim();

    setForm((prev) => ({
      ...prev,
      direccion: direccionCorta,
      barrio: barrioDetectado || prev.barrio,
      municipio: municipioDetectado || prev.municipio,
      departamento: departamentoDetectado || prev.departamento,
      latitud: item.lat ? String(Number(item.lat).toFixed(6)) : prev.latitud,
      longitud: item.lon ? String(Number(item.lon).toFixed(6)) : prev.longitud
    }));
    setConsultaDireccion(direccionCorta);
    setSugerencias([]);
    setAvisoGeo(`Coordenadas cargadas desde: ${item.display_name}`);
  };

  const obtenerUbicacionActual = () => {
    setAvisoGeo('');
    if (!navigator.geolocation) {
      setAvisoGeo('Tu navegador no soporta geolocalización.');
      return;
    }

    setObteniendoUbicacion(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lon = Number(pos.coords.longitude.toFixed(6));

        setForm((prev) => ({
          ...prev,
          latitud: String(lat),
          longitud: String(lon)
        }));

        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`;
          const resp = await fetch(url, { headers: { Accept: 'application/json' } });
          if (resp.ok) {
            const data = await resp.json();
            const addr = data.address || {};
            const barrioDetectado =
              addr.neighbourhood || addr.suburb || addr.quarter || addr.hamlet || addr.village || '';
            const municipioDetectado =
              addr.city || addr.town || addr.municipality || addr.county || '';
            const departamentoDetectado = addr.state || '';
            const calle = addr.road || '';
            const direccionDetectada =
              calle || (data.display_name ? data.display_name.split(',')[0].trim() : '');

            setForm((prev) => ({
              ...prev,
              direccion: prev.direccion || direccionDetectada,
              barrio: prev.barrio || barrioDetectado,
              municipio: municipioDetectado || prev.municipio,
              departamento: departamentoDetectado || prev.departamento,
              latitud: String(lat),
              longitud: String(lon)
            }));
            if (!consultaDireccion && direccionDetectada) {
              setConsultaDireccion(direccionDetectada);
            }
          }
        } catch {
          // Si falla la geocodificación inversa, igual quedan latitud y longitud listas
        } finally {
          setAvisoGeo(`Ubicación actual obtenida (${lat}, ${lon}).`);
          setObteniendoUbicacion(false);
        }
      },
      (err) => {
        setObteniendoUbicacion(false);
        if (err.code === err.PERMISSION_DENIED) {
          setAvisoGeo(
            'Permiso de ubicación denegado. Puedes usar el autocompletado de dirección o escribir las coordenadas.'
          );
        } else {
          setAvisoGeo('No se pudo obtener la ubicación actual.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const valorTotalNum = Number(form.planValorTotal || 0);
  const cuotasNum = Math.max(1, Number(form.planNumeroCuotas || 1));
  const valorCuotaEstimado =
    valorTotalNum > 0 ? Number((valorTotalNum / cuotasNum).toFixed(2)) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    limpiarMensajes();

    const planObj = planesCatalogo.find(
      (p) => String(p._id) === String(form.planServicioId)
    );
    const funerariaCandidata =
      form.funeraria ||
      planObj?.funeraria ||
      (!esAdminGeneral ? usuario?.funeraria : '');
    const funerariaLimpia = extraerMongoId(funerariaCandidata);
    const cobradorLimpio = extraerMongoId(form.cobrador);

    const payload = {
      nombres: form.nombres,
      apellidos: form.apellidos,
      tipoDocumento: form.tipoDocumento,
      numeroDocumento: form.numeroDocumento,
      fechaNacimiento: form.fechaNacimiento,
      telefono: form.telefono,
      correo: form.correo,
      direccion: form.direccion,
      barrio: form.barrio,
      municipio: form.municipio,
      departamento: form.departamento,
      latitud: form.latitud === '' ? '' : Number(form.latitud),
      longitud: form.longitud === '' ? '' : Number(form.longitud),
      estadoAfiliacion: form.estadoAfiliacion
    };

    if (funerariaLimpia) {
      payload.funeraria = funerariaLimpia;
    }

    if (cobradorLimpio) {
      payload.cobrador = cobradorLimpio;
    } else if (editandoId) {
      payload.cobrador = null;
    }

    if (!editandoId && (valorTotalNum > 0 || form.planServicioId)) {
      payload.plan = {
        planServicioId: form.planServicioId || null,
        nombre: form.planNombre || 'Plan Previsión',
        valorBase: planObj?.valorBase ? Number(planObj.valorBase) : valorCuotaEstimado || valorTotalNum,
        valorTotal: valorTotalNum,
        periodoPago: form.planPeriodoPago || 'MENSUAL',
        numeroCuotas: cuotasNum,
        fechaInicio: form.planFechaInicio || new Date().toISOString().slice(0, 10)
      };
    }

    if (!payload.correo) delete payload.correo;
    if (!payload.direccion) delete payload.direccion;

    try {
      if (editandoId) {
        await api.put(`/titulares/${editandoId}`, payload);
        setMensaje('Titular actualizado correctamente.');
      } else {
        await api.post('/titulares', payload);
        setMensaje(
          valorTotalNum > 0
            ? `Titular registrado correctamente con plan de ${formatearMoneda(valorTotalNum)} en ${cuotasNum} cuota(s) (${(form.planPeriodoPago || 'MENSUAL').toLowerCase()}).`
            : 'Titular registrado correctamente.'
        );
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(ESTADO_INICIAL);
      setConsultaDireccion('');
      setSugerencias([]);
      await cargarDatos();
    } catch (err) {
      const data = err.response?.data;
      setError(data?.mensaje || 'Error al guardar el titular.');
      setErroresCampo(Array.isArray(data?.errores) ? data.errores : []);
    } finally {
      setGuardando(false);
    }
  };

  const filtrados = titulares.filter((t) => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    const nombreCompleto = `${t.nombres || ''} ${t.apellidos || ''}`.toLowerCase();
    const doc = String(t.numeroDocumento || '').toLowerCase();
    const barrio = String(t.barrio || '').toLowerCase();
    const dir = String(t.direccion || '').toLowerCase();
    const cob = obtenerNombreUsuario(t.cobrador).toLowerCase();
    return (
      nombreCompleto.includes(q) ||
      doc.includes(q) ||
      barrio.includes(q) ||
      dir.includes(q) ||
      cob.includes(q)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Titulares y Afiliados</h2>
          <p className="page-subtitle">
            Registro de afiliados titulares, plan en cuotas, cobrador, funeraria y ubicación
          </p>
        </div>
        <button type="button" onClick={abrirNuevo} className="btn btn-primary">
          + Nuevo titular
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
            {editandoId ? 'Editar titular' : 'Registrar nuevo titular'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="tit-nombres">Nombres</label>
                <input
                  id="tit-nombres"
                  name="nombres"
                  type="text"
                  required
                  value={form.nombres}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-apellidos">Apellidos</label>
                <input
                  id="tit-apellidos"
                  name="apellidos"
                  type="text"
                  required
                  value={form.apellidos}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-tipoDocumento">Tipo de documento</label>
                <select
                  id="tit-tipoDocumento"
                  name="tipoDocumento"
                  value={form.tipoDocumento}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="CC">CC</option>
                  <option value="TI">TI</option>
                  <option value="CE">CE</option>
                  <option value="PASAPORTE">PASAPORTE</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-numeroDocumento">Número de documento</label>
                <input
                  id="tit-numeroDocumento"
                  name="numeroDocumento"
                  type="text"
                  required
                  value={form.numeroDocumento}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-fechaNacimiento">Fecha de nacimiento</label>
                <input
                  id="tit-fechaNacimiento"
                  name="fechaNacimiento"
                  type="date"
                  required
                  value={form.fechaNacimiento}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-telefono">Teléfono / WhatsApp</label>
                <input
                  id="tit-telefono"
                  name="telefono"
                  type="text"
                  required
                  value={form.telefono}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej: 3151234567"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-correo">Correo electrónico</label>
                <input
                  id="tit-correo"
                  name="correo"
                  type="email"
                  value={form.correo}
                  onChange={handleChange}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-cobrador">Cobrador asignado</label>
                <select
                  id="tit-cobrador"
                  name="cobrador"
                  value={form.cobrador}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="">-- Sin asignar --</option>
                  {cobradoresFiltrados.map((cob) => (
                    <option key={cob._id} value={cob._id}>
                      {obtenerNombreUsuario(cob)}
                    </option>
                  ))}
                </select>
              </div>

              {esAdminGeneral && (
                <div className="form-group">
                  <label className="form-label" htmlFor="tit-funeraria">Funeraria</label>
                  <select
                    id="tit-funeraria"
                    name="funeraria"
                    value={form.funeraria}
                    onChange={handleChange}
                    className="form-select"
                  >
                    <option value="">-- Seleccionar funeraria --</option>
                    {funerarias.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.nombreComercial || f.razonSocial || f.nombre || f._id}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="tit-estadoAfiliacion">Estado de afiliación</label>
                <select
                  id="tit-estadoAfiliacion"
                  name="estadoAfiliacion"
                  value={form.estadoAfiliacion}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="ACTIVO">ACTIVO</option>
                  <option value="INACTIVO">INACTIVO</option>
                  <option value="SUSPENDIDO">SUSPENDIDO</option>
                </select>
              </div>
            </div>

            {!editandoId && (
              <div
                className="card"
                style={{ marginBottom: '18px', padding: '14px', backgroundColor: 'rgba(15, 23, 42, 0.02)' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    marginBottom: '12px'
                  }}
                >
                  <strong>Plan de la funeraria y cuotas (opcional)</strong>
                  {valorTotalNum > 0 && (
                    <span className="kpi-meta">
                      Cuota estimada: <strong>{formatearMoneda(valorCuotaEstimado)}</strong> ({cuotasNum} {cuotasNum === 1 ? 'cuota' : 'cuotas'} · {(form.planPeriodoPago || 'MENSUAL').toLowerCase()})
                    </span>
                  )}
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="tit-planCatalogo">
                      Plan / Servicio de la funeraria
                    </label>
                    <select
                      id="tit-planCatalogo"
                      value={form.planServicioId}
                      onChange={(e) => handleSeleccionarPlanCatalogo(e.target.value)}
                      className="form-select"
                    >
                      <option value="">-- Personalizado / Manual --</option>
                      {planesDisponibles.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.nombre} ({formatearMoneda(p.valorBase)} · {p.periodoPago || 'MENSUAL'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="tit-planNombre">Nombre del plan</label>
                    <input
                      id="tit-planNombre"
                      name="planNombre"
                      type="text"
                      value={form.planNombre}
                      onChange={handleChange}
                      className="form-input"
                      placeholder="Ej: Plan Familiar"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="tit-planValorTotal">Valor inicial del plan (COP)</label>
                    <input
                      id="tit-planValorTotal"
                      name="planValorTotal"
                      type="number"
                      min={0}
                      step="any"
                      value={form.planValorTotal}
                      onChange={handleChange}
                      className="form-input"
                      placeholder="Ej: 100000"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="tit-planPeriodoPago">Periodo de pago</label>
                    <select
                      id="tit-planPeriodoPago"
                      name="planPeriodoPago"
                      value={form.planPeriodoPago}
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
                    <label className="form-label" htmlFor="tit-planNumeroCuotas">Número de cuotas</label>
                    <input
                      id="tit-planNumeroCuotas"
                      name="planNumeroCuotas"
                      type="number"
                      min={1}
                      max={120}
                      value={form.planNumeroCuotas}
                      onChange={handleChange}
                      className="form-input"
                      placeholder="Ej: 5 o 10"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="tit-planFechaInicio">Fecha de inicio del plan</label>
                    <input
                      id="tit-planFechaInicio"
                      name="planFechaInicio"
                      type="date"
                      value={form.planFechaInicio}
                      onChange={handleChange}
                      className="form-input"
                    />
                  </div>
                </div>

                {planSeleccionadoObj && (
                  <div
                    style={{
                      marginTop: '14px',
                      padding: '14px 16px',
                      borderRadius: '10px',
                      border: '1px solid rgba(15, 23, 42, 0.1)',
                      backgroundColor: '#ffffff',
                      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        paddingBottom: '10px',
                        marginBottom: '12px',
                        borderBottom: '1px solid rgba(15, 23, 42, 0.08)'
                      }}
                    >
                      <div>
                        <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em', opacity: 0.65 }}>
                          Cobertura del plan elegido
                        </span>
                        <div style={{ fontSize: '1rem' }}>
                          <strong>{planSeleccionadoObj.nombre}</strong>
                        </div>
                      </div>
                      <span className="badge badge-activo">
                        {planSeleccionadoObj.periodoPago || 'MENSUAL'}
                      </span>
                    </div>

                    {planSeleccionadoObj.descripcion && (
                      <p style={{ margin: '0 0 12px', fontSize: '0.88rem', lineHeight: 1.45 }}>
                        {planSeleccionadoObj.descripcion}
                      </p>
                    )}

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '10px',
                        marginBottom: '12px'
                      }}
                    >
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(15, 23, 42, 0.03)'
                        }}
                      >
                        <small className="kpi-meta" style={{ display: 'block' }}>Valor base</small>
                        <strong>{formatearMoneda(planSeleccionadoObj.valorBase)}</strong>
                      </div>

                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(15, 23, 42, 0.03)'
                        }}
                      >
                        <small className="kpi-meta" style={{ display: 'block' }}>Beneficiarios base</small>
                        <strong>{planSeleccionadoObj.beneficiariosIncluidos ?? 1}</strong>
                      </div>

                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(15, 23, 42, 0.03)'
                        }}
                      >
                        <small className="kpi-meta" style={{ display: 'block' }}>Adicional / extra</small>
                        <strong>{formatearMoneda(planSeleccionadoObj.valorPorBeneficiario)}</strong>
                      </div>

                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(15, 23, 42, 0.03)'
                        }}
                      >
                        <small className="kpi-meta" style={{ display: 'block' }}>Carencia enfermedad</small>
                        <strong>{planSeleccionadoObj.carenciaEnfermedadDias ?? 60} días</strong>
                      </div>
                    </div>

                    <div>
                      <small className="kpi-meta" style={{ display: 'block', marginBottom: '6px' }}>
                        Etapas del servicio incluidas
                      </small>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {[
                          {
                            key: 'tramitesYTraslados',
                            label: 'Trámites y traslados',
                            activa: Boolean(planSeleccionadoObj.etapasIncluidas?.tramitesYTraslados)
                          },
                          {
                            key: 'preparacion',
                            label: 'Preparación / tanatopraxia',
                            activa: Boolean(planSeleccionadoObj.etapasIncluidas?.preparacion)
                          },
                          {
                            key: 'velacion',
                            label: 'Velación',
                            activa: Boolean(planSeleccionadoObj.etapasIncluidas?.velacion)
                          },
                          {
                            key: 'destinoFinal',
                            label: 'Destino final',
                            activa: Boolean(planSeleccionadoObj.etapasIncluidas?.destinoFinal)
                          }
                        ].map((etapa) => (
                          <span
                            key={etapa.key}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '0.8rem',
                              fontWeight: 500,
                              border: '1px solid',
                              borderColor: etapa.activa
                                ? 'rgba(22, 163, 74, 0.35)'
                                : 'rgba(15, 23, 42, 0.14)',
                              backgroundColor: etapa.activa
                                ? 'rgba(22, 163, 74, 0.1)'
                                : 'rgba(15, 23, 42, 0.03)',
                              color: etapa.activa ? '#15803d' : '#64748b'
                            }}
                          >
                            {etapa.activa ? '✓ ' : '— '}
                            {etapa.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="form-group" style={{ position: 'relative' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  marginBottom: '6px'
                }}
              >
                <label className="form-label" htmlFor="tit-buscar-direccion" style={{ marginBottom: 0 }}>
                  Buscar dirección o lugar (autocompletado)
                </label>
                <button
                  type="button"
                  onClick={obtenerUbicacionActual}
                  disabled={obteniendoUbicacion}
                  className="btn btn-secondary btn-sm"
                >
                  {obteniendoUbicacion ? 'Obteniendo GPS...' : 'Usar mi ubicación actual'}
                </button>
              </div>

              <input
                id="tit-buscar-direccion"
                type="text"
                autoComplete="off"
                value={consultaDireccion}
                onChange={(e) => buscarDirecciones(e.target.value)}
                className="form-input"
                placeholder="Ej: Barrio Centro, Calle 5 o Vereda Pedregal..."
              />

              {buscandoDireccion && (
                <small className="kpi-meta">Buscando direcciones...</small>
              )}

              {sugerencias.length > 0 && (
                <div
                  className="card"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: '100%',
                    zIndex: 25,
                    marginTop: '4px',
                    padding: '6px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)'
                  }}
                >
                  {sugerencias.map((item) => (
                    <button
                      key={item.place_id}
                      type="button"
                      onClick={() => seleccionarSugerencia(item)}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '8px 10px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        borderRadius: '6px',
                        fontSize: '0.86rem'
                      }}
                    >
                      <div><strong>{item.display_name.split(',')[0]}</strong></div>
                      <small className="kpi-meta">{item.display_name}</small>
                    </button>
                  ))}
                </div>
              )}

              {avisoGeo && (
                <small className="kpi-meta" style={{ display: 'block', marginTop: '6px' }}>
                  {avisoGeo}
                </small>
              )}
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="tit-direccion">Dirección</label>
                <input
                  id="tit-direccion"
                  name="direccion"
                  type="text"
                  value={form.direccion}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Calle, carrera o referencia"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-barrio">Barrio / Vereda</label>
                <input
                  id="tit-barrio"
                  name="barrio"
                  type="text"
                  required
                  value={form.barrio}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Barrio Centro / Vereda Pedregal"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-municipio">Municipio</label>
                <input
                  id="tit-municipio"
                  name="municipio"
                  type="text"
                  value={form.municipio}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Popayán"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-departamento">Departamento</label>
                <input
                  id="tit-departamento"
                  name="departamento"
                  type="text"
                  required
                  value={form.departamento}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Cauca"
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="tit-latitud">Latitud</label>
                <input
                  id="tit-latitud"
                  name="latitud"
                  type="number"
                  step="any"
                  required
                  value={form.latitud}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="2.444800"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="tit-longitud">Longitud</label>
                <input
                  id="tit-longitud"
                  name="longitud"
                  type="number"
                  step="any"
                  required
                  value={form.longitud}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="-76.614700"
                />
              </div>
            </div>

            <div className="input-row">
              <button type="submit" disabled={guardando} className="btn btn-primary">
                {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear titular'}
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
            placeholder="Buscar por nombre, documento, cobrador o barrio..."
          />
          <span className="kpi-meta">{filtrados.length} registrados</span>
        </div>

        {cargando ? (
          <div className="empty-state">Cargando titulares...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Titular</th>
                  <th>Documento</th>
                  <th>Plan / Saldo</th>
                  <th>Cobrador</th>
                  <th>Barrio / Municipio</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      No hay titulares que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  filtrados.map((tit) => {
                    const estadoActual = tit.estadoAfiliacion || tit.estado || 'ACTIVO';
                    const tienePlan = Number(tit.plan?.valorTotal || 0) > 0;
                    const nombreCob = obtenerNombreUsuario(tit.cobrador);
                    return (
                      <tr key={tit._id}>
                        <td><strong>{tit.nombres} {tit.apellidos}</strong></td>
                        <td>{tit.tipoDocumento ? `${tit.tipoDocumento} ` : ''}{tit.numeroDocumento || '-'}</td>
                        <td>
                          {tienePlan ? (
                            <div>
                              <div><strong>{tit.plan.nombre || 'Plan'}</strong> ({formatearMoneda(tit.plan.valorTotal)})</div>
                              <small className="kpi-meta">
                                Saldo: {formatearMoneda(tit.plan.saldoPendiente ?? tit.plan.valorTotal)} · {tit.plan.periodoPago || 'MENSUAL'} · {tit.plan.estadoPlan || 'ACTIVO'}
                              </small>
                            </div>
                          ) : (
                            <span className="kpi-meta">Sin plan</span>
                          )}
                        </td>
                        <td>
                          {nombreCob ? nombreCob : <span className="kpi-meta">Sin asignar</span>}
                        </td>
                        <td>
                          {[tit.barrio, tit.municipio].filter(Boolean).join(' · ') || tit.direccion || '-'}
                        </td>
                        <td>
                          <span className={clsx('badge', `badge-${estadoActual.toLowerCase()}`)}>
                            {estadoActual}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => abrirEditar(tit)}
                            className="btn btn-secondary btn-sm"
                          >
                            Editar
                          </button>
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