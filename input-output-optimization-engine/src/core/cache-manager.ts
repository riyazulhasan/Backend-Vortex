import { CacheEntry, OptimizationResponse } from '../types/optimization.types';
import { Logger } from '../utils/logger';
import * as crypto from 'crypto';

export class CacheManager {
  private cache: Map<string, CacheEntry>;
  private logger: Logger;
  private maxSize: number;
  private defaultTTL: number;

  constructor(maxSize = 1000, defaultTTL = 3600) {
    this.cache = new Map();
    this.logger = new Logger('CacheManager');
    this.maxSize = maxSize;
    this.defaultTTL = defaultTTL;
  }

  async get(key: string): Promise<OptimizationResponse | null> {
    try {
      const entry = this.cache.get(key);
      
      if (!entry) {
        this.logger.debug(`Cache miss for key: ${key}`);
        return null;
      }

      // Check if entry has expired
      if (this.isExpired(entry)) {
        this.cache.delete(key);
        this.logger.debug(`Cache entry expired for key: ${key}`);
        return null;
      }

      // Update access statistics
      entry.hits++;
      entry.lastAccessed = Date.now();

      this.logger.debug(`Cache hit for key: ${key}`, {
        hits: entry.hits,
        age: Date.now() - entry.timestamp
      });

      return entry.data;

    } catch (error) {
      this.logger.error(`Error retrieving cache entry for key: ${key}`, error);
      return null;
    }
  }

  async set(key: string, data: OptimizationResponse, ttl?: number): Promise<void> {
    try {
      // Check if cache is full
      if (this.cache.size >= this.maxSize) {
        await this.evictLeastRecentlyUsed();
      }

      const entry: CacheEntry = {
        key,
        data,
        timestamp: Date.now(),
        ttl: ttl || this.defaultTTL,
        hits: 0,
        lastAccessed: Date.now()
      };

      this.cache.set(key, entry);

      this.logger.debug(`Cache entry set for key: ${key}`, {
        ttl: entry.ttl,
        cacheSize: this.cache.size
      });

    } catch (error) {
      this.logger.error(`Error setting cache entry for key: ${key}`, error);
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const deleted = this.cache.delete(key);
      this.logger.debug(`Cache entry deleted for key: ${key}`, { deleted });
      return deleted;
    } catch (error) {
      this.logger.error(`Error deleting cache entry for key: ${key}`, error);
      return false;
    }
  }

  async clear(): Promise<void> {
    try {
      this.cache.clear();
      this.logger.info('Cache cleared successfully');
    } catch (error) {
      this.logger.error('Error clearing cache', error);
    }
  }

  async getStats(): Promise<CacheStats> {
    const entries = Array.from(this.cache.values());
    const now = Date.now();

    const stats: CacheStats = {
      totalEntries: this.cache.size,
      maxSize: this.maxSize,
      hitRate: 0,
      averageAge: 0,
      oldestEntry: 0,
      newestEntry: 0,
      totalHits: 0,
      expiredEntries: 0
    };

    if (entries.length === 0) {
      return stats;
    }

    let totalHits = 0;
    let totalAge = 0;
    let oldestTimestamp = now;
    let newestTimestamp = 0;
    let expiredCount = 0;

    for (const entry of entries) {
      totalHits += entry.hits;
      totalAge += now - entry.timestamp;
      
      if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
      }
      
      if (entry.timestamp > newestTimestamp) {
        newestTimestamp = entry.timestamp;
      }

      if (this.isExpired(entry)) {
        expiredCount++;
      }
    }

    stats.totalHits = totalHits;
    stats.hitRate = totalHits > 0 ? totalHits / (totalHits + this.cache.size) : 0;
    stats.averageAge = totalAge / entries.length;
    stats.oldestEntry = now - oldestTimestamp;
    stats.newestEntry = now - newestTimestamp;
    stats.expiredEntries = expiredCount;

    return stats;
  }

  async cleanup(): Promise<void> {
    try {
      const now = Date.now();
      const expiredKeys: string[] = [];

      for (const [key, entry] of this.cache.entries()) {
        if (this.isExpired(entry)) {
          expiredKeys.push(key);
        }
      }

      for (const key of expiredKeys) {
        this.cache.delete(key);
      }

      if (expiredKeys.length > 0) {
        this.logger.info(`Cleaned up ${expiredKeys.length} expired cache entries`);
      }

    } catch (error) {
      this.logger.error('Error during cache cleanup', error);
    }
  }

  private isExpired(entry: CacheEntry): boolean {
    const now = Date.now();
    return (now - entry.timestamp) > (entry.ttl * 1000);
  }

  private async evictLeastRecentlyUsed(): Promise<void> {
    try {
      let lruKey = '';
      let lruTime = Date.now();

      for (const [key, entry] of this.cache.entries()) {
        if (entry.lastAccessed < lruTime) {
          lruTime = entry.lastAccessed;
          lruKey = key;
        }
      }

      if (lruKey) {
        this.cache.delete(lruKey);
        this.logger.debug(`Evicted LRU cache entry: ${lruKey}`);
      }

    } catch (error) {
      this.logger.error('Error evicting LRU cache entry', error);
    }
  }

  private generateKey(data: any, config: any): string {
    const dataHash = crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex').substring(0, 16);
    const configHash = crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex').substring(0, 16);
    return `opt:${dataHash}:${configHash}`;
  }
}

export interface CacheStats {
  totalEntries: number;
  maxSize: number;
  hitRate: number;
  averageAge: number;
  oldestEntry: number;
  newestEntry: number;
  totalHits: number;
  expiredEntries: number;
}
