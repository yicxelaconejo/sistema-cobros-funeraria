import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const formatearCOP = (valor) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Number(valor || 0));

export default function DashboardPage() {
  const navigate = useNavigate();
  const { usuario } = useAuth();

  const [resumen, setResumen] = useState(null);
  const [rutas, setRutas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [resumenResp, rutasResp] = await Promise.all([
        api.get('/pagos/resumen'),
        api.get('/rutas')
      ]);
      setResumen(resumenResp.data?.data || null);
      setRutas((rutasResp.data?.data || []).slice(0, 5));
    } catch (err) {
      setError(err.response?.data?.mensaje || 'Error al cargar el resumen del dashboard.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  if (cargando) {
    return <div className="page-subtitle">Cargando indicadores de cartera...</div>;
  }

  const tarjetas = [
    {
      titulo: 'Saldo por cobrar',
      monto: resumen?.saldoPorCobrar ?? 0,
      subtitulo: `${(resumen?.pendiente?.cantidad ?? 0) + (resumen?.vencido?.cantidad ?? 0)} cuotas activas`,
      accent: '#3b5bdb'
    },
    {
      titulo: 'Pagos pendientes',
      monto: resumen?.pendiente?.monto ?? 0,
      subtitulo: `${resumen?.pendiente?.cantidad ?? 0} registros`,
      accent: '#d97706'
    },
    {
      titulo: 'Pagos realizados',
      monto: resumen?.pagado?.monto ?? 0,
      subtitulo: `${resumen?.pagado?.cantidad ?? 0} registros`,
      accent: '#16a34a'
    },
    {
      titulo: 'Pagos vencidos',
      monto: resumen?.vencido?.monto ?? 0,
      subtitulo: `${resumen?.vencido?.cantidad ?? 0} registros`,
      accent: '#dc2626'
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Hola, {usuario?.nombre}</h2>
          <p className="page-subtitle">Resumen general de cartera y rutas de cobro</p>
        </div>

        <div className="input-row">
          <button type="button" onClick={() => navigate('/pagos')} className="btn btn-secondary">
            Gestionar pagos
          </button>
          <button type="button" onClick={() => navigate('/rutas')} className="btn btn-primary">
            Rutas inteligentes
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-kpis">
        {tarjetas.map((t) => (
          <div
            key={t.titulo}
            className="kpi-card"
            style={{ '--kpi-accent': t.accent }}
          >
            <div className="kpi-top">
              <span className="kpi-label">{t.titulo}</span>
              <span className="kpi-dot" />
            </div>
            <div className="kpi-value">{formatearCOP(t.monto)}</div>
            <div className="kpi-meta">{t.subtitulo}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="page-header" style={{ marginBottom: '14px' }}>
          <h3 className="topbar-title">Rutas recientes</h3>
          <button type="button" onClick={() => navigate('/rutas')} className="btn btn-secondary btn-sm">
            Ver todas
          </button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cobrador</th>
                <th>Paradas</th>
                <th>Distancia</th>
                <th>Tiempo est.</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rutas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No hay rutas registradas todavía.
                  </td>
                </tr>
              ) : (
                rutas.map((ruta) => (
                  <tr key={ruta._id}>
                    <td>{ruta.fecha ? new Date(ruta.fecha).toLocaleDateString('es-CO') : '-'}</td>
                    <td>
                      {ruta.cobrador ? `${ruta.cobrador.nombre} ${ruta.cobrador.apellido || ''}` : '-'}
                    </td>
                    <td>{ruta.titulares?.length ?? 0}</td>
                    <td>{ruta.distanciaTotal} km</td>
                    <td>{ruta.tiempoEstimado} min</td>
                    <td>
                      <span className={clsx('badge', `badge-${(ruta.estado || '').toLowerCase()}`)}>
                        {ruta.estado}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}