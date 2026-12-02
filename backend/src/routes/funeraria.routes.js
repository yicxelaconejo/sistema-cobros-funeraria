import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  crearFuneraria,
  listarFunerarias,
  obtenerFunerariaPorId,
  actualizarFuneraria,
  eliminarFuneraria
} from '../controllers/funeraria.controller.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/role.middleware.js';
import { validarCampos } from '../middlewares/validate.middleware.js';

const router = Router();

router.use(protegerRuta);

const reglasFuneraria = [
  body('nombreComercial').trim().notEmpty().withMessage('El nombre comercial es obligatorio'),
  body('razonSocial').trim().notEmpty().withMessage('La razón social es obligatoria'),
  body('nit').trim().notEmpty().withMessage('El NIT es obligatorio'),
  body('tipoEmpresa')
    .optional()
    .isIn(['SAS', 'LTDA', 'PERSONA_NATURAL', 'ASOCIACION', 'OTRA'])
    .withMessage('Tipo de empresa inválido'),
  body('fechaConstitucion')
    .notEmpty()
    .withMessage('La fecha de constitución es obligatoria')
    .isISO8601()
    .withMessage('La fecha de constitución debe tener formato válido (YYYY-MM-DD)'),
  body('direccion').trim().notEmpty().withMessage('La dirección es obligatoria'),
  body('municipio').trim().notEmpty().withMessage('El municipio es obligatorio'),
  body('departamento').trim().notEmpty().withMessage('El departamento es obligatorio'),
  body('telefono').trim().notEmpty().withMessage('El teléfono es obligatorio'),
  body('correo').trim().isEmail().withMessage('Debe ingresar un correo electrónico válido'),
  body('paginaWeb').optional({ checkFalsy: true }).trim().isURL().withMessage('La página web debe ser una URL válida'),
  body('estado').optional().isIn(['ACTIVA', 'INACTIVA']).withMessage('Estado inválido')
];

router.get('/', listarFunerarias);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('ID de funeraria no válido')],
  validarCampos,
  obtenerFunerariaPorId
);

router.post(
  '/',
  autorizarRoles('ADMIN_GENERAL'),
  reglasFuneraria,
  validarCampos,
  crearFuneraria
);

router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [param('id').isMongoId().withMessage('ID de funeraria no válido'), ...reglasFuneraria],
  validarCampos,
  actualizarFuneraria
);

router.delete(
  '/:id',
  autorizarRoles('ADMIN_GENERAL'),
  [param('id').isMongoId().withMessage('ID de funeraria no válido')],
  validarCampos,
  eliminarFuneraria
);

export default router;