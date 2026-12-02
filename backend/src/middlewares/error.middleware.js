export const manejadorErrores = (err, req, res, next) => {
  console.error('❌ Error en API:', err);

  if (err.code === 11000) {
    const campoDuplicado = Object.keys(err.keyValue || {})[0] || 'campo único';
    return res.status(409).json({
      ok: false,
      mensaje: `Ya existe un registro con ese valor en ${campoDuplicado}.`
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      ok: false,
      mensaje: 'El identificador proporcionado no tiene un formato válido.'
    });
  }

  if (err.name === 'ValidationError') {
    const mensajes = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({
      ok: false,
      mensaje: mensajes.join('. ')
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    ok: false,
    mensaje: err.message || 'Error interno del servidor.'
  });
};