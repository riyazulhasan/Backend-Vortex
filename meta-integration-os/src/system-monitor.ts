import { DatabaseManager } from './database.js';

export interface SystemModule {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'maintenance';
  cpu: number;
  memory: number;
  disk: number;
  network: number;
  uptime: string;
}

export interface SystemMetrics {
  totalIntegrations: number;
  connectedIntegrations: number;
  totalModules: number;
  onlineModules: number;
  avgHealth: number;
  totalThroughput: number;
  avgLatency: number;
  avgErrorRate: number;
}

export interface SystemOverview {
  integrations: {
    total: number;
    connected: number;
    disconnected: number;
    error: number;
  };
  modules: {
    total: number;
    online: number;
    offline: number;
    maintenance: number;
  };
  health: {
    overall: number;
    integrations: number;
    modules: number;
  };
  performance: {
    throughput: number;
    latency: number;
    errorRate: number;
  };
}

export class SystemMonitor {
  constructor(private db: DatabaseManager) {}

  async getAllModules(): Promise<SystemModule[]> {
    const result = await this.db.query(`
      SELECT 
        module_id as id,
        name,
        status,
        cpu_usage as cpu,
        memory_usage as memory,
        disk_usage as disk,
        network_usage as network,
        uptime,
        last_heartbeat as "lastHeartbeat"
      FROM system_modules 
      ORDER BY created_at DESC
    `);

    return result.rows.map(row => ({
      ...row,
      uptime: this.calculateUptime(row.lastHeartbeat),
    }));
  }

  async getModule(id: string): Promise<SystemModule | null> {
    const result = await this.db.query(`
      SELECT 
        module_id as id,
        name,
        status,
        cpu_usage as cpu,
        memory_usage as memory,
        disk_usage as disk,
        network_usage as network,
        uptime,
        last_heartbeat as "lastHeartbeat"
      FROM system_modules 
      WHERE module_id = $1
    `, [id]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      ...row,
      uptime: this.calculateUptime(row.lastHeartbeat),
    };
  }

  async getModuleMetrics(id: string): Promise<any> {
    const module = await this.getModule(id);
    if (!module) return null;

    // Simulate real-time metrics
    const metrics = {
      cpu: Math.max(0, Math.min(100, module.cpu + (Math.random() - 0.5) * 10)),
      memory: Math.max(0, Math.min(100, module.memory + (Math.random() - 0.5) * 5)),
      disk: Math.max(0, Math.min(100, module.disk + (Math.random() - 0.5) * 3)),
      network: Math.max(0, Math.min(100, module.network + (Math.random() - 0.5) * 8)),
      timestamp: new Date().toISOString(),
    };

    // Update module with new metrics
    await this.db.query(`
      UPDATE system_modules 
      SET 
        cpu_usage = $1,
        memory_usage = $2,
        disk_usage = $3,
        network_usage = $4,
        last_heartbeat = CURRENT_TIMESTAMP
      WHERE module_id = $5
    `, [metrics.cpu, metrics.memory, metrics.disk, metrics.network, id]);

    return metrics;
  }

  async getSystemOverview(): Promise<SystemOverview> {
    // Get integration stats
    const integrationStats = await this.db.query(`
      SELECT 
        status,
        COUNT(*) as count,
        AVG(health_score) as avg_health,
        SUM(throughput) as total_throughput,
        AVG(latency) as avg_latency,
        AVG(error_rate) as avg_error_rate
      FROM integrations 
      GROUP BY status
    `);

    // Get module stats
    const moduleStats = await this.db.query(`
      SELECT 
        status,
        COUNT(*) as count
      FROM system_modules 
      GROUP BY status
    `);

    const integrations = {
      total: 0,
      connected: 0,
      disconnected: 0,
      error: 0,
    };

    const modules = {
      total: 0,
      online: 0,
      offline: 0,
      maintenance: 0,
    };

    let totalThroughput = 0;
    let totalLatency = 0;
    let totalErrorRate = 0;
    let integrationCount = 0;

    integrationStats.rows.forEach(row => {
      integrations.total += parseInt(row.count);
      integrations[row.status] = parseInt(row.count);
      totalThroughput += parseInt(row.total_throughput) || 0;
      totalLatency += parseFloat(row.avg_latency) || 0;
      totalErrorRate += parseFloat(row.avg_error_rate) || 0;
      integrationCount++;
    });

    moduleStats.rows.forEach(row => {
      modules.total += parseInt(row.count);
      modules[row.status] = parseInt(row.count);
    });

    const avgHealth = integrationCount > 0 ? 
      integrationStats.rows.reduce((sum, row) => sum + parseFloat(row.avg_health), 0) / integrationCount : 0;

    return {
      integrations,
      modules,
      health: {
        overall: Math.round(avgHealth),
        integrations: Math.round(avgHealth),
        modules: modules.online > 0 ? Math.round((modules.online / modules.total) * 100) : 0,
      },
      performance: {
        throughput: totalThroughput,
        latency: integrationCount > 0 ? Math.round(totalLatency / integrationCount) : 0,
        errorRate: integrationCount > 0 ? Math.round((totalErrorRate / integrationCount) * 10) / 10 : 0,
      },
    };
  }

  async getSystemMetrics(): Promise<SystemMetrics> {
    const overview = await this.getSystemOverview();
    
    return {
      totalIntegrations: overview.integrations.total,
      connectedIntegrations: overview.integrations.connected,
      totalModules: overview.modules.total,
      onlineModules: overview.modules.online,
      avgHealth: overview.health.overall,
      totalThroughput: overview.performance.throughput,
      avgLatency: overview.performance.latency,
      avgErrorRate: overview.performance.errorRate,
    };
  }

  async getSystemStatus(): Promise<any> {
    const overview = await this.getSystemOverview();
    
    let overallStatus = 'healthy';
    if (overview.health.overall < 70) overallStatus = 'degraded';
    if (overview.health.overall < 50) overallStatus = 'critical';

    return {
      status: overallStatus,
      health: overview.health.overall,
      integrations: overview.integrations,
      modules: overview.modules,
      performance: overview.performance,
      timestamp: new Date().toISOString(),
    };
  }

  async getAlerts(): Promise<any[]> {
    const result = await this.db.query(`
      SELECT 
        alert_id as id,
        type,
        severity,
        title,
        description,
        status,
        metadata,
        created_at as "createdAt",
        resolved_at as "resolvedAt"
      FROM alerts 
      WHERE status = 'active'
      ORDER BY created_at DESC
      LIMIT 50
    `);

    return result.rows;
  }

  async getLogs(options: { limit: number; offset: number; level?: string; module?: string }): Promise<any[]> {
    let query = `
      SELECT 
        id,
        level,
        module,
        message,
        metadata,
        timestamp
      FROM system_logs 
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 1;

    if (options.level) {
      query += ` AND level = $${paramCount++}`;
      params.push(options.level);
    }

    if (options.module) {
      query += ` AND module = $${paramCount++}`;
      params.push(options.module);
    }

    query += ` ORDER BY timestamp DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    params.push(options.limit, options.offset);

    const result = await this.db.query(query, params);
    return result.rows;
  }

  async createAlert(alert: any): Promise<void> {
    const alertId = `alert-${Date.now()}`;
    
    await this.db.query(`
      INSERT INTO alerts (alert_id, type, severity, title, description, status, metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      alertId,
      alert.type || 'system',
      alert.severity || 'medium',
      alert.title || 'System Alert',
      alert.description || '',
      alert.status || 'active',
      JSON.stringify(alert.metadata || {})
    ]);
  }

  async logMessage(level: string, message: string, module?: string, metadata?: any): Promise<void> {
    await this.db.query(`
      INSERT INTO system_logs (level, module, message, metadata)
      VALUES ($1, $2, $3, $4)
    `, [level, module, message, JSON.stringify(metadata || {})]);
  }

  private calculateUptime(lastHeartbeat: Date): string {
    const now = new Date();
    const diff = now.getTime() - new Date(lastHeartbeat).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }
}
