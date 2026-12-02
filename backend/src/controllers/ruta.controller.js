import Ruta from '../models/Ruta.js';
import Titular from '../models/Titular.js';
import Usuario from '../models/Usuario.js';
import Pago from '../models/Pago.js';
import { optimizarRutaCobro } from '../services/rutaOptimizer.service.js';
import { actualizarPagosVencidos } from '../services/cartera.service.js';

const populateRuta = (query) =>
  query
    .populate('funeraria', 'nombreComercial nit direccion municipio')
    .populate('cobrador', 'nombre apellido telefono correo')
    .populate(
      'titulares.titular',
      'nombres apellidos numeroDocumento telefono direccion barrio municipio latitud longitud estadoAfiliacion'
    );

// Generar y guardar ruta optimizada
export const crearRutaOptimizada = async (req, res, next) => {
  try {
    const {
      cobrador: cobradorId,
      fecha,
      puntoOrigen,
      titularesIds,
      funeraria: funerariaBody
    } = req.body;

    const cobrador = await Usuario.findById(cobradorId);
    if (!cobrador || !cobrador.activo) {
      return res.status(404).json({
        ok: false,
        mensaje: 'El cobrador seleccionado no existe o está inactivo.'
      });
    }

    if (cobrador.rol !== 'COBRADOR') {
      return res.status(400).json({
        ok: false,
        mensaje: 'El usuario asignado debe tener el rol COBRADOR.'
      });
    }

    const funerariaId =
      req.usuario.rol === 'ADMIN_GENERAL'
        ? funerariaBody || cobrador.funeraria
        : req.usuario.funeraria;

    if (!funerariaId) {
      return res.status(400).json({
        ok: false,
        mensaje: 'No se pudo determinar la funeraria para la ruta.'
      });
    }

    if (
      req.usuario.rol !== 'ADMIN_GENERAL' &&
      String(cobrador.funeraria) !== String(funerariaId)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'El cobrador no pertenece a tu funeraria.'
      });
    }

    await actualizarPagosVencidos(funerariaId);

    // Buscar pagos PENDIENTE o VENCIDO de la funeraria para calcular saldo por titular
    const pagosPendientes = await Pago.find({
      funeraria: funerariaId,
      estado: { $in: ['PENDIENTE', 'VENCIDO'] }
    }).select('titular valor');

    const deudaPorTitular = new Map();
    for (const pago of pagosPendientes) {
      const key = String(pago.titular);
      const actual = deudaPorTitular.get(key) || 0;
      deudaPorTitular.set(key, actual + Number(pago.valor || 0));
    }

    const filtroTitulares = {
      funeraria: funerariaId,
      estadoAfiliacion: 'ACTIVO'
    };

    if (Array.isArray(titularesIds) && titularesIds.length > 0) {
      filtroTitulares._id = { $in: titularesIds };
    } else {
      const idsConDeuda = Array.from(deudaPorTitular.keys());
      if (idsConDeuda.length === 0) {
        return res.status(400).json({
          ok: false,
          mensaje: 'No hay titulares activos con pagos pendientes o vencidos para optimizar una ruta.'
        });
      }
      filtroTitulares._id = { $in: idsConDeuda };
    }

    const candidatos = await Titular.find(filtroTitulares);

    const titularesConCoords = candidatos
      .filter(
        (t) =>
          typeof t.latitud === 'number' &&
          !Number.isNaN(t.latitud) &&
          typeof t.longitud === 'number' &&
          !Number.isNaN(t.longitud)
      )
      .map((t) => ({
        _id: t._id,
        latitud: t.latitud,
        longitud: t.longitud,
        montoPendiente: deudaPorTitular.get(String(t._id)) || 0
      }));

    if (titularesConCoords.length === 0) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Ninguno de los titulares seleccionados cuenta con coordenadas válidas de latitud y longitud.'
      });
    }

    const origen = {
      latitud: Number(puntoOrigen.latitud),
      longitud: Number(puntoOrigen.longitud),
      descripcion: puntoOrigen.descripcion ? puntoOrigen.descripcion.trim() : 'Punto de partida'
    };

    const resultadoOptimizacion = optimizarRutaCobro(origen, titularesConCoords);

    const rutaCreada = await Ruta.create({
      funeraria: funerariaId,
      cobrador: cobrador._id,
      fecha: fecha ? new Date(fecha) : new Date(),
      puntoOrigen: origen,
      titulares: resultadoOptimizacion.titulares,
      distanciaTotal: resultadoOptimizacion.distanciaTotal,
      tiempoEstimado: resultadoOptimizacion.tiempoEstimado,
      estado: 'PLANIFICADA'
    });

    const rutaPoblada = await populateRuta(Ruta.findById(rutaCreada._id));

    return res.status(201).json({
      ok: true,
      mensaje: 'Ruta optimizada y generada correctamente.',
      data: rutaPoblada
    });
  } catch (error) {
    next(error);
  }
};

