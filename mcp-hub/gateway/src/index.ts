import express from "express";
import pino from "pino";
import pinoHttp from "pino-http";
import helmet from "helmet";
import toolsRoutes from "./routes/tools.js";
import { authMiddleware } from "./middleware/auth.js";
import { rateLimitMiddleware } from "./middleware/rateLimit.js";
import { createErrorResponse, createSuccessResponse, ERROR_CODES } from "../../shared/error-handler.js";

const log = pino({ level: "info" });
const app = express();

// Security middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.disable('x-powered-by');

// Logging and parsing
app.use(express.json({ limit: "1mb" }));
app.use(pinoHttp({ logger: log as any }));

// Rate limiting
app.use(rateLimitMiddleware);

// Authentication middleware
app.use(authMiddleware);

// Health check
app.get("/healthz", (_, res) => res.json(createSuccessResponse({ status: "healthy" })));
app.get("/readyz", (_, res) => res.json(createSuccessResponse({ status: "ready" })));

// Register routes
app.use("/api/tools", toolsRoutes);

// Error handling middleware
app.use((error: any, req: any, res: any, next: any) => {
  log.error({ error, req: { url: req.url, method: req.method } }, "Unhandled error");
  const { statusCode, response } = createErrorResponse(
    ERROR_CODES.INTERNAL_ERROR,
    error.message || 'Internal server error',
    500
  );
  res.status(statusCode).json(response);
});

// 404 handler
app.use((req, res) => {
  const { statusCode, response } = createErrorResponse(
    ERROR_CODES.NOT_FOUND,
    `Route ${req.method} ${req.path} not found`,
    404
  );
  res.status(statusCode).json(response);
});

const PORT = Number(process.env.PORT || 8081);
app.listen(PORT, () => log.info({ msg: "mcp-gateway up", port: PORT }));
