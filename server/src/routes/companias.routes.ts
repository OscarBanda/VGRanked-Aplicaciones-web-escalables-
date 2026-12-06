import { Router } from 'express';
import {
  getCompanias,
  getCompaniaById,
  getVideojuegosPorCompania,
  createCompania,
  updateCompania,
  deleteCompania,
} from '../controllers/companias.controller.js';
import { autenticarJWT, requerirAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getCompanias);
router.get('/:id', getCompaniaById);
router.get('/:id/videojuegos', getVideojuegosPorCompania);
router.post('/', autenticarJWT, requerirAdmin, createCompania);
router.put('/:id', autenticarJWT, requerirAdmin, updateCompania);
router.delete('/:id', autenticarJWT, requerirAdmin, deleteCompania);

export default router;
