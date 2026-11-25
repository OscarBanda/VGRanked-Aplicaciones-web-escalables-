import { Router } from 'express';
import {
  registrarUsuario,
  loginUsuario,
  obtenerPerfil,
  actualizarPerfil,
  verificarSesionToken,
} from '../controllers/auth.controller.js';
import { autenticarJWT } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/registro', registrarUsuario);
router.post('/login', loginUsuario);
router.get('/verificar', autenticarJWT, verificarSesionToken);
router.get('/perfil/:id', obtenerPerfil);
router.put('/perfil/:id', autenticarJWT, actualizarPerfil);

export default router;
