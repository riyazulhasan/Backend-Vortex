import { OptimizationEngine } from '../core/optimization-engine';
import { OptimizationType, OptimizationStrategy, SecurityLevel } from '../types/optimization.types';

describe('OptimizationEngine', () => {
  let optimizationEngine: OptimizationEngine;

  beforeEach(() => {
    optimizationEngine = new OptimizationEngine();
  });

  describe('Input Optimization', () => {
    it('should optimize input data with normalization', async () => {
      const request = {
        data: {
          name: '  JOHN DOE  ',
          email: 'JOHN@EXAMPLE.COM',
          age: 30,
          tags: ['TAG1', 'tag2', 'TAG1'] // Duplicate tags
        },
        config: {
          type: OptimizationType.INPUT,
          strategy: [OptimizationStrategy.NORMALIZATION, OptimizationStrategy.DEDUPLICATION],
          securityLevel: SecurityLevel.MEDIUM,
          maxProcessingTime: 5000,
          enableCaching: false,
          enableCompression: false,
          enableValidation: true
        },
        metadata: {
          requestId: 'test-request-1',
          timestamp: Date.now(),
          source: 'test'
        }
      };

      const result = await optimizationEngine.optimize(request);

      expect(result.success).toBe(true);
      expect(result.data.optimizedData.name).toBe('john doe');
      expect(result.data.optimizedData.email).toBe('john@example.com');
      expect(result.data.appliedStrategies).toContain('normalization');
      expect(result.data.appliedStrategies).toContain('deduplication');
    });

    it('should validate input data and reject malicious content', async () => {
      const request = {
        data: {
          name: 'John Doe',
          query: "'; DROP TABLE users; --"
        },
        config: {
          type: OptimizationType.INPUT,
          strategy: [OptimizationStrategy.VALIDATION],
          securityLevel: SecurityLevel.HIGH,
          maxProcessingTime: 5000,
          enableCaching: false,
          enableCompression: false,
          enableValidation: true
        },
        metadata: {
          requestId: 'test-request-2',
          timestamp: Date.now(),
          source: 'test'
        }
      };

      await expect(optimizationEngine.optimize(request)).rejects.toThrow();
    });
  });

  describe('Output Optimization', () => {
    it('should compress output data', async () => {
      const request = {
        data: {
          largeData: 'x'.repeat(10000),
          metadata: {
            timestamp: Date.now(),
            version: '1.0.0'
          }
        },
        config: {
          type: OptimizationType.OUTPUT,
          strategy: [OptimizationStrategy.COMPRESSION],
          securityLevel: SecurityLevel.MEDIUM,
          maxProcessingTime: 5000,
          enableCaching: false,
          enableCompression: true,
          enableValidation: false
        },
        metadata: {
          requestId: 'test-request-3',
          timestamp: Date.now(),
          source: 'test'
        }
      };

      const result = await optimizationEngine.optimize(request);

      expect(result.success).toBe(true);
      expect(result.data.compressionRatio).toBeGreaterThan(0);
      expect(result.data.appliedStrategies).toContain('compression');
    });
  });

  describe('Caching', () => {
    it('should cache optimization results', async () => {
      const request = {
        data: { test: 'data' },
        config: {
          type: OptimizationType.INPUT,
          strategy: [OptimizationStrategy.NORMALIZATION],
          securityLevel: SecurityLevel.LOW,
          maxProcessingTime: 5000,
          enableCaching: true,
          enableCompression: false,
          enableValidation: false
        },
        metadata: {
          requestId: 'test-request-4',
          timestamp: Date.now(),
          source: 'test'
        }
      };

      const result1 = await optimizationEngine.optimize(request);
      const result2 = await optimizationEngine.optimize(request);

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result2.data.metadata.cacheHit).toBe(true);
    });
  });

  describe('Performance Metrics', () => {
    it('should track performance metrics', async () => {
      const request = {
        data: { test: 'data' },
        config: {
          type: OptimizationType.INPUT,
          strategy: [OptimizationStrategy.NORMALIZATION],
          securityLevel: SecurityLevel.LOW,
          maxProcessingTime: 5000,
          enableCaching: false,
          enableCompression: false,
          enableValidation: false
        },
        metadata: {
          requestId: 'test-request-5',
          timestamp: Date.now(),
          source: 'test'
        }
      };

      await optimizationEngine.optimize(request);
      const metrics = await optimizationEngine.getMetrics();

      expect(metrics.totalRequests).toBeGreaterThan(0);
      expect(metrics.averageProcessingTime).toBeGreaterThan(0);
    });
  });
});
