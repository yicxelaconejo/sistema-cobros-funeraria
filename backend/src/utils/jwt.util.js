import jwt from 'jsonwebtoken';

export const generarToken = (usuario) => {
  const payload = {
    id: usuario._id,
    rol: usuario.rol,
    funeraria: usuario.funeraria || null
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
  });
};