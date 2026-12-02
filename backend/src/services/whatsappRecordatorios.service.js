import Pago from '../models/Pago.js';

const inicioDelDia = (fechaEntrada = new Date()) => {
  const d = new Date(fechaEntrada);
  d.setHours(0, 0, 0, 0);
  return d;
};

const mismoDia = (fechaA, fechaB) => {
  if (!fechaA || !fechaB) return false;
  return inicioDelDia(fechaA).getTime() === inicioDelDia(fechaB).getTime();
};

const normalizarTelefonoColombia = (telefonoRaw) => {
  if (!telefonoRaw) return '';
  const digitos = String(telefonoRaw).replace(/\D/g, '');
  if (!digitos) return '';
  if (digitos.startsWith('57') && digitos.length >= 12) return digitos;
  if (digitos.length === 10) return `57${digitos}`;
  return digitos;
};

const formatearMoneda = (valor) => {
  const num = Number(valor || 0);
  if (!Number.isFinite(num)) return '$0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(num);
};

const formatearFechaCorta = (fecha) => {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-CO');
};

const construirMensaje = (tipo, pago) => {
  const titular = pago.titular || {};
  const nombre = `${titular.nombres || ''} ${titular.apellidos || ''}`.trim() || 'Titular';
  const nombrePlan = titular.plan?.nombre ? ` (${titular.plan.nombre})` : '';
  const cuotaNum = pago.numeroCuota || 1;
  const monto = formatearMoneda(pago.valor);
  const fechaVenc = formatearFechaCorta(pago.fechaVencimiento);

  if (tipo === 'DOS_DIAS_ANTES') {
    return (
      `Hola ${nombre}, te recordamos que tu cuota #${cuotaNum}${nombrePlan} por ${monto} ` +
      `vence en 2 días (${fechaVenc}). ¡Gracias por estar al día!`
    );
  }

  if (tipo === 'VENCE_HOY') {
    return (
      `Hola ${nombre}, tu pago vence hoy (${fechaVenc}). Cuota #${cuotaNum}${nombrePlan} ` +
      `por ${monto}: estás a tiempo de cancelarlo hoy mismo.`
    );
  }

  const diasAtraso = tipo === 'ATRASO_1_DIA' ? 1 : 2;
  return (
    `Hola ${nombre}, tu pago está atrasado por ${diasAtraso} ${
      diasAtraso === 1 ? 'día' : 'días'
    } (venció el ${fechaVenc}). Cuota #${cuotaNum}${nombrePlan} por ${monto}. ` +
    `Por favor comunícate para coordinar el abono.`
  );
};

const enviarPorWhatsappCloudApi = async (telefono, mensaje) => {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    console.log(`[WhatsApp SIMULADO -> ${telefono}]: ${mensaje}`);
    return { enviado: true, simulado: true };
  }

  const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: telefono,
      type: 'text',
      text: { body: mensaje }
    })
  });

  if (!resp.ok) {
    const detalle = await resp.text();
    throw new Error(`Error WhatsApp Cloud API (${resp.status}): ${detalle}`);
  }

  return { enviado: true, simulado: false };
};

export const procesarRecordatoriosPago = async (funerariaId = null) => {
  const hoy = inicioDelDia(new Date());
  const filtro = {
    estado: { $in: ['PENDIENTE', 'VENCIDO'] }
  };
  if (funerariaId) {
    filtro.funeraria = funerariaId;
  }

  const cuotasActivas = await Pago.find(filtro).populate(
    'titular',
    'nombres apellidos telefono plan'
  );

  const resultados = {
    evaluadas: cuotasActivas.length,
    enviados: 0,
    simulados: 0,
    omitidos: 0,
    errores: []
  };

  for (const pago of cuotasActivas) {
    const venc = inicioDelDia(pago.fechaVencimiento);
    const diffDias = Math.round((venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

    let tipoRegla = null;
    let campoFecha = null;

    if (diffDias === 2) {
      tipoRegla = 'DOS_DIAS_ANTES';
      campoFecha = 'dosDiasAntesEnviadoEl';
    } else if (diffDias === 0) {
      tipoRegla = 'VENCE_HOY';
      campoFecha = 'venceHoyEnviadoEl';
    } else if (diffDias === -1 || diffDias === -2) {
      tipoRegla = diffDias === -1 ? 'ATRASO_1_DIA' : 'ATRASO_2_DIAS';
      campoFecha = 'atrasoEnviadoEl';
    } else {
      resultados.omitidos += 1;
      continue;
    }

    const yaEnviadoHoy = mismoDia(pago.recordatorios?.[campoFecha], hoy);
    if (yaEnviadoHoy) {
      resultados.omitidos += 1;
      continue;
    }

    const telefono = normalizarTelefonoColombia(pago.titular?.telefono);
    if (!telefono) {
      resultados.omitidos += 1;
      resultados.errores.push({
        pagoId: pago._id,
        motivo: 'Titular sin teléfono válido'
      });
      continue;
    }

    const texto = construirMensaje(tipoRegla, pago);

    try {
      const envio = await enviarPorWhatsappCloudApi(telefono, texto);
      if (!pago.recordatorios) {
        pago.recordatorios = {};
      }
      pago.recordatorios[campoFecha] = new Date();
      await pago.save();

      resultados.enviados += 1;
      if (envio.simulado) resultados.simulados += 1;
    } catch (err) {
      resultados.errores.push({
        pagoId: pago._id,
        motivo: err.message
      });
    }
  }

  return resultados;
};