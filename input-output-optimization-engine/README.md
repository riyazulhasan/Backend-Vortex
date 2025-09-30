# Vortex Input/Output Optimization Engine

A professional, secure, and high-performance input/output optimization engine with OpenAPI integration for the Vortex AI platform.

## Features

### 🚀 Core Optimization
- **Input Optimization**: Normalization, validation, deduplication, transformation
- **Output Optimization**: Compression, caching, formatting, transformation
- **Dual Mode**: Support for input-only, output-only, or both optimizations

### 🔒 Security
- **Multi-level Security**: Low, Medium, High, Critical security levels
- **Pattern Detection**: SQL injection, XSS, and malicious pattern detection
- **Custom Rules**: User-defined validation and transformation rules
- **Rate Limiting**: Configurable rate limiting per endpoint
- **Authentication**: JWT-based authentication with role-based access

### 📊 Performance
- **Intelligent Caching**: LRU cache with configurable TTL
- **Compression**: Gzip/Deflate compression with security-level optimization
- **Metrics**: Real-time performance monitoring and analytics
- **Async Processing**: Non-blocking optimization operations

### 📚 API Documentation
- **OpenAPI 3.0**: Complete API documentation with Swagger UI
- **Interactive Testing**: Built-in API testing interface
- **Type Safety**: Full TypeScript support with validation

## Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Docker (optional)

### Installation

1. **Clone and install dependencies:**
```bash
cd Backend-Vortex/input-output-optimization-engine
npm install
```

2. **Set up environment:**
```bash
cp env.example .env
# Edit .env with your configuration
```

3. **Build and start:**
```bash
npm run build
npm start
```

### Docker Deployment

```bash
# Build and run with Docker Compose
docker-compose up -d

# Or build individual container
docker build -t vortex-optimization-engine .
docker run -p 3001:3001 vortex-optimization-engine
```

## API Usage

### Authentication
All endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

### Optimize Data

**POST** `/api/v1/optimize`

```json
{
  "data": {
    "name": "John Doe",
    "email": "john@example.com",
    "age": 30
  },
  "config": {
    "type": "input",
    "strategy": ["normalization", "validation", "deduplication"],
    "securityLevel": "medium",
    "maxProcessingTime": 5000,
    "enableCaching": true,
    "enableCompression": true,
    "enableValidation": true
  },
  "metadata": {
    "requestId": "req-123",
    "timestamp": 1640995200000,
    "source": "web-app"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "optimizedData": {
      "name": "john doe",
      "email": "john@example.com",
      "age": 30
    },
    "originalSize": 67,
    "optimizedSize": 45,
    "compressionRatio": 32.84,
    "processingTime": 12,
    "appliedStrategies": ["normalization", "validation"],
    "warnings": [],
    "errors": [],
    "metadata": {
      "requestId": "req-123",
      "timestamp": 1640995200012,
      "version": "1.0.0",
      "cacheHit": false
    }
  }
}
```

### Validate Data

**POST** `/api/v1/validate`

```json
{
  "data": {
    "query": "SELECT * FROM users"
  },
  "config": {
    "securityLevel": "high"
  }
}
```

### Get Metrics

**GET** `/api/v1/metrics`

```json
{
  "success": true,
  "data": {
    "totalRequests": 1250,
    "averageProcessingTime": 15.5,
    "cacheHitRate": 0.75,
    "compressionRatio": 28.3,
    "errorRate": 0.02,
    "throughput": 45.2
  }
}
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3001 |
| `NODE_ENV` | Environment | development |
| `JWT_SECRET` | JWT secret key | Required |
| `ALLOWED_ORIGINS` | CORS allowed origins | http://localhost:3000 |
| `LOG_LEVEL` | Logging level | info |
| `CACHE_MAX_SIZE` | Max cache entries | 1000 |
| `CACHE_DEFAULT_TTL` | Default cache TTL (seconds) | 3600 |

### Security Levels

- **Low**: 10MB max size, 20 depth levels, basic validation
- **Medium**: 5MB max size, 15 depth levels, enhanced validation
- **High**: 1MB max size, 10 depth levels, strict validation
- **Critical**: 256KB max size, 5 depth levels, maximum validation

### Optimization Strategies

- **normalization**: Standardize data format and case
- **validation**: Security and data validation
- **deduplication**: Remove duplicate entries
- **compression**: Compress data for transmission
- **caching**: Enable result caching
- **transformation**: Apply custom transformations

## Custom Rules

Define custom validation and transformation rules:

```json
{
  "customRules": [
    {
      "id": "email-validation",
      "name": "Email Format Validation",
      "description": "Validate email format",
      "pattern": "^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$",
      "action": "block",
      "priority": 90,
      "enabled": true
    },
    {
      "id": "phone-format",
      "name": "Phone Number Formatting",
      "description": "Format phone numbers",
      "pattern": "\\b\\d{3}[-.]?\\d{3}[-.]?\\d{4}\\b",
      "action": "transform",
      "priority": 50,
      "enabled": true
    }
  ]
}
```

## API Documentation

Interactive API documentation is available at:
- **Swagger UI**: http://localhost:3001/api-docs
- **Health Check**: http://localhost:3001/health

## Monitoring

### Metrics Endpoints
- `GET /api/v1/metrics` - Performance metrics
- `POST /api/v1/cache/clear` - Clear cache

### Logging
- Structured JSON logging
- Log levels: error, warn, info, debug
- Log files: `logs/optimization-engine.log`

## Development

### Scripts
```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run test         # Run tests
npm run lint         # Lint code
npm run format       # Format code
```

### Testing
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test file
npm test -- optimization.test.ts
```

## Architecture

```
src/
├── core/                 # Core optimization logic
│   ├── optimization-engine.ts
│   ├── input-optimizer.ts
│   ├── output-optimizer.ts
│   ├── security-validator.ts
│   └── cache-manager.ts
├── routes/               # API routes
│   └── optimization.routes.ts
├── middleware/           # Express middleware
│   ├── auth.middleware.ts
│   ├── validation.middleware.ts
│   ├── rate-limit.middleware.ts
│   └── error-handler.middleware.ts
├── types/                # TypeScript types
│   └── optimization.types.ts
├── utils/                # Utility functions
│   └── logger.ts
└── tests/                # Test files
    └── optimization.test.ts
```

## Security Considerations

1. **Input Validation**: All inputs are validated against security patterns
2. **Rate Limiting**: Prevents abuse and DoS attacks
3. **Authentication**: JWT-based authentication required
4. **CORS**: Configurable cross-origin resource sharing
5. **Helmet**: Security headers and protection
6. **Logging**: Comprehensive security event logging

## Performance Optimization

1. **Caching**: Intelligent LRU caching with TTL
2. **Compression**: Multiple compression algorithms
3. **Async Processing**: Non-blocking operations
4. **Memory Management**: Efficient memory usage
5. **Connection Pooling**: Optimized database connections

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions:
- Create an issue in the repository
- Contact: support@vortex-ai.com
- Documentation: http://localhost:3001/api-docs
