import express, { Request, Response } from "express";
import cors from "cors";
import pino from "pino";
import pinoHttp from "pino-http";
import { z } from "zod";
import { cfg } from "./config.js";
import { McpRegistry } from "./registry.js";
import { createErrorResponse, createSuccessResponse, ERROR_CODES } from "../shared/error-handler.js";

const log = pino({ level: "info" });
const app = express();

// CORS Configuration
const corsOptions = {
  origin: function (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://192.168.1.60:3000',
      'http://192.168.1.60:3004',
      'http://192.168.1.60:8080',
      'http://192.168.1.60:3009',
      'http://localhost:3004',
      'http://localhost:8080',
      'http://localhost:3009',
      'http://127.0.0.1:3004',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:3009'
    ];
    
    // Normalize origin by removing trailing slash for comparison
    const normalizedOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
    
    if (allowedOrigins.includes(normalizedOrigin)) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin, 'normalized:', normalizedOrigin);
      callback(new Error('Not allowed by CORS'), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers',
    'Cache-Control',
    'Pragma'
  ],
  exposedHeaders: ['Authorization'],
  optionsSuccessStatus: 200,
  preflightContinue: false
};

// Middleware
app.use(cors(corsOptions));

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://192.168.1.60:3000',
    'http://192.168.1.60:3004',
    'http://192.168.1.60:8080',
    'http://192.168.1.60:3009',
    'http://localhost:3004',
    'http://localhost:8080',
    'http://localhost:3009',
    'http://127.0.0.1:3004',
    'http://127.0.0.1:8080',
    'http://127.0.0.1:3009'
  ];
  
  if (origin && allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  } else {
    res.header('Access-Control-Allow-Origin', '*');
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Cache-Control, Pragma');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Max-Age', '86400'); // 24 hours
  res.sendStatus(200);
});

app.use(express.json({ limit: "1mb" }));
app.use(pinoHttp({ logger: log as any }));

const registry = new McpRegistry((o) => log.info(o));
await registry.loadFromEnv();

app.get("/healthz", (_: Request, res: Response) => res.json({ ok: true }));

// Public: list servers and tools (for discovery)
app.get("/tools", (_: Request, res: Response) => {
  try {
    const servers = registry.allServers();
    res.json(createSuccessResponse(servers));
  } catch (error: any) {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.INTERNAL_ERROR,
      error.message || 'Failed to list tools',
      500
    );
    res.status(statusCode).json(response);
  }
});

// Execute a tool
app.post("/tools/execute", async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      tool: z.string().min(1),
      params: z.record(z.any()).default({}),
      preferredServer: z.string().optional()
    });
    const body = schema.parse(req.body);

    // Basic retry on transient issues
    let lastErr: any;
    for (let i = 0; i < 3; i++) {
      try {
        const result = await registry.execute(body.tool, body.params, body.preferredServer);
        return res.json(createSuccessResponse(result));
      } catch (e: any) {
        lastErr = e;
        await new Promise(r => setTimeout(r, 200 * Math.pow(2, i)));
      }
    }
    
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.SERVICE_UNAVAILABLE,
      String(lastErr?.message || lastErr),
      502,
      true
    );
    return res.status(statusCode).json(response);
  } catch (e: any) {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.VALIDATION_ERROR,
      e.message,
      400
    );
    return res.status(statusCode).json(response);
  }
});

// Hot-reload servers (admin)
app.post("/admin/reload", async (req: Request, res: Response) => {
  try {
    const schema = z.array(z.object({
      id: z.string().min(1),
      url: z.string().url(),
      authHeader: z.string().optional(),
      toolsAllow: z.array(z.string()).optional(),
      toolsDeny: z.array(z.string()).optional()
    }));
    const list = schema.parse(req.body);
    await registry.reload(list);
    const servers = registry.allServers();
    res.json(createSuccessResponse({ servers }));
  } catch (error: any) {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.VALIDATION_ERROR,
      error.message || 'Failed to reload servers',
      400
    );
    res.status(statusCode).json(response);
  }
});

app.listen(cfg.port, () => log.info({ msg: "mcp-hub up", port: cfg.port }));
