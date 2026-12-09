import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';

export const errorHandler = (err: unknown, req: Request, res: Response, next: NextFunction) => {
  console.error(`[ERROR] [${new Date().toISOString()}] ${req.method} ${req.url}`);
  console.error(err);

  // Si ya se enviaron las cabeceras, dejamos que Express maneje el error
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Error de validación de campos.',
      details: {
        fields: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      timestamp: new Date().toISOString(),
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      details: err.details || null,
      timestamp: err.timestamp,
    });
  }

  // No exponemos detalles sensibles del error original al cliente.
  return res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Ha ocurrido un error inesperado en el servidor.',
    timestamp: new Date().toISOString(),
  });
};
