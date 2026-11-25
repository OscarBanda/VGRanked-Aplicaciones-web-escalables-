import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Interceptor HTTP que inyecta automáticamente el token JWT en el encabezado
 * Authorization: Bearer <token> para todas las peticiones salientes al backend.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const token = localStorage.getItem('token') || localStorage.getItem('jwt_token');

    if (token) {
      const clonedRequest = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
      return next(clonedRequest);
    }
  }

  return next(req);
};
