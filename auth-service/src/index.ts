import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { DatabaseManager } from './database.js';
import { UserManager } from './user-manager.js';
import { TokenManager } from './token-manager.js';
import { AuthMiddleware } from './auth-middleware.js';
import { systemMonitor } from './system-monitor.js';

const app = express();
const PORT = process.env.PORT || 3009;

// CORS Configuration
const corsOptions = {
  origin: function (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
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

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  const origin = req.headers.origin;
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
    'http://127.0.0.1:3009'
  ];
  
  if (origin && allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  } else {
    res.header('Access-Control-Allow-Origin', '*');
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Cache-Control, Pragma');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Max-Age', '86400'); // 24 hours
  res.sendStatus(200);
});

app.use(express.json());

// Request tracking middleware for metrics
app.use((req, res, next) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const responseTime = Date.now() - startTime;
    systemMonitor.recordRequest(responseTime);
  });
  
  next();
});

// Initialize services
const db = new DatabaseManager();
const userManager = new UserManager(db);
const tokenManager = new TokenManager();
const authMiddleware = new AuthMiddleware();

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'auth-service', timestamp: new Date().toISOString() });
});

// User Registration
app.post('/register', async (req, res) => {
  try {
    const { email, password, name, organization } = req.body;
    
    // Validate input
    if (!email || !password || !name) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email, password, and name are required' 
      });
    }

    // Check if user already exists
    const existingUser = await userManager.getUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ 
        success: false, 
        error: 'User already exists with this email' 
      });
    }

    // Create user
    const user = await userManager.createUser({
      email,
      password,
      name,
      organization: organization || 'default',
      plan: 'free'
    });

    // Generate tokens
    const accessToken = tokenManager.generateAccessToken(user);
    const refreshToken = tokenManager.generateRefreshToken(user);

    // Store refresh token
    await tokenManager.storeRefreshToken(user.id, refreshToken);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          organization: user.organization,
          plan: user.plan,
          createdAt: user.createdAt
        },
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m'
        }
      }
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Registration failed' 
    });
  }
});

// User Login
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validate input
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email and password are required' 
      });
    }

    // Get user by email
    const user = await userManager.getUserByEmail(email);
    //console.log('User:', user);
    console.log('User:', user);
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid credentials' 
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid credentials' 
      });
    }

    // Update last login
    await userManager.updateLastLogin(user.id);

    // Generate tokens
    const accessToken = tokenManager.generateAccessToken(user);
    const refreshToken = tokenManager.generateRefreshToken(user);

    // Store refresh token
    await tokenManager.storeRefreshToken(user.id, refreshToken);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          organization: user.organization,
          plan: user.plan,
          lastLogin: user.lastLogin
        },
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m'
        }
      }
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Login failed' 
    });
  }
});

// Token Refresh
app.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json({ 
        success: false, 
        error: 'Refresh token is required' 
      });
    }

    // Verify refresh token
    const decoded = tokenManager.verifyRefreshToken(refreshToken);
    if (!decoded) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid refresh token' 
      });
    }

    // Get user
    const user = await userManager.getUser(decoded.userId);
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        error: 'User not found' 
      });
    }

    // Check if refresh token exists in database
    const isValidRefreshToken = await tokenManager.validateRefreshToken(user.id, refreshToken);
    if (!isValidRefreshToken) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid refresh token' 
      });
    }

    // Generate new tokens
    const newAccessToken = tokenManager.generateAccessToken(user);
    const newRefreshToken = tokenManager.generateRefreshToken(user);

    // Update refresh token in database
    await tokenManager.storeRefreshToken(user.id, newRefreshToken);

    res.json({
      success: true,
      data: {
        tokens: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m'
        }
      }
    });
  } catch (error: any) {
    console.error('Token refresh error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Token refresh failed' 
    });
  }
});

// Logout
app.post('/logout', authMiddleware.requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.userId;
    const { refreshToken } = req.body;

    // Revoke refresh token
    if (refreshToken) {
      await tokenManager.revokeRefreshToken(userId, refreshToken);
    }

    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error: any) {
    console.error('Logout error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Logout failed' 
    });
  }
});

// Get Current User
app.get('/me', authMiddleware.requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.userId;
    const user = await userManager.getUser(userId);
    
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          organization: user.organization,
          plan: user.plan,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt
        }
      }
    });
  } catch (error: any) {
    console.error('Get user error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Failed to get user' 
    });
  }
});

// Update User Profile
app.put('/profile', authMiddleware.requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.userId;
    const { name, organization } = req.body;

    const user = await userManager.updateUser(userId, {
      name,
      organization
    });

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          organization: user.organization,
          plan: user.plan,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt
        }
      }
    });
  } catch (error: any) {
    console.error('Update profile error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Failed to update profile' 
    });
  }
});

// Change Password
app.put('/password', authMiddleware.requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.userId;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ 
        success: false, 
        error: 'Current password and new password are required' 
      });
    }

    const success = await userManager.changePassword(userId, currentPassword, newPassword);
    
    if (!success) {
      return res.status(400).json({ 
        success: false, 
        error: 'Current password is incorrect' 
      });
    }

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error: any) {
    console.error('Change password error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Failed to change password' 
    });
  }
});

// Verify Token (for other services)
app.post('/verify', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ 
        success: false, 
        error: 'Token is required' 
      });
    }

    const decoded = tokenManager.verifyAccessToken(token);
    
    if (!decoded) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid token' 
      });
    }
    console.log('Token verification successful with decoded:', decoded);
    res.json({
      success: true,
      data: {
        valid: true,
        user: decoded
      }
    });
    console.log('Token verification successful with res.json');
  } catch (error: any) {
    console.error('Token verification error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message || 'Token verification failed' 
    });
  }
});

// Overview API endpoint
app.get('/monitor/overview', authMiddleware.requireAuth, async (req, res) => {
  try {
    const systemMetrics = await systemMonitor.getSystemMetrics();
    
    // Get basic service health
    const healthStatus = {
      overall: 'healthy',
      database: 'connected',
      auth: 'healthy',
      timestamp: new Date().toISOString()
    };

    const overview = {
      timestamp: new Date().toISOString(),
      health: healthStatus,
      system: systemMetrics,
      summary: {
        overallHealth: systemMetrics.overallHealth,
        activeProcesses: systemMetrics.activeProcesses,
        memoryUsage: systemMetrics.memoryUsage.percentage,
        cpuUsage: systemMetrics.cpu.usage,
        systemUptime: systemMetrics.uptime.system,
        serviceUptime: systemMetrics.uptime.service
      }
    };

    res.json(overview);
  } catch (error) {
    console.error('Failed to get system overview:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get system overview' 
    });
  }
});

// Error handling middleware
app.use((error: any, req: any, res: any, next: any) => {
  console.error('Error:', error);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Auth Service running on port ${PORT}`);
});

export default app;
