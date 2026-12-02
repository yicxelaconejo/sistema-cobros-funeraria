import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  crearPago,
  listarPagos,
  obtenerResumenCartera,
  obtenerPagoPorId,
  actualizarPago,
  eliminarPago
} from '../controllers/pago.controller.js';
import { procesarRecordatoriosPago } from '../services/whatsappRecordatorios.service.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/role.middleware.js';
import { validarCampos } from '../middlewares/validate.middleware.js';

const router = Router();

router.use(protegerRuta);

const estadosValidos = ['PENDIENTE', 'PAGADO', 'VENCIDO'];

router.post(
  '/recordatorios/ejecutar',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [
    body('funerariaId')
      .optional({ checkFalsy: true, nullable: true })
      .isMongoId()
      .withMessage('funerariaId inválido')
  ],
  validarCampos,
  async (req, res, next) => {
    try {
      const funerariaObjetivo =
        req.usuario.rol === 'ADMIN_GENERAL'
          ? req.body.funerariaId || req.query.funerariaId || null
          : req.usuario.funeraria;

      const resultado = await procesarRecordatoriosPago(funerariaObjetivo);

      return res.status(200).json({
        ok: true,
        mensaje: 'Proceso de recordatorios por WhatsApp ejecutado.',
        data: resultado
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/resumen',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    query('funerariaId').optional({ checkFalsy: true }).isMongoId().withMessage('funerariaId inválido'),
    query('titularId').optional({ checkFalsy: true }).isMongoId().withMessage('titularId inválido')
  ],
  validarCampos,
  obtenerResumenCartera
);

router.get(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    query('funerariaId').optional({ checkFalsy: true }).isMongoId().withMessage('funerariaId inválido'),
    query('titularId').optional({ checkFalsy: true }).isMongoId().withMessage('titularId inválido'),
    query('cobradorId').optional({ checkFalsy: true }).isMongoId().withMessage('cobradorId inválido'),
    query('estado')
      .optional({ checkFalsy: true })
      .isIn(estadosValidos)
      .withMessage('Estado de pago inválido')
  ],
  validarCampos,
  listarPagos
);

router.get(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [param('id').isMongoId().withMessage('ID de pago no válido')],
  validarCampos,
  obtenerPagoPorId
);

router.post(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    body('titular')
      .notEmpty()
      .withMessage('El titular es obligatorio')
      .isMongoId()
      .withMessage('ID de titular no válido'),
    body('cobrador')
      .optional({ checkFalsy: true, nullable: true })
      .isMongoId()
      .withMessage('ID de cobrador no válido'),
    body('valor')
      .notEmpty()
      .withMessage('El valor es obligatorio')
      .isFloat({ gt: 0 })
      .withMessage('El valor debe ser mayor a 0'),
    body('fechaVencimiento')
      .notEmpty()
      .withMessage('La fecha de vencimiento es obligatoria')
      .isISO8601()
      .withMessage('La fecha de vencimiento debe tener formato válido'),
    body('fechaPago')
      .optional({ checkFalsy: true, nullable: true })
      .isISO8601()
      .withMessage('La fecha de pago debe tener formato válido'),
    body('estado').optional().isIn(estadosValidos).withMessage('Estado no válido'),
    body('observacion').optional().trim()
  ],
  validarCampos,
  crearPago
);

router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    param('id').isMongoId().withMessage('ID de pago no válido'),
    body('valor')
      .optional()
      .isFloat({ gt: 0 })
      .withMessage('El valor debe ser mayor a 0'),
    body('fechaVencimiento')
      .optional()
      .isISO8601()
      .withMessage('La fecha de vencimiento debe tener formato válido'),
    body('fechaPago')
      .optional({ checkFalsy: true, nullable: true })
      .isISO8601()
      .withMessage('La fecha de pago debe tener formato válido'),
    body('cobrador')
      .optional({ checkFalsy: true, nullable: true })
      .isMongoId()
      .withMessage('ID de cobrador no válido'),
    body('estado').optional().isIn(estadosValidos).withMessage('Estado no válido'),
    body('observacion').optional().trim()
  ],
  validarCampos,
  actualizarPago
);

router.delete(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [param('id').isMongoId().withMessage('ID de pago no válido')],
  validarCampos,
  eliminarPago
);

export default router;