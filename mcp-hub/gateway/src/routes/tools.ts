import { Router, Request, Response } from "express";
import axios from "axios";
import { requireJWT, AuthenticatedRequest } from "../middleware/auth.js";
import { rateLimitMiddleware, toolExecutionLimiter } from "../middleware/rateLimit.js";
import { createErrorResponse, createSuccessResponse, ERROR_CODES } from "../../../shared/error-handler.js";

const MCP_HUB_URL = process.env.MCP_HUB_URL || "http://mcp-hub:8090";
const r = Router();

r.get("/list", requireJWT, rateLimitMiddleware, async (req: Request, res: Response) => {
  try {
    const { data } = await axios.get(`${MCP_HUB_URL}/tools`, { timeout: 10_000 });
    res.json(data);
  } catch (e: any) {
    const { statusCode, response } = createErrorResponse(
      ERROR_CODES.SERVICE_UNAVAILABLE,
      e?.message || "Failed to fetch tools",
      502,
      true
    );
    res.status(statusCode).json(response);
  }
});

r.post("/execute", requireJWT, toolExecutionLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { tool, params, preferredServer } = req.body || {};
    if (!tool) {
      const { statusCode, response } = createErrorResponse(
        ERROR_CODES.VALIDATION_ERROR,
        "Tool name is required",
        400
      );
      return res.status(statusCode).json(response);
    }
    
    const { data } = await axios.post(
      `${MCP_HUB_URL}/tools/execute`, 
      { tool, params, preferredServer }, 
      { timeout: 20_000 }
    );
    res.json(data);
  } catch (e: any) {
    const status = e?.response?.status || 502;
    const errorMessage = e?.response?.data?.error?.message || e?.message || "Tool execution failed";
    
    const { statusCode, response } = createErrorResponse(
      status >= 500 ? ERROR_CODES.SERVICE_UNAVAILABLE : ERROR_CODES.INTERNAL_ERROR,
      errorMessage,
      status,
      status >= 500
    );
    res.status(statusCode).json(response);
  }
});

export default r;
