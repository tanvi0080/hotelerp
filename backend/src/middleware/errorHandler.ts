import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  if (typeof err === 'object' && err !== null && 'code' in err) {
    const prismaErr = err as { code?: string; message?: string };
    if (prismaErr.code === 'P2002') {
      res.status(409).json({ message: 'A record with this unique value already exists' });
      return;
    }
    if (prismaErr.code === 'P2025') {
      res.status(404).json({ message: 'Requested record was not found' });
      return;
    }
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ message: 'Internal server error' });
}
