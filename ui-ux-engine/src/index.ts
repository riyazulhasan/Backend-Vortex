import express from 'express';
import cors from 'cors';
import { DatabaseManager } from './database.js';
import { DesignSystemManager } from './design-system-manager.js';
import { ThemeManager } from './theme-manager.js';
import { ComponentManager } from './component-manager.js';

const app = express();
const PORT = process.env.PORT || 3008;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize services
const db = new DatabaseManager();
const designSystemManager = new DesignSystemManager(db);
const themeManager = new ThemeManager(db);
const componentManager = new ComponentManager(db);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'ui-ux-engine', timestamp: new Date().toISOString() });
});

// Design System APIs
app.get('/design-systems', async (req, res) => {
  try {
    const designSystems = await designSystemManager.getAllDesignSystems();
    res.json({ success: true, data: designSystems });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/design-systems/:id', async (req, res) => {
  try {
    const designSystem = await designSystemManager.getDesignSystem(req.params.id);
    if (!designSystem) {
      return res.status(404).json({ success: false, error: 'Design system not found' });
    }
    res.json({ success: true, data: designSystem });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/design-systems', async (req, res) => {
  try {
    const designSystem = await designSystemManager.createDesignSystem(req.body);
    res.status(201).json({ success: true, data: designSystem });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/design-systems/:id', async (req, res) => {
  try {
    const designSystem = await designSystemManager.updateDesignSystem(req.params.id, req.body);
    res.json({ success: true, data: designSystem });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Theme Management APIs
app.get('/themes', async (req, res) => {
  try {
    const themes = await themeManager.getAllThemes();
    res.json({ success: true, data: themes });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/themes/:id', async (req, res) => {
  try {
    const theme = await themeManager.getTheme(req.params.id);
    if (!theme) {
      return res.status(404).json({ success: false, error: 'Theme not found' });
    }
    res.json({ success: true, data: theme });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/themes', async (req, res) => {
  try {
    const theme = await themeManager.createTheme(req.body);
    res.status(201).json({ success: true, data: theme });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/themes/:id', async (req, res) => {
  try {
    const theme = await themeManager.updateTheme(req.params.id, req.body);
    res.json({ success: true, data: theme });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Component Management APIs
app.get('/components', async (req, res) => {
  try {
    const { category, limit = 50, offset = 0 } = req.query;
    const components = await componentManager.getComponents({
      category: category as string,
      limit: Number(limit),
      offset: Number(offset),
    });
    res.json({ success: true, data: components });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/components/:id', async (req, res) => {
  try {
    const component = await componentManager.getComponent(req.params.id);
    if (!component) {
      return res.status(404).json({ success: false, error: 'Component not found' });
    }
    res.json({ success: true, data: component });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/components', async (req, res) => {
  try {
    const component = await componentManager.createComponent(req.body);
    res.status(201).json({ success: true, data: component });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/components/:id', async (req, res) => {
  try {
    const component = await componentManager.updateComponent(req.params.id, req.body);
    res.json({ success: true, data: component });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Layout Management APIs
app.get('/layouts', async (req, res) => {
  try {
    const layouts = await designSystemManager.getAllLayouts();
    res.json({ success: true, data: layouts });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/layouts', async (req, res) => {
  try {
    const layout = await designSystemManager.createLayout(req.body);
    res.status(201).json({ success: true, data: layout });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Accessibility APIs
app.get('/accessibility/guidelines', async (req, res) => {
  try {
    const guidelines = await designSystemManager.getAccessibilityGuidelines();
    res.json({ success: true, data: guidelines });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/accessibility/audit', async (req, res) => {
  try {
    const { componentId, url } = req.body;
    const audit = await designSystemManager.auditAccessibility(componentId, url);
    res.json({ success: true, data: audit });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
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
  console.log(`UI/UX Engine API running on port ${PORT}`);
});

export default app;
