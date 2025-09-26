import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseManager } from './database.js';

export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  organization: string;
  plan: 'free' | 'pro' | 'enterprise';
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserData {
  email: string;
  password: string;
  name: string;
  organization?: string;
  plan?: 'free' | 'pro' | 'enterprise';
}

export interface UpdateUserData {
  name?: string;
  organization?: string;
  plan?: 'free' | 'pro' | 'enterprise';
}

export class UserManager {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  async createUser(userData: CreateUserData): Promise<User> {
    const userId = uuidv4();
    const hashedPassword = await bcrypt.hash(userData.password, 12);
    
    const query = `
      INSERT INTO users (user_id, email, password, name, organization, plan)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    
    const values = [
      userId,
      userData.email,
      hashedPassword,
      userData.name,
      userData.organization || 'default',
      userData.plan || 'free'
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToUser(result.rows[0]);
  }

  async getUser(userId: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE user_id = $1';
    const result = await this.db.query(query, [userId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToUser(result.rows[0]);
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE email = $1';
    const result = await this.db.query(query, [email]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToUser(result.rows[0]);
  }

  async updateUser(userId: string, userData: UpdateUserData): Promise<User> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (userData.name) {
      fields.push(`name = $${paramCount++}`);
      values.push(userData.name);
    }

    if (userData.organization) {
      fields.push(`organization = $${paramCount++}`);
      values.push(userData.organization);
    }

    if (userData.plan) {
      fields.push(`plan = $${paramCount++}`);
      values.push(userData.plan);
    }

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const query = `
      UPDATE users 
      SET ${fields.join(', ')}
      WHERE user_id = $${paramCount}
      RETURNING *
    `;

    const result = await this.db.query(query, values);
    return this.mapRowToUser(result.rows[0]);
  }

  async updateLastLogin(userId: string): Promise<void> {
    const query = `
      UPDATE users 
      SET last_login = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1
    `;
    
    await this.db.query(query, [userId]);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<boolean> {
    // Get current user
    const user = await this.getUser(userId);
    if (!user) {
      return false;
    }

    // Verify current password
    const isValidCurrentPassword = await bcrypt.compare(currentPassword, user.password);
    if (!isValidCurrentPassword) {
      return false;
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 12);

    // Update password
    const query = `
      UPDATE users 
      SET password = $1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $2
    `;
    
    await this.db.query(query, [hashedNewPassword, userId]);
    return true;
  }

  async deleteUser(userId: string): Promise<boolean> {
    const query = 'DELETE FROM users WHERE user_id = $1';
    const result = await this.db.query(query, [userId]);
    return result.rowCount > 0;
  }

  async getUsersByOrganization(organization: string): Promise<User[]> {
    const query = 'SELECT * FROM users WHERE organization = $1 ORDER BY created_at DESC';
    const result = await this.db.query(query, [organization]);
    
    return result.rows.map(row => this.mapRowToUser(row));
  }

  private mapRowToUser(row: any): User {
    return {
      id: row.user_id,
      email: row.email,
      password: row.password,
      name: row.name,
      organization: row.organization,
      plan: row.plan,
      lastLogin: row.last_login,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
