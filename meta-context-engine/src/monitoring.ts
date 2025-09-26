import { DatabaseManager } from './database.js';
import { MetaContextEngine } from './context-engine.js';
import Redis from 'ioredis';
import os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class SystemMonitor {
  private db: DatabaseManager;
  private redis: Redis;
  private contextEngine: MetaContextEngine;
  private startTime: number;
  private requestCount: number = 0;
  private requestTimes: number[] = [];
  private lastResetTime: number;

  constructor(db: DatabaseManager, redis: Redis, contextEngine: MetaContextEngine) {
    this.db = db;
    this.redis = redis;
    this.contextEngine = contextEngine;
    this.startTime = Date.now();
    this.lastResetTime = Date.now();
  }

  // Record a request for throughput calculation
  recordRequest(responseTime: number) {
    this.requestCount++;
    this.requestTimes.push(responseTime);
    
    // Keep only last 1000 requests for latency calculation
    if (this.requestTimes.length > 1000) {
      this.requestTimes = this.requestTimes.slice(-1000);
    }
  }

  async getSystemOverview() {
    try {
      // Get system-level metrics
      const systemMetrics = await this.getSystemMetrics();
      
      // Get database stats
      const dbStats = await this.getDatabaseStats();
      
      // Get Redis stats
      const redisStats = await this.getRedisStats();
      
      // Get context engine stats
      const contextStats = await this.getContextEngineStats();
      
      // Get service health
      const healthStatus = await this.getHealthStatus();

      return {
        timestamp: new Date().toISOString(),
        health: healthStatus,
        system: systemMetrics,
        database: dbStats,
        redis: redisStats,
        contextEngine: contextStats,
        summary: {
          totalSessions: dbStats.sessions,
          totalMessages: dbStats.messages,
          totalSummaries: dbStats.summaries,
          cacheHitRate: redisStats.hitRate,
          systemUptime: process.uptime(),
          overallHealth: systemMetrics.overallHealth,
          activeProcesses: systemMetrics.activeProcesses,
          memoryUsage: systemMetrics.memoryUsage.percentage,
          cpuUsage: systemMetrics.cpu.usage,
        }
      };
    } catch (error) {
      console.error('Error getting system overview:', error);
      throw error;
    }
  }

  private async getDatabaseStats() {
    try {
      const client = await this.db['pool'].connect();
      try {
        const [sessionsResult, messagesResult, summariesResult] = await Promise.all([
          client.query('SELECT COUNT(*) as count FROM context_sessions'),
          client.query('SELECT COUNT(*) as count FROM context_messages'),
          client.query('SELECT COUNT(*) as count FROM context_summaries'),
        ]);

        return {
          sessions: parseInt(sessionsResult.rows[0].count),
          messages: parseInt(messagesResult.rows[0].count),
          summaries: parseInt(summariesResult.rows[0].count),
          status: 'connected'
        };
      } finally {
        client.release();
      }
    } catch (error) {
      return {
        sessions: 0,
        messages: 0,
        summaries: 0,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async getRedisStats() {
    try {
      const info = await this.redis.info('stats');
      const lines = info.split('\r\n');
      const stats: Record<string, string> = {};
      
      lines.forEach(line => {
        if (line.includes(':')) {
          const [key, value] = line.split(':');
          stats[key] = value;
        }
      });

      const hits = parseInt(stats.total_commands_processed || '0');
      const misses = parseInt(stats.keyspace_misses || '0');
      const hitRate = hits > 0 ? ((hits - misses) / hits * 100).toFixed(2) : '0.00';

      return {
        status: 'connected',
        hitRate: `${hitRate}%`,
        totalCommands: stats.total_commands_processed || '0',
        connectedClients: stats.connected_clients || '0',
        usedMemory: stats.used_memory_human || '0B',
        keyspaceHits: stats.keyspace_hits || '0',
        keyspaceMisses: stats.keyspace_misses || '0'
      };
    } catch (error) {
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async getContextEngineStats() {
    try {
      // Get recent activity stats
      const client = await this.db['pool'].connect();
      try {
        const [recentSessions, recentMessages, avgCompression] = await Promise.all([
          client.query(`
            SELECT COUNT(*) as count 
            FROM context_sessions 
            WHERE created_at > NOW() - INTERVAL '1 hour'
          `),
          client.query(`
            SELECT COUNT(*) as count 
            FROM context_messages 
            WHERE timestamp > NOW() - INTERVAL '1 hour'
          `),
          client.query(`
            SELECT AVG(compression_ratio) as avg_ratio 
            FROM context_summaries 
            WHERE created_at > NOW() - INTERVAL '24 hours'
          `)
        ]);

        return {
          recentSessions: parseInt(recentSessions.rows[0].count),
          recentMessages: parseInt(recentMessages.rows[0].count),
          averageCompressionRatio: parseFloat(avgCompression.rows[0].avg_ratio || '0'),
          status: 'active'
        };
      } finally {
        client.release();
      }
    } catch (error) {
      return {
        recentSessions: 0,
        recentMessages: 0,
        averageCompressionRatio: 0,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async getHealthStatus() {
    try {
      // Check database connection
      const dbHealthy = await this.checkDatabaseHealth();
      
      // Check Redis connection
      const redisHealthy = await this.checkRedisHealth();
      
      // Check context engine functionality
      const contextHealthy = await this.checkContextEngineHealth();

      const overallHealth = dbHealthy && redisHealthy && contextHealthy ? 'healthy' : 'degraded';

      return {
        overall: overallHealth,
        database: dbHealthy ? 'healthy' : 'unhealthy',
        redis: redisHealthy ? 'healthy' : 'unhealthy',
        contextEngine: contextHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        overall: 'unhealthy',
        database: 'unknown',
        redis: 'unknown',
        contextEngine: 'unknown',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      };
    }
  }

  private async checkDatabaseHealth(): Promise<boolean> {
    try {
      const client = await this.db['pool'].connect();
      await client.query('SELECT 1');
      client.release();
      return true;
    } catch {
      return false;
    }
  }

  private async checkRedisHealth(): Promise<boolean> {
    try {
      await this.redis.ping();
      return true;
    } catch {
      return false;
    }
  }

  private async checkContextEngineHealth(): Promise<boolean> {
    try {
      // Try to create a test session
      const testSession = await this.contextEngine.createSession(
        'health-check',
        'Health Check Session',
        { healthCheck: true }
      );
      
      // Clean up test session
      await this.contextEngine.deleteSession(testSession.id);
      
      return true;
    } catch {
      return false;
    }
  }

  async getDetailedMetrics() {
    try {
      const overview = await this.getSystemOverview();
      
      // Get additional detailed metrics
      const detailedMetrics = {
        ...overview,
        performance: {
          responseTime: await this.measureResponseTime(),
          memoryUsage: process.memoryUsage(),
          cpuUsage: process.cpuUsage(),
        },
        trends: {
          hourlyActivity: await this.getHourlyActivity(),
          dailyStats: await this.getDailyStats(),
        }
      };

      return detailedMetrics;
    } catch (error) {
      console.error('Error getting detailed metrics:', error);
      throw error;
    }
  }

  private async measureResponseTime(): Promise<number> {
    const start = process.hrtime.bigint();
    try {
      await this.contextEngine.getMemoryVaultStats('health-check');
      const end = process.hrtime.bigint();
      return Number(end - start) / 1000000; // Convert to milliseconds
    } catch {
      return -1; // Error indicator
    }
  }

  private async getHourlyActivity() {
    try {
      const client = await this.db['pool'].connect();
      try {
        const result = await client.query(`
          SELECT 
            DATE_TRUNC('hour', created_at) as hour,
            COUNT(*) as sessions,
            (SELECT COUNT(*) FROM context_messages 
             WHERE DATE_TRUNC('hour', timestamp) = DATE_TRUNC('hour', cs.created_at)) as messages
          FROM context_sessions cs
          WHERE created_at > NOW() - INTERVAL '24 hours'
          GROUP BY DATE_TRUNC('hour', created_at)
          ORDER BY hour DESC
          LIMIT 24
        `);
        
        return result.rows.map(row => ({
          hour: row.hour,
          sessions: parseInt(row.sessions),
          messages: parseInt(row.messages)
        }));
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error getting hourly activity:', error);
      return [];
    }
  }

  private async getDailyStats() {
    try {
      const client = await this.db['pool'].connect();
      try {
        const result = await client.query(`
          SELECT 
            DATE(created_at) as date,
            COUNT(*) as sessions,
            (SELECT COUNT(*) FROM context_messages 
             WHERE DATE(timestamp) = DATE(cs.created_at)) as messages,
            (SELECT COUNT(*) FROM context_summaries 
             WHERE DATE(created_at) = DATE(cs.created_at)) as summaries
          FROM context_sessions cs
          WHERE created_at > NOW() - INTERVAL '30 days'
          GROUP BY DATE(created_at)
          ORDER BY date DESC
          LIMIT 30
        `);
        
        return result.rows.map(row => ({
          date: row.date,
          sessions: parseInt(row.sessions),
          messages: parseInt(row.messages),
          summaries: parseInt(row.summaries)
        }));
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error getting daily stats:', error);
      return [];
    }
  }

  // Get comprehensive system metrics
  async getSystemMetrics() {
    const memory = this.getMemoryInfo();
    const cpu = await this.getCpuInfo();
    const disk = await this.getDiskInfo();
    const activeProcesses = await this.getActiveProcesses();
    const throughput = this.getThroughput();
    const latency = this.getLatency();
    
    const currentTime = Date.now();
    const systemUptime = os.uptime();
    const serviceUptime = (currentTime - this.startTime) / 1000;
    
    const metrics = {
      overallHealth: 0, // Will be calculated
      activeProcesses,
      memoryUsage: memory,
      throughput,
      latency,
      uptime: {
        system: Math.round(systemUptime),
        service: Math.round(serviceUptime)
      },
      cpu,
      disk
    };
    
    // Calculate overall health
    metrics.overallHealth = this.calculateOverallHealth(metrics);
    
    return metrics;
  }

  // Get system memory information
  private getMemoryInfo() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const percentage = (usedMem / totalMem) * 100;

    return {
      total: totalMem,
      used: usedMem,
      free: freeMem,
      percentage: Math.round(percentage * 100) / 100
    };
  }

  // Get CPU information
  private async getCpuInfo() {
    const cpus = os.cpus();
    const loadAvg = os.loadavg();
    
    // Calculate CPU usage (simplified)
    let totalIdle = 0;
    let totalTick = 0;
    
    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type as keyof typeof cpu.times];
      }
      totalIdle += cpu.times.idle;
    });
    
    const usage = 100 - Math.round(100 * totalIdle / totalTick);
    
    return {
      usage: Math.max(0, Math.min(100, usage)),
      loadAverage: loadAvg
    };
  }

  // Get disk information
  private async getDiskInfo() {
    try {
      const { stdout } = await execAsync('df -h /');
      const lines = stdout.trim().split('\n');
      const data = lines[1].split(/\s+/);
      
      const total = this.parseSize(data[1]);
      const used = this.parseSize(data[2]);
      const free = this.parseSize(data[3]);
      const percentage = parseFloat(data[4].replace('%', ''));
      
      return {
        total,
        used,
        free,
        percentage: Math.round(percentage * 100) / 100
      };
    } catch (error) {
      // Fallback if df command fails
      return {
        total: 0,
        used: 0,
        free: 0,
        percentage: 0
      };
    }
  }

  // Parse size string (e.g., "100G", "50M") to bytes
  private parseSize(sizeStr: string): number {
    const units: { [key: string]: number } = {
      'K': 1024,
      'M': 1024 * 1024,
      'G': 1024 * 1024 * 1024,
      'T': 1024 * 1024 * 1024 * 1024
    };
    
    const match = sizeStr.match(/^(\d+(?:\.\d+)?)([KMGTP]?)$/);
    if (!match) return 0;
    
    const value = parseFloat(match[1]);
    const unit = match[2] || 'B';
    
    return Math.round(value * (units[unit] || 1));
  }

  // Get active processes count
  private async getActiveProcesses(): Promise<number> {
    try {
      const { stdout } = await execAsync('ps aux | wc -l');
      return parseInt(stdout.trim()) - 1; // Subtract 1 for header
    } catch (error) {
      return 0;
    }
  }

  // Calculate throughput metrics
  private getThroughput() {
    const now = Date.now();
    const timeDiff = (now - this.lastResetTime) / 1000; // seconds
    
    if (timeDiff === 0) {
      return {
        requestsPerSecond: 0,
        dataTransferred: 0
      };
    }
    
    const requestsPerSecond = this.requestCount / timeDiff;
    
    // Estimate data transferred (simplified)
    const avgRequestSize = 1024; // bytes
    const dataTransferred = this.requestCount * avgRequestSize;
    
    return {
      requestsPerSecond: Math.round(requestsPerSecond * 100) / 100,
      dataTransferred: dataTransferred
    };
  }

  // Calculate latency metrics
  private getLatency() {
    if (this.requestTimes.length === 0) {
      return {
        average: 0,
        p95: 0,
        p99: 0
      };
    }
    
    const sorted = [...this.requestTimes].sort((a, b) => a - b);
    const len = sorted.length;
    
    const average = sorted.reduce((sum, time) => sum + time, 0) / len;
    const p95Index = Math.floor(len * 0.95);
    const p99Index = Math.floor(len * 0.99);
    
    return {
      average: Math.round(average * 100) / 100,
      p95: sorted[p95Index] || 0,
      p99: sorted[p99Index] || 0
    };
  }

  // Calculate overall health score
  private calculateOverallHealth(metrics: any): number {
    let healthScore = 100;
    
    // Memory usage penalty
    if (metrics.memoryUsage && metrics.memoryUsage.percentage > 90) {
      healthScore -= 30;
    } else if (metrics.memoryUsage && metrics.memoryUsage.percentage > 80) {
      healthScore -= 15;
    } else if (metrics.memoryUsage && metrics.memoryUsage.percentage > 70) {
      healthScore -= 5;
    }
    
    // CPU usage penalty
    if (metrics.cpu && metrics.cpu.usage > 90) {
      healthScore -= 25;
    } else if (metrics.cpu && metrics.cpu.usage > 80) {
      healthScore -= 10;
    } else if (metrics.cpu && metrics.cpu.usage > 70) {
      healthScore -= 5;
    }
    
    // Disk usage penalty
    if (metrics.disk && metrics.disk.percentage > 95) {
      healthScore -= 20;
    } else if (metrics.disk && metrics.disk.percentage > 85) {
      healthScore -= 10;
    } else if (metrics.disk && metrics.disk.percentage > 75) {
      healthScore -= 5;
    }
    
    // High latency penalty
    if (metrics.latency && metrics.latency.average > 1000) {
      healthScore -= 15;
    } else if (metrics.latency && metrics.latency.average > 500) {
      healthScore -= 5;
    }
    
    return Math.max(0, Math.min(100, healthScore));
  }

  // Reset counters (useful for periodic resets)
  resetCounters() {
    this.requestCount = 0;
    this.requestTimes = [];
    this.lastResetTime = Date.now();
  }
}
