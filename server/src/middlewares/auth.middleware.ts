import { Request, Response, NextFunction } from 'express';
import { verificarToken, TokenPayload } from '../utils/jwt.js';

export interface AuthRequest extends Request {
  usuario?: TokenPayload;
}

/**
 * Middleware que exige la presencia de un token JWT válido en la cabecera Authorization (Bearer <token>).
 * Si el token no está presente, es inválido o ha expirado, rechaza la petición con HTTP 401 Unauthorized.
 */
export const autenticarJWT = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ mensaje: 'Acceso no autorizado: Token JWT no proporcionado' });
    return;
  }

  const token = authHeader.split(' ')[1];
  const payload = verificarToken(token);

  if (!payload) {
    res.status(401).json({ mensaje: 'Acceso no autorizado: Token JWT inválido o expirado' });
    return;
  }

  req.usuario = payload;
  next();
};

/**
 * Middleware opcional: si el cliente envía un token JWT válido, se extrae el usuario en req.usuario;
 * si no lo envía o es anónimo, la petición continúa sin error.
 */
export const autenticacionOpcionalJWT = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    const payload = verificarToken(token);
    if (payload) {
      req.usuario = payload;
    }
  }

  next();
};

/**
 * Middleware que exige que el usuario autenticado tenga el rol de 'administrador'.
 * Debe usarse después de autenticarJWT.
 */
export const requerirAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.usuario) {
    res.status(401).json({ mensaje: 'Acceso no autorizado: debes iniciar sesión' });
    return;
  }

  if (req.usuario.rol !== 'administrador') {
    res.status(403).json({ mensaje: 'Acceso denegado: se requiere rol de administrador' });
    return;
  }

  next();
};
