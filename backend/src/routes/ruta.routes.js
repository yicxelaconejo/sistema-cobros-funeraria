import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  crearTitular,
  listarTitulares,
  obtenerTitularPorId,
  actualizarTitular,
  eliminarTitular
} from '../controllers/titular.controller.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/role.middleware.js';
import { validarCampos } from '../middlewares/validate.middleware.js';

const router = Router();

router.use(protegerRuta);

const estadosAfiliacion = ['ACTIVO', 'SUSPENDIDO', 'INACTIVO'];
const tiposDocumento = ['CC', 'TI', 'CE', 'PASAPORTE'];

router.get(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    query('funerariaId')
      .optional({ checkFalsy: true })
      .isMongoId()
      .withMessage('ID de funeraria no válido'),
    query('estadoAfiliacion')
      .optional({ checkFalsy: true })
      .isIn(estadosAfiliacion)
      .withMessage('Estado de afiliación no válido'),
    query('barrio').optional({ checkFalsy: true }).trim(),
    query('municipio').optional({ checkFalsy: true }).trim(),
    query('q').optional({ checkFalsy: true }).trim()
  ],
  validarCampos,
  listarTitulares
);

router.get(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [param('id').isMongoId().withMessage('ID de titular no válido')],
  validarCampos,
  obtenerTitularPorId
);

router.post(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    body('funeraria')
      .optional({ checkFalsy: true })
      .isMongoId()
      .withMessage('ID de funeraria no válido'),
    body('nombres')
      .trim()
      .notEmpty()
      .withMessage('Los nombres son obligatorios'),
    body('apellidos')
      .trim()
      .notEmpty()
      .withMessage('Los apellidos son obligatorios'),
    body('tipoDocumento')
      .optional({ checkFalsy: true })
      .isIn(tiposDocumento)
      .withMessage('Tipo de documento no válido'),
    body('numeroDocumento')
      .trim()
      .notEmpty()
      .withMessage('El número de documento es obligatorio'),
    body('fechaNacimiento')
      .notEmpty()
      .withMessage('La fecha de nacimiento es obligatoria')
      .isISO8601()
      .withMessage('La fecha de nacimiento no es válida'),
    body('telefono')
      .trim()
      .notEmpty()
      .withMessage('El teléfono o WhatsApp es obligatorio'),
    body('correo')
      .optional({ checkFalsy: true })
      .isEmail()
      .withMessage('El correo electrónico no es válido'),
    body('direccion').optional({ checkFalsy: true }).trim(),
    body('barrio')
      .trim()
      .notEmpty()
      .withMessage('El barrio o vereda es obligatorio'),
    body('municipio')
      .trim()
      .notEmpty()
      .withMessage('El municipio es obligatorio'),
    body('departamento')
      .trim()
      .notEmpty()
      .withMessage('El departamento es obligatorio'),
    body('latitud')
      .notEmpty()
      .withMessage('La latitud es obligatoria')
      .isFloat({ min: -90, max: 90 })
      .withMessage('La latitud debe estar entre -90 y 90'),
    body('longitud')
      .notEmpty()
      .withMessage('La longitud es obligatoria')
      .isFloat({ min: -180, max: 180 })
      .withMessage('La longitud debe estar entre -180 y 180'),
    body('estadoAfiliacion')
      .optional({ checkFalsy: true })
      .isIn(estadosAfiliacion)
      .withMessage('Estado de afiliación no válido'),
    body('plan.planServicioId')
      .optional({ nullable: true, checkFalsy: true })
      .isMongoId()
      .withMessage('ID de plan de servicio no válido')
  ],
  validarCampos,
  crearTitular
);

router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    param('id').isMongoId().withMessage('ID de titular no válido'),
    body('funeraria')
      .optional({ checkFalsy: true })
      .isMongoId()
      .withMessage('ID de funeraria no válido'),
    body('estadoAfiliacion')
      .optional({ checkFalsy: true })
      .isIn(estadosAfiliacion)
      .withMessage('Estado de afiliación no válido'),
    body('correo')
      .optional({ checkFalsy: true })
      .isEmail()
      .withMessage('El correo electrónico no es válido'),
    body('latitud')
      .optional({ checkFalsy: true })
      .isFloat({ min: -90, max: 90 })
      .withMessage('La latitud debe estar entre -90 y 90'),
    body('longitud')
      .optional({ checkFalsy: true })
      .isFloat({ min: -180, max: 180 })
      .withMessage('La longitud debe estar entre -180 y 180')
  ],
  validarCampos,
  actualizarTitular
);

router.delete(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [param('id').isMongoId().withMessage('ID de titular no válido')],
  validarCampos,
  eliminarTitular
);

export default router;