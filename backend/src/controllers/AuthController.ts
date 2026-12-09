import type { Request, Response } from 'express';
import * as authService from '../services/AuthService.js';
import { loginSchema, registerSchema } from '../validations/AuthValidation.js';
import { requireUser, type AuthRequest } from '../middlewares/AuthMiddleware.js';
import { UserRole } from '../entities/User.js';

export const register = async (req: Request, res: Response) => {
  const validatedData = registerSchema.parse(req.body);
  // Forzamos que el registro público sea siempre CLIENT por seguridad
  const result = await authService.register({ ...validatedData, role: UserRole.CLIENT });
  res.status(201).json(result);
};

export const login = async (req: Request, res: Response) => {
  const validatedData = loginSchema.parse(req.body);
  const result = await authService.login(validatedData.email, validatedData.password);
  res.json(result);
};

export const getMe = async (req: AuthRequest, res: Response) => {
  const user = await authService.getUserById(requireUser(req).id);
  res.json(user);
};
