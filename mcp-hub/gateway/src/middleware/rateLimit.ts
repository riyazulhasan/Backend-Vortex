import rateLimit from 'express-rate-limit';
import { createErrorResponse, ERROR_CODES } from "../../../shared/error-handler.js";

export const rateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  message: (req, res) => {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.RATE_LIMITED,
      'Too many requests from this IP, please try again later.',
      429,
      true
    );
    res.status(statusCode).json(response);
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === "/healthz" || req.path === "/readyz";
  }
});

export const toolExecutionLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: parseInt(process.env.TOOL_EXECUTION_RATE_LIMIT || '20', 10),
  message: (req, res) => {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.RATE_LIMITED,
      'Too many tool executions, please try again later.',
      429,
      true
    );
    res.status(statusCode).json(response);
  },
  standardHeaders: true,
  legacyHeaders: false,
});
