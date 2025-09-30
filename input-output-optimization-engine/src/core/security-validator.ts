import { OptimizationRequest, ValidationResult, SecurityLevel } from '../types/optimization.types';
import { Logger } from '../utils/logger';
import * as crypto from 'crypto';

export class SecurityValidator {
  private logger: Logger;
  private maliciousPatterns: RegExp[];
  private sqlInjectionPatterns: RegExp[];
  private xssPatterns: RegExp[];

  constructor() {
    this.logger = new Logger('SecurityValidator');
    this.initializeSecurityPatterns();
  }

  async validate(request: OptimizationRequest): Promise<ValidationResult> {
    const errors: any[] = [];
    const warnings: any[] = [];

    try {
      this.logger.info('Starting security validation', {
        securityLevel: request.config.securityLevel,
        dataType: typeof request.data
      });

      // Basic security checks
      await this.validateBasicSecurity(request, errors, warnings);

      // Pattern-based security checks
      await this.validatePatterns(request, errors, warnings);

      // Size and depth validation
      await this.validateSizeAndDepth(request, errors, warnings);

      // Custom rule validation
      await this.validateCustomRules(request, errors, warnings);

      // Rate limiting validation
      await this.validateRateLimit(request, errors, warnings);

      this.logger.info('Security validation completed', {
        errors: errors.length,
        warnings: warnings.length,
        isValid: errors.length === 0
      });

      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };

    } catch (error) {
      this.logger.error('Security validation failed', error);
      errors.push({
        field: 'validation',
        message: 'Security validation process failed',
        code: 'VALIDATION_ERROR',
        severity: 'error'
      });
      return { isValid: false, errors, warnings };
    }
  }

  private async validateBasicSecurity(
    request: OptimizationRequest,
    errors: any[],
    warnings: any[]
  ): Promise<void> {
    // Check for null/undefined data
    if (request.data === null || request.data === undefined) {
      errors.push({
        field: 'data',
        message: 'Input data cannot be null or undefined',
        code: 'NULL_DATA',
        severity: 'error'
      });
      return;
    }

    // Check for circular references
    if (this.hasCircularReference(request.data)) {
      errors.push({
        field: 'data',
        message: 'Input data contains circular references',
        code: 'CIRCULAR_REFERENCE',
        severity: 'error'
      });
    }

    // Check for prototype pollution
    if (this.hasPrototypePollution(request.data)) {
      errors.push({
        field: 'data',
        message: 'Input data may contain prototype pollution',
        code: 'PROTOTYPE_POLLUTION',
        severity: 'error'
      });
    }
  }

  private async validatePatterns(
    request: OptimizationRequest,
    errors: any[],
    warnings: any[]
  ): Promise<void> {
    const dataString = JSON.stringify(request.data);
    const securityLevel = request.config.securityLevel;

    // SQL Injection patterns
    for (const pattern of this.sqlInjectionPatterns) {
      if (pattern.test(dataString)) {
        const severity = this.getSeverityForSecurityLevel(securityLevel, 'sql_injection');
        const error = {
          field: 'data',
          message: 'Potential SQL injection detected',
          code: 'SQL_INJECTION',
          severity
        };
        
        if (severity === 'error') {
          errors.push(error);
        } else {
          warnings.push(error);
        }
      }
    }

    // XSS patterns
    for (const pattern of this.xssPatterns) {
      if (pattern.test(dataString)) {
        const severity = this.getSeverityForSecurityLevel(securityLevel, 'xss');
        const error = {
          field: 'data',
          message: 'Potential XSS attack detected',
          code: 'XSS_ATTACK',
          severity
        };
        
        if (severity === 'error') {
          errors.push(error);
        } else {
          warnings.push(error);
        }
      }
    }

    // Malicious patterns
    for (const pattern of this.maliciousPatterns) {
      if (pattern.test(dataString)) {
        const severity = this.getSeverityForSecurityLevel(securityLevel, 'malicious');
        const error = {
          field: 'data',
          message: 'Malicious pattern detected',
          code: 'MALICIOUS_PATTERN',
          severity
        };
        
        if (severity === 'error') {
          errors.push(error);
        } else {
          warnings.push(error);
        }
      }
    }
  }

  private async validateSizeAndDepth(
    request: OptimizationRequest,
    errors: any[],
    warnings: any[]
  ): Promise<void> {
    const dataString = JSON.stringify(request.data);
    const dataSize = Buffer.byteLength(dataString, 'utf8');
    const depth = this.calculateDepth(request.data);
    const securityLevel = request.config.securityLevel;

    // Size validation
    const maxSize = this.getMaxSizeForSecurityLevel(securityLevel);
    if (dataSize > maxSize) {
      errors.push({
        field: 'data',
        message: `Data size (${dataSize} bytes) exceeds maximum allowed size (${maxSize} bytes)`,
        code: 'SIZE_EXCEEDED',
        severity: 'error'
      });
    }

    // Depth validation
    const maxDepth = this.getMaxDepthForSecurityLevel(securityLevel);
    if (depth > maxDepth) {
      errors.push({
        field: 'data',
        message: `Data depth (${depth}) exceeds maximum allowed depth (${maxDepth})`,
        code: 'DEPTH_EXCEEDED',
        severity: 'error'
      });
    }

    // Processing time validation
    if (request.config.maxProcessingTime > 0) {
      const estimatedProcessingTime = this.estimateProcessingTime(dataSize, depth);
      if (estimatedProcessingTime > request.config.maxProcessingTime) {
        warnings.push({
          field: 'config',
          message: `Estimated processing time (${estimatedProcessingTime}ms) may exceed configured limit (${request.config.maxProcessingTime}ms)`,
          code: 'PROCESSING_TIME_WARNING',
          severity: 'warning'
        });
      }
    }
  }

  private async validateCustomRules(
    request: OptimizationRequest,
    errors: any[],
    warnings: any[]
  ): Promise<void> {
    if (!request.config.customRules) return;

    const dataString = JSON.stringify(request.data);

    for (const rule of request.config.customRules) {
      if (!rule.enabled) continue;

      try {
        const regex = new RegExp(rule.pattern, 'gi');
        const matches = dataString.match(regex);

        if (matches && matches.length > 0) {
          const error = {
            field: 'data',
            message: `Custom rule violation: ${rule.name} - ${rule.description}`,
            code: `CUSTOM_RULE_${rule.id.toUpperCase()}`,
            severity: rule.action === 'block' ? 'error' : 'warning'
          };

          if (rule.action === 'block') {
            errors.push(error);
          } else {
            warnings.push(error);
          }
        }
      } catch (error) {
        this.logger.warn(`Invalid custom rule pattern: ${rule.pattern}`, error);
      }
    }
  }

  private async validateRateLimit(
    request: OptimizationRequest,
    errors: any[],
    warnings: any[]
  ): Promise<void> {
    // This would integrate with your rate limiting system
    // For now, we'll do basic validation
    if (request.metadata?.ipAddress) {
      // Check if IP is in blacklist (implement your blacklist logic)
      if (this.isBlacklistedIP(request.metadata.ipAddress)) {
        errors.push({
          field: 'metadata.ipAddress',
          message: 'IP address is blacklisted',
          code: 'BLACKLISTED_IP',
          severity: 'error'
        });
      }
    }
  }

  private hasCircularReference(obj: any, seen = new Set()): boolean {
    if (obj === null || typeof obj !== 'object') {
      return false;
    }

    if (seen.has(obj)) {
      return true;
    }

    seen.add(obj);

    for (const value of Object.values(obj)) {
      if (this.hasCircularReference(value, seen)) {
        return true;
      }
    }

    seen.delete(obj);
    return false;
  }

  private hasPrototypePollution(obj: any): boolean {
    if (typeof obj !== 'object' || obj === null) {
      return false;
    }

    // Check for dangerous prototype properties
    const dangerousKeys = ['__proto__', 'constructor', 'prototype'];
    
    for (const key in obj) {
      if (dangerousKeys.includes(key)) {
        return true;
      }
      
      if (typeof obj[key] === 'object' && this.hasPrototypePollution(obj[key])) {
        return true;
      }
    }

    return false;
  }

  private calculateDepth(obj: any, currentDepth = 0): number {
    if (obj === null || obj === undefined || typeof obj !== 'object') {
      return currentDepth;
    }

    if (Array.isArray(obj)) {
      return Math.max(...obj.map(item => this.calculateDepth(item, currentDepth + 1)));
    }

    if (typeof obj === 'object') {
      return Math.max(...Object.values(obj).map(value => this.calculateDepth(value, currentDepth + 1)));
    }

    return currentDepth;
  }

  private estimateProcessingTime(dataSize: number, depth: number): number {
    // Simple estimation based on data size and depth
    const baseTime = 10; // 10ms base
    const sizeFactor = dataSize / 1024; // 1ms per KB
    const depthFactor = depth * 2; // 2ms per depth level
    return Math.round(baseTime + sizeFactor + depthFactor);
  }

  private getMaxSizeForSecurityLevel(securityLevel: SecurityLevel): number {
    switch (securityLevel) {
      case 'low': return 10 * 1024 * 1024; // 10MB
      case 'medium': return 5 * 1024 * 1024; // 5MB
      case 'high': return 1024 * 1024; // 1MB
      case 'critical': return 256 * 1024; // 256KB
      default: return 1024 * 1024;
    }
  }

  private getMaxDepthForSecurityLevel(securityLevel: SecurityLevel): number {
    switch (securityLevel) {
      case 'low': return 20;
      case 'medium': return 15;
      case 'high': return 10;
      case 'critical': return 5;
      default: return 10;
    }
  }

  private getSeverityForSecurityLevel(securityLevel: SecurityLevel, patternType: string): 'error' | 'warning' {
    if (securityLevel === 'critical') return 'error';
    if (securityLevel === 'high' && patternType === 'sql_injection') return 'error';
    if (securityLevel === 'medium' && patternType === 'malicious') return 'warning';
    return 'warning';
  }

  private isBlacklistedIP(ip: string): boolean {
    // Implement your IP blacklist logic here
    const blacklistedIPs = [
      '127.0.0.1', // Example blacklisted IP
      // Add more blacklisted IPs as needed
    ];
    return blacklistedIPs.includes(ip);
  }

  private initializeSecurityPatterns(): void {
    // SQL Injection patterns
    this.sqlInjectionPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\b)/gi,
      /(\b(OR|AND)\s+\d+\s*=\s*\d+)/gi,
      /(\b(OR|AND)\s+['"]\s*=\s*['"])/gi,
      /(\bUNION\s+SELECT\b)/gi,
      /(\bDROP\s+TABLE\b)/gi,
      /(\bINSERT\s+INTO\b)/gi,
      /(\bDELETE\s+FROM\b)/gi,
      /(\bUPDATE\s+SET\b)/gi,
      /(\bEXEC\s*\()/gi,
      /(\bSCRIPT\s*\()/gi
    ];

    // XSS patterns
    this.xssPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /<iframe[^>]*>.*?<\/iframe>/gi,
      /<object[^>]*>.*?<\/object>/gi,
      /<embed[^>]*>.*?<\/embed>/gi,
      /<link[^>]*>.*?<\/link>/gi,
      /<meta[^>]*>.*?<\/meta>/gi,
      /javascript:/gi,
      /vbscript:/gi,
      /onload\s*=/gi,
      /onerror\s*=/gi,
      /onclick\s*=/gi,
      /onmouseover\s*=/gi,
      /onfocus\s*=/gi,
      /onblur\s*=/gi,
      /onchange\s*=/gi,
      /onsubmit\s*=/gi,
      /onreset\s*=/gi,
      /onselect\s*=/gi,
      /onunload\s*=/gi
    ];

    // Malicious patterns
    this.maliciousPatterns = [
      /eval\s*\(/gi,
      /Function\s*\(/gi,
      /setTimeout\s*\(/gi,
      /setInterval\s*\(/gi,
      /document\.write\s*\(/gi,
      /innerHTML\s*=/gi,
      /outerHTML\s*=/gi,
      /document\.cookie/gi,
      /localStorage/gi,
      /sessionStorage/gi,
      /XMLHttpRequest/gi,
      /fetch\s*\(/gi,
      /import\s*\(/gi,
      /require\s*\(/gi,
      /process\.env/gi,
      /fs\./gi,
      /child_process/gi,
      /exec\s*\(/gi,
      /spawn\s*\(/gi,
      /fork\s*\(/gi
    ];
  }
}
