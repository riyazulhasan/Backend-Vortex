import { OptimizationConfig, OptimizationStrategy, ValidationResult } from '../types/optimization.types';
import { Logger } from '../utils/logger';
import * as _ from 'lodash';

export interface InputOptimizationResult {
  optimizedData: any;
  appliedStrategies: OptimizationStrategy[];
  warnings: string[];
}

export class InputOptimizer {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('InputOptimizer');
  }

  async optimize(data: any, config: OptimizationConfig): Promise<InputOptimizationResult> {
    const startTime = Date.now();
    let optimizedData = _.cloneDeep(data);
    const appliedStrategies: OptimizationStrategy[] = [];
    const warnings: string[] = [];

    try {
      this.logger.info('Starting input optimization', { strategies: config.strategy });

      // Normalization
      if (config.strategy.includes(OptimizationStrategy.NORMALIZATION)) {
        optimizedData = await this.normalizeInput(optimizedData);
        appliedStrategies.push(OptimizationStrategy.NORMALIZATION);
      }

      // Validation
      if (config.strategy.includes(OptimizationStrategy.VALIDATION)) {
        const validationResult = await this.validateInput(optimizedData, config);
        if (!validationResult.isValid) {
          throw new Error(`Input validation failed: ${validationResult.errors.map(e => e.message).join(', ')}`);
        }
        appliedStrategies.push(OptimizationStrategy.VALIDATION);
      }

      // Deduplication
      if (config.strategy.includes(OptimizationStrategy.DEDUPLICATION)) {
        optimizedData = await this.deduplicateInput(optimizedData);
        appliedStrategies.push(OptimizationStrategy.DEDUPLICATION);
      }

      // Transformation
      if (config.strategy.includes(OptimizationStrategy.TRANSFORMATION)) {
        optimizedData = await this.transformInput(optimizedData, config);
        appliedStrategies.push(OptimizationStrategy.TRANSFORMATION);
      }

      // Compression
      if (config.strategy.includes(OptimizationStrategy.COMPRESSION)) {
        optimizedData = await this.compressInput(optimizedData);
        appliedStrategies.push(OptimizationStrategy.COMPRESSION);
      }

      const processingTime = Date.now() - startTime;
      this.logger.info('Input optimization completed', {
        processingTime,
        appliedStrategies,
        originalSize: JSON.stringify(data).length,
        optimizedSize: JSON.stringify(optimizedData).length
      });

      return {
        optimizedData,
        appliedStrategies,
        warnings
      };

    } catch (error) {
      this.logger.error('Input optimization failed', error);
      throw error;
    }
  }

  private async normalizeInput(data: any): Promise<any> {
    if (typeof data === 'string') {
      return data.trim().toLowerCase();
    }

    if (Array.isArray(data)) {
      return data.map(item => this.normalizeInput(item));
    }

    if (typeof data === 'object' && data !== null) {
      const normalized: any = {};
      for (const [key, value] of Object.entries(data)) {
        const normalizedKey = key.trim().toLowerCase().replace(/[^a-zA-Z0-9_]/g, '_');
        normalized[normalizedKey] = await this.normalizeInput(value);
      }
      return normalized;
    }

    return data;
  }

  private async validateInput(data: any, config: OptimizationConfig): Promise<ValidationResult> {
    const errors: any[] = [];
    const warnings: any[] = [];

    // Basic type validation
    if (data === null || data === undefined) {
      errors.push({
        field: 'data',
        message: 'Input data cannot be null or undefined',
        code: 'NULL_DATA',
        severity: 'error'
      });
    }

    // Size validation
    const dataSize = JSON.stringify(data).length;
    const maxSize = this.getMaxSizeForSecurityLevel(config.securityLevel);
    
    if (dataSize > maxSize) {
      errors.push({
        field: 'data',
        message: `Input data size (${dataSize}) exceeds maximum allowed size (${maxSize})`,
        code: 'SIZE_EXCEEDED',
        severity: 'error'
      });
    }

    // Depth validation
    const depth = this.calculateDepth(data);
    const maxDepth = this.getMaxDepthForSecurityLevel(config.securityLevel);
    
    if (depth > maxDepth) {
      errors.push({
        field: 'data',
        message: `Input data depth (${depth}) exceeds maximum allowed depth (${maxDepth})`,
        code: 'DEPTH_EXCEEDED',
        severity: 'error'
      });
    }

    // Pattern validation
    if (config.customRules) {
      for (const rule of config.customRules) {
        if (rule.enabled && rule.action === 'block') {
          const matches = this.findPatternMatches(data, rule.pattern);
          if (matches.length > 0) {
            errors.push({
              field: 'data',
              message: `Input data contains blocked pattern: ${rule.name}`,
              code: 'PATTERN_BLOCKED',
              severity: 'error'
            });
          }
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private async deduplicateInput(data: any): Promise<any> {
    if (Array.isArray(data)) {
      // Remove duplicate objects by converting to JSON strings
      const seen = new Set();
      return data.filter(item => {
        const key = JSON.stringify(item);
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
    }

    if (typeof data === 'object' && data !== null) {
      // Remove duplicate values in object
      const deduplicated: any = {};
      const seen = new Set();
      
      for (const [key, value] of Object.entries(data)) {
        const valueKey = JSON.stringify(value);
        if (!seen.has(valueKey)) {
          deduplicated[key] = value;
          seen.add(valueKey);
        }
      }
      
      return deduplicated;
    }

    return data;
  }

  private async transformInput(data: any, config: OptimizationConfig): Promise<any> {
    if (config.customRules) {
      for (const rule of config.customRules) {
        if (rule.enabled && rule.action === 'transform') {
          data = this.applyTransformation(data, rule);
        }
      }
    }

    return data;
  }

  private async compressInput(data: any): Promise<any> {
    // Remove unnecessary whitespace and null values
    if (typeof data === 'string') {
      return data.replace(/\s+/g, ' ').trim();
    }

    if (Array.isArray(data)) {
      return data
        .filter(item => item !== null && item !== undefined)
        .map(item => this.compressInput(item));
    }

    if (typeof data === 'object' && data !== null) {
      const compressed: any = {};
      for (const [key, value] of Object.entries(data)) {
        if (value !== null && value !== undefined) {
          compressed[key] = await this.compressInput(value);
        }
      }
      return compressed;
    }

    return data;
  }

  private applyTransformation(data: any, rule: any): any {
    // Simple regex-based transformation
    if (typeof data === 'string') {
      const regex = new RegExp(rule.pattern, 'g');
      return data.replace(regex, rule.replacement || '');
    }

    if (Array.isArray(data)) {
      return data.map(item => this.applyTransformation(item, rule));
    }

    if (typeof data === 'object' && data !== null) {
      const transformed: any = {};
      for (const [key, value] of Object.entries(data)) {
        transformed[key] = this.applyTransformation(value, rule);
      }
      return transformed;
    }

    return data;
  }

  private findPatternMatches(data: any, pattern: string): string[] {
    const matches: string[] = [];
    const regex = new RegExp(pattern, 'g');
    const dataString = JSON.stringify(data);
    
    let match;
    while ((match = regex.exec(dataString)) !== null) {
      matches.push(match[0]);
    }
    
    return matches;
  }

  private calculateDepth(data: any, currentDepth = 0): number {
    if (data === null || data === undefined || typeof data !== 'object') {
      return currentDepth;
    }

    if (Array.isArray(data)) {
      return Math.max(...data.map(item => this.calculateDepth(item, currentDepth + 1)));
    }

    if (typeof data === 'object') {
      return Math.max(...Object.values(data).map(value => this.calculateDepth(value, currentDepth + 1)));
    }

    return currentDepth;
  }

  private getMaxSizeForSecurityLevel(securityLevel: string): number {
    switch (securityLevel) {
      case 'low': return 1024 * 1024; // 1MB
      case 'medium': return 512 * 1024; // 512KB
      case 'high': return 256 * 1024; // 256KB
      case 'critical': return 64 * 1024; // 64KB
      default: return 256 * 1024;
    }
  }

  private getMaxDepthForSecurityLevel(securityLevel: string): number {
    switch (securityLevel) {
      case 'low': return 10;
      case 'medium': return 8;
      case 'high': return 6;
      case 'critical': return 4;
      default: return 6;
    }
  }
}
