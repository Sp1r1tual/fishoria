import type { NextFunction, Request, Response } from 'express';

export function setSecurityHeaders(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}
