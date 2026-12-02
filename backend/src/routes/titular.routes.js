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

const reglasCobrador = body('cobrador')
  .optional({ checkFalsy: true, nullable: true })
  .isMongoId()
  .withMessage('ID de cobrador no válido');

const reglasCrearTitular = [
  body('funeraria')
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('ID de funeraria no válido'),
  reglasCobrador,
  body('nombres').trim().notEmpty().withMessage('Los nombres son obligatorios'),
  body('apellidos').trim().notEmpty().withMessage('Los apellidos son obligatorios'),
  body('tipoDocumento')
    .optional()
    .isIn(['CC', 'CE', 'TI', 'PASAPORTE'])
    .withMessage('Tipo de documento no válido'),
  body('numeroDocumento').trim().notEmpty().withMessage('El número de documento es obligatorio'),
  body('fechaNacimiento')
    .notEmpty()
    .withMessage('La fecha de nacimiento es obligatoria')
    .isISO8601()
    .withMessage('La fecha de nacimiento debe tener formato válido'),
  body('telefono').trim().notEmpty().withMessage('El teléfono es obligatorio'),
  body('correo')
    .optional({ checkFalsy: true })
    .trim()
    .isEmail()
    .withMessage('El correo electrónico no es válido'),
  body('direccion').trim().notEmpty().withMessage('La dirección es obligatoria'),
  body('barrio').trim().notEmpty().withMessage('El barrio es obligatorio'),
  body('municipio').trim().notEmpty().withMessage('El municipio es obligatorio'),
  body('departamento').trim().notEmpty().withMessage('El departamento es obligatorio'),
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
    .optional()
    .isIn(['ACTIVO', 'SUSPENDIDO', 'INACTIVO'])
    .withMessage('Estado de afiliación no válido')
];

router.get(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    query('funerariaId')
      .optional({ checkFalsy: true })
      .isMongoId()
      .withMessage('funerariaId inválido'),
    query('cobradorId')
      .optional({ checkFalsy: true })
      .isMongoId()
      .withMessage('cobradorId inválido')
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
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  reglasCrearTitular,
  validarCampos,
  crearTitular
);

router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [
    param('id').isMongoId().withMessage('ID de titular no válido'),
    reglasCobrador,
    body('nombres').optional().trim().notEmpty().withMessage('Los nombres no pueden estar vacíos'),
    body('apellidos').optional().trim().notEmpty().withMessage('Los apellidos no pueden estar vacíos'),
    body('tipoDocumento')
      .optional()
      .isIn(['CC', 'CE', 'TI', 'PASAPORTE'])
      .withMessage('Tipo de documento no válido'),
    body('numeroDocumento')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('El número de documento no puede estar vacío'),
    body('fechaNacimiento').optional().isISO8601().withMessage('Fecha de nacimiento no válida'),
    body('telefono').optional().trim().notEmpty().withMessage('El teléfono no puede estar vacío'),
    body('correo')
      .optional({ checkFalsy: true })
      .trim()
      .isEmail()
      .withMessage('Correo electrónico no válido'),
    body('direccion').optional().trim().notEmpty().withMessage('La dirección no puede estar vacía'),
    body('barrio').optional().trim().notEmpty().withMessage('El barrio no puede estar vacío'),
    body('municipio').optional().trim().notEmpty().withMessage('El municipio no puede estar vacío'),
    body('departamento')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('El departamento no puede estar vacío'),
    body('latitud')
      .optional()
      .isFloat({ min: -90, max: 90 })
      .withMessage('La latitud debe estar entre -90 y 90'),
    body('longitud')
      .optional()
      .isFloat({ min: -180, max: 180 })
      .withMessage('La longitud debe estar entre -180 y 180'),
    body('estadoAfiliacion')
      .optional()
      .isIn(['ACTIVO', 'SUSPENDIDO', 'INACTIVO'])
      .withMessage('Estado de afiliación no válido')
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