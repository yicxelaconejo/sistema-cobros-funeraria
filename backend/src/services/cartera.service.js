import Pago from '../models/Pago.js';

/**
 * Marca como VENCIDO cualquier pago PENDIENTE cuya fechaVencimiento ya pasó.
 * Puede filtrarse opcionalmente por funerariaId.
 */
export const actualizarPagosVencidos = async (funerariaId = null) => {
  const inicioHoy = new Date();
  inicioHoy.setHours(0, 0, 0, 0);

  const filtro = {
    estado: 'PENDIENTE',
    fechaVencimiento: { $lt: inicioHoy }
  };

  if (funerariaId) {
    filtro.funeraria = funerariaId;
  }

  await Pago.updateMany(filtro, { $set: { estado: 'VENCIDO' } });
};

/**
 * Calcula totales y montos por estado de cartera (PENDIENTE, PAGADO, VENCIDO).
 */
export const calcularResumenCartera = async (filtroBase = {}) => {
  await actualizarPagosVencidos(filtroBase.funeraria || null);

  const pagos = await Pago.find(filtroBase).select('valor estado');

  const resumen = {
    totalRegistros: pagos.length,
    montoTotal: 0,
    pendiente: { cantidad: 0, monto: 0 },
    pagado: { cantidad: 0, monto: 0 },
    vencido: { cantidad: 0, monto: 0 },
    saldoPorCobrar: 0
  };

  for (const p of pagos) {
    const valor = Number(p.valor || 0);
    resumen.montoTotal += valor;

    if (p.estado === 'PENDIENTE') {
      resumen.pendiente.cantidad += 1;
      resumen.pendiente.monto += valor;
      resumen.saldoPorCobrar += valor;
    } else if (p.estado === 'PAGADO') {
      resumen.pagado.cantidad += 1;
      resumen.pagado.monto += valor;
    } else if (p.estado === 'VENCIDO') {
      resumen.vencido.cantidad += 1;
      resumen.vencido.monto += valor;
      resumen.saldoPorCobrar += valor;
    }
  }

  return resumen;
};