import { Router } from 'express';
import {
  registrarUsuario,
  loginUsuario,
  obtenerPerfil,
  actualizarPerfil,
} from '../controllers/auth.controller.js';

const router = Router();

router.post('/registro', registrarUsuario);
router.post('/login', loginUsuario);
router.get('/perfil/:id', obtenerPerfil);
router.put('/perfil/:id', actualizarPerfil);

export default router;
