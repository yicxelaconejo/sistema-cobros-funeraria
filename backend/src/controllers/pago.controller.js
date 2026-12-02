import Pago from '../models/Pago.js';
import Titular from '../models/Titular.js';
import Usuario from '../models/Usuario.js';
import { actualizarPagosVencidos, calcularResumenCartera } from '../services/cartera.service.js';

const obtenerFiltroPorUsuario = (req) => {
  const filtro = {};

  if (req.usuario.rol !== 'ADMIN_GENERAL') {
    filtro.funeraria = req.usuario.funeraria;
  } else if (req.query.funerariaId) {
    filtro.funeraria = req.query.funerariaId;
  }

  return filtro;
};

const sincronizarPlanTitular = async (titularId) => {
  if (!titularId) return;
  const titular = await Titular.findById(titularId);
  if (!titular || !titular.plan || Number(titular.plan.valorTotal || 0) <= 0) {
    return;
  }

  const pagosDelTitular = await Pago.find({ titular: titular._id });
  const totalPagadoCuotas = pagosDelTitular.reduce((acc, item) => {
    if (item.estado === 'PAGADO') {
      return acc + Number(item.montoAbonado || item.valor || 0);
    }
    return acc + Number(item.montoAbonado || 0);
  }, 0);

  const valorTotalPlan = Number(titular.plan.valorTotal || 0);
  const saldoRestante = Math.max(0, Number((valorTotalPlan - totalPagadoCuotas).toFixed(2)));
  titular.plan.saldoPendiente = saldoRestante;

  if (saldoRestante <= 0) {
    titular.plan.estadoPlan = 'FINALIZADO';
  } else {
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    const hayVencidas = pagosDelTitular.some(
      (p) => p.estado !== 'PAGADO' && new Date(p.fechaVencimiento) < inicioHoy
    );
    titular.plan.estadoPlan = hayVencidas ? 'ATRASADO' : 'ACTIVO';
  }

  await titular.save();
};

// Crear pago / cuota de cobro
export const crearPago = async (req, res, next) => {
  try {
    const titular = await Titular.findById(req.body.titular);
    if (!titular) {
      return res.status(404).json({
        ok: false,
        mensaje: 'El titular especificado no existe.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(titular.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para registrar pagos de un titular de otra funeraria.'
      });
    }

    let cobradorId = req.body.cobrador || null;
    if (req.usuario.rol === 'COBRADOR' && !cobradorId) {
      cobradorId = req.usuario._id;
    }

    if (cobradorId) {
      const cobradorExiste = await Usuario.findById(cobradorId);
      if (!cobradorExiste) {
        return res.status(404).json({
          ok: false,
          mensaje: 'El cobrador asignado no existe.'
        });
      }
      if (
        cobradorExiste.funeraria &&
        String(cobradorExiste.funeraria) !== String(titular.funeraria)
      ) {
        return res.status(400).json({
          ok: false,
          mensaje: 'El cobrador debe pertenecer a la misma funeraria del titular.'
        });
      }
    }

    const fechaVenc = new Date(req.body.fechaVencimiento);
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);

    let estadoInicial = req.body.estado || 'PENDIENTE';
    if (estadoInicial === 'PENDIENTE' && fechaVenc < inicioHoy) {
      estadoInicial = 'VENCIDO';
    }

    const valorPago = Number(req.body.valor);
    const fechaPago =
      estadoInicial === 'PAGADO'
        ? req.body.fechaPago
          ? new Date(req.body.fechaPago)
          : new Date()
        : null;

    const montoAbonado =
      estadoInicial === 'PAGADO'
        ? Number(req.body.montoAbonado ?? valorPago)
        : Number(req.body.montoAbonado || 0);

    const estadoCobranza =
      estadoInicial === 'PAGADO'
        ? 'FINALIZADO'
        : estadoInicial === 'VENCIDO'
        ? 'ATRASADO'
        : 'PENDIENTE';

    const pago = await Pago.create({
      funeraria: titular.funeraria,
      titular: titular._id,
      cobrador: cobradorId,
      numeroCuota: req.body.numeroCuota ? Number(req.body.numeroCuota) : 1,
      valor: valorPago,
      montoAbonado,
      fechaVencimiento: fechaVenc,
      fechaPago,
      estado: estadoInicial,
      estadoCobranza,
      observacion: req.body.observacion ? req.body.observacion.trim() : ''
    });

    await sincronizarPlanTitular(titular._id);

    const poblado = await Pago.findById(pago._id)
      .populate('titular', 'nombres apellidos numeroDocumento telefono barrio municipio plan')
      .populate('cobrador', 'nombre apellido telefono')
      .populate('funeraria', 'nombreComercial nit');

    return res.status(201).json({
      ok: true,
      mensaje: 'Registro de pago creado correctamente.',
      data: poblado
    });
  } catch (error) {
    next(error);
  }
};

