#!/usr/bin/env node

// Simple Auth Server - No TypeScript compilation required
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3009;

// CORS Configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://192.168.1.60:3000',
      'http://192.168.1.60:3004',
      'http://192.168.1.60:8080',
      'http://192.168.1.60:3009',
      'http://localhost:3004',
      'http://localhost:8080',
      'http://localhost:3009',
      'http://127.0.0.1:3004',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:3009',
      // Additional origins for debugging
      'http://192.168.1.60:3001',
      'http://192.168.1.60:3002',
      'http://192.168.1.60:3003',
      'http://192.168.1.60:3005',
      'http://192.168.1.60:3006',
      'http://192.168.1.60:3007',
      'http://192.168.1.60:3008',
      'http://192.168.1.60:3010',
      'http://192.168.1.60:3011',
      'http://192.168.1.60:8081',
      'http://192.168.1.60:8090'
    ];
    
    // Normalize origin by removing trailing slash for comparison
    const normalizedOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
    
    console.log('CORS check - Origin:', origin, 'Normalized:', normalizedOrigin);
    
    if (allowedOrigins.includes(normalizedOrigin)) {
      console.log('CORS allowed for origin:', normalizedOrigin);
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin, 'normalized:', normalizedOrigin);
      console.log('Allowed origins:', allowedOrigins);
      callback(new Error('Not allowed by CORS'), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers',
    'Cache-Control',
    'Pragma',
    'User-Agent',
    'Referer'
  ],
  exposedHeaders: ['Authorization'],
  optionsSuccessStatus: 200,
  preflightContinue: false
};

// Middleware
app.use(cors(corsOptions));
app.use(express.json());

// Handle preflight requests explicitly
app.options('*', cors(corsOptions));

// In-memory user storage (for demo purposes)
const users = new Map();
const refreshTokens = new Map();

// JWT secrets
const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'your-access-secret-key-change-this-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key-change-this-in-production';

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'auth-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Register endpoint
app.post('/register', async (req, res) => {
  try {
    const { email, password, name, organization } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email and password are required' 
      });
    }
    
    if (users.has(email)) {
      return res.status(400).json({ 
        success: false, 
        error: 'User already exists' 
      });
    }
    
    const hashedPassword = await bcrypt.hash(password, 12);
    const userId = uuidv4();
    
    const user = {
      id: userId,
      email,
      name: name || email.split('@')[0],
      organization: organization || 'VORTEX',
      plan: 'free',
      createdAt: new Date().toISOString()
    };
    
    users.set(email, { ...user, password: hashedPassword });
    
    // Generate tokens
    const accessToken = jwt.sign(
      { userId, email, name: user.name },
      JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );
    
    const refreshToken = jwt.sign(
      { userId, email },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );
    
    refreshTokens.set(refreshToken, { userId, email });
    
    res.json({
      success: true,
      data: {
        user,
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: '15m'
        }
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Registration failed' 
    });
  }
});

// Login endpoint
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email and password are required' 
      });
    }
    
    const userData = users.get(email);
    if (!userData) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid credentials' 
      });
    }
    
    const isValidPassword = await bcrypt.compare(password, userData.password);
    if (!isValidPassword) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid credentials' 
      });
    }
    
    const { password: _, ...user } = userData;
    
    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id, email, name: user.name },
      JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );
    
    const refreshToken = jwt.sign(
      { userId: user.id, email },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );
    
    refreshTokens.set(refreshToken, { userId: user.id, email });
    
    res.json({
      success: true,
      data: {
        user,
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: '15m'
        }
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Login failed' 
    });
  }
});

// Verify token endpoint
app.post('/verify', (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ 
        success: false, 
        error: 'Token is required' 
      });
    }
    
    const decoded = jwt.verify(token, JWT_ACCESS_SECRET);
    console.log('Token verification successful with decoded:', decoded);
    res.json({
      success: true,
      data: {
        valid: true,
        user: {
          userId: decoded.userId,
          email: decoded.email,
          name: decoded.name,
          organization: 'VORTEX',
          plan: 'free'
        }
      }
    });
    console.log('Token verification successful with res.json');
  } catch (error) {
    res.json({
      success: true,
      data: {
        valid: false
      }
    });
  }
});

// Refresh token endpoint
app.post('/refresh', (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json({ 
        success: false, 
        error: 'Refresh token is required' 
      });
    }
    
    const tokenData = refreshTokens.get(refreshToken);
    if (!tokenData) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid refresh token' 
      });
    }
    
    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    
    // Generate new tokens
    const newAccessToken = jwt.sign(
      { userId: decoded.userId, email: decoded.email, name: decoded.name },
      JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );
    
    const newRefreshToken = jwt.sign(
      { userId: decoded.userId, email: decoded.email },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );
    
    // Update refresh token
    refreshTokens.delete(refreshToken);
    refreshTokens.set(newRefreshToken, { userId: decoded.userId, email: decoded.email });
    
    res.json({
      success: true,
      data: {
        tokens: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          expiresIn: '15m'
        }
      }
    });
  } catch (error) {
    res.status(401).json({ 
      success: false, 
      error: 'Invalid refresh token' 
    });
  }
});

// Logout endpoint
app.post('/logout', (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (refreshToken) {
      refreshTokens.delete(refreshToken);
    }
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: 'Logout failed' 
    });
  }
});

// Get current user endpoint
app.get('/me', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        success: false, 
        error: 'No token provided' 
      });
    }
    
    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, JWT_ACCESS_SECRET);
    
    const userData = users.get(decoded.email);
    if (!userData) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    const { password: _, ...user } = userData;
    
    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    res.status(401).json({ 
      success: false, 
      error: 'Invalid token' 
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Error:', error);
  res.status(500).json({ 
    success: false, 
    error: 'Internal server error' 
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Auth Service running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔐 Login endpoint: http://localhost:${PORT}/login`);
  console.log(`📝 Register endpoint: http://localhost:${PORT}/register`);
  console.log(`✅ CORS enabled for all configured origins`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down auth service...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down auth service...');
  process.exit(0);
});
