import { IsString, IsNumber, IsOptional, IsArray, IsBoolean, IsObject, ValidateNested, Min, Max, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export enum OptimizationType {
  INPUT = 'input',
  OUTPUT = 'output',
  BOTH = 'both'
}

export enum OptimizationStrategy {
  COMPRESSION = 'compression',
  CACHING = 'caching',
  DEDUPLICATION = 'deduplication',
  NORMALIZATION = 'normalization',
  VALIDATION = 'validation',
  TRANSFORMATION = 'transformation'
}

export enum SecurityLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface OptimizationConfig {
  type: OptimizationType;
  strategy: OptimizationStrategy[];
  securityLevel: SecurityLevel;
  maxProcessingTime: number;
  enableCaching: boolean;
  enableCompression: boolean;
  enableValidation: boolean;
  customRules?: CustomRule[];
}

export interface CustomRule {
  id: string;
  name: string;
  description: string;
  pattern: string;
  action: 'allow' | 'block' | 'transform';
  priority: number;
  enabled: boolean;
}

export interface OptimizationRequest {
  data: any;
  config: OptimizationConfig;
  metadata?: RequestMetadata;
}

export interface RequestMetadata {
  userId?: string;
  sessionId?: string;
  requestId: string;
  timestamp: number;
  source: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface OptimizationResponse {
  optimizedData: any;
  originalSize: number;
  optimizedSize: number;
  compressionRatio: number;
  processingTime: number;
  appliedStrategies: OptimizationStrategy[];
  warnings?: string[];
  errors?: string[];
  metadata: ResponseMetadata;
}

export interface ResponseMetadata {
  requestId: string;
  timestamp: number;
  version: string;
  cacheHit?: boolean;
  cacheKey?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
  severity: 'error' | 'warning' | 'info';
}

export interface ValidationWarning {
  field: string;
  message: string;
  suggestion?: string;
}

export interface CacheEntry {
  key: string;
  data: any;
  timestamp: number;
  ttl: number;
  hits: number;
  lastAccessed: number;
}

export interface PerformanceMetrics {
  totalRequests: number;
  averageProcessingTime: number;
  cacheHitRate: number;
  compressionRatio: number;
  errorRate: number;
  throughput: number;
}

export class OptimizationRequestDto {
  @IsObject()
  data: any;

  @ValidateNested()
  @Type(() => OptimizationConfigDto)
  config: OptimizationConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => RequestMetadataDto)
  metadata?: RequestMetadataDto;
}

export class OptimizationConfigDto {
  @IsEnum(OptimizationType)
  type: OptimizationType;

  @IsArray()
  @IsEnum(OptimizationStrategy, { each: true })
  strategy: OptimizationStrategy[];

  @IsEnum(SecurityLevel)
  securityLevel: SecurityLevel;

  @IsNumber()
  @Min(1)
  @Max(30000)
  maxProcessingTime: number;

  @IsBoolean()
  enableCaching: boolean;

  @IsBoolean()
  enableCompression: boolean;

  @IsBoolean()
  enableValidation: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomRuleDto)
  customRules?: CustomRuleDto[];
}

export class CustomRuleDto {
  @IsString()
  id: string;

  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsString()
  pattern: string;

  @IsString()
  action: 'allow' | 'block' | 'transform';

  @IsNumber()
  @Min(1)
  @Max(100)
  priority: number;

  @IsBoolean()
  enabled: boolean;
}

export class RequestMetadataDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsString()
  requestId: string;

  @IsNumber()
  timestamp: number;

  @IsString()
  source: string;

  @IsOptional()
  @IsString()
  userAgent?: string;

  @IsOptional()
  @IsString()
  ipAddress?: string;
}
