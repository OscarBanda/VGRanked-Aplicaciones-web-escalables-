import jwt, { SignOptions } from 'jsonwebtoken';

const getJwtSecret = (): string => {
  return process.env.JWT_SECRET || 'vgranked_jwt';
};

const JWT_EXPIRES_IN = '1d';

export interface TokenPayload {
  id: string;
  username: string;
  correo: string;
  rol?: string;
}

/**
 * Genera un JSON Web Token firmado con los datos esenciales del usuario.
 */
export const generarToken = (payload: TokenPayload): string => {
  const options: SignOptions = {
    expiresIn: JWT_EXPIRES_IN as any,
  };
  return jwt.sign(payload, getJwtSecret(), options);
};

/**
 * Verifica y decodifica un JSON Web Token.
 * Si es válido retorna el payload, de lo contrario retorna null.
 */
export const verificarToken = (token: string): TokenPayload | null => {
  try {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch (error) {
    return null;
  }
};
