# Vortex Input/Output Optimization Engine Integration Guide

## Overview

The Vortex Input/Output Optimization Engine is a professional, secure, and high-performance service designed to optimize data processing in your Backend-Vortex and Frontend-Vortex projects. It provides comprehensive input validation, output optimization, and security features with full OpenAPI documentation.

## 🚀 Quick Start

### 1. Start the Optimization Engine

```bash
# Using Docker Compose (Recommended)
cd Backend-Vortex
docker-compose up input-output-optimization-engine -d

# Or start individually
cd Backend-Vortex/input-output-optimization-engine
./start-optimization-engine.sh
```

### 2. Verify Installation

```bash
# Run the test suite
cd Backend-Vortex
./test-optimization-engine.sh
```

### 3. Access the API

- **API Documentation**: http://localhost:3010/api-docs
- **Health Check**: http://localhost:3010/health
- **API Base URL**: http://localhost:3010/api/v1

## 🔧 Integration with Backend-Vortex

### Environment Configuration

Add to your Backend-Vortex `.env` file:

```env
# Optimization Engine Configuration
OPTIMIZATION_ENGINE_URL=http://localhost:3010
OPTIMIZATION_ENGINE_API_KEY=your-api-key
OPTIMIZATION_ENABLED=true
```

### Service Integration

Create a new service file: `Backend-Vortex/shared/optimization-client.ts`

```typescript
import axios from 'axios';
import { OptimizationRequest, OptimizationResponse } from './types/optimization.types';

export class OptimizationClient {
  private baseURL: string;
  private apiKey: string;

  constructor() {
    this.baseURL = process.env.OPTIMIZATION_ENGINE_URL || 'http://localhost:3010';
    this.apiKey = process.env.OPTIMIZATION_ENGINE_API_KEY || '';
  }

  async optimizeInput(data: any, config?: any): Promise<OptimizationResponse> {
    const request: OptimizationRequest = {
      data,
      config: {
        type: 'input',
        strategy: ['normalization', 'validation', 'deduplication'],
        securityLevel: 'medium',
        maxProcessingTime: 5000,
        enableCaching: true,
        enableCompression: false,
        enableValidation: true,
        ...config
      },
      metadata: {
        requestId: this.generateRequestId(),
        timestamp: Date.now(),
        source: 'backend-vortex'
      }
    };

    const response = await axios.post(`${this.baseURL}/api/v1/optimize`, request, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.data;
  }

  async optimizeOutput(data: any, config?: any): Promise<OptimizationResponse> {
    const request: OptimizationRequest = {
      data,
      config: {
        type: 'output',
        strategy: ['compression', 'caching', 'normalization'],
        securityLevel: 'medium',
        maxProcessingTime: 5000,
        enableCaching: true,
        enableCompression: true,
        enableValidation: false,
        ...config
      },
      metadata: {
        requestId: this.generateRequestId(),
        timestamp: Date.now(),
        source: 'backend-vortex'
      }
    };

    const response = await axios.post(`${this.baseURL}/api/v1/optimize`, request, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.data;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
```

### Middleware Integration

Add optimization middleware to your existing services:

```typescript
// In your existing service files
import { OptimizationClient } from '../shared/optimization-client';

const optimizationClient = new OptimizationClient();

// Input optimization middleware
export const optimizeInput = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (process.env.OPTIMIZATION_ENABLED === 'true') {
      const optimized = await optimizationClient.optimizeInput(req.body);
      req.body = optimized.optimizedData;
    }
    next();
  } catch (error) {
    console.error('Input optimization failed:', error);
    next(error);
  }
};

// Output optimization middleware
export const optimizeOutput = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (process.env.OPTIMIZATION_ENABLED === 'true') {
      const originalSend = res.send;
      res.send = function(data) {
        optimizationClient.optimizeOutput(data).then(optimized => {
          originalSend.call(this, optimized.optimizedData);
        }).catch(error => {
          console.error('Output optimization failed:', error);
          originalSend.call(this, data);
        });
      };
    }
    next();
  } catch (error) {
    console.error('Output optimization middleware error:', error);
    next(error);
  }
};
```

## 🎨 Integration with Frontend-Vortex

### API Client Setup

Create `Frontend-Vortex/src/services/optimizationService.ts`:

