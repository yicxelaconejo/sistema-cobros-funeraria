import Usuario from '../models/Usuario.js';
import { generarToken } from '../utils/jwt.util.js';

export const login = async (req, res, next) => {
  try {
    const correo = req.body.correo.toLowerCase().trim();
    const { password } = req.body;

    const usuario = await Usuario.findOne({ correo })
      .select('+password')
      .populate('funeraria', 'nombreComercial nit estado');

    if (!usuario) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Credenciales inválidas.'
      });
    }

    if (!usuario.activo) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Tu cuenta se encuentra inactiva. Contacta al administrador.'
      });
    }

    const passwordValido = await usuario.compararPassword(password);
    if (!passwordValido) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Credenciales inválidas.'
      });
    }

    const token = generarToken(usuario);

    return res.status(200).json({
      ok: true,
      mensaje: 'Inicio de sesión exitoso.',
      token,
      usuario: {
        id: usuario._id,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        correo: usuario.correo,
        telefono: usuario.telefono,
        rol: usuario.rol,
        funeraria: usuario.funeraria || null,
        activo: usuario.activo
      }
    });
  } catch (error) {
    next(error);
  }
};

export const obtenerPerfil = async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.usuario._id).populate(
      'funeraria',
      'nombreComercial nit direccion municipio departamento estado'
    );

    return res.status(200).json({
      ok: true,
      usuario
    });
  } catch (error) {
    next(error);
  }
};