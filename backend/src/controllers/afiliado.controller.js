import Afiliado from '../models/Afiliado.js';
import Titular from '../models/Titular.js';
import { recalcularPlanYCuotasPorBeneficiarios } from '../services/planTitular.service.js';

const validarAccesoTitular = async (titularId, usuario) => {
  const titular = await Titular.findById(titularId);
  if (!titular) {
    return { error: { status: 404, mensaje: 'El titular especificado no existe.' } };
  }

  if (
    usuario.rol !== 'ADMIN_GENERAL' &&
    String(titular.funeraria) !== String(usuario.funeraria)
  ) {
    return {
      error: {
        status: 403,
        mensaje: 'No tienes permiso para gestionar afiliados de este titular.'
      }
    };
  }

  return { titular };
};

// Crear afiliado
export const crearAfiliado = async (req, res, next) => {
  try {
    const { titular: titularId } = req.body;
    const { error } = await validarAccesoTitular(titularId, req.usuario);

    if (error) {
      return res.status(error.status).json({ ok: false, mensaje: error.mensaje });
    }

    const afiliado = await Afiliado.create({
      titular: titularId,
      nombres: req.body.nombres.trim(),
      apellidos: req.body.apellidos.trim(),
      parentesco: req.body.parentesco,
      tipoDocumento: req.body.tipoDocumento,
      numeroDocumento: req.body.numeroDocumento.trim(),
      fechaNacimiento: req.body.fechaNacimiento
    });

    await recalcularPlanYCuotasPorBeneficiarios(titularId);

    const poblado = await Afiliado.findById(afiliado._id).populate(
      'titular',
      'nombres apellidos numeroDocumento funeraria plan'
    );

    return res.status(201).json({
      ok: true,
      mensaje: 'Afiliado registrado correctamente y plan del titular recalculado.',
      data: poblado
    });
  } catch (err) {
    next(err);
  }
};

// Listar afiliados (filtra por titularId si se envía; respeta funeraria del usuario)
export const listarAfiliados = async (req, res, next) => {
  try {
    const filtro = {};

    if (req.query.titularId) {
      const { error } = await validarAccesoTitular(req.query.titularId, req.usuario);
      if (error) {
        return res.status(error.status).json({ ok: false, mensaje: error.mensaje });
      }
      filtro.titular = req.query.titularId;
    } else if (req.usuario.rol !== 'ADMIN_GENERAL') {
      const filtroTitular = { funeraria: req.usuario.funeraria };
      if (req.query.funerariaId && req.usuario.rol === 'ADMIN_GENERAL') {
        filtroTitular.funeraria = req.query.funerariaId;
      }
      const titularesPermitidos = await Titular.find(filtroTitular).select('_id');
      filtro.titular = { $in: titularesPermitidos.map((t) => t._id) };
    } else if (req.query.funerariaId) {
      const titularesFuneraria = await Titular.find({ funeraria: req.query.funerariaId }).select('_id');
      filtro.titular = { $in: titularesFuneraria.map((t) => t._id) };
    }

    if (req.query.parentesco) {
      filtro.parentesco = req.query.parentesco;
    }

    if (req.query.q && req.query.q.trim() !== '') {
      const regex = new RegExp(req.query.q.trim(), 'i');
      filtro.$or = [{ nombres: regex }, { apellidos: regex }, { numeroDocumento: regex }];
    }

    const afiliados = await Afiliado.find(filtro)
      .populate('titular', 'nombres apellidos numeroDocumento barrio municipio plan')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      ok: true,
      total: afiliados.length,
      data: afiliados
    });
  } catch (err) {
    next(err);
  }
};

// Obtener afiliado por ID
export const obtenerAfiliadoPorId = async (req, res, next) => {
  try {
    const afiliado = await Afiliado.findById(req.params.id).populate(
      'titular',
      'nombres apellidos numeroDocumento funeraria plan'
    );

    if (!afiliado) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Afiliado no encontrado.'
      });
    }

    const titularId = afiliado.titular?._id || afiliado.titular;
    const { error } = await validarAccesoTitular(titularId, req.usuario);
    if (error) {
      return res.status(error.status).json({ ok: false, mensaje: error.mensaje });
    }

    return res.status(200).json({
      ok: true,
      data: afiliado
    });
  } catch (err) {
    next(err);
  }
};

// Actualizar afiliado
export const actualizarAfiliado = async (req, res, next) => {
  try {
    const afiliado = await Afiliado.findById(req.params.id);

    if (!afiliado) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Afiliado no encontrado.'
      });
    }

    const { error } = await validarAccesoTitular(afiliado.titular, req.usuario);
    if (error) {
      return res.status(error.status).json({ ok: false, mensaje: error.mensaje });
    }

    const datosActualizados = { ...req.body };
    delete datosActualizados.titular; // Evita reasignar afiliado a otro titular directamente

    if (datosActualizados.nombres) datosActualizados.nombres = datosActualizados.nombres.trim();
    if (datosActualizados.apellidos) datosActualizados.apellidos = datosActualizados.apellidos.trim();
    if (datosActualizados.numeroDocumento) {
      datosActualizados.numeroDocumento = datosActualizados.numeroDocumento.trim();
    }

    const actualizado = await Afiliado.findByIdAndUpdate(req.params.id, datosActualizados, {
      new: true,
      runValidators: true
    }).populate('titular', 'nombres apellidos numeroDocumento plan');

    await recalcularPlanYCuotasPorBeneficiarios(afiliado.titular);

    return res.status(200).json({
      ok: true,
      mensaje: 'Afiliado actualizado correctamente.',
      data: actualizado
    });
  } catch (err) {
    next(err);
  }
};

// Eliminar afiliado
export const eliminarAfiliado = async (req, res, next) => {
  try {
    const afiliado = await Afiliado.findById(req.params.id);

    if (!afiliado) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Afiliado no encontrado.'
      });
    }

    const { error } = await validarAccesoTitular(afiliado.titular, req.usuario);
    if (error) {
      return res.status(error.status).json({ ok: false, mensaje: error.mensaje });
    }

    const titularId = afiliado.titular;
    await afiliado.deleteOne();
    await recalcularPlanYCuotasPorBeneficiarios(titularId);

    return res.status(200).json({
      ok: true,
      mensaje: 'Afiliado eliminado correctamente y plan del titular recalculado.'
    });
  } catch (err) {
    next(err);
  }
};