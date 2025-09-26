import express from 'express';
import cors from 'cors';
import { DatabaseManager } from './database.js';
import { RouteManager } from './route-manager.js';
import { LoadBalancerManager } from './load-balancer-manager.js';
import { MetricsCollector } from './metrics-collector.js';

const app = express();
const PORT = process.env.PORT || 3006;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize services
const db = new DatabaseManager();
const routeManager = new RouteManager(db);
const loadBalancerManager = new LoadBalancerManager(db);
const metricsCollector = new MetricsCollector(db);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'router-system', timestamp: new Date().toISOString() });
});

// Route Management APIs
app.get('/routes', async (req, res) => {
  try {
    const routes = await routeManager.getAllRoutes();
    res.json({ success: true, data: routes });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/routes/:id', async (req, res) => {
  try {
    const route = await routeManager.getRoute(req.params.id);
    if (!route) {
      return res.status(404).json({ success: false, error: 'Route not found' });
    }
    res.json({ success: true, data: route });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/routes', async (req, res) => {
  try {
    const route = await routeManager.createRoute(req.body);
    res.status(201).json({ success: true, data: route });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/routes/:id', async (req, res) => {
  try {
    const route = await routeManager.updateRoute(req.params.id, req.body);
    res.json({ success: true, data: route });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/routes/:id', async (req, res) => {
  try {
    await routeManager.deleteRoute(req.params.id);
    res.json({ success: true, message: 'Route deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/routes/:id/enable', async (req, res) => {
  try {
    const result = await routeManager.enableRoute(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/routes/:id/disable', async (req, res) => {
  try {
    const result = await routeManager.disableRoute(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Load Balancer Management APIs
app.get('/load-balancers', async (req, res) => {
  try {
    const loadBalancers = await loadBalancerManager.getAllLoadBalancers();
    res.json({ success: true, data: loadBalancers });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/load-balancers/:id', async (req, res) => {
  try {
    const loadBalancer = await loadBalancerManager.getLoadBalancer(req.params.id);
    if (!loadBalancer) {
      return res.status(404).json({ success: false, error: 'Load balancer not found' });
    }
    res.json({ success: true, data: loadBalancer });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/load-balancers', async (req, res) => {
  try {
    const loadBalancer = await loadBalancerManager.createLoadBalancer(req.body);
    res.status(201).json({ success: true, data: loadBalancer });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/load-balancers/:id', async (req, res) => {
  try {
    const loadBalancer = await loadBalancerManager.updateLoadBalancer(req.params.id, req.body);
    res.json({ success: true, data: loadBalancer });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/load-balancers/:id', async (req, res) => {
  try {
    await loadBalancerManager.deleteLoadBalancer(req.params.id);
    res.json({ success: true, message: 'Load balancer deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/load-balancers/:id/servers', async (req, res) => {
  try {
    const { servers } = req.body;
    const result = await loadBalancerManager.addServers(req.params.id, servers);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/load-balancers/:id/servers/:serverId', async (req, res) => {
  try {
    const result = await loadBalancerManager.removeServer(req.params.id, req.params.serverId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Server Management APIs
app.get('/servers', async (req, res) => {
  try {
    const servers = await loadBalancerManager.getAllServers();
    res.json({ success: true, data: servers });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/servers/:id', async (req, res) => {
  try {
    const server = await loadBalancerManager.getServer(req.params.id);
    if (!server) {
      return res.status(404).json({ success: false, error: 'Server not found' });
    }
    res.json({ success: true, data: server });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/servers', async (req, res) => {
  try {
    const server = await loadBalancerManager.createServer(req.body);
    res.status(201).json({ success: true, data: server });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/servers/:id', async (req, res) => {
  try {
    const server = await loadBalancerManager.updateServer(req.params.id, req.body);
    res.json({ success: true, data: server });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/servers/:id', async (req, res) => {
  try {
    await loadBalancerManager.deleteServer(req.params.id);
    res.json({ success: true, message: 'Server deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Metrics APIs
app.get('/metrics/overview', async (req, res) => {
  try {
    const overview = await metricsCollector.getOverview();
    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/metrics/routes', async (req, res) => {
  try {
    const metrics = await metricsCollector.getRouteMetrics();
    res.json({ success: true, data: metrics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/metrics/load-balancers', async (req, res) => {
  try {
    const metrics = await metricsCollector.getLoadBalancerMetrics();
    res.json({ success: true, data: metrics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/metrics/servers', async (req, res) => {
  try {
    const metrics = await metricsCollector.getServerMetrics();
    res.json({ success: true, data: metrics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Traffic Management APIs
app.post('/traffic/route', async (req, res) => {
  try {
    const { path, method, headers, body } = req.body;
    const result = await routeManager.routeRequest(path, method, headers, body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/traffic/stats', async (req, res) => {
  try {
    const stats = await metricsCollector.getTrafficStats();
    res.json({ success: true, data: stats });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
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
  console.log(`Router System API running on port ${PORT}`);
});

export default app;
