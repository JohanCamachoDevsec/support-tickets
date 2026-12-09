import type { Request, Response } from 'express';
import * as authService from '../services/AuthService.js';
import * as userService from '../services/UserService.js';
import { createUserSchema } from '../validations/UserValidation.js';

export const createUser = async (req: Request, res: Response) => {
  const validatedData = createUserSchema.parse(req.body);

  const result = await authService.register(validatedData);

  // Sin token: el admin no inicia sesión como el usuario que crea.
  res.status(201).json({
    message: 'Usuario creado correctamente por el administrador',
    user: result.user,
  });
};

export const getUsers = async (req: Request, res: Response) => {
  const users = await userService.getAllUsers();
  res.json(users);
};

export const getAgents = async (req: Request, res: Response) => {
  const agents = await userService.getAgents();
  res.json(agents);
};
