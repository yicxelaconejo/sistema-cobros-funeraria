import { Router } from 'express';
import { body } from 'express-validator';
import { login, obtenerPerfil } from '../controllers/auth.controller.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { validarCampos } from '../middlewares/validate.middleware.js';

const router = Router();

router.post(
  '/login',
  [
    body('correo')
      .trim()
      .notEmpty()
      .withMessage('El correo es obligatorio')
      .isEmail()
      .withMessage('Debe ingresar un correo electrónico válido'),
    body('password')
      .notEmpty()
      .withMessage('La contraseña es obligatoria')
  ],
  validarCampos,
  login
);

router.get('/perfil', protegerRuta, obtenerPerfil);

export default router;