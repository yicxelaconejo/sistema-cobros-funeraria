import Funeraria from '../models/Funeraria.js';
import Usuario from '../models/Usuario.js';
import Titular from '../models/Titular.js';

// Crear funeraria (ADMIN_GENERAL)
export const crearFuneraria = async (req, res, next) => {
  try {
    const datos = {
      ...req.body,
      nit: req.body.nit.trim().toUpperCase(),
      correo: req.body.correo.trim().toLowerCase()
    };

    const funeraria = await Funeraria.create(datos);

    return res.status(201).json({
      ok: true,
      mensaje: 'Funeraria registrada correctamente.',
      data: funeraria
    });
  } catch (error) {
    next(error);
  }
};

// Listar funerarias (con filtro opcional por estado o búsqueda por nombre/NIT)
export const listarFunerarias = async (req, res, next) => {
  try {
    const filtro = {};

    // Si no es ADMIN_GENERAL, solo puede consultar su propia funeraria
    if (req.usuario.rol !== 'ADMIN_GENERAL') {
      if (!req.usuario.funeraria) {
        return res.status(200).json({ ok: true, data: [] });
      }
      filtro._id = req.usuario.funeraria;
    }

    if (req.query.estado && ['ACTIVA', 'INACTIVA'].includes(req.query.estado)) {
      filtro.estado = req.query.estado;
    }

    if (req.query.q && req.query.q.trim() !== '') {
      const regex = new RegExp(req.query.q.trim(), 'i');
      filtro.$or = [
        { nombreComercial: regex },
        { razonSocial: regex },
        { nit: regex },
        { municipio: regex }
      ];
    }

    const funerarias = await Funeraria.find(filtro).sort({ createdAt: -1 });

    return res.status(200).json({
      ok: true,
      total: funerarias.length,
      data: funerarias
    });
  } catch (error) {
    next(error);
  }
};

// Obtener una funeraria por ID
export const obtenerFunerariaPorId = async (req, res, next) => {
  try {
    const funeraria = await Funeraria.findById(req.params.id);

    if (!funeraria) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Funeraria no encontrada.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(req.usuario.funeraria) !== String(funeraria._id)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar esta funeraria.'
      });
    }

    return res.status(200).json({
      ok: true,
      data: funeraria
    });
  } catch (error) {
    next(error);
  }
};

// Editar funeraria
export const actualizarFuneraria = async (req, res, next) => {
  try {
    const funeraria = await Funeraria.findById(req.params.id);

    if (!funeraria) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Funeraria no encontrada.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(req.usuario.funeraria) !== String(funeraria._id)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para editar esta funeraria.'
      });
    }

    const actualizacion = { ...req.body };
    if (actualizacion.nit) actualizacion.nit = actualizacion.nit.trim().toUpperCase();
    if (actualizacion.correo) actualizacion.correo = actualizacion.correo.trim().toLowerCase();

    const funerariaActualizada = await Funeraria.findByIdAndUpdate(
      req.params.id,
      actualizacion,
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      ok: true,
      mensaje: 'Funeraria actualizada correctamente.',
      data: funerariaActualizada
    });
  } catch (error) {
    next(error);
  }
};

// Eliminar funeraria (valida que no tenga usuarios o titulares activos asociados)
export const eliminarFuneraria = async (req, res, next) => {
  try {
    const funeraria = await Funeraria.findById(req.params.id);

    if (!funeraria) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Funeraria no encontrada.'
      });
    }

    const [usuariosAsociados, titularesAsociados] = await Promise.all([
      Usuario.countDocuments({ funeraria: funeraria._id }),
      Titular.countDocuments({ funeraria: funeraria._id })
    ]);

    if (usuariosAsociados > 0 || titularesAsociados > 0) {
      return res.status(400).json({
        ok: false,
        mensaje:
          'No se puede eliminar la funeraria porque tiene usuarios o titulares asociados. Puedes cambiar su estado a INACTIVA.'
      });
    }

    await funeraria.deleteOne();

    return res.status(200).json({
      ok: true,
      mensaje: 'Funeraria eliminada correctamente.'
    });
  } catch (error) {
    next(error);
  }
};