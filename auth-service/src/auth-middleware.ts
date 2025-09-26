import { Request, Response, NextFunction } from 'express';
import { TokenManager } from './token-manager.js';

export class AuthMiddleware {
  private tokenManager: TokenManager;

  constructor() {
    this.tokenManager = new TokenManager();
  }

  requireAuth = (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        return res.status(401).json({
          success: false,
          error: 'Authorization header is required'
        });
      }

      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'Invalid authorization header format'
        });
      }

      const token = authHeader.slice(7);
      const decoded = this.tokenManager.verifyAccessToken(token);
      
      if (!decoded) {
        return res.status(401).json({
          success: false,
          error: 'Invalid or expired token'
        });
      }

      // Attach user info to request
      (req as any).user = decoded;
      next();
    } catch (error: any) {
      return res.status(401).json({
        success: false,
        error: 'Token verification failed'
      });
    }
  };

  requireServiceAuth = (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        return res.status(401).json({
          success: false,
          error: 'Service authorization header is required'
        });
      }

      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'Invalid service authorization header format'
        });
      }

      const token = authHeader.slice(7);
      const decoded = this.tokenManager.verifyServiceToken(token);
      
      if (!decoded) {
        return res.status(401).json({
          success: false,
          error: 'Invalid or expired service token'
        });
      }

      // Attach service info to request
      (req as any).service = decoded;
      next();
    } catch (error: any) {
      return res.status(401).json({
        success: false,
        error: 'Service token verification failed'
      });
    }
  };

  optionalAuth = (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next();
      }

      const token = authHeader.slice(7);
      const decoded = this.tokenManager.verifyAccessToken(token);
      
      if (decoded) {
        (req as any).user = decoded;
      }
      
      next();
    } catch (error) {
      // Continue without authentication if token is invalid
      next();
    }
  };

  requireRole = (role: string) => {
    return (req: Request, res: Response, next: NextFunction) => {
      const user = (req as any).user;
      
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      // For now, we'll implement basic role checking
      // In a full implementation, you'd check against a roles table
      if (user.plan === 'enterprise' || user.plan === 'pro') {
        return next();
      }

      if (role === 'admin' && user.plan !== 'enterprise') {
        return res.status(403).json({
          success: false,
          error: 'Admin role required'
        });
      }

      next();
    };
  };

  requirePlan = (requiredPlan: 'free' | 'pro' | 'enterprise') => {
    return (req: Request, res: Response, next: NextFunction) => {
      const user = (req as any).user;
      
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      const planHierarchy = {
        'free': 0,
        'pro': 1,
        'enterprise': 2
      };

      const userPlanLevel = planHierarchy[user.plan as keyof typeof planHierarchy] || 0;
      const requiredPlanLevel = planHierarchy[requiredPlan];

      if (userPlanLevel < requiredPlanLevel) {
        return res.status(403).json({
          success: false,
          error: `Plan upgrade required. Current plan: ${user.plan}, Required: ${requiredPlan}`
        });
      }

      next();
    };
  };
}
