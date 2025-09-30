import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { OptimizationEngine } from '../core/optimization-engine';
import { OptimizationRequestDto, OptimizationConfigDto, RequestMetadataDto } from '../types/optimization.types';
import { Logger } from '../utils/logger';
import { validateRequest } from '../middleware/validation.middleware';
import { authenticateToken } from '../middleware/auth.middleware';
import { rateLimiter } from '../middleware/rate-limit.middleware';

const router = Router();
const optimizationEngine = new OptimizationEngine();
const logger = new Logger('OptimizationRoutes');

// Validation rules
const optimizationValidation = [
  body('data').notEmpty().withMessage('Data is required'),
  body('config.type').isIn(['input', 'output', 'both']).withMessage('Invalid optimization type'),
  body('config.strategy').isArray().withMessage('Strategy must be an array'),
  body('config.strategy.*').isIn(['compression', 'caching', 'deduplication', 'normalization', 'validation', 'transformation']).withMessage('Invalid strategy'),
  body('config.securityLevel').isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid security level'),
  body('config.maxProcessingTime').isInt({ min: 1, max: 30000 }).withMessage('Max processing time must be between 1 and 30000ms'),
  body('config.enableCaching').isBoolean().withMessage('Enable caching must be a boolean'),
  body('config.enableCompression').isBoolean().withMessage('Enable compression must be a boolean'),
  body('config.enableValidation').isBoolean().withMessage('Enable validation must be a boolean'),
  body('metadata.requestId').optional().isString().withMessage('Request ID must be a string'),
  body('metadata.timestamp').optional().isNumeric().withMessage('Timestamp must be a number'),
  body('metadata.source').optional().isString().withMessage('Source must be a string')
];

/**
 * @swagger
 * /api/v1/optimize:
 *   post:
 *     summary: Optimize input or output data
 *     description: Apply various optimization strategies to input or output data with security validation
 *     tags: [Optimization]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - data
 *               - config
 *             properties:
 *               data:
 *                 type: object
 *                 description: The data to be optimized
 *                 example: {"name": "John Doe", "email": "john@example.com", "age": 30}
 *               config:
 *                 type: object
 *                 required:
 *                   - type
 *                   - strategy
 *                   - securityLevel
 *                   - maxProcessingTime
 *                   - enableCaching
 *                   - enableCompression
 *                   - enableValidation
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [input, output, both]
 *                     description: Type of optimization to perform
 *                   strategy:
 *                     type: array
 *                     items:
 *                       type: string
 *                       enum: [compression, caching, deduplication, normalization, validation, transformation]
 *                     description: Optimization strategies to apply
 *                   securityLevel:
 *                     type: string
 *                     enum: [low, medium, high, critical]
 *                     description: Security level for validation
 *                   maxProcessingTime:
 *                     type: integer
 *                     minimum: 1
 *                     maximum: 30000
 *                     description: Maximum processing time in milliseconds
 *                   enableCaching:
 *                     type: boolean
 *                     description: Enable caching for optimization results
 *                   enableCompression:
 *                     type: boolean
 *                     description: Enable compression for optimization
 *                   enableValidation:
 *                     type: boolean
 *                     description: Enable security validation
 *                   customRules:
 *                     type: array
 *                     items:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                         description:
 *                           type: string
 *                         pattern:
 *                           type: string
 *                         action:
 *                           type: string
 *                           enum: [allow, block, transform]
 *                         priority:
 *                           type: integer
 *                           minimum: 1
 *                           maximum: 100
 *                         enabled:
 *                           type: boolean
 *               metadata:
 *                 type: object
 *                 properties:
 *                   requestId:
 *                     type: string
 *                     description: Unique request identifier
 *                   timestamp:
 *                     type: number
 *                     description: Request timestamp
 *                   source:
 *                     type: string
 *                     description: Request source
 *                   userId:
 *                     type: string
 *                     description: User identifier
 *                   sessionId:
 *                     type: string
 *                     description: Session identifier
 *                   userAgent:
 *                     type: string
 *                     description: User agent string
 *                   ipAddress:
 *                     type: string
 *                     description: Client IP address
 *     responses:
 *       200:
 *         description: Optimization completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     optimizedData:
 *                       type: object
 *                       description: The optimized data
 *                     originalSize:
 *                       type: integer
 *                       description: Original data size in bytes
 *                     optimizedSize:
 *                       type: integer
 *                       description: Optimized data size in bytes
 *                     compressionRatio:
 *                       type: number
 *                       description: Compression ratio as percentage
 *                     processingTime:
 *                       type: integer
 *                       description: Processing time in milliseconds
 *                     appliedStrategies:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: Applied optimization strategies
 *                     warnings:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: Optimization warnings
 *                     errors:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: Optimization errors
 *                     metadata:
 *                       type: object
 *                       properties:
 *                         requestId:
 *                           type: string
 *                         timestamp:
 *                           type: number
 *                         version:
 *                           type: string
 *                         cacheHit:
 *                           type: boolean
 *                         cacheKey:
 *                           type: string
 *       400:
 *         description: Bad request - validation failed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   description: Error message
 *                 details:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       field:
 *                         type: string
 *                       message:
 *                         type: string
 *       401:
 *         description: Unauthorized - invalid or missing token
 *       429:
 *         description: Too many requests - rate limit exceeded
 *       500:
 *         description: Internal server error
 */