```typescript
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_OPTIMIZATION_API_URL || 'http://localhost:3010';

export interface OptimizationConfig {
  type: 'input' | 'output' | 'both';
  strategy: string[];
  securityLevel: 'low' | 'medium' | 'high' | 'critical';
  maxProcessingTime: number;
  enableCaching: boolean;
  enableCompression: boolean;
  enableValidation: boolean;
}

export interface OptimizationResponse {
  optimizedData: any;
  originalSize: number;
  optimizedSize: number;
  compressionRatio: number;
  processingTime: number;
  appliedStrategies: string[];
  warnings: string[];
  errors: string[];
  metadata: {
    requestId: string;
    timestamp: number;
    version: string;
    cacheHit?: boolean;
  };
}

class OptimizationService {
  private api = axios.create({
    baseURL: `${API_BASE_URL}/api/v1`,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Add auth token to requests
  setAuthToken(token: string) {
    this.api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  async optimizeData(data: any, config: OptimizationConfig): Promise<OptimizationResponse> {
    try {
      const response = await this.api.post('/optimize', {
        data,
        config,
        metadata: {
          requestId: this.generateRequestId(),
          timestamp: Date.now(),
          source: 'frontend-vortex'
        }
      });
      return response.data.data;
    } catch (error) {
      console.error('Optimization failed:', error);
      throw error;
    }
  }

  async validateData(data: any, securityLevel: string = 'medium'): Promise<any> {
    try {
      const response = await this.api.post('/validate', {
        data,
        config: { securityLevel }
      });
      return response.data.data;
    } catch (error) {
      console.error('Validation failed:', error);
      throw error;
    }
  }

  private generateRequestId(): string {
    return `frontend_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default new OptimizationService();
```

### React Hook for Optimization

Create `Frontend-Vortex/src/hooks/useOptimization.ts`:

```typescript
import { useState, useCallback } from 'react';
import optimizationService, { OptimizationConfig, OptimizationResponse } from '../services/optimizationService';

