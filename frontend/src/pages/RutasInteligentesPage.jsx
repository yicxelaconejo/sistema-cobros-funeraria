import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import L from 'leaflet';
import clsx from 'clsx';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const extraerLista = (resp, claveAnidada) => {
  const payload = resp?.data;
  if (Array.isArray(payload?.data)) return payload.data;
  if (claveAnidada && Array.isArray(payload?.data?.[claveAnidada])) {
    return payload.data[claveAnidada];
  }
  if (Array.isArray(payload)) return payload;
  return [];
};

const obtenerNombreCobrador = (cob) => {
  if (!cob) return 'Sin asignar';
  if (typeof cob === 'string') return cob;
  const full = `${cob.nombres || ''} ${cob.apellidos || ''}`.trim();
  return cob.nombre || full || cob.correo || 'Sin asignar';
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

const distanciaKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const optimizarRecorrido = (puntos, origen) => {
  if (!Array.isArray(puntos) || puntos.length <= 1) return puntos || [];

  const pesoUrgencia = (estadoCobro) => {
    if (estadoCobro === 'ATRASADO') return 0;
    if (estadoCobro === 'PENDIENTE') return 1;
    if (estadoCobro === 'AL_DIA') return 2;
    return 3;
  };

  const restantes = [...puntos];
  const ordenados = [];
  let actual = origen || { lat: restantes[0].lat, lon: restantes[0].lon };

  while (restantes.length > 0) {
    restantes.sort((a, b) => {
      const urgDiff = pesoUrgencia(a.estadoCobro) - pesoUrgencia(b.estadoCobro);
      if (urgDiff !== 0) return urgDiff;
      const distA = distanciaKm(actual.lat, actual.lon, a.lat, a.lon);
      const distB = distanciaKm(actual.lat, actual.lon, b.lat, b.lon);
      return distA - distB;
    });

    const siguiente = restantes.shift();
    const tramoKm = distanciaKm(actual.lat, actual.lon, siguiente.lat, siguiente.lon);
    ordenados.push({
      ...siguiente,
      tramoKm: Number(tramoKm.toFixed(2))
    });
    actual = { lat: siguiente.lat, lon: siguiente.lon };
  }

  return ordenados;
};

const COLOR_POR_ESTADO = {
  ATRASADO: '#dc2626',
  PENDIENTE: '#d97706',
  AL_DIA: '#16a34a',
  INACTIVO: '#64748b'
};

export default function RutasInteligentesPage() {
  const { usuario } = useAuth();

  const [titulares, setTitulares] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroCobrador, setFiltroCobrador] = useState('TODOS');
  const [indiceActual, setIndiceActual] = useState(0);
  const [recorridoActivo, setRecorridoActivo] = useState(false);
  const [visitadosIds, setVisitadosIds] = useState([]);
  const [coordsRutaCalles, setCoordsRutaCalles] = useState([]);
  const [calculandoRuta, setCalculandoRuta] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const capaMarcadoresRef = useRef(null);
  const capaLineasRef = useRef(null);
  const centradoInicialRef = useRef(false);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [titResp, pagosResp] = await Promise.all([
        api.get('/titulares'),
        api.get('/pagos').catch(() => ({ data: [] }))
      ]);
      setTitulares(extraerLista(titResp, 'titulares'));
      setPagos(extraerLista(pagosResp, 'pagos'));
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudieron cargar los datos para la ruta.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const titularesConEstado = useMemo(() => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    return titulares.map((t) => {
      const idTitular = String(t?._id || '');
      const pagosTitular = pagos.filter(
        (p) => String(p?.titular?._id || p?.titular || '') === idTitular
      );

      const cuotasVencidas = pagosTitular.filter(
        (p) =>
          p?.estado !== 'PAGADO' &&
          p?.fechaVencimiento &&
          new Date(p.fechaVencimiento) < hoy
      );
      const cuotasPendientes = pagosTitular.filter((p) => p?.estado !== 'PAGADO');

      const saldoPlan = Number(t?.plan?.saldoPendiente ?? t?.plan?.valorTotal ?? 0);
      const estadoAfil = String(t?.estadoAfiliacion || t?.estado || 'ACTIVO').toUpperCase();

      let estadoCobro = 'AL_DIA';
      let etiquetaEstado = 'Al día';

      if (estadoAfil !== 'ACTIVO') {
        estadoCobro = 'INACTIVO';
        etiquetaEstado = estadoAfil;
      } else if (cuotasVencidas.length > 0 || t?.plan?.estadoPlan === 'ATRASADO') {
        estadoCobro = 'ATRASADO';
        etiquetaEstado = `Atrasado (${cuotasVencidas.length || 1})`;
      } else if (cuotasPendientes.length > 0 || saldoPlan > 0) {
        estadoCobro = 'PENDIENTE';
        etiquetaEstado =
          cuotasPendientes.length > 0
            ? `Pendiente (${cuotasPendientes.length} cuota${cuotasPendientes.length > 1 ? 's' : ''})`
            : 'Saldo pendiente';
      } else {
        estadoCobro = 'AL_DIA';
        etiquetaEstado = 'Al día';
      }

      const lat = Number(t?.latitud);
      const lon = Number(t?.longitud);
      const tieneCoordenadas =
        !Number.isNaN(lat) &&
        !Number.isNaN(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180 &&
        !(lat === 0 && lon === 0);

      const cobradorObj = t?.cobrador || pagosTitular[0]?.cobrador || null;
      const cobradorId =
        typeof cobradorObj === 'object' && cobradorObj !== null
          ? String(cobradorObj._id || '')
          : String(cobradorObj || '');

      return {
        ...t,
        lat,
        lon,
        tieneCoordenadas,
        estadoCobro,
        etiquetaEstado,
        saldoPendienteCalc: Number.isNaN(saldoPlan) ? 0 : saldoPlan,
        cobradorId,
        cobradorNombre: obtenerNombreCobrador(cobradorObj)
      };
    });
  }, [titulares, pagos]);

  const opcionesCobrador = useMemo(() => {
    const mapa = new Map();
    titularesConEstado.forEach((t) => {
      if (t.cobradorId && t.cobradorNombre !== 'Sin asignar') {
        mapa.set(t.cobradorId, t.cobradorNombre);
      }
    });
    return Array.from(mapa.entries()).map(([id, nombre]) => ({ id, nombre }));
  }, [titularesConEstado]);

  const listaFiltrada = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return titularesConEstado.filter((t) => {
      if (filtroEstado !== 'TODOS' && t.estadoCobro !== filtroEstado) return false;
      if (filtroCobrador !== 'TODOS' && t.cobradorId !== filtroCobrador) return false;
      if (!q) return true;
      const nombre = `${t.nombres || ''} ${t.apellidos || ''}`.toLowerCase();
      const barrio = String(t.barrio || '').toLowerCase();
      const dir = String(t.direccion || '').toLowerCase();
      const doc = String(t.numeroDocumento || '').toLowerCase();
      return (
        nombre.includes(q) ||
        barrio.includes(q) ||
        dir.includes(q) ||
        doc.includes(q) ||
        t.cobradorNombre.toLowerCase().includes(q)
      );
    });
  }, [titularesConEstado, filtroEstado, filtroCobrador, busqueda]);

  const puntosConMapa = useMemo(
    () => listaFiltrada.filter((t) => t.tieneCoordenadas),
    [listaFiltrada]
  );

  const sinCoordenadas = useMemo(
    () => listaFiltrada.filter((t) => !t.tieneCoordenadas),
    [listaFiltrada]
  );

  const origenPredeterminado = useMemo(() => {
    const primero = puntosConMapa[0];
    return primero
      ? { lat: primero.lat, lon: primero.lon }
      : { lat: 2.4448, lon: -76.6147 };
  }, [puntosConMapa]);

  const rutaOrdenada = useMemo(
    () => optimizarRecorrido(puntosConMapa, origenPredeterminado),
    [puntosConMapa, origenPredeterminado]
  );

  const distanciaTotalKm = useMemo(
    () =>
      Number(
        rutaOrdenada.reduce((acc, p) => acc + Number(p.tramoKm || 0), 0).toFixed(2)
      ),
    [rutaOrdenada]
  );

  useEffect(() => {
    if (indiceActual >= rutaOrdenada.length) {
      setIndiceActual(0);
    }
  }, [rutaOrdenada.length, indiceActual]);

  const paradaActual = rutaOrdenada[indiceActual] || null;

  // Consulta ruta real por calles a OSRM (con respaldo a línea directa)
  useEffect(() => {
    let cancelado = false;

    const trazarPorCalles = async () => {
      if (rutaOrdenada.length < 2) {
        setCoordsRutaCalles([]);
        return;
      }

      const fallbackLinea = rutaOrdenada.map((p) => [p.lat, p.lon]);
      setCalculandoRuta(true);

      try {
        const muestra = rutaOrdenada.slice(0, 25);
        const coordsStr = muestra.map((p) => `${p.lon},${p.lat}`).join(';');
        const url = `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`;
        const resp = await fetch(url);
        if (!resp.ok) throw new Error('OSRM no disponible');
        const data = await resp.json();
        const geometry = data?.routes?.[0]?.geometry?.coordinates;

        if (!cancelado && Array.isArray(geometry) && geometry.length > 1) {
          setCoordsRutaCalles(
            geometry
              .filter(([lon, lat]) => typeof lat === 'number' && typeof lon === 'number')
              .map(([lon, lat]) => [lat, lon])
          );
        } else if (!cancelado) {
          setCoordsRutaCalles(fallbackLinea);
        }
      } catch {
        if (!cancelado) {
          setCoordsRutaCalles(fallbackLinea);
        }
      } finally {
        if (!cancelado) {
          setCalculandoRuta(false);
        }
      }
    };

    trazarPorCalles();
    return () => {
      cancelado = true;
    };
  }, [rutaOrdenada]);

  // Inicializa el mapa Leaflet de forma segura
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const mapa = L.map(mapContainerRef.current, {
      center: [2.4448, -76.6147],
      zoom: 13,
      fadeAnimation: false,
      zoomAnimation: false,
      markerZoomAnimation: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapa);

    capaLineasRef.current = L.layerGroup().addTo(mapa);
    capaMarcadoresRef.current = L.layerGroup().addTo(mapa);
    mapInstanceRef.current = mapa;

    return () => {
      try {
        mapa.stop();
        mapa.remove();
      } catch {
        // Ignora errores si el contenedor ya fue retirado del DOM
      }
      mapInstanceRef.current = null;
      capaLineasRef.current = null;
      capaMarcadoresRef.current = null;
      centradoInicialRef.current = false;
    };
  }, []);

  // Dibuja marcadores numerados y línea de recorrido sin animaciones conflictivas
  useEffect(() => {
    const mapa = mapInstanceRef.current;
    const capaMarcadores = capaMarcadoresRef.current;
    const capaLineas = capaLineasRef.current;
    if (!mapa || !mapa._container || !capaMarcadores || !capaLineas) return;

    capaMarcadores.clearLayers();
    capaLineas.clearLayers();

    if (rutaOrdenada.length === 0) return;

    const lineaCoords =
      coordsRutaCalles.length > 1
        ? coordsRutaCalles
        : rutaOrdenada.map((p) => [p.lat, p.lon]);

    if (lineaCoords.length > 1) {
      L.polyline(lineaCoords, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.75,
        dashArray: coordsRutaCalles.length > 1 ? undefined : '6, 8'
      }).addTo(capaLineas);

      if (indiceActual > 0 && rutaOrdenada[indiceActual - 1] && rutaOrdenada[indiceActual]) {
        const prev = rutaOrdenada[indiceActual - 1];
        const curr = rutaOrdenada[indiceActual];
        L.polyline(
          [
            [prev.lat, prev.lon],
            [curr.lat, curr.lon]
          ],
          {
            color: '#16a34a',
            weight: 6,
            opacity: 0.95
          }
        ).addTo(capaLineas);
      }
    }

    const bounds = [];

    rutaOrdenada.forEach((punto, idx) => {
      const esActual = idx === indiceActual;
      const yaVisitado = visitadosIds.includes(String(punto._id));
      const colorFondo = yaVisitado
        ? '#16a34a'
        : COLOR_POR_ESTADO[punto.estadoCobro] || '#2563eb';

      const icono = L.divIcon({
        className: 'custom-ruta-marker',
        html: `<div style="
          width:${esActual ? '34px' : '28px'};
          height:${esActual ? '34px' : '28px'};
          border-radius:999px;
          background:${colorFondo};
          color:#ffffff;
          display:flex;
          align-items:center;
          justify-content:center;
          font-weight:700;
          font-size:${esActual ? '0.9rem' : '0.78rem'};
          border:3px solid ${esActual ? '#0f172a' : '#ffffff'};
          box-shadow:0 4px 12px rgba(15,23,42,0.28);
          transform:translate(-50%,-50%);
        ">${yaVisitado ? '✓' : String(idx + 1)}</div>`,
        iconSize: [0, 0]
      });

      const marcador = L.marker([punto.lat, punto.lon], {
        icon: icono,
        interactive: true
      }).addTo(capaMarcadores);

      marcador.bindPopup(
        `<div><strong>#${idx + 1} · ${String(punto.nombres || '')} ${String(punto.apellidos || '')}</strong><br/><span>${String(punto.direccion || '')} · ${String(punto.barrio || '')}</span><br/><span><strong>Estado:</strong> ${String(punto.etiquetaEstado || '')}</span><br/><span><strong>Saldo:</strong> ${formatearMoneda(punto.saldoPendienteCalc)}</span><br/><span><strong>Cobrador:</strong> ${String(punto.cobradorNombre || '')}</span></div>`
      );

      marcador.on('click', () => {
        setRecorridoActivo(false);
        setIndiceActual(idx);
      });

      bounds.push([punto.lat, punto.lon]);
    });

    try {
      if (!centradoInicialRef.current && bounds.length > 1) {
        mapa.fitBounds(bounds, { padding: [36, 36], animate: false });
        centradoInicialRef.current = true;
      } else if (paradaActual) {
        mapa.setView([paradaActual.lat, paradaActual.lon], Math.max(mapa.getZoom(), 14), {
          animate: false
        });
        centradoInicialRef.current = true;
      }
    } catch {
      // Evita fallos si Leaflet está reajustando el contenedor
    }
  }, [rutaOrdenada, coordsRutaCalles, indiceActual, visitadosIds, paradaActual]);

  // Avance automático cuando el recorrido automático está activo
  useEffect(() => {
    if (!recorridoActivo || rutaOrdenada.length === 0) return;

    const temporizador = setInterval(() => {
      setIndiceActual((prev) => {
        if (prev + 1 >= rutaOrdenada.length) {
          setRecorridoActivo(false);
          return prev;
        }
        return prev + 1;
      });
    }, 3500);

    return () => clearInterval(temporizador);
  }, [recorridoActivo, rutaOrdenada.length]);

  const enfocarParada = (idx) => {
    setRecorridoActivo(false);
    setIndiceActual(idx);
    const destino = rutaOrdenada[idx];
    if (destino && mapInstanceRef.current && mapInstanceRef.current._container) {
      try {
        mapInstanceRef.current.setView([destino.lat, destino.lon], 15, { animate: false });
      } catch {
        // Ignora errores de transición
      }
    }
  };

  const marcarVisitadoYAvanzar = () => {
    if (!paradaActual) return;
    const idStr = String(paradaActual._id);
    if (!visitadosIds.includes(idStr)) {
      setVisitadosIds((prev) => [...prev, idStr]);
    }
    if (indiceActual + 1 < rutaOrdenada.length) {
      setIndiceActual((prev) => prev + 1);
    } else {
      setRecorridoActivo(false);
    }
  };

  const reiniciarRecorrido = () => {
    setRecorridoActivo(false);
    setVisitadosIds([]);
    setIndiceActual(0);
    centradoInicialRef.current = false;
  };

  return (
    <div translate="no">
      <div className="page-header">
        <div>
          <h2 className="page-title">Rutas Inteligentes de Cobro</h2>
          <p className="page-subtitle">
            Recorrido optimizado por estado y cercanía · {usuario?.nombre || 'Operación'}
          </p>
        </div>

        <div className="input-row" style={{ gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setRecorridoActivo((prev) => !prev)}
            disabled={rutaOrdenada.length === 0}
            className="btn btn-primary"
          >
            {recorridoActivo ? 'Pausar recorrido auto' : '▶ Iniciar recorrido auto'}
          </button>
          <button
            type="button"
            onClick={marcarVisitadoYAvanzar}
            disabled={!paradaActual}
            className="btn btn-secondary"
          >
            ✓ Siguiente parada
          </button>
          <button
            type="button"
            onClick={reiniciarRecorrido}
            className="btn btn-secondary"
          >
            Reiniciar
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: '18px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '12px',
            alignItems: 'center'
          }}
        >
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="form-input"
            placeholder="Buscar titular, barrio, dirección..."
          />

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="form-select"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ATRASADO">Atrasados / Vencidos</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="AL_DIA">Al día</option>
            <option value="INACTIVO">Inactivos / Suspendidos</option>
          </select>

          <select
            value={filtroCobrador}
            onChange={(e) => setFiltroCobrador(e.target.value)}
            className="form-select"
          >
            <option value="TODOS">Todos los cobradores</option>
            {opcionesCobrador.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '8px 12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(15, 23, 42, 0.03)'
            }}
          >
            <div>
              <small className="kpi-meta" style={{ display: 'block' }}>Paradas</small>
              <strong>{rutaOrdenada.length}</strong>
            </div>
            <div>
              <small className="kpi-meta" style={{ display: 'block' }}>Distancia est.</small>
              <strong>{distanciaTotalKm} km</strong>
            </div>
            <div>
              <small className="kpi-meta" style={{ display: 'block' }}>Atendidos</small>
              <strong>{visitadosIds.length}/{rutaOrdenada.length}</strong>
            </div>
          </div>
        </div>

        {paradaActual && (
          <div
            style={{
              marginTop: '14px',
              padding: '12px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(37, 99, 235, 0.25)',
              backgroundColor: 'rgba(37, 99, 235, 0.05)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <div>
              <small className="kpi-meta" style={{ display: 'block' }}>
                Parada #{indiceActual + 1} de {rutaOrdenada.length}{' '}
                {calculandoRuta ? '· Calculando calles...' : ''}
              </small>
              <strong>
                {paradaActual.nombres} {paradaActual.apellidos}
              </strong>{' '}
              — <span>{paradaActual.direccion || 'Sin dirección'}, {paradaActual.barrio}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="badge badge-activo">{paradaActual.etiquetaEstado}</span>
              <strong>{formatearMoneda(paradaActual.saldoPendienteCalc)}</strong>
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.45fr) minmax(300px, 1fr)',
          gap: '18px',
          alignItems: 'start'
        }}
      >
        <div className="card" style={{ padding: '12px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '10px',
              padding: '0 4px'
            }}
          >
            <strong>Mapa de recorrido</strong>
            <div style={{ display: 'flex', gap: '10px', fontSize: '0.78rem', flexWrap: 'wrap' }}>
              <span><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: '#dc2626', marginRight: 4 }} />Atrasado</span>
              <span><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: '#d97706', marginRight: 4 }} />Pendiente</span>
              <span><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: '#16a34a', marginRight: 4 }} />Al día / Visitado</span>
            </div>
          </div>

          <div
            ref={mapContainerRef}
            style={{
              width: '100%',
              height: '470px',
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1px solid rgba(15, 23, 42, 0.12)'
            }}
          />
        </div>

        <div className="card" style={{ padding: '14px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px'
            }}
          >
            <strong>Titulares en orden de cobro</strong>
            <span className="kpi-meta">{rutaOrdenada.length} en mapa</span>
          </div>

          {cargando ? (
            <div className="empty-state">Cargando ruta...</div>
          ) : rutaOrdenada.length === 0 ? (
            <div className="empty-state">
              No hay titulares con coordenadas válidas para los filtros seleccionados.
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '450px',
                overflowY: 'auto',
                paddingRight: '2px'
              }}
            >
              {rutaOrdenada.map((tit, idx) => {
                const esActual = idx === indiceActual;
                const yaVisitado = visitadosIds.includes(String(tit._id));
                const colorEstado = COLOR_POR_ESTADO[tit.estadoCobro] || '#2563eb';

                return (
                  <button
                    key={String(tit._id || idx)}
                    type="button"
                    onClick={() => enfocarParada(idx)}
                    style={{
                      textAlign: 'left',
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      border: esActual
                        ? '2px solid #2563eb'
                        : '1px solid rgba(15, 23, 42, 0.1)',
                      backgroundColor: esActual
                        ? 'rgba(37, 99, 235, 0.06)'
                        : yaVisitado
                        ? 'rgba(22, 163, 74, 0.05)'
                        : '#ffffff',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '4px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '999px',
                            backgroundColor: yaVisitado ? '#16a34a' : colorEstado,
                            color: '#fff',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {yaVisitado ? '✓' : String(idx + 1)}
                        </span>
                        <strong style={{ fontSize: '0.92rem' }}>
                          {tit.nombres} {tit.apellidos}
                        </strong>
                      </div>

                      <span
                        className={clsx(
                          'badge',
                          tit.estadoCobro === 'ATRASADO'
                            ? 'badge-suspendido'
                            : tit.estadoCobro === 'INACTIVO'
                            ? 'badge-inactivo'
                            : 'badge-activo'
                        )}
                      >
                        {yaVisitado ? 'VISITADO' : tit.etiquetaEstado}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: '#475569', marginLeft: '30px' }}>
                      <div>
                        {[tit.direccion, tit.barrio].filter(Boolean).join(' · ') || 'Sin dirección'}
                      </div>
                      <div style={{ marginTop: '2px' }}>
                        Saldo: <strong>{formatearMoneda(tit.saldoPendienteCalc)}</strong> · Cobrador:{' '}
                        <span>{tit.cobradorNombre}</span>
                        {idx > 0 && <span> · +{tit.tramoKm} km</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {sinCoordenadas.length > 0 && (
            <small className="kpi-meta" style={{ display: 'block', marginTop: '10px' }}>
              {sinCoordenadas.length} titular(es) omitido(s) del mapa por no tener latitud/longitud.
            </small>
          )}
        </div>
      </div>
    </div>
  );
}