router.post('/optimize', 
  authenticateToken,
  rateLimiter,
  optimizationValidation,
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const optimizationRequest: OptimizationRequestDto = req.body;
      
      logger.info('Processing optimization request', {
        requestId: optimizationRequest.metadata?.requestId,
        type: optimizationRequest.config.type,
        strategies: optimizationRequest.config.strategy
      });

      const result = await optimizationEngine.optimize(optimizationRequest);

      res.json({
        success: true,
        data: result
      });

    } catch (error) {
      logger.error('Optimization request failed', error);
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/v1/validate:
 *   post:
 *     summary: Validate input data
 *     description: Validate input data against security rules and custom validation rules
 *     tags: [Validation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - data
 *               - config
 *             properties:
 *               data:
 *                 type: object
 *                 description: The data to be validated
 *               config:
 *                 type: object
 *                 properties:
 *                   securityLevel:
 *                     type: string
 *                     enum: [low, medium, high, critical]
 *                   customRules:
 *                     type: array
 *                     items:
 *                       type: object
 *     responses:
 *       200:
 *         description: Validation completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     isValid:
 *                       type: boolean
 *                     errors:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           field:
 *                             type: string
 *                           message:
 *                             type: string
 *                           code:
 *                             type: string
 *                           severity:
 *                             type: string
 *                             enum: [error, warning, info]
 *                     warnings:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           field:
 *                             type: string
 *                           message:
 *                             type: string
 *                           suggestion:
 *                             type: string
 */
router.post('/validate',
  authenticateToken,
  rateLimiter,
  [
    body('data').notEmpty().withMessage('Data is required'),
    body('config.securityLevel').isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid security level')
  ],
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { data, config } = req.body;
      
      logger.info('Processing validation request', {
        securityLevel: config.securityLevel
      });

      const result = await optimizationEngine.validateInput(data, config);

      res.json({
        success: true,
        data: result
      });

    } catch (error) {
      logger.error('Validation request failed', error);
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/v1/metrics:
 *   get:
 *     summary: Get optimization metrics
 *     description: Retrieve performance metrics for the optimization engine
 *     tags: [Metrics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Metrics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalRequests:
 *                       type: integer
 *                     averageProcessingTime:
 *                       type: number
 *                     cacheHitRate:
 *                       type: number
 *                     compressionRatio:
 *                       type: number
 *                     errorRate:
 *                       type: number
 *                     throughput:
 *                       type: number
 */
router.get('/metrics',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const metrics = await optimizationEngine.getMetrics();

      res.json({
        success: true,
        data: metrics
      });

    } catch (error) {
      logger.error('Failed to retrieve metrics', error);
      next(error);
    }
  }
);

/**
 * @swagger
 * /api/v1/cache/clear:
 *   post:
 *     summary: Clear optimization cache
 *     description: Clear all cached optimization results
 *     tags: [Cache]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cache cleared successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 */
router.post('/cache/clear',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await optimizationEngine.clearCache();

      res.json({
        success: true,
        message: 'Cache cleared successfully'
      });

    } catch (error) {
      logger.error('Failed to clear cache', error);
      next(error);
    }
  }
);

export default router;
