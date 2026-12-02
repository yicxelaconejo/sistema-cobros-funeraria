import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  crearAfiliado,
  listarAfiliados,
  obtenerAfiliadoPorId,
  actualizarAfiliado,
  eliminarAfiliado
} from '../controllers/afiliado.controller.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/role.middleware.js';
import { validarCampos } from '../middlewares/validate.middleware.js';

const router = Router();

router.use(protegerRuta);

const parentescosValidos = ['CONYUGE', 'HIJO_A', 'PADRE', 'MADRE', 'HERMANO_A', 'NIETO_A', 'OTRO'];
const documentosValidos = ['CC', 'TI', 'RC', 'CE', 'PASAPORTE'];

router.get(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [
    query('titularId').optional({ checkFalsy: true }).isMongoId().withMessage('titularId inválido'),
    query('funerariaId').optional({ checkFalsy: true }).isMongoId().withMessage('funerariaId inválido')
  ],
  validarCampos,
  listarAfiliados
);

router.get(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [param('id').isMongoId().withMessage('ID de afiliado no válido')],
  validarCampos,
  obtenerAfiliadoPorId
);

router.post(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [
    body('titular')
      .notEmpty()
      .withMessage('El titular es obligatorio')
      .isMongoId()
      .withMessage('ID de titular no válido'),
    body('nombres').trim().notEmpty().withMessage('Los nombres son obligatorios'),
    body('apellidos').trim().notEmpty().withMessage('Los apellidos son obligatorios'),
    body('parentesco')
      .isIn(parentescosValidos)
      .withMessage('Parentesco no válido'),
    body('tipoDocumento')
      .isIn(documentosValidos)
      .withMessage('Tipo de documento no válido'),
    body('numeroDocumento').trim().notEmpty().withMessage('El número de documento es obligatorio'),
    body('fechaNacimiento')
      .notEmpty()
      .withMessage('La fecha de nacimiento es obligatoria')
      .isISO8601()
      .withMessage('La fecha de nacimiento debe tener formato válido')
  ],
  validarCampos,
  crearAfiliado
);

router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [
    param('id').isMongoId().withMessage('ID de afiliado no válido'),
    body('nombres').optional().trim().notEmpty().withMessage('Los nombres no pueden estar vacíos'),
    body('apellidos').optional().trim().notEmpty().withMessage('Los apellidos no pueden estar vacíos'),
    body('parentesco').optional().isIn(parentescosValidos).withMessage('Parentesco no válido'),
    body('tipoDocumento')
      .optional()
      .isIn(documentosValidos)
      .withMessage('Tipo de documento no válido'),
    body('numeroDocumento')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('El número de documento no puede estar vacío'),
    body('fechaNacimiento').optional().isISO8601().withMessage('Fecha de nacimiento no válida')
  ],
  validarCampos,
  actualizarAfiliado
);

router.delete(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [param('id').isMongoId().withMessage('ID de afiliado no válido')],
  validarCampos,
  eliminarAfiliado
);

export default router;