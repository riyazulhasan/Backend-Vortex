import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import dotenv from 'dotenv';

import optimizationRoutes from './routes/optimization.routes';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';
import { Logger } from './utils/logger';

// Load environment variables
dotenv.config();

const app = express();
const logger = new Logger('App');

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Compression middleware
app.use(compression());

// Logging middleware
app.use(morgan('combined', {
  stream: {
    write: (message: string) => logger.info(message.trim())
  }
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Vortex Input/Output Optimization Engine API',
      version: '1.0.0',
      description: 'Professional input and output optimization engine with OpenAPI integration',
      contact: {
        name: 'Vortex AI Team',
        email: 'support@vortex-ai.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: process.env.API_BASE_URL || 'http://localhost:3001',
        description: 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        OptimizationRequest: {
          type: 'object',
          required: ['data', 'config'],
          properties: {
            data: {
              type: 'object',
              description: 'The data to be optimized'
            },
            config: {
              $ref: '#/components/schemas/OptimizationConfig'
            },
            metadata: {
              $ref: '#/components/schemas/RequestMetadata'
            }
          }
        },
        OptimizationConfig: {
          type: 'object',
          required: ['type', 'strategy', 'securityLevel', 'maxProcessingTime', 'enableCaching', 'enableCompression', 'enableValidation'],
          properties: {
            type: {
              type: 'string',
              enum: ['input', 'output', 'both'],
              description: 'Type of optimization to perform'
            },
            strategy: {
              type: 'array',
              items: {
                type: 'string',
                enum: ['compression', 'caching', 'deduplication', 'normalization', 'validation', 'transformation']
              },
              description: 'Optimization strategies to apply'
            },
            securityLevel: {
              type: 'string',
              enum: ['low', 'medium', 'high', 'critical'],
              description: 'Security level for validation'
            },
            maxProcessingTime: {
              type: 'integer',
              minimum: 1,
              maximum: 30000,
              description: 'Maximum processing time in milliseconds'
            },
            enableCaching: {
              type: 'boolean',
              description: 'Enable caching for optimization results'
            },
            enableCompression: {
              type: 'boolean',
              description: 'Enable compression for optimization'
            },
            enableValidation: {
              type: 'boolean',
              description: 'Enable security validation'
            },
            customRules: {
              type: 'array',
              items: {
                $ref: '#/components/schemas/CustomRule'
              },
              description: 'Custom validation and transformation rules'
            }
          }
        },
        CustomRule: {
          type: 'object',
          required: ['id', 'name', 'description', 'pattern', 'action', 'priority', 'enabled'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique rule identifier'
            },
            name: {
              type: 'string',
              description: 'Rule name'
            },
            description: {
              type: 'string',
              description: 'Rule description'
            },
            pattern: {
              type: 'string',
              description: 'Regex pattern for matching'
            },
            action: {
              type: 'string',
              enum: ['allow', 'block', 'transform'],
              description: 'Action to take when pattern matches'
            },
            priority: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              description: 'Rule priority (higher number = higher priority)'
            },
            enabled: {
              type: 'boolean',
              description: 'Whether the rule is enabled'
            }
          }
        },
        RequestMetadata: {
          type: 'object',
          properties: {
            requestId: {
              type: 'string',
              description: 'Unique request identifier'
            },
            timestamp: {
              type: 'number',
              description: 'Request timestamp'
            },
            source: {
              type: 'string',
              description: 'Request source'
            },
            userId: {
              type: 'string',
              description: 'User identifier'
            },
            sessionId: {
              type: 'string',
              description: 'Session identifier'
            },
            userAgent: {
              type: 'string',
              description: 'User agent string'
            },
            ipAddress: {
              type: 'string',
              description: 'Client IP address'
            }
          }
        },
        OptimizationResponse: {
          type: 'object',
          properties: {
            optimizedData: {
              type: 'object',
              description: 'The optimized data'
            },
            originalSize: {
              type: 'integer',
              description: 'Original data size in bytes'
            },
            optimizedSize: {
              type: 'integer',
              description: 'Optimized data size in bytes'
            },
            compressionRatio: {
              type: 'number',
              description: 'Compression ratio as percentage'
            },
            processingTime: {
              type: 'integer',
              description: 'Processing time in milliseconds'
            },
            appliedStrategies: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'Applied optimization strategies'
            },
            warnings: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'Optimization warnings'
            },
            errors: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'Optimization errors'
            },
            metadata: {
              $ref: '#/components/schemas/ResponseMetadata'
            }
          }
        },
        ResponseMetadata: {
          type: 'object',
          properties: {
            requestId: {
              type: 'string'
            },
            timestamp: {
              type: 'number'
            },
            version: {
              type: 'string'
            },
            cacheHit: {
              type: 'boolean'
            },
            cacheKey: {
              type: 'string'
            }
          }
        },
        ValidationResult: {
          type: 'object',
          properties: {
            isValid: {
              type: 'boolean'
            },
            errors: {
              type: 'array',
              items: {
                $ref: '#/components/schemas/ValidationError'
              }
            },
            warnings: {
              type: 'array',
              items: {
                $ref: '#/components/schemas/ValidationWarning'
              }
            }
          }
        },
        ValidationError: {
          type: 'object',
          properties: {
            field: {
              type: 'string'
            },
            message: {
              type: 'string'
            },
            code: {
              type: 'string'
            },
            severity: {
              type: 'string',
              enum: ['error', 'warning', 'info']
            }
          }
        },
        ValidationWarning: {
          type: 'object',
          properties: {
            field: {
              type: 'string'
            },
            message: {
              type: 'string'
            },
            suggestion: {
              type: 'string'
            }
          }
        },
        PerformanceMetrics: {
          type: 'object',
          properties: {
            totalRequests: {
              type: 'integer'
            },
            averageProcessingTime: {
              type: 'number'
            },
            cacheHitRate: {
              type: 'number'
            },
            compressionRatio: {
              type: 'number'
            },
            errorRate: {
              type: 'number'
            },
            throughput: {
              type: 'number'
            }
          }
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false
            },
            error: {
              type: 'string'
            },
            details: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: {
                    type: 'string'
                  },
                  message: {
                    type: 'string'
                  }
                }
              }
            }
          }
        }
      }
    },
    tags: [
      {
        name: 'Optimization',
        description: 'Input and output optimization operations'
      },
      {
        name: 'Validation',
        description: 'Data validation operations'
      },
      {
        name: 'Metrics',
        description: 'Performance metrics and monitoring'
      },
      {
        name: 'Cache',
        description: 'Cache management operations'
      }
    ]
  },
  apis: ['./src/routes/*.ts']
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Vortex Optimization Engine API'
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    uptime: process.uptime()
  });
});

// API routes
app.use('/api/v1', optimizationRoutes);

// Error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

export default app;
