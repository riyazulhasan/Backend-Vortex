import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseManager } from './database.js';

export interface TokenPayload {
  userId: string;
  email: string;
  organization: string;
  plan: string;
  iat?: number;
  exp?: number;
}

export class TokenManager {
  private db: DatabaseManager;
  private accessTokenSecret: string;
  private refreshTokenSecret: string;
  private accessTokenExpiry: string;
  private refreshTokenExpiry: string;

  constructor() {
    this.db = new DatabaseManager();
    this.accessTokenSecret = process.env.JWT_ACCESS_SECRET || 'your-access-secret-key';
    this.refreshTokenSecret = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
    this.accessTokenExpiry = process.env.JWT_ACCESS_EXPIRY || '15m';
    this.refreshTokenExpiry = process.env.JWT_REFRESH_EXPIRY || '7d';
  }

  generateAccessToken(user: any): string {
    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      organization: user.organization,
      plan: user.plan
    };

    return jwt.sign(payload, this.accessTokenSecret, {
      expiresIn: this.accessTokenExpiry,
      issuer: 'vortex-auth-service',
      audience: 'vortex-api'
    });
  }

  generateRefreshToken(user: any): string {
    const payload = {
      userId: user.id,
      tokenId: uuidv4(),
      type: 'refresh'
    };

    return jwt.sign(payload, this.refreshTokenSecret, {
      expiresIn: this.refreshTokenExpiry,
      issuer: 'vortex-auth-service',
      audience: 'vortex-api'
    });
  }

  verifyAccessToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.accessTokenSecret, {
        issuer: 'vortex-auth-service',
        audience: 'vortex-api'
      }) as TokenPayload;
      
      return decoded;
    } catch (error) {
      return null;
    }
  }

  verifyRefreshToken(token: string): any {
    try {
      const decoded = jwt.verify(token, this.refreshTokenSecret, {
        issuer: 'vortex-auth-service',
        audience: 'vortex-api'
      });
      
      return decoded;
    } catch (error) {
      return null;
    }
  }

  async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const decoded = this.verifyRefreshToken(refreshToken);
    if (!decoded) {
      throw new Error('Invalid refresh token');
    }

    const expiresAt = new Date(decoded.exp * 1000);
    
    const query = `
      INSERT INTO refresh_tokens (user_id, token, expires_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (token) DO UPDATE SET
        expires_at = EXCLUDED.expires_at,
        created_at = CURRENT_TIMESTAMP
    `;
    
    await this.db.query(query, [userId, refreshToken, expiresAt]);
  }

  async validateRefreshToken(userId: string, refreshToken: string): Promise<boolean> {
    const query = `
      SELECT id FROM refresh_tokens 
      WHERE user_id = $1 AND token = $2 AND expires_at > CURRENT_TIMESTAMP
    `;
    
    const result = await this.db.query(query, [userId, refreshToken]);
    return result.rows.length > 0;
  }

  async revokeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const query = 'DELETE FROM refresh_tokens WHERE user_id = $1 AND token = $2';
    await this.db.query(query, [userId, refreshToken]);
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    const query = 'DELETE FROM refresh_tokens WHERE user_id = $1';
    await this.db.query(query, [userId]);
  }

  async cleanupExpiredTokens(): Promise<void> {
    const query = 'DELETE FROM refresh_tokens WHERE expires_at < CURRENT_TIMESTAMP';
    await this.db.query(query);
  }

  // Generate JWT for service-to-service communication
  generateServiceToken(serviceName: string, permissions: string[] = []): string {
    const payload = {
      service: serviceName,
      permissions,
      type: 'service'
    };

    return jwt.sign(payload, this.accessTokenSecret, {
      expiresIn: '1h',
      issuer: 'vortex-auth-service',
      audience: 'vortex-services'
    });
  }

  // Verify service token
  verifyServiceToken(token: string): any {
    try {
      const decoded = jwt.verify(token, this.accessTokenSecret, {
        issuer: 'vortex-auth-service',
        audience: 'vortex-services'
      });
      
      return decoded;
    } catch (error) {
      return null;
    }
  }
}
