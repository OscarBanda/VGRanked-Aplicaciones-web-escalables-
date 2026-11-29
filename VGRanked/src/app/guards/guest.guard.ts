import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from '../services/api.service';

/**
 * guestGuard:
 * Protege rutas exclusivas para usuarios no autenticados (ej. /login, /registro).
 * Si el usuario NO esta autenticado (es invitado), permite el acceso.
 * Si ya inicio sesion, lo redirige al home (/home) para evitar que vuelva a ver formularios de acceso.
 */
export const guestGuard: CanActivateFn = () => {
  const api = inject(ApiService);
  const router = inject(Router);

  if (!api.estaAutenticado()) {
    return true;
  }

  return router.createUrlTree(['/home']);
};
