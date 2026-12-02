import Usuario from '../models/Usuario.js';
import Funeraria from '../models/Funeraria.js';

// Crear usuario (ADMIN_GENERAL o ADMIN_FUNERARIA dentro de su funeraria)
export const crearUsuario = async (req, res, next) => {
  try {
    const {
      nombre,
      apellido,
      correo,
      password,
      telefono,
      rol,
      funeraria,
      activo
    } = req.body;

    // ADMIN_FUNERARIA no puede crear ADMIN_GENERAL ni asignar otra funeraria
    if (req.usuario.rol === 'ADMIN_FUNERARIA') {
      if (rol === 'ADMIN_GENERAL') {
        return res.status(403).json({
          ok: false,
          mensaje: 'No tienes permiso para crear usuarios con rol ADMIN_GENERAL.'
        });
      }
      if (funeraria && String(funeraria) !== String(req.usuario.funeraria)) {
        return res.status(403).json({
          ok: false,
          mensaje: 'Solo puedes crear usuarios dentro de tu propia funeraria.'
        });
      }
    }

    const funerariaId =
      rol === 'ADMIN_GENERAL'
        ? null
        : req.usuario.rol === 'ADMIN_FUNERARIA'
          ? req.usuario.funeraria
          : funeraria;

    if (rol !== 'ADMIN_GENERAL') {
      if (!funerariaId) {
        return res.status(400).json({
          ok: false,
          mensaje: 'Debes asignar una funeraria para usuarios con rol ADMIN_FUNERARIA o COBRADOR.'
        });
      }

      const existeFuneraria = await Funeraria.findById(funerariaId);
      if (!existeFuneraria) {
        return res.status(404).json({
          ok: false,
          mensaje: 'La funeraria asignada no existe.'
        });
      }
    }

    const usuarioCreado = await Usuario.create({
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      correo: correo.trim().toLowerCase(),
      password,
      telefono: telefono.trim(),
      rol,
      funeraria: funerariaId,
      activo: activo !== undefined ? Boolean(activo) : true
    });

    const usuarioSinPassword = await Usuario.findById(usuarioCreado._id).populate(
      'funeraria',
      'nombreComercial nit'
    );

    return res.status(201).json({
      ok: true,
      mensaje: 'Usuario creado correctamente.',
      data: usuarioSinPassword
    });
  } catch (error) {
    next(error);
  }
};

// Listar usuarios (filtrados por rol, funeraria, estado o búsqueda)
export const listarUsuarios = async (req, res, next) => {
  try {
    const filtro = {};

    if (req.usuario.rol === 'ADMIN_FUNERARIA') {
      filtro.funeraria = req.usuario.funeraria;
      filtro.rol = { $in: ['ADMIN_FUNERARIA', 'COBRADOR'] };
    } else if (req.usuario.rol === 'COBRADOR') {
      filtro._id = req.usuario._id;
    } else if (req.query.funerariaId) {
      filtro.funeraria = req.query.funerariaId;
    }

    if (req.query.rol && ['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'].includes(req.query.rol)) {
      if (req.usuario.rol === 'ADMIN_FUNERARIA' && req.query.rol === 'ADMIN_GENERAL') {
        return res.status(200).json({ ok: true, total: 0, data: [] });
      }
      filtro.rol = req.query.rol;
    }

    if (req.query.activo !== undefined && req.query.activo !== '') {
      filtro.activo = req.query.activo === 'true';
    }

    if (req.query.q && req.query.q.trim() !== '') {
      const regex = new RegExp(req.query.q.trim(), 'i');
      filtro.$or = [{ nombre: regex }, { apellido: regex }, { correo: regex }, { telefono: regex }];
    }

    const usuarios = await Usuario.find(filtro)
      .populate('funeraria', 'nombreComercial nit')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      ok: true,
      total: usuarios.length,
      data: usuarios
    });
  } catch (error) {
    next(error);
  }
};