// Listar rutas (COBRADOR ve las suyas; ADMIN_FUNERARIA las de su funeraria; ADMIN_GENERAL todas o filtradas)
export const listarRutas = async (req, res, next) => {
  try {
    const filtro = {};

    if (req.usuario.rol === 'COBRADOR') {
      filtro.cobrador = req.usuario._id;
    } else if (req.usuario.rol !== 'ADMIN_GENERAL') {
      filtro.funeraria = req.usuario.funeraria;
    } else if (req.query.funerariaId) {
      filtro.funeraria = req.query.funerariaId;
    }

    if (req.query.cobradorId && req.usuario.rol !== 'COBRADOR') {
      filtro.cobrador = req.query.cobradorId;
    }

    if (
      req.query.estado &&
      ['PLANIFICADA', 'EN_CURSO', 'COMPLETADA', 'CANCELADA'].includes(req.query.estado)
    ) {
      filtro.estado = req.query.estado;
    }

    const rutas = await populateRuta(Ruta.find(filtro).sort({ fecha: -1, createdAt: -1 }));

    return res.status(200).json({
      ok: true,
      total: rutas.length,
      data: rutas
    });
  } catch (error) {
    next(error);
  }
};

// Obtener ruta por ID
export const obtenerRutaPorId = async (req, res, next) => {
  try {
    const ruta = await populateRuta(Ruta.findById(req.params.id));

    if (!ruta) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Ruta no encontrada.'
      });
    }

    if (req.usuario.rol === 'COBRADOR' && String(ruta.cobrador?._id || ruta.cobrador) !== String(req.usuario._id)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar esta ruta.'
      });
    }

    if (
      req.usuario.rol === 'ADMIN_FUNERARIA' &&
      String(ruta.funeraria?._id || ruta.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar rutas de otra funeraria.'
      });
    }

    return res.status(200).json({
      ok: true,
      data: ruta
    });
  } catch (error) {
    next(error);
  }
};

// Actualizar estado de ruta o marcar una parada como visitada
export const actualizarRuta = async (req, res, next) => {
  try {
    const ruta = await Ruta.findById(req.params.id);

    if (!ruta) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Ruta no encontrada.'
      });
    }

    if (req.usuario.rol === 'COBRADOR' && String(ruta.cobrador) !== String(req.usuario._id)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para modificar una ruta asignada a otro cobrador.'
      });
    }

    if (
      req.usuario.rol === 'ADMIN_FUNERARIA' &&
      String(ruta.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para modificar rutas de otra funeraria.'
      });
    }

    if (req.body.estado) {
      ruta.estado = req.body.estado;
    }

    if (req.body.fecha) {
      ruta.fecha = new Date(req.body.fecha);
    }

    // Marcar visita puntual: { ordenVisita: 1, visitado: true }
    if (req.body.ordenVisita !== undefined && req.body.visitado !== undefined) {
      const parada = ruta.titulares.find((p) => p.ordenVisita === Number(req.body.ordenVisita));
      if (!parada) {
        return res.status(404).json({
          ok: false,
          mensaje: 'No se encontró la parada indicada en la ruta.'
        });
      }
      parada.visitado = Boolean(req.body.visitado);

      // Si todas las paradas fueron visitadas, marcar ruta como COMPLETADA si estaba en curso/planificada
      const todasVisitadas = ruta.titulares.every((p) => p.visitado);
      if (todasVisitadas && ruta.estado !== 'CANCELADA') {
        ruta.estado = 'COMPLETADA';
      }
    }

    await ruta.save();

    const actualizada = await populateRuta(Ruta.findById(ruta._id));

    return res.status(200).json({
      ok: true,
      mensaje: 'Ruta actualizada correctamente.',
      data: actualizada
    });
  } catch (error) {
    next(error);
  }
};

// Eliminar ruta (administradores)
export const eliminarRuta = async (req, res, next) => {
  try {
    const ruta = await Ruta.findById(req.params.id);

    if (!ruta) {
      return res.status(404).json({
        ok: false,
        mensaje: 'Ruta no encontrada.'
      });
    }

    if (
      req.usuario.rol === 'ADMIN_FUNERARIA' &&
      String(ruta.funeraria) !== String(req.usuario.funeraria)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para eliminar rutas de otra funeraria.'
      });
    }

    await ruta.deleteOne();

    return res.status(200).json({
      ok: true,
      mensaje: 'Ruta eliminada correctamente.'
    });
  } catch (error) {
    next(error);
  }
};