import Titular from '../models/Titular.js';
import Funeraria from '../models/Funeraria.js';
import Pago from '../models/Pago.js';
import { calcularValorPlanConBeneficiarios } from '../services/planTitular.service.js';

const MESES_POR_PERIODO = {
  MENSUAL: 1,
  TRIMESTRAL: 3,
  SEMESTRAL: 6,
  ANUAL: 12,
  PERSONALIZADO: 1
};

const CAMPOS_COBRADOR = 'nombre nombres apellidos telefono correo rol';
const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

const normalizarCobradorId = (valor) => {
  if (!valor) return null;
  const raw = typeof valor === 'object' ? valor._id : valor;
  const limpio = String(raw || '').trim();
  return OBJECT_ID_REGEX.test(limpio) ? limpio : null;
};

const sumarMeses = (fechaBase, meses) => {
  const fecha = new Date(fechaBase);
  const diaOriginal = fecha.getDate();
  fecha.setMonth(fecha.getMonth() + meses);
  // Evita desbordamiento de mes (ej. 31 de enero -> marzo)
  if (fecha.getDate() !== diaOriginal) {
    fecha.setDate(0);
  }
  return fecha;
};

// Crear titular (y generar cuotas según el plan de la funeraria o valor manual)
export const crearTitular = async (req, res, next) => {
  try {
    const funerariaId =
      req.usuario.rol === 'ADMIN_GENERAL' ? req.body.funeraria : req.usuario.funeraria;

    if (!funerariaId) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Debe especificar una funeraria válida para registrar el titular.'
      });
    }

    const existeFuneraria = await Funeraria.findById(funerariaId);
    if (!existeFuneraria) {
      return res.status(404).json({
        ok: false,
        mensaje: 'La funeraria seleccionada no existe.'
      });
    }

    const cobradorId = normalizarCobradorId(req.body.cobrador);

    const planEntrada = req.body.plan || {};
    const calculoPlan = await calcularValorPlanConBeneficiarios({
      planServicioId: planEntrada.planServicioId || null,
      planEntrada
    });

    const fechaInicioPlan = planEntrada.fechaInicio
      ? new Date(planEntrada.fechaInicio)
      : new Date(req.body.fechaRegistro || Date.now());

    const tienePlan = calculoPlan.valorTotal > 0;
    const numeroCuotas = calculoPlan.numeroCuotas;
    const valorCuota = calculoPlan.valorCuota;
    const saltoMeses = MESES_POR_PERIODO[calculoPlan.periodoPago] || 1;

    const titular = await Titular.create({
      funeraria: funerariaId,
      cobrador: cobradorId,
      nombres: req.body.nombres.trim(),
      apellidos: req.body.apellidos.trim(),
      tipoDocumento: req.body.tipoDocumento || 'CC',
      numeroDocumento: req.body.numeroDocumento.trim(),
      fechaNacimiento: req.body.fechaNacimiento,
      telefono: req.body.telefono.trim(),
      correo: req.body.correo ? req.body.correo.trim().toLowerCase() : '',
      direccion: req.body.direccion.trim(),
      barrio: req.body.barrio.trim(),
      municipio: req.body.municipio.trim(),
      departamento: req.body.departamento.trim(),
      latitud: Number(req.body.latitud),
      longitud: Number(req.body.longitud),
      estadoAfiliacion: req.body.estadoAfiliacion || 'ACTIVO',
      fechaRegistro: req.body.fechaRegistro || Date.now(),
      plan: {
        planServicio: calculoPlan.planServicioId,
        nombre: calculoPlan.nombre
          ? String(calculoPlan.nombre).trim()
          : tienePlan
          ? 'Plan Básico'
          : '',
        valorBase: calculoPlan.valorBase,
        beneficiariosIncluidos: calculoPlan.beneficiariosIncluidos,
        valorPorBeneficiario: calculoPlan.valorPorBeneficiario,
        periodoPago: calculoPlan.periodoPago,
        valorTotal: tienePlan ? calculoPlan.valorTotal : 0,
        numeroCuotas: tienePlan ? numeroCuotas : 1,
        valorCuota,
        saldoPendiente: tienePlan ? calculoPlan.valorTotal : 0,
        fechaInicio: fechaInicioPlan,
        estadoPlan: 'ACTIVO'
      }
    });

    if (tienePlan) {
      const inicioHoy = new Date();
      inicioHoy.setHours(0, 0, 0, 0);

      const cuotas = Array.from({ length: numeroCuotas }, (_, idx) => {
        const numeroCuota = idx + 1;
        const fechaVencimiento = sumarMeses(fechaInicioPlan, idx * saltoMeses);
        const estaVencida = fechaVencimiento < inicioHoy;
        return {
          funeraria: funerariaId,
          titular: titular._id,
          cobrador: cobradorId,
          numeroCuota,
          valor: valorCuota,
          montoAbonado: 0,
          fechaVencimiento,
          fechaPago: null,
          estado: estaVencida ? 'VENCIDO' : 'PENDIENTE',
          estadoCobranza: estaVencida ? 'ATRASADO' : 'PENDIENTE',
          observacion: `Cuota ${numeroCuota} de ${numeroCuotas} (${calculoPlan.periodoPago}) - ${
            calculoPlan.nombre ? String(calculoPlan.nombre).trim() : 'Plan'
          }`
        };
      });

      await Pago.insertMany(cuotas);
    }

    const poblado = await Titular.findById(titular._id)
      .populate('funeraria', 'nombreComercial nit municipio')
      .populate('cobrador', CAMPOS_COBRADOR);

    return res.status(201).json({
      ok: true,
      mensaje: tienePlan
        ? `Titular registrado correctamente con ${numeroCuotas} cuota(s) (${calculoPlan.periodoPago.toLowerCase()}) generada(s).`
        : 'Titular registrado correctamente.',
      data: poblado
    });
  } catch (error) {
    next(error);
  }
};

// Listar titulares (con filtros por funeraria, cobrador, estadoAfiliacion, barrio, municipio o búsqueda)
export const listarTitulares = async (req, res, next) => {
  try {
    const filtro = {};

    if (req.usuario.rol !== 'ADMIN_GENERAL') {
      filtro.funeraria = req.usuario.funeraria;
    } else if (req.query.funerariaId) {
      filtro.funeraria = req.query.funerariaId;
    }

    if (req.query.cobradorId && OBJECT_ID_REGEX.test(String(req.query.cobradorId).trim())) {
      filtro.cobrador = String(req.query.cobradorId).trim();
    }

    if (
      req.query.estadoAfiliacion &&
      ['ACTIVO', 'SUSPENDIDO', 'INACTIVO'].includes(req.query.estadoAfiliacion)
    ) {
      filtro.estadoAfiliacion = req.query.estadoAfiliacion;
    }

    if (req.query.barrio && req.query.barrio.trim() !== '') {
      filtro.barrio = new RegExp(req.query.barrio.trim(), 'i');
    }

    if (req.query.municipio && req.query.municipio.trim() !== '') {
      filtro.municipio = new RegExp(req.query.municipio.trim(), 'i');
    }

    if (req.query.q && req.query.q.trim() !== '') {
      const regex = new RegExp(req.query.q.trim(), 'i');
      filtro.$or = [
        { nombres: regex },
        { apellidos: regex },
        { numeroDocumento: regex },
        { telefono: regex },
        { direccion: regex },
        { barrio: regex }
      ];
    }

    const titulares = await Titular.find(filtro)
      .populate('funeraria', 'nombreComercial nit municipio')
      .populate('cobrador', CAMPOS_COBRADOR)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      ok: true,
      total: titulares.length,
      data: titulares
    });
  } catch (error) {
    next(error);
  }
};

// Obtener titular por ID
export const obtenerTitularPorId = async (req, res, next) => {
  try {
    const titular = await Titular.findById(req.params.id)
      .populate('funeraria', 'nombreComercial nit municipio departamento')
      .populate('cobrador', CAMPOS_COBRADOR);

    if (!titular) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Titular no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(titular.funeraria?._id || titular.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar este titular.'
      });
    }

    return res.status(200).json({
      ok: true,
      data: titular
    });
  } catch (error) {
    next(error);
  }
};

// Actualizar titular
export const actualizarTitular = async (req, res, next) => {
  try {
    const titular = await Titular.findById(req.params.id);

    if (!titular) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Titular no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(titular.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para editar este titular.'
      });
    }

    const datosActualizados = { ...req.body };
    if (req.usuario.rol !== 'ADMIN_GENERAL') {
      delete datosActualizados.funeraria;
    }
    if ('cobrador' in datosActualizados) {
      datosActualizados.cobrador = normalizarCobradorId(datosActualizados.cobrador);
    }
    if (datosActualizados.nombres) datosActualizados.nombres = datosActualizados.nombres.trim();
    if (datosActualizados.apellidos) datosActualizados.apellidos = datosActualizados.apellidos.trim();
    if (datosActualizados.numeroDocumento) {
      datosActualizados.numeroDocumento = datosActualizados.numeroDocumento.trim();
    }
    if (datosActualizados.correo !== undefined) {
      datosActualizados.correo = datosActualizados.correo.trim().toLowerCase();
    }
    if (datosActualizados.latitud !== undefined) {
      datosActualizados.latitud = Number(datosActualizados.latitud);
    }
    if (datosActualizados.longitud !== undefined) {
      datosActualizados.longitud = Number(datosActualizados.longitud);
    }

    const actualizado = await Titular.findByIdAndUpdate(req.params.id, datosActualizados, {
      new: true,
      runValidators: true
    })
      .populate('funeraria', 'nombreComercial nit municipio')
      .populate('cobrador', CAMPOS_COBRADOR);

    if ('cobrador' in datosActualizados) {
      await Pago.updateMany(
        { titular: actualizado._id, estado: { $ne: 'PAGADO' } },
        { $set: { cobrador: datosActualizados.cobrador } }
      );
    }

    return res.status(200).json({
      ok: true,
      mensaje: 'Titular actualizado correctamente.',
      data: actualizado
    });
  } catch (error) {
    next(error);
  }
};

// Eliminar titular (valida si tiene pagos registrados)
export const eliminarTitular = async (req, res, next) => {
  try {
    const titular = await Titular.findById(req.params.id);

    if (!titular) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Titular no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(titular.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para eliminar este titular.'
      });
    }

    try {
      const pagosAsociados = await Pago.countDocuments({ titular: titular._id });
      if (pagosAsociados > 0) {
        return res.status(400).json({
          ok: false,
          mensaje:
            'No se puede eliminar el titular porque tiene pagos asociados. Puedes cambiar su estadoAfiliacion a INACTIVO.'
        });
      }
    } catch {
      // Continúa si aún no hay pagos asociados
    }

    await titular.deleteOne();

    return res.status(200).json({
      ok: true,
      mensaje: 'Titular eliminado correctamente.'
    });
  } catch (error) {
    next(error);
  }
};