// Listar cobradores activos (útil para asignar rutas y pagos)
export const listarCobradores = async (req, res, next) => {
  try {
    const filtro = {
      rol: 'COBRADOR',
      activo: true
    };

    if (req.usuario.rol !== 'ADMIN_GENERAL') {
      filtro.funeraria = req.usuario.funeraria;
    } else if (req.query.funerariaId) {
      filtro.funeraria = req.query.funerariaId;
    }

    const cobradores = await Usuario.find(filtro)
      .select('nombre apellido correo telefono rol funeraria activo')
      .populate('funeraria', 'nombreComercial')
      .sort({ nombre: 1 });

    return res.status(200).json({
      ok: true,
      total: cobradores.length,
      data: cobradores
    });
  } catch (error) {
    next(error);
  }
};

// Obtener usuario por ID
export const obtenerUsuarioPorId = async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.params.id).populate(
      'funeraria',
      'nombreComercial nit'
    );

    if (!usuario) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Usuario no encontrado.'
      });
    }

    if (req.usuario.rol === 'ADMIN_FUNERARIA') {
      if (
        String(usuario.funeraria?._id || usuario.funeraria) !== String(req.usuario.funeraria) ||
        usuario.rol === 'ADMIN_GENERAL'
      ) {
        return res.status(403).json({
          ok: false,
          mensaje: 'No tienes permiso para consultar este usuario.'
        });
      }
    } else if (req.usuario.rol === 'COBRADOR' && String(usuario._id) !== String(req.usuario._id)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar otros usuarios.'
      });
    }

    return res.status(200).json({
      ok: true,
      data: usuario
    });
  } catch (error) {
    next(error);
  }
};

// Editar usuario (actualiza contraseña solo si se envía una nueva)
export const actualizarUsuario = async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.params.id).select('+password');

    if (!usuario) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Usuario no encontrado.'
      });
    }

    if (req.usuario.rol === 'ADMIN_FUNERARIA') {
      if (
        String(usuario.funeraria) !== String(req.usuario.funeraria) ||
        usuario.rol === 'ADMIN_GENERAL' ||
        req.body.rol === 'ADMIN_GENERAL'
      ) {
        return res.status(403).json({
          ok: false,
          mensaje: 'No tienes permiso para modificar este usuario o asignar ese rol.'
        });
      }
    }

    const { nombre, apellido, correo, password, telefono, rol, funeraria, activo } = req.body;

    if (nombre !== undefined) usuario.nombre = nombre.trim();
    if (apellido !== undefined) usuario.apellido = apellido.trim();
    if (correo !== undefined) usuario.correo = correo.trim().toLowerCase();
    if (telefono !== undefined) usuario.telefono = telefono.trim();
    if (activo !== undefined) usuario.activo = Boolean(activo);

    if (rol !== undefined) {
      usuario.rol = rol;
      usuario.funeraria = rol === 'ADMIN_GENERAL' ? null : funeraria || usuario.funeraria;
    } else if (funeraria !== undefined && req.usuario.rol === 'ADMIN_GENERAL') {
      usuario.funeraria = usuario.rol === 'ADMIN_GENERAL' ? null : funeraria;
    }

    // Si viene password vacío o no viene, no se sobrescribe
    if (password && password.trim().length >= 6) {
      usuario.password = password;
    }

    await usuario.save();

    const actualizado = await Usuario.findById(usuario._id).populate(
      'funeraria',
      'nombreComercial nit'
    );

    return res.status(200).json({
      ok: true,
      mensaje: 'Usuario actualizado correctamente.',
      data: actualizado
    });
  } catch (error) {
    next(error);
  }
};

// Eliminar usuario (evita auto-eliminación)
export const eliminarUsuario = async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.usuario._id)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'No puedes eliminar tu propio usuario en sesión.'
      });
    }

    const usuario = await Usuario.findById(req.params.id);
    if (!usuario) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Usuario no encontrado.'
      });
    }

    if (req.usuario.rol === 'ADMIN_FUNERARIA') {
      if (
        String(usuario.funeraria) !== String(req.usuario.funeraria) ||
        usuario.rol === 'ADMIN_GENERAL'
      ) {
        return res.status(403).json({
          ok: false,
          mensaje: 'No tienes permiso para eliminar este usuario.'
        });
      }
    }

    await usuario.deleteOne();

    return res.status(200).json({
      ok: true,
      mensaje: 'Usuario eliminado correctamente.'
    });
  } catch (error) {
    next(error);
  }
};