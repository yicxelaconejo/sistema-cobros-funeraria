import PlanServicio from '../models/PlanServicio.js';
import Funeraria from '../models/Funeraria.js';

export const crearPlanServicio = async (req, res, next) => {
  try {
    const funerariaId =
      req.usuario.rol === 'ADMIN_GENERAL' ? req.body.funeraria : req.usuario.funeraria;

    if (!funerariaId) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Debe especificar una funeraria válida para crear el plan o servicio.'
      });
    }

    const existeFuneraria = await Funeraria.findById(funerariaId);
    if (!existeFuneraria) {
      return res.status(404).json({
        ok: false,
        mensaje: 'La funeraria seleccionada no existe.'
      });
    }

    const plan = await PlanServicio.create({
      funeraria: funerariaId,
      nombre: req.body.nombre.trim(),
      descripcion: req.body.descripcion ? req.body.descripcion.trim() : '',
      valorBase: Number(req.body.valorBase),
      beneficiariosIncluidos:
        req.body.beneficiariosIncluidos !== undefined
          ? Number(req.body.beneficiariosIncluidos)
          : 1,
      valorPorBeneficiario:
        req.body.valorPorBeneficiario !== undefined
          ? Number(req.body.valorPorBeneficiario)
          : 0,
      periodoPago: req.body.periodoPago || 'MENSUAL',
      cuotasPorDefecto:
        req.body.cuotasPorDefecto !== undefined
          ? Math.max(1, Number(req.body.cuotasPorDefecto))
          : 12,
      carenciaEnfermedadDias:
        req.body.carenciaEnfermedadDias !== undefined
          ? Math.max(0, Number(req.body.carenciaEnfermedadDias))
          : 60,
      etapasIncluidas: {
        tramitesYTraslados: req.body.etapasIncluidas?.tramitesYTraslados ?? true,
        preparacion: req.body.etapasIncluidas?.preparacion ?? true,
        velacion: req.body.etapasIncluidas?.velacion ?? true,
        destinoFinal: req.body.etapasIncluidas?.destinoFinal ?? true
      },
      activo: req.body.activo !== undefined ? Boolean(req.body.activo) : true
    });

    const poblado = await PlanServicio.findById(plan._id).populate(
      'funeraria',
      'nombreComercial nit municipio'
    );

    return res.status(201).json({
      ok: true,
      mensaje: 'Plan / servicio de funeraria creado correctamente.',
      data: poblado
    });
  } catch (error) {
    next(error);
  }
};

export const listarPlanesServicio = async (req, res, next) => {
  try {
    const filtro = {};

    if (req.usuario.rol !== 'ADMIN_GENERAL') {
      filtro.funeraria = req.usuario.funeraria;
    } else if (req.query.funerariaId) {
      filtro.funeraria = req.query.funerariaId;
    }

    if (req.query.soloActivos === 'true') {
      filtro.activo = true;
    }

    const planes = await PlanServicio.find(filtro)
      .populate('funeraria', 'nombreComercial nit municipio')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      ok: true,
      total: planes.length,
      data: planes
    });
  } catch (error) {
    next(error);
  }
};

export const actualizarPlanServicio = async (req, res, next) => {
  try {
    const plan = await PlanServicio.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Plan o servicio no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(plan.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para editar este plan.'
      });
    }

    const datos = { ...req.body };
    if (req.usuario.rol !== 'ADMIN_GENERAL') {
      delete datos.funeraria;
    }
    if (datos.nombre) datos.nombre = datos.nombre.trim();
    if (datos.descripcion !== undefined) datos.descripcion = datos.descripcion.trim();

    const actualizado = await PlanServicio.findByIdAndUpdate(req.params.id, datos, {
      new: true,
      runValidators: true
    }).populate('funeraria', 'nombreComercial nit municipio');

    return res.status(200).json({
      ok: true,
      mensaje: 'Plan / servicio actualizado correctamente.',
      data: actualizado
    });
  } catch (error) {
    next(error);
  }
};

export const eliminarPlanServicio = async (req, res, next) => {
  try {
    const plan = await PlanServicio.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Plan o servicio no encontrado.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(plan.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para eliminar este plan.'
      });
    }

    await plan.deleteOne();
    return res.status(200).json({
      ok: true,
      mensaje: 'Plan / servicio eliminado correctamente.'
    });
  } catch (error) {
    next(error);
  }
};