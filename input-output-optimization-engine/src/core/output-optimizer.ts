import { OptimizationConfig, OptimizationStrategy } from '../types/optimization.types';
import { Logger } from '../utils/logger';
import * as _ from 'lodash';
import * as zlib from 'zlib';
import { promisify } from 'util';

const gzip = promisify(zlib.gzip);
const deflate = promisify(zlib.deflate);

export interface OutputOptimizationResult {
  optimizedData: any;
  appliedStrategies: OptimizationStrategy[];
  warnings: string[];
}

export class OutputOptimizer {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('OutputOptimizer');
  }

  async optimize(data: any, config: OptimizationConfig): Promise<OutputOptimizationResult> {
    const startTime = Date.now();
    let optimizedData = _.cloneDeep(data);
    const appliedStrategies: OptimizationStrategy[] = [];
    const warnings: string[] = [];

    try {
      this.logger.info('Starting output optimization', { strategies: config.strategy });

      // Normalization
      if (config.strategy.includes(OptimizationStrategy.NORMALIZATION)) {
        optimizedData = await this.normalizeOutput(optimizedData);
        appliedStrategies.push(OptimizationStrategy.NORMALIZATION);
      }

      // Compression
      if (config.strategy.includes(OptimizationStrategy.COMPRESSION)) {
        optimizedData = await this.compressOutput(optimizedData, config);
        appliedStrategies.push(OptimizationStrategy.COMPRESSION);
      }

      // Deduplication
      if (config.strategy.includes(OptimizationStrategy.DEDUPLICATION)) {
        optimizedData = await this.deduplicateOutput(optimizedData);
        appliedStrategies.push(OptimizationStrategy.DEDUPLICATION);
      }

      // Transformation
      if (config.strategy.includes(OptimizationStrategy.TRANSFORMATION)) {
        optimizedData = await this.transformOutput(optimizedData, config);
        appliedStrategies.push(OptimizationStrategy.TRANSFORMATION);
      }

      // Caching preparation
      if (config.strategy.includes(OptimizationStrategy.CACHING)) {
        optimizedData = await this.prepareForCaching(optimizedData);
        appliedStrategies.push(OptimizationStrategy.CACHING);
      }

      const processingTime = Date.now() - startTime;
      this.logger.info('Output optimization completed', {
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
      this.logger.error('Output optimization failed', error);
      throw error;
    }
  }

  private async normalizeOutput(data: any): Promise<any> {
    if (typeof data === 'string') {
      return data.trim();
    }

    if (Array.isArray(data)) {
      return data
        .filter(item => item !== null && item !== undefined)
        .map(item => this.normalizeOutput(item));
    }

    if (typeof data === 'object' && data !== null) {
      const normalized: any = {};
      for (const [key, value] of Object.entries(data)) {
        if (value !== null && value !== undefined) {
          const normalizedKey = key.trim();
          normalized[normalizedKey] = await this.normalizeOutput(value);
        }
      }
      return normalized;
    }

    return data;
  }

  private async compressOutput(data: any, config: OptimizationConfig): Promise<any> {
    const dataString = JSON.stringify(data);
    const originalSize = Buffer.byteLength(dataString, 'utf8');
    
    // Choose compression method based on security level
    const compressionMethod = this.getCompressionMethod(config.securityLevel);
    
    try {
      let compressed: Buffer;
      
      switch (compressionMethod) {
        case 'gzip':
          compressed = await gzip(Buffer.from(dataString, 'utf8'));
          break;
        case 'deflate':
          compressed = await deflate(Buffer.from(dataString, 'utf8'));
          break;
        default:
          return data; // No compression
      }

      const compressedSize = compressed.length;
      const compressionRatio = (1 - compressedSize / originalSize) * 100;

      this.logger.info('Output compression applied', {
        method: compressionMethod,
        originalSize,
        compressedSize,
        compressionRatio: compressionRatio.toFixed(2) + '%'
      });

      // Return compressed data as base64 string for transmission
      return {
        compressed: true,
        method: compressionMethod,
        data: compressed.toString('base64'),
        originalSize,
        compressedSize,
        compressionRatio
      };

    } catch (error) {
      this.logger.warn('Compression failed, returning original data', error);
      return data;
    }
  }

  private async deduplicateOutput(data: any): Promise<any> {
    if (Array.isArray(data)) {
      // Remove duplicate objects
      const seen = new Set();
      return data.filter(item => {
        const key = this.generateObjectKey(item);
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
    }

    if (typeof data === 'object' && data !== null) {
      // Remove duplicate values and null/undefined properties
      const deduplicated: any = {};
      const seen = new Set();
      
      for (const [key, value] of Object.entries(data)) {
        if (value !== null && value !== undefined) {
          const valueKey = this.generateObjectKey(value);
          if (!seen.has(valueKey)) {
            deduplicated[key] = value;
            seen.add(valueKey);
          }
        }
      }
      
      return deduplicated;
    }

    return data;
  }

  private async transformOutput(data: any, config: OptimizationConfig): Promise<any> {
    // Apply custom transformations
    if (config.customRules) {
      for (const rule of config.customRules) {
        if (rule.enabled && rule.action === 'transform') {
          data = this.applyTransformation(data, rule);
        }
      }
    }

    // Apply standard output transformations
    data = await this.applyStandardTransformations(data, config);

    return data;
  }

  private async prepareForCaching(data: any): Promise<any> {
    // Add cache metadata
    return {
      ...data,
      _cache: {
        timestamp: Date.now(),
        version: '1.0.0',
        checksum: this.generateChecksum(data)
      }
    };
  }

  private applyTransformation(data: any, rule: any): any {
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

  private async applyStandardTransformations(data: any, config: OptimizationConfig): Promise<any> {
    // Sort object keys for consistent output
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      const sorted: any = {};
      Object.keys(data).sort().forEach(key => {
        sorted[key] = data[key];
      });
      data = sorted;
    }

    // Remove empty arrays and objects
    data = this.removeEmptyValues(data);

    // Format numbers consistently
    data = this.formatNumbers(data);

    return data;
  }

  private removeEmptyValues(data: any): any {
    if (Array.isArray(data)) {
      return data
        .map(item => this.removeEmptyValues(item))
        .filter(item => {
          if (Array.isArray(item)) return item.length > 0;
          if (typeof item === 'object' && item !== null) return Object.keys(item).length > 0;
          return item !== null && item !== undefined && item !== '';
        });
    }

    if (typeof data === 'object' && data !== null) {
      const cleaned: any = {};
      for (const [key, value] of Object.entries(data)) {
        const cleanedValue = this.removeEmptyValues(value);
        if (cleanedValue !== null && cleanedValue !== undefined && cleanedValue !== '') {
          if (Array.isArray(cleanedValue) && cleanedValue.length > 0) {
            cleaned[key] = cleanedValue;
          } else if (typeof cleanedValue === 'object' && Object.keys(cleanedValue).length > 0) {
            cleaned[key] = cleanedValue;
          } else if (typeof cleanedValue !== 'object') {
            cleaned[key] = cleanedValue;
          }
        }
      }
      return cleaned;
    }

    return data;
  }

  private formatNumbers(data: any): any {
    if (typeof data === 'number') {
      // Round to reasonable precision
      return Math.round(data * 1000000) / 1000000;
    }

    if (Array.isArray(data)) {
      return data.map(item => this.formatNumbers(item));
    }

    if (typeof data === 'object' && data !== null) {
      const formatted: any = {};
      for (const [key, value] of Object.entries(data)) {
        formatted[key] = this.formatNumbers(value);
      }
      return formatted;
    }

    return data;
  }

  private generateObjectKey(obj: any): string {
    if (obj === null || obj === undefined) return 'null';
    if (typeof obj === 'string' || typeof obj === 'number' || typeof obj === 'boolean') {
      return `${typeof obj}:${obj}`;
    }
    return JSON.stringify(obj);
  }

  private generateChecksum(data: any): string {
    const crypto = require('crypto');
    return crypto.createHash('md5').update(JSON.stringify(data)).digest('hex');
  }

  private getCompressionMethod(securityLevel: string): string {
    switch (securityLevel) {
      case 'low': return 'gzip';
      case 'medium': return 'gzip';
      case 'high': return 'deflate';
      case 'critical': return 'deflate';
      default: return 'gzip';
    }
  }
}
