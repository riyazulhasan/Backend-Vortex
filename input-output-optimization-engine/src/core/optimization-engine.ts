import { OptimizationRequest, OptimizationResponse, OptimizationConfig, OptimizationStrategy, ValidationResult, PerformanceMetrics } from '../types/optimization.types';
import { InputOptimizer } from './input-optimizer';
import { OutputOptimizer } from './output-optimizer';
import { SecurityValidator } from './security-validator';
import { CacheManager } from './cache-manager';
import { Logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class OptimizationEngine {
  private inputOptimizer: InputOptimizer;
  private outputOptimizer: OutputOptimizer;
  private securityValidator: SecurityValidator;
  private cacheManager: CacheManager;
  private logger: Logger;
  private metrics: PerformanceMetrics;

  constructor() {
    this.inputOptimizer = new InputOptimizer();
    this.outputOptimizer = new OutputOptimizer();
    this.securityValidator = new SecurityValidator();
    this.cacheManager = new CacheManager();
    this.logger = new Logger('OptimizationEngine');
    this.metrics = this.initializeMetrics();
  }

  async optimize(request: OptimizationRequest): Promise<OptimizationResponse> {
    const startTime = Date.now();
    const requestId = request.metadata?.requestId || uuidv4();
    
    try {
      this.logger.info(`Starting optimization for request ${requestId}`, {
        type: request.config.type,
        strategies: request.config.strategy,
        securityLevel: request.config.securityLevel
      });

      // Security validation
      const securityValidation = await this.securityValidator.validate(request);
      if (!securityValidation.isValid) {
        throw new Error(`Security validation failed: ${securityValidation.errors.map(e => e.message).join(', ')}`);
      }

      // Check cache first
      const cacheKey = this.generateCacheKey(request);
      if (request.config.enableCaching) {
        const cachedResult = await this.cacheManager.get(cacheKey);
        if (cachedResult) {
          this.metrics.cacheHitRate = (this.metrics.cacheHitRate * this.metrics.totalRequests + 1) / (this.metrics.totalRequests + 1);
          this.metrics.totalRequests++;
          return {
            ...cachedResult,
            metadata: {
              ...cachedResult.metadata,
              cacheHit: true,
              cacheKey
            }
          };
        }
      }

      let optimizedData = request.data;
      const appliedStrategies: OptimizationStrategy[] = [];

      // Input optimization
      if (request.config.type === 'input' || request.config.type === 'both') {
        const inputResult = await this.inputOptimizer.optimize(request.data, request.config);
        optimizedData = inputResult.optimizedData;
        appliedStrategies.push(...inputResult.appliedStrategies);
      }

      // Output optimization
      if (request.config.type === 'output' || request.config.type === 'both') {
        const outputResult = await this.outputOptimizer.optimize(optimizedData, request.config);
        optimizedData = outputResult.optimizedData;
        appliedStrategies.push(...outputResult.appliedStrategies);
      }

      const processingTime = Date.now() - startTime;
      const originalSize = this.calculateSize(request.data);
      const optimizedSize = this.calculateSize(optimizedData);
      const compressionRatio = originalSize > 0 ? (1 - optimizedSize / originalSize) * 100 : 0;

      const response: OptimizationResponse = {
        optimizedData,
        originalSize,
        optimizedSize,
        compressionRatio,
        processingTime,
        appliedStrategies,
        metadata: {
          requestId,
          timestamp: Date.now(),
          version: '1.0.0'
        }
      };

      // Cache the result
      if (request.config.enableCaching) {
        await this.cacheManager.set(cacheKey, response, 3600); // 1 hour TTL
      }

      // Update metrics
      this.updateMetrics(processingTime, compressionRatio);

      this.logger.info(`Optimization completed for request ${requestId}`, {
        processingTime,
        compressionRatio,
        appliedStrategies
      });

      return response;

    } catch (error) {
      this.logger.error(`Optimization failed for request ${requestId}`, error);
      this.metrics.errorRate = (this.metrics.errorRate * this.metrics.totalRequests + 1) / (this.metrics.totalRequests + 1);
      this.metrics.totalRequests++;
      throw error;
    }
  }

  async validateInput(data: any, config: OptimizationConfig): Promise<ValidationResult> {
    return await this.securityValidator.validate({ data, config, metadata: { requestId: uuidv4(), timestamp: Date.now(), source: 'validation' } });
  }

  async getMetrics(): Promise<PerformanceMetrics> {
    return { ...this.metrics };
  }

  async clearCache(): Promise<void> {
    await this.cacheManager.clear();
    this.logger.info('Cache cleared successfully');
  }

  private generateCacheKey(request: OptimizationRequest): string {
    const dataHash = this.hashData(request.data);
    const configHash = this.hashData(request.config);
    return `opt:${dataHash}:${configHash}`;
  }

  private hashData(data: any): string {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex').substring(0, 16);
  }

  private calculateSize(data: any): number {
    return Buffer.byteLength(JSON.stringify(data), 'utf8');
  }

  private initializeMetrics(): PerformanceMetrics {
    return {
      totalRequests: 0,
      averageProcessingTime: 0,
      cacheHitRate: 0,
      compressionRatio: 0,
      errorRate: 0,
      throughput: 0
    };
  }

  private updateMetrics(processingTime: number, compressionRatio: number): void {
    this.metrics.totalRequests++;
    this.metrics.averageProcessingTime = 
      (this.metrics.averageProcessingTime * (this.metrics.totalRequests - 1) + processingTime) / this.metrics.totalRequests;
    this.metrics.compressionRatio = 
      (this.metrics.compressionRatio * (this.metrics.totalRequests - 1) + compressionRatio) / this.metrics.totalRequests;
    this.metrics.throughput = this.metrics.totalRequests / (Date.now() / 1000 / 60); // requests per minute
  }
}
