export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: any;
    retryable?: boolean;
  };
}

export interface ApiSuccess<T = any> {
  ok: true;
  data?: T;
  meta?: Record<string, any>;
}

export type ApiResponse<T = any> = ApiSuccess<T> | ApiError;

export class StandardError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 500,
    public retryable: boolean = false,
    public details?: any
  ) {
    super(message);
    this.name = 'StandardError';
  }

  toApiError(): ApiError {
    return {
      ok: false,
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
        retryable: this.retryable
      }
    };
  }
}

export function createErrorResponse(
  code: string,
  message: string,
  statusCode: number = 500,
  retryable: boolean = false,
  details?: any
): { statusCode: number; response: ApiError } {
  const error = new StandardError(code, message, statusCode, retryable, details);
  return {
    statusCode: error.statusCode,
    response: error.toApiError()
  };
}

export function createSuccessResponse<T>(
  data?: T,
  meta?: Record<string, any>
): ApiSuccess<T> {
  return {
    ok: true,
    data,
    meta
  };
}

// Common error codes
export const ERROR_CODES = {
  BAD_REQUEST: 'bad_request',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
  INTERNAL_ERROR: 'internal_error',
  SERVICE_UNAVAILABLE: 'service_unavailable',
  TIMEOUT: 'timeout',
  VALIDATION_ERROR: 'validation_error',
  RATE_LIMITED: 'rate_limited'
} as const;
