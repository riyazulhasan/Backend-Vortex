import os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface SystemMetrics {
  overallHealth: number;
  activeProcesses: number;
  memoryUsage: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  throughput: {
    requestsPerSecond: number;
    dataTransferred: number;
  };
  latency: {
    average: number;
    p95: number;
    p99: number;
  };
  uptime: {
    system: number;
    service: number;
  };
  cpu: {
    usage: number;
    loadAverage: number[];
  };
  disk: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
}

export class SystemMonitor {
  private startTime: number;
  private requestCount: number = 0;
  private requestTimes: number[] = [];
  private lastResetTime: number;

  constructor() {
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
  private calculateOverallHealth(metrics: Partial<SystemMetrics>): number {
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

  // Get comprehensive system metrics
  async getSystemMetrics(): Promise<SystemMetrics> {
    const memory = this.getMemoryInfo();
    const cpu = await this.getCpuInfo();
    const disk = await this.getDiskInfo();
    const activeProcesses = await this.getActiveProcesses();
    const throughput = this.getThroughput();
    const latency = this.getLatency();
    
    const currentTime = Date.now();
    const systemUptime = os.uptime();
    const serviceUptime = (currentTime - this.startTime) / 1000;
    
    const metrics: SystemMetrics = {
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

  // Reset counters (useful for periodic resets)
  resetCounters() {
    this.requestCount = 0;
    this.requestTimes = [];
    this.lastResetTime = Date.now();
  }
}

// Singleton instance
export const systemMonitor = new SystemMonitor();
