import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from '../services/api.service';

/**
 * authGuard:
 * Protege rutas privadas (ej. /perfil, /mi-lista).
 * Si el usuario esta autenticado, permite el acceso.
 * Si no esta autenticado, redirige a /login guardando la ruta previa en returnUrl.
 */
export const authGuard: CanActivateFn = (route, state) => {
  const api = inject(ApiService);
  const router = inject(Router);

  if (api.estaAutenticado()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url }
  });
};