// Listar pagos (filtros por estado, titularId, cobradorId, funerariaId)
export const listarPagos = async (req, res, next) => {
  try {
    const filtro = obtenerFiltroPorUsuario(req);
    await actualizarPagosVencidos(filtro.funeraria || null);

    if (req.query.estado && ['PENDIENTE', 'PAGADO', 'VENCIDO'].includes(req.query.estado)) {
      filtro.estado = req.query.estado;
    }

    if (req.query.titularId) {
      filtro.titular = req.query.titularId;
    }

    if (req.query.cobradorId) {
      filtro.cobrador = req.query.cobradorId;
    }

    if (req.query.soloPendientes === 'true') {
      filtro.estado = { $in: ['PENDIENTE', 'VENCIDO'] };
    }

    const pagos = await Pago.find(filtro)
      .populate(
        'titular',
        'nombres apellidos numeroDocumento telefono direccion barrio municipio latitud longitud estadoAfiliacion plan'
      )
      .populate('cobrador', 'nombre apellido telefono')
      .populate('funeraria', 'nombreComercial nit')
      .sort({ numeroCuota: 1, fechaVencimiento: 1, createdAt: -1 });

    return res.status(200).json({
      ok: true,
      total: pagos.length,
      data: pagos
    });
  } catch (error) {
    next(error);
  }
};

// Resumen de cartera (RF-05 / RF-08)
export const obtenerResumenCartera = async (req, res, next) => {
  try {
    const filtroBase = obtenerFiltroPorUsuario(req);
    if (req.query.titularId) {
      filtroBase.titular = req.query.titularId;
    }

    const resumen = await calcularResumenCartera(filtroBase);

    return res.status(200).json({
      ok: true,
      data: resumen
    });
  } catch (error) {
    next(error);
  }
};

// Obtener pago por ID
export const obtenerPagoPorId = async (req, res, next) => {
  try {
    const pago = await Pago.findById(req.params.id)
      .populate('titular', 'nombres apellidos numeroDocumento telefono barrio municipio plan')
      .populate('cobrador', 'nombre apellido telefono')
      .populate('funeraria', 'nombreComercial nit');

    if (!pago) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Pago no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(pago.funeraria?._id || pago.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar este pago.'
      });
    }

    return res.status(200).json({
      ok: true,
      data: pago
    });
  } catch (error) {
    next(error);
  }
};

// Actualizar pago o registrar abono/cobro (marcar PAGADO y descontar del plan)
export const actualizarPago = async (req, res, next) => {
  try {
    const pago = await Pago.findById(req.params.id);

    if (!pago) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Pago no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(pago.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para actualizar este pago.'
      });
    }

    if (req.body.valor !== undefined) pago.valor = Number(req.body.valor);
    if (req.body.fechaVencimiento !== undefined) {
      pago.fechaVencimiento = new Date(req.body.fechaVencimiento);
    }
    if (req.body.cobrador !== undefined) {
      pago.cobrador = req.body.cobrador || null;
    }
    if (req.body.observacion !== undefined) {
      pago.observacion = req.body.observacion.trim();
    }
    if (req.body.montoAbonado !== undefined) {
      pago.montoAbonado = Number(req.body.montoAbonado);
    }

    if (req.body.estado !== undefined) {
      pago.estado = req.body.estado;
      if (req.body.estado === 'PAGADO') {
        pago.fechaPago = req.body.fechaPago ? new Date(req.body.fechaPago) : new Date();
        if (req.body.montoAbonado === undefined) {
          pago.montoAbonado = Number(pago.valor);
        }
        pago.estadoCobranza = 'FINALIZADO';
        if (!pago.cobrador && req.usuario.rol === 'COBRADOR') {
          pago.cobrador = req.usuario._id;
        }
      } else if (req.body.estado === 'PENDIENTE') {
        pago.fechaPago = null;
        if (req.body.montoAbonado === undefined) {
          pago.montoAbonado = 0;
        }
        const inicioHoy = new Date();
        inicioHoy.setHours(0, 0, 0, 0);
        if (new Date(pago.fechaVencimiento) < inicioHoy) {
          pago.estado = 'VENCIDO';
          pago.estadoCobranza = 'ATRASADO';
        } else {
          pago.estadoCobranza = 'PENDIENTE';
        }
      } else if (req.body.estado === 'VENCIDO') {
        pago.fechaPago = null;
        pago.estadoCobranza = 'ATRASADO';
      }
    } else if (req.body.fechaPago !== undefined) {
      pago.fechaPago = req.body.fechaPago ? new Date(req.body.fechaPago) : null;
    }

    await pago.save();
    await sincronizarPlanTitular(pago.titular);

    const actualizado = await Pago.findById(pago._id)
      .populate('titular', 'nombres apellidos numeroDocumento telefono barrio municipio plan')
      .populate('cobrador', 'nombre apellido telefono')
      .populate('funeraria', 'nombreComercial nit');

    return res.status(200).json({
      ok: true,
      mensaje: 'Pago actualizado correctamente.',
      data: actualizado
    });
  } catch (error) {
    next(error);
  }
};

// Eliminar pago
export const eliminarPago = async (req, res, next) => {
  try {
    const pago = await Pago.findById(req.params.id);

    if (!pago) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Pago no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(pago.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para eliminar este pago.'
      });
    }

    const titularId = pago.titular;
    await pago.deleteOne();
    await sincronizarPlanTitular(titularId);

    return res.status(200).json({
      ok: true,
      mensaje: 'Registro de pago eliminado correctamente.'
    });
  } catch (error) {
    next(error);
  }
};