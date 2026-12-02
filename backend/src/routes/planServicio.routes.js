import { Router } from 'express';
import {
  crearPlanServicio,
  listarPlanesServicio,
  actualizarPlanServicio,
  eliminarPlanServicio
} from '../controllers/planServicio.controller.js';
import { protegerRuta } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/role.middleware.js';

const router = Router();

router.use(protegerRuta);

router.get('/', listarPlanesServicio);
router.post(
  '/',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  crearPlanServicio
);
router.put(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  actualizarPlanServicio
);
router.delete(
  '/:id',
  autorizarRoles('ADMIN_GENERAL', 'ADMIN_FUNERARIA'),
  eliminarPlanServicio
);

export default router;