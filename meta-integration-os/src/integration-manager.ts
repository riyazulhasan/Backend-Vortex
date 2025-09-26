import { DatabaseManager } from './database.js';

export interface Integration {
  id: string;
  name: string;
  type: 'database' | 'api' | 'cloud' | 'messaging' | 'security' | 'monitoring';
  status: 'connected' | 'disconnected' | 'error' | 'syncing';
  provider: string;
  version: string;
  lastSync: string;
  health: number;
  throughput: number;
  latency: number;
  errorRate: number;
  config?: any;
}

export class IntegrationManager {
  constructor(private db: DatabaseManager) {}

  async getAllIntegrations(): Promise<Integration[]> {
    const result = await this.db.query(`
      SELECT 
        integration_id as id,
        name,
        type,
        status,
        provider,
        version,
        last_sync as "lastSync",
        health_score as health,
        throughput,
        latency,
        error_rate as "errorRate",
        config
      FROM integrations 
      ORDER BY created_at DESC
    `);

    return result.rows.map(row => ({
      ...row,
      lastSync: this.formatLastSync(row.lastSync),
    }));
  }

  async getIntegration(id: string): Promise<Integration | null> {
    const result = await this.db.query(`
      SELECT 
        integration_id as id,
        name,
        type,
        status,
        provider,
        version,
        last_sync as "lastSync",
        health_score as health,
        throughput,
        latency,
        error_rate as "errorRate",
        config
      FROM integrations 
      WHERE integration_id = $1
    `, [id]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      ...row,
      lastSync: this.formatLastSync(row.lastSync),
    };
  }

  async createIntegration(data: Partial<Integration>): Promise<Integration> {
    const integrationId = data.id || `integration-${Date.now()}`;
    
    const result = await this.db.query(`
      INSERT INTO integrations (
        integration_id, name, type, status, provider, version, 
        health_score, throughput, latency, error_rate, config
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING 
        integration_id as id,
        name,
        type,
        status,
        provider,
        version,
        last_sync as "lastSync",
        health_score as health,
        throughput,
        latency,
        error_rate as "errorRate",
        config
    `, [
      integrationId,
      data.name || 'New Integration',
      data.type || 'api',
      data.status || 'disconnected',
      data.provider || 'Unknown',
      data.version || '1.0.0',
      data.health || 0,
      data.throughput || 0,
      data.latency || 0,
      data.errorRate || 0.0,
      JSON.stringify(data.config || {})
    ]);

    const row = result.rows[0];
    return {
      ...row,
      lastSync: this.formatLastSync(row.lastSync),
    };
  }

  async updateIntegration(id: string, data: Partial<Integration>): Promise<Integration> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${paramCount++}`);
      values.push(data.name);
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramCount++}`);
      values.push(data.status);
    }
    if (data.health !== undefined) {
      fields.push(`health_score = $${paramCount++}`);
      values.push(data.health);
    }
    if (data.throughput !== undefined) {
      fields.push(`throughput = $${paramCount++}`);
      values.push(data.throughput);
    }
    if (data.latency !== undefined) {
      fields.push(`latency = $${paramCount++}`);
      values.push(data.latency);
    }
    if (data.errorRate !== undefined) {
      fields.push(`error_rate = $${paramCount++}`);
      values.push(data.errorRate);
    }
    if (data.config !== undefined) {
      fields.push(`config = $${paramCount++}`);
      values.push(JSON.stringify(data.config));
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const result = await this.db.query(`
      UPDATE integrations 
      SET ${fields.join(', ')}
      WHERE integration_id = $${paramCount}
      RETURNING 
        integration_id as id,
        name,
        type,
        status,
        provider,
        version,
        last_sync as "lastSync",
        health_score as health,
        throughput,
        latency,
        error_rate as "errorRate",
        config
    `, values);

    if (result.rows.length === 0) {
      throw new Error('Integration not found');
    }

    const row = result.rows[0];
    return {
      ...row,
      lastSync: this.formatLastSync(row.lastSync),
    };
  }

  async deleteIntegration(id: string): Promise<void> {
    const result = await this.db.query(
      'DELETE FROM integrations WHERE integration_id = $1',
      [id]
    );

    if (result.rowCount === 0) {
      throw new Error('Integration not found');
    }
  }

  async syncIntegration(id: string): Promise<any> {
    // Update last sync time
    await this.db.query(`
      UPDATE integrations 
      SET last_sync = CURRENT_TIMESTAMP, status = 'syncing'
      WHERE integration_id = $1
    `, [id]);

    // Simulate sync process
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Update status based on health check
    const health = await this.checkIntegrationHealth(id);
    const status = health.health > 80 ? 'connected' : health.health > 50 ? 'error' : 'disconnected';

    await this.db.query(`
      UPDATE integrations 
      SET status = $1, health_score = $2, throughput = $3, latency = $4, error_rate = $5
      WHERE integration_id = $6
    `, [status, health.health, health.throughput, health.latency, health.errorRate, id]);

    return { success: true, status, health };
  }

  async checkIntegrationHealth(id: string): Promise<any> {
    // Simulate health check
    const health = Math.random() * 40 + 60; // 60-100%
    const throughput = Math.floor(Math.random() * 2000) + 500;
    const latency = Math.floor(Math.random() * 200) + 50;
    const errorRate = Math.random() * 5;

    return {
      health: Math.round(health),
      throughput,
      latency,
      errorRate: Math.round(errorRate * 10) / 10,
    };
  }

  async getSecurityPolicies(): Promise<any[]> {
    const result = await this.db.query(`
      SELECT 
        policy_id as id,
        name,
        description,
        rules,
        enabled,
        created_at as "createdAt"
      FROM security_policies 
      ORDER BY created_at DESC
    `);

    return result.rows;
  }

  async createSecurityPolicy(data: any): Promise<any> {
    const policyId = `policy-${Date.now()}`;
    
    const result = await this.db.query(`
      INSERT INTO security_policies (policy_id, name, description, rules, enabled)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING 
        policy_id as id,
        name,
        description,
        rules,
        enabled,
        created_at as "createdAt"
    `, [
      policyId,
      data.name || 'New Security Policy',
      data.description || '',
      JSON.stringify(data.rules || {}),
      data.enabled !== false
    ]);

    return result.rows[0];
  }

  private formatLastSync(timestamp: Date): string {
    const now = new Date();
    const diff = now.getTime() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
}
