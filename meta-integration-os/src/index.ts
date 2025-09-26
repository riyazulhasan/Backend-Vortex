import express from 'express';
import cors from 'cors';
import { DatabaseManager } from './database.js';
import { IntegrationManager } from './integration-manager.js';
import { SystemMonitor } from './system-monitor.js';

const app = express();
const PORT = process.env.PORT || 3004;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize services
const db = new DatabaseManager();
const integrationManager = new IntegrationManager(db);
const systemMonitor = new SystemMonitor(db);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'meta-integration-os', timestamp: new Date().toISOString() });
});

// Integration Management APIs
app.get('/integrations', async (req, res) => {
  try {
    const integrations = await integrationManager.getAllIntegrations();
    res.json({ success: true, data: integrations });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/integrations/:id', async (req, res) => {
  try {
    const integration = await integrationManager.getIntegration(req.params.id);
    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integration not found' });
    }
    res.json({ success: true, data: integration });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/integrations', async (req, res) => {
  try {
    const integration = await integrationManager.createIntegration(req.body);
    res.status(201).json({ success: true, data: integration });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/integrations/:id', async (req, res) => {
  try {
    const integration = await integrationManager.updateIntegration(req.params.id, req.body);
    res.json({ success: true, data: integration });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/integrations/:id', async (req, res) => {
  try {
    await integrationManager.deleteIntegration(req.params.id);
    res.json({ success: true, message: 'Integration deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/integrations/:id/sync', async (req, res) => {
  try {
    const result = await integrationManager.syncIntegration(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/integrations/:id/health', async (req, res) => {
  try {
    const health = await integrationManager.checkIntegrationHealth(req.params.id);
    res.json({ success: true, data: health });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// System Modules APIs
app.get('/modules', async (req, res) => {
  try {
    const modules = await systemMonitor.getAllModules();
    res.json({ success: true, data: modules });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/modules/:id', async (req, res) => {
  try {
    const module = await systemMonitor.getModule(req.params.id);
    if (!module) {
      return res.status(404).json({ success: false, error: 'Module not found' });
    }
    res.json({ success: true, data: module });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/modules/:id/metrics', async (req, res) => {
  try {
    const metrics = await systemMonitor.getModuleMetrics(req.params.id);
    res.json({ success: true, data: metrics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// System Overview APIs
app.get('/overview', async (req, res) => {
  try {
    const overview = await systemMonitor.getSystemOverview();
    res.json({ success: true, data: overview });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/metrics', async (req, res) => {
  try {
    const metrics = await systemMonitor.getSystemMetrics();
    res.json({ success: true, data: metrics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/status', async (req, res) => {
  try {
    const status = await systemMonitor.getSystemStatus();
    res.json({ success: true, data: status });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Security APIs
app.get('/security/policies', async (req, res) => {
  try {
    const policies = await integrationManager.getSecurityPolicies();
    res.json({ success: true, data: policies });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/security/policies', async (req, res) => {
  try {
    const policy = await integrationManager.createSecurityPolicy(req.body);
    res.status(201).json({ success: true, data: policy });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Monitoring APIs
app.get('/monitoring/alerts', async (req, res) => {
  try {
    const alerts = await systemMonitor.getAlerts();
    res.json({ success: true, data: alerts });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/monitoring/logs', async (req, res) => {
  try {
    const { limit = 100, offset = 0, level, module } = req.query;
    const logs = await systemMonitor.getLogs({
      limit: Number(limit),
      offset: Number(offset),
      level: level as string,
      module: module as string,
    });
    res.json({ success: true, data: logs });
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
  console.log(`Meta Integration OS API running on port ${PORT}`);
});

export default app;
