import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { Logger } from '../utils/logger';

const logger = new Logger('RateLimitMiddleware');

// Rate limiting configuration
const createRateLimiter = (windowMs: number, max: number, message: string) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      error: message,
      retryAfter: Math.ceil(windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      logger.warn('Rate limit exceeded', {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        path: req.path,
        method: req.method
      });
      
      res.status(429).json({
        success: false,
        error: message,
        retryAfter: Math.ceil(windowMs / 1000)
      });
    },
    keyGenerator: (req: Request) => {
      // Use user ID if available, otherwise use IP
      const userId = (req as any).user?.id;
      return userId ? `user:${userId}` : `ip:${req.ip}`;
    }
  });
};

// General API rate limiter
export const rateLimiter = createRateLimiter(
  15 * 60 * 1000, // 15 minutes
  100, // 100 requests per window
  'Too many requests from this IP/user, please try again later'
);

// Strict rate limiter for optimization endpoints
export const optimizationRateLimiter = createRateLimiter(
  5 * 60 * 1000, // 5 minutes
  20, // 20 requests per window
  'Too many optimization requests, please try again later'
);

// Very strict rate limiter for validation endpoints
export const validationRateLimiter = createRateLimiter(
  1 * 60 * 1000, // 1 minute
  10, // 10 requests per window
  'Too many validation requests, please try again later'
);

// Admin rate limiter
export const adminRateLimiter = createRateLimiter(
  60 * 1000, // 1 minute
  50, // 50 requests per window
  'Too many admin requests, please try again later'
);
