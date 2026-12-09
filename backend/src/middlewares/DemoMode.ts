import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { DemoModeError } from '../errors/AppError.js';

/**
 * Rechaza la petición con 403 cuando la app corre como demo pública (`DEMO_MODE=true`).
 */
export const blockInDemoMode = (req: Request, res: Response, next: NextFunction) => {
  if (env.DEMO_MODE) {
    return next(new DemoModeError());
  }
  next();
};