export const useOptimization = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const optimizeData = useCallback(async (
    data: any,
    config: OptimizationConfig
  ): Promise<OptimizationResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const result = await optimizationService.optimizeData(data, config);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Optimization failed';
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const validateData = useCallback(async (data: any, securityLevel: string = 'medium') => {
    setLoading(true);
    setError(null);

    try {
      const result = await optimizationService.validateData(data, securityLevel);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Validation failed';
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    optimizeData,
    validateData,
    loading,
    error,
    clearError: () => setError(null)
  };
};
```

### React Component Example

Create `Frontend-Vortex/src/components/OptimizationDemo.tsx`:

```typescript
import React, { useState } from 'react';
import { useOptimization } from '../hooks/useOptimization';

const OptimizationDemo: React.FC = () => {
  const { optimizeData, validateData, loading, error } = useOptimization();
  const [inputData, setInputData] = useState('');
  const [result, setResult] = useState<any>(null);

  const handleOptimize = async () => {
    try {
      const data = JSON.parse(inputData);
      const config = {
        type: 'input' as const,
        strategy: ['normalization', 'validation', 'deduplication'],
        securityLevel: 'medium' as const,
        maxProcessingTime: 5000,
        enableCaching: true,
        enableCompression: true,
        enableValidation: true
      };

      const optimized = await optimizeData(data, config);
      if (optimized) {
        setResult(optimized);
      }
    } catch (err) {
      console.error('Invalid JSON input:', err);
    }
  };

  return (
    <div className="optimization-demo">
      <h2>Data Optimization Demo</h2>
      
      <div className="input-section">
        <label htmlFor="input-data">Input Data (JSON):</label>
        <textarea
          id="input-data"
          value={inputData}
          onChange={(e) => setInputData(e.target.value)}
          rows={10}
          cols={50}
          placeholder='{"name": "JOHN DOE", "email": "JOHN@EXAMPLE.COM", "age": 30}'
        />
      </div>

      <button onClick={handleOptimize} disabled={loading}>
        {loading ? 'Optimizing...' : 'Optimize Data'}
      </button>

      {error && (
        <div className="error">
          <strong>Error:</strong> {error}
        </div>
      )}

      {result && (
        <div className="result">
          <h3>Optimization Result</h3>
          <div className="metrics">
            <p><strong>Original Size:</strong> {result.originalSize} bytes</p>
            <p><strong>Optimized Size:</strong> {result.optimizedSize} bytes</p>
            <p><strong>Compression Ratio:</strong> {result.compressionRatio.toFixed(2)}%</p>
            <p><strong>Processing Time:</strong> {result.processingTime}ms</p>
            <p><strong>Applied Strategies:</strong> {result.appliedStrategies.join(', ')}</p>
          </div>
          
          <div className="optimized-data">
            <h4>Optimized Data:</h4>
            <pre>{JSON.stringify(result.optimizedData, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
};

export default OptimizationDemo;
```

## 🔒 Security Configuration

### JWT Token Setup

1. **Generate JWT Secret**:
```bash
# Generate a secure JWT secret
openssl rand -base64 32
```

2. **Update Environment Variables**:
```env
JWT_SECRET=your-generated-secret-here
```

3. **Configure Authentication**:
The optimization engine uses JWT tokens for authentication. Ensure your auth service generates compatible tokens.

### Rate Limiting

Configure rate limits in your environment:

```env
# Rate limiting configuration
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100  # 100 requests per window
```

## 📊 Monitoring and Metrics

### Health Checks

Monitor the optimization engine health:

```bash
# Check health
curl http://localhost:3010/health

# Get metrics
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:3010/api/v1/metrics
```

### Logging

Logs are available in:
- Console output
- `logs/optimization-engine.log`
- Docker logs: `docker-compose logs input-output-optimization-engine`

## 🚀 Production Deployment

### Docker Compose

The optimization engine is already integrated into the main `docker-compose.yml`. To deploy:

```bash
# Start all services including optimization engine
docker-compose up -d

# Start only optimization engine
docker-compose up input-output-optimization-engine -d
```

### Environment Variables

Create a production `.env` file:

```env
# Production Configuration
NODE_ENV=production
JWT_SECRET=your-super-secure-production-secret
ALLOWED_ORIGINS=https://your-frontend-domain.com,https://your-api-domain.com
LOG_LEVEL=info
CACHE_MAX_SIZE=10000
CACHE_DEFAULT_TTL=7200
```

### Nginx Configuration

The optimization engine includes Nginx configuration for production deployment with:
- Rate limiting
- Security headers
- Load balancing
- SSL termination

## 🧪 Testing

### Run Tests

```bash
# Test the optimization engine
cd Backend-Vortex
./test-optimization-engine.sh

# Run unit tests
cd Backend-Vortex/input-output-optimization-engine
npm test
```

### API Testing

Use the interactive API documentation at http://localhost:3010/api-docs to test endpoints.

## 📚 API Reference

### Endpoints

- `POST /api/v1/optimize` - Optimize input or output data
- `POST /api/v1/validate` - Validate data against security rules
- `GET /api/v1/metrics` - Get performance metrics
- `POST /api/v1/cache/clear` - Clear optimization cache

### Configuration Options

- **Optimization Types**: `input`, `output`, `both`
- **Strategies**: `normalization`, `validation`, `deduplication`, `compression`, `caching`, `transformation`
- **Security Levels**: `low`, `medium`, `high`, `critical`

## 🔧 Troubleshooting

### Common Issues

1. **Port Conflicts**: Ensure port 3010 is available
2. **JWT Token Issues**: Verify JWT secret configuration
3. **CORS Errors**: Check ALLOWED_ORIGINS configuration
4. **Memory Issues**: Adjust CACHE_MAX_SIZE if needed

### Debug Mode

Enable debug logging:

```env
LOG_LEVEL=debug
NODE_ENV=development
```

## 📞 Support

For issues and questions:
- Check the logs: `docker-compose logs input-output-optimization-engine`
- Review API documentation: http://localhost:3010/api-docs
- Run the test suite: `./test-optimization-engine.sh`

## 🎯 Next Steps

1. **Integrate with existing services** using the provided middleware
2. **Configure security settings** for your environment
3. **Set up monitoring** and alerting
4. **Customize optimization strategies** based on your needs
5. **Scale horizontally** by running multiple instances behind a load balancer

The optimization engine is now ready to enhance your Vortex AI platform with professional-grade input/output optimization capabilities!
