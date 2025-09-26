import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { createErrorResponse, ERROR_CODES } from "../../../shared/error-handler.js";

const JWT_SECRET = process.env.JWT_SECRET || 'your-jwt-secret-key';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email?: string;
    roles?: string[];
  };
}

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Skip auth for health checks
  if (req.path === "/healthz" || req.path === "/readyz") {
    return next();
  }

  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.UNAUTHORIZED,
      "No token provided",
      401
    );
    return res.status(statusCode).json(response);
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = {
      id: decoded.sub || decoded.id,
      email: decoded.email,
      roles: decoded.roles || []
    };
    next();
  } catch (error) {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.UNAUTHORIZED,
      "Invalid or expired token",
      401
    );
    return res.status(statusCode).json(response);
  }
};

export function requireJWT(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  return authMiddleware(req, res, next);
}
