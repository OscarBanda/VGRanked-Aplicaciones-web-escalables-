import { Router } from 'express';
import {
  getConsolas,
  getConsolaById,
  getVideojuegosPorConsola,
  createConsola,
  updateConsola,
  deleteConsola,
} from '../controllers/consolas.controller.js';
import { autenticarJWT, requerirAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getConsolas);
router.get('/:id', getConsolaById);
router.get('/:id/videojuegos', getVideojuegosPorConsola);
router.post('/', autenticarJWT, requerirAdmin, createConsola);
router.put('/:id', autenticarJWT, requerirAdmin, updateConsola);
router.delete('/:id', autenticarJWT, requerirAdmin, deleteConsola);

export default router;
