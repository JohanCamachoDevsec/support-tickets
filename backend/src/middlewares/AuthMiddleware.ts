import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ForbiddenError } from '../errors/AppError.js';
import { User, type UserRole } from '../entities/User.js';
import { AppDataSource } from '../config/database.js';
import { env } from '../config/env.js';

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  /** Usuario cargado desde la BD: su rol es la única fuente de verdad para autorizar. */
  user?: User;
}

/**
 * Middleware para autenticar el token JWT.
 * El token solo identifica al usuario; el usuario (y su rol actual) se carga desde la BD,
 * así un cambio de rol o un usuario eliminado se aplican sin esperar a que expire el token.
 */
export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Token no proporcionado o inválido');
  }
  const token = authHeader.split(' ')[1];

  let payload: AuthTokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
  } catch {
    throw new UnauthorizedError('Token inválido');
  }

  const user = await AppDataSource.getRepository(User).findOneBy({ id: payload.userId });
  if (!user) {
    throw new UnauthorizedError('Usuario no encontrado');
  }

  req.user = user;
  next();
};

/**
 * Devuelve el usuario autenticado o lanza 401 si la ruta no pasó por `authenticate`.
 */
export const requireUser = (req: AuthRequest): User => {
  if (!req.user) throw new UnauthorizedError('No autenticado');
  return req.user;
};

/**
 * Middleware para autorizar según el rol del usuario.
 * @param roles Roles permitidos para acceder al recurso
 */
export const authorize = (roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const user = requireUser(req);

    if (!roles.includes(user.role)) {
      throw new ForbiddenError('No tienes permisos para realizar esta acción');
    }

    next();
  };
};
