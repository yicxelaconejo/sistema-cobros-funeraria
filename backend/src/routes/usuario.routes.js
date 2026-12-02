import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  crearUsuario,
  listarUsuarios,
  listarCobradores,
  obtenerUsuarioPorId,
  actualizarUsuario,
  eliminarUsuario
} from '../controllers/usuario.controller.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/role.middleware.js';
import { validarCampos } from '../middlewares/validate.middleware.js';

const router = Router();

router.use(protegerRuta);

router.get(
  '/cobradores',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [query('funerariaId').optional({ checkFalsy: true }).isMongoId().withMessage('funerariaId inválido')],
  validarCampos,
  listarCobradores
);

router.get(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [query('funerariaId').optional({ checkFalsy: true }).isMongoId().withMessage('funerariaId inválido')],
  validarCampos,
  listarUsuarios
);

router.get(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'),
  [param('id').isMongoId().withMessage('ID de usuario no válido')],
  validarCampos,
  obtenerUsuarioPorId
);

router.post(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [
    body('nombre').trim().notEmpty().withMessage('El nombre es obligatorio'),
    body('apellido').trim().notEmpty().withMessage('El apellido es obligatorio'),
    body('correo').trim().isEmail().withMessage('Debe ingresar un correo válido'),
    body('password')
      .notEmpty()
      .withMessage('La contraseña es obligatoria')
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres'),
    body('telefono').trim().notEmpty().withMessage('El teléfono es obligatorio'),
    body('rol')
      .isIn(['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'])
      .withMessage('Rol no válido'),
    body('funeraria')
      .optional({ nullable: true })
      .custom((value, { req }) => {
        if (req.body.rol !== 'ADMIN_GENERAL' && !value) {
          throw new Error('La funeraria es obligatoria para administradores y cobradores');
        }
        return true;
      })
      .optional({ checkFalsy: true })
      .isMongoId()
      .withMessage('ID de funeraria no válido'),
    body('activo').optional().isBoolean().withMessage('activo debe ser booleano')
  ],
  validarCampos,
  crearUsuario
);

router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [
    param('id').isMongoId().withMessage('ID de usuario no válido'),
    body('nombre').optional().trim().notEmpty().withMessage('El nombre no puede estar vacío'),
    body('apellido').optional().trim().notEmpty().withMessage('El apellido no puede estar vacío'),
    body('correo').optional().trim().isEmail().withMessage('Debe ingresar un correo válido'),
    body('password')
      .optional({ checkFalsy: true })
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres'),
    body('telefono').optional().trim().notEmpty().withMessage('El teléfono no puede estar vacío'),
    body('rol')
      .optional()
      .isIn(['ADMIN_GENERAL', 'ADMIN_FUNERARIA', 'COBRADOR'])
      .withMessage('Rol no válido'),
    body('funeraria')
      .optional({ checkFalsy: true, nullable: true })
      .isMongoId()
      .withMessage('ID de funeraria no válido'),
    body('activo').optional().isBoolean().withMessage('activo debe ser booleano')
  ],
  validarCampos,
  actualizarUsuario
);

router.delete(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  [param('id').isMongoId().withMessage('ID de usuario no válido')],
  validarCampos,
  eliminarUsuario
);

export default router;
