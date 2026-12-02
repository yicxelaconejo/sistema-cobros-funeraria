import Afiliado from '../models/Afiliado.js';
import Pago from '../models/Pago.js';
import Titular from '../models/Titular.js';
import PlanServicio from '../models/PlanServicio.js';

export const calcularValorPlanConBeneficiarios = async ({
  titularId,
  planServicioId = null,
  planEntrada = {}
}) => {
  const cantidadBeneficiarios = titularId
    ? await Afiliado.countDocuments({ titular: titularId })
    : Number(planEntrada.cantidadBeneficiarios || 0);

  let planCatalogo = null;
  if (planServicioId) {
    planCatalogo = await PlanServicio.findById(planServicioId);
  }

  const numeroCuotas = Math.max(
    1,
    Number(planEntrada.numeroCuotas || planCatalogo?.cuotasPorDefecto || 1)
  );

  const periodoPago =
    planEntrada.periodoPago || planCatalogo?.periodoPago || 'MENSUAL';

  const incluidos = planCatalogo
    ? Number(planCatalogo.beneficiariosIncluidos ?? 1)
    : Number(planEntrada.beneficiariosIncluidos ?? 1);

  const valorPorBeneficiario = planCatalogo
    ? Number(planCatalogo.valorPorBeneficiario || 0)
    : Number(planEntrada.valorPorBeneficiario || 0);

  const beneficiariosExtra = Math.max(0, cantidadBeneficiarios - incluidos);
  const recargoBeneficiarios = beneficiariosExtra * valorPorBeneficiario;

  const baseCatalogo = Number(planCatalogo?.valorBase || 0);
  const entradaValorBase = Number(planEntrada.valorBase || 0);
  const entradaValorTotal = Number(planEntrada.valorTotal || 0);

  // Valor por cuota/periodo: prioriza el valorBase del catálogo o el valorBase enviado
  const valorUnitarioCuota = planCatalogo
    ? baseCatalogo > 0
      ? baseCatalogo
      : entradaValorBase > 0
      ? Number((entradaValorBase / numeroCuotas).toFixed(2))
      : Number((entradaValorTotal / numeroCuotas).toFixed(2))
    : entradaValorBase > 0
    ? entradaValorBase
    : entradaValorTotal > 0
    ? Number((entradaValorTotal / numeroCuotas).toFixed(2))
    : 0;

  const totalPorCuotas = Number((valorUnitarioCuota * numeroCuotas).toFixed(2));

  // Si el usuario envió manualmente un valorTotal mayor al calculado por cuotas, lo respeta
  let valorTotal = totalPorCuotas + recargoBeneficiarios;
  if (!planCatalogo && entradaValorBase === 0 && entradaValorTotal > 0) {
    valorTotal = Math.max(entradaValorTotal, totalPorCuotas) + recargoBeneficiarios;
  } else if (entradaValorTotal > totalPorCuotas + recargoBeneficiarios) {
    valorTotal = entradaValorTotal;
  }

  valorTotal = Number(valorTotal.toFixed(2));

  const nombre =
    planEntrada.nombre ||
    planCatalogo?.nombre ||
    (valorTotal > 0 ? 'Plan Previsión' : '');

  const valorCuota =
    valorTotal > 0 ? Number((valorTotal / numeroCuotas).toFixed(2)) : 0;

  return {
    planServicioId: planCatalogo?._id || null,
    nombre,
    valorBase: valorUnitarioCuota,
    beneficiariosRegistrados: cantidadBeneficiarios,
    beneficiariosIncluidos: incluidos,
    beneficiariosExtra,
    valorPorBeneficiario,
    periodoPago,
    numeroCuotas,
    valorCuota,
    valorTotal
  };
};

export const recalcularPlanYCuotasPorBeneficiarios = async (titularId) => {
  const titular = await Titular.findById(titularId);
  if (!titular || !titular.plan) return null;

  const tienePlanConfigurado =
    Boolean(titular.plan.planServicio) || Number(titular.plan.valorTotal || 0) > 0;

  if (!tienePlanConfigurado) return titular;

  const calculo = await calcularValorPlanConBeneficiarios({
    titularId: titular._id,
    planServicioId: titular.plan.planServicio || null,
    planEntrada: {
      nombre: titular.plan.nombre,
      valorBase: titular.plan.valorBase ?? titular.plan.valorCuota ?? 0,
      beneficiariosIncluidos: titular.plan.beneficiariosIncluidos ?? 1,
      valorPorBeneficiario: titular.plan.valorPorBeneficiario ?? 0,
      periodoPago: titular.plan.periodoPago || 'MENSUAL',
      numeroCuotas: titular.plan.numeroCuotas || 1
    }
  });

  const pagos = await Pago.find({ titular: titular._id }).sort({ numeroCuota: 1 });
  const totalPagado = pagos.reduce((acc, p) => {
    if (p.estado === 'PAGADO') {
      return acc + Number(p.montoAbonado || p.valor || 0);
    }
    return acc + Number(p.montoAbonado || 0);
  }, 0);

  const nuevoSaldoPendiente = Math.max(
    0,
    Number((calculo.valorTotal - totalPagado).toFixed(2))
  );

  titular.plan.nombre = calculo.nombre;
  titular.plan.valorBase = calculo.valorBase;
  titular.plan.beneficiariosIncluidos = calculo.beneficiariosIncluidos;
  titular.plan.valorPorBeneficiario = calculo.valorPorBeneficiario;
  titular.plan.periodoPago = calculo.periodoPago;
  titular.plan.numeroCuotas = calculo.numeroCuotas;
  titular.plan.valorCuota = calculo.valorCuota;
  titular.plan.valorTotal = calculo.valorTotal;
  titular.plan.saldoPendiente = nuevoSaldoPendiente;

  if (nuevoSaldoPendiente <= 0 && calculo.valorTotal > 0) {
    titular.plan.estadoPlan = 'FINALIZADO';
  } else {
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    const hayVencidas = pagos.some(
      (p) => p.estado !== 'PAGADO' && new Date(p.fechaVencimiento) < inicioHoy
    );
    titular.plan.estadoPlan = hayVencidas ? 'ATRASADO' : 'ACTIVO';
  }

  await titular.save();

  // Actualiza el valor de las cuotas NO pagadas para reflejar el nuevo valorCuota
  const cuotasPendientes = pagos.filter((p) => p.estado !== 'PAGADO');
  for (const cuota of cuotasPendientes) {
    cuota.valor = calculo.valorCuota;
    await cuota.save();
  }

  return titular;
};