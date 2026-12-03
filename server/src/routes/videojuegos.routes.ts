import { Router } from 'express';
import {
  getVideojuegos,
  getVideojuegoById,
  calificarVideojuego,
  eliminarCalificacionVideojuego,
  resetearPlaceholders,
  createVideojuego,
  updateVideojuego,
  deleteVideojuego,
} from '../controllers/videojuegos.controller.js';
import { autenticarJWT, autenticacionOpcionalJWT, requerirAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getVideojuegos);
router.post('/reset-placeholders', resetearPlaceholders);
router.get('/:id', getVideojuegoById);
router.post('/:id/calificar', autenticacionOpcionalJWT, calificarVideojuego);
router.delete('/:id/calificar', autenticacionOpcionalJWT, eliminarCalificacionVideojuego);
router.post('/', autenticarJWT, requerirAdmin, createVideojuego);
router.put('/:id', autenticarJWT, requerirAdmin, updateVideojuego);
router.delete('/:id', autenticarJWT, requerirAdmin, deleteVideojuego);

export default router;
