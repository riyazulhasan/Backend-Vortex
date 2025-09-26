import 'dotenv/config';
import express from 'express'
import cors from 'cors'
import { v4 as uuidv4 } from 'uuid'
import workspaceRoutes from './routes/workspace'

const app = express()
const PORT = process.env.PORT || 3010

// CORS configuration
const corsOptions = {
  origin: [
    'http://localhost:3000',
    'http://localhost:3004',
    'http://192.168.1.60:3000',
    'http://192.168.1.60:3004',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3004',
    'http://localhost:3009',
    'http://192.168.1.60:3009',
    'http://127.0.0.1:3009'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}

app.use(cors(corsOptions))
app.use(express.json())

// Use workspace routes
app.use('/api/workspace', workspaceRoutes)

// Middleware for request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`)
  next()
})

// Mock data for prompt engine metrics
let promptMetrics = {
  clarity: 85,
  specificity: 78,
  effectiveness: 92,
  coherence: 88,
  lastUpdated: new Date().toISOString()
}

// Mock data for prompt templates
const promptTemplates = [
  {
    id: "meta-prompt",
    name: "Meta-Prompt Generator",
    category: "Meta-Engineering",
    description: "Generate prompts that create other prompts with specific characteristics",
    template: "Create a prompt that will generate {output_type} with the following characteristics: {characteristics}. The prompt should be {complexity_level} and optimized for {target_model}.",
    parameters: ["output_type", "characteristics", "complexity_level", "target_model"],
    usage: 156,
    rating: 4.8,
    difficulty: "Advanced",
    tags: ["meta", "generation", "advanced"],
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Create a prompt that will generate marketing copy with the following characteristics: persuasive, data-driven, and engaging. The prompt should be intermediate and optimized for GPT-4."
    ]
  },
  {
    id: "chain-of-thought",
    name: "Chain of Thought Reasoning",
    category: "Reasoning",
    description: "Structure complex reasoning tasks with step-by-step thinking",
    template: "Let's think step by step about {problem}. First, identify the key components: {components}. Then, analyze each step: {analysis_steps}. Finally, synthesize the solution.",
    parameters: ["problem", "components", "analysis_steps"],
    usage: 234,
    rating: 4.9,
    difficulty: "Intermediate",
    tags: ["reasoning", "step-by-step", "analysis"],
    createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Let's think step by step about solving this math problem: 2x + 5 = 13. First, identify the key components: variable x, coefficient 2, constant 5, and result 13. Then, analyze each step: subtract 5 from both sides, divide by 2. Finally, synthesize the solution: x = 4."
    ]
  },
  {
    id: "few-shot-learning",
    name: "Few-Shot Learning Template",
    category: "Learning",
    description: "Provide examples to guide AI behavior and output format",
    template: "Here are examples of {task_type}:\n\nExample 1: {example_1}\nExample 2: {example_2}\nExample 3: {example_3}\n\nNow, apply this pattern to: {new_input}",
    parameters: ["task_type", "example_1", "example_2", "example_3", "new_input"],
    usage: 189,
    rating: 4.7,
    difficulty: "Beginner",
    tags: ["learning", "examples", "pattern"],
    createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Here are examples of email responses:\n\nExample 1: Thank you for your inquiry. I'll get back to you within 24 hours.\nExample 2: I appreciate your feedback. Let me address your concerns.\nExample 3: I'm excited to work with you on this project.\n\nNow, apply this pattern to: responding to a complaint about delayed delivery"
    ]
  },
  {
    id: "code-gen",
    name: "Code Generation Template",
    category: "Programming",
    description: "Generate code with specific requirements and constraints",
    template: "Write {language} code that {requirement}. Include {features}. Follow {style_guide} and ensure {quality_checks}.",
    parameters: ["language", "requirement", "features", "style_guide", "quality_checks"],
    usage: 312,
    rating: 4.6,
    difficulty: "Intermediate",
    tags: ["programming", "code", "development"],
    createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Write Python code that sorts a list of numbers. Include error handling and type hints. Follow PEP 8 style guide and ensure the function is well-documented."
    ]
  },
  {
    id: "creative-writing",
    name: "Creative Writing Assistant",
    category: "Creative",
    description: "Generate creative content with specific tone and style",
    template: "Write a {content_type} about {topic} in a {tone} style. Include {elements} and aim for {target_audience}.",
    parameters: ["content_type", "topic", "tone", "elements", "target_audience"],
    usage: 145,
    rating: 4.5,
    difficulty: "Beginner",
    tags: ["creative", "writing", "content"],
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Write a short story about artificial intelligence in a mysterious style. Include plot twists and character development and aim for science fiction enthusiasts."
    ]
  },
  {
    id: "data-analysis",
    name: "Data Analysis Template",
    category: "Analytics",
    description: "Structure data analysis tasks with clear methodology",
    template: "Analyze the following {data_type} data: {data_description}. Focus on {analysis_goals}. Provide insights on {key_metrics} and suggest {recommendations}.",
    parameters: ["data_type", "data_description", "analysis_goals", "key_metrics", "recommendations"],
    usage: 98,
    rating: 4.4,
    difficulty: "Advanced",
    tags: ["data", "analysis", "insights"],
    createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Analyze the following sales data: Q4 2023 revenue figures. Focus on identifying trends and patterns. Provide insights on conversion rates and suggest strategies for improvement."
    ]
  },
  {
    id: "problem-solving",
    name: "Problem Solving Framework",
    category: "Problem-Solving",
    description: "Systematic approach to breaking down complex problems",
    template: "Problem: {problem_statement}\n\nContext: {context}\nConstraints: {constraints}\n\nApproach:\n1. Define the problem clearly\n2. Identify root causes\n3. Generate potential solutions\n4. Evaluate options\n5. Implement best solution\n\nExpected outcome: {expected_outcome}",
    parameters: ["problem_statement", "context", "constraints", "expected_outcome"],
    usage: 167,
    rating: 4.7,
    difficulty: "Intermediate",
    tags: ["problem-solving", "framework", "systematic"],
    createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Problem: Customer satisfaction scores have dropped by 15% this quarter\n\nContext: E-commerce platform with 100k+ users\nConstraints: Limited budget, 30-day timeline\n\nApproach:\n1. Define the problem clearly\n2. Identify root causes\n3. Generate potential solutions\n4. Evaluate options\n5. Implement best solution\n\nExpected outcome: Increase satisfaction scores by 20%"
    ]
  },
  {
    id: "content-optimization",
    name: "Content Optimization Template",
    category: "Marketing",
    description: "Optimize content for specific platforms and audiences",
    template: "Optimize this {content_type} for {platform}: {content}\n\nTarget audience: {audience}\nGoals: {goals}\nTone: {tone}\nLength: {length}\n\nInclude: {requirements}\nAvoid: {avoid_elements}",
    parameters: ["content_type", "platform", "content", "audience", "goals", "tone", "length", "requirements", "avoid_elements"],
    usage: 203,
    rating: 4.6,
    difficulty: "Intermediate",
    tags: ["marketing", "optimization", "content"],
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    author: "VORTEX AI",
    isOfficial: true,
    examples: [
      "Optimize this blog post for LinkedIn: 'The Future of AI in Business'\n\nTarget audience: Business professionals and tech enthusiasts\nGoals: Drive engagement and thought leadership\nTone: Professional yet accessible\nLength: 800-1000 words\n\nInclude: Data points, case studies, actionable insights\nAvoid: Technical jargon, overly promotional language"
    ]
  }
]

// Mock data for optimization history
let optimizationHistory = [
  {
    id: uuidv4(),
    original: "Write a story about a cat",
    optimized: "Write a compelling short story about a mysterious black cat who discovers a hidden portal in an old bookstore, focusing on themes of curiosity, adventure, and the supernatural. Include vivid sensory details, character development, and a satisfying resolution.",
    improvements: ["Added specific setting", "Enhanced character details", "Included thematic elements", "Specified story structure"],
    score: 92,
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    metrics: {
      clarity: 88,
      specificity: 95,
      effectiveness: 90,
      coherence: 92
    }
  },
  {
    id: uuidv4(),
    original: "Explain machine learning",
    optimized: "Provide a comprehensive explanation of machine learning, covering supervised learning (with examples like linear regression and decision trees), unsupervised learning (clustering and dimensionality reduction), and reinforcement learning. Include practical applications in healthcare, finance, and technology, and explain key concepts like training data, model validation, and overfitting.",
    improvements: ["Added specific learning types", "Included practical examples", "Enhanced technical depth", "Structured explanation"],
    score: 89,
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    metrics: {
      clarity: 85,
      specificity: 92,
      effectiveness: 88,
      coherence: 90
    }
  }
]

// Mock data for prompt engineering workspace
let workspaceData = {
  activePrompts: 12,
  totalOptimizations: 156,
  averageScore: 87.5,
  templatesUsed: 8,
  lastActivity: new Date().toISOString(),
  recentActivity: [
    {
      id: uuidv4(),
      type: "optimization",
      prompt: "Write a product description",
      score: 91,
      timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      type: "template_used",
      template: "Meta-Prompt Generator",
      timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      type: "optimization",
      prompt: "Explain quantum computing",
      score: 88,
      timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString()
    }
  ]
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'prompt-engine',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  })
})

// Get prompt engine metrics
app.get('/api/metrics', (req, res) => {
  try {
    // Simulate some variation in metrics
    const variation = () => Math.random() * 4 - 2 // -2 to +2
    
    const metrics = {
      clarity: Math.max(0, Math.min(100, promptMetrics.clarity + variation())),
      specificity: Math.max(0, Math.min(100, promptMetrics.specificity + variation())),
      effectiveness: Math.max(0, Math.min(100, promptMetrics.effectiveness + variation())),
      coherence: Math.max(0, Math.min(100, promptMetrics.coherence + variation())),
      lastUpdated: new Date().toISOString(),
      trends: {
        clarity: promptMetrics.clarity > 85 ? '+' : '-',
        specificity: promptMetrics.specificity > 78 ? '+' : '-',
        effectiveness: promptMetrics.effectiveness > 92 ? '+' : '-',
        coherence: promptMetrics.coherence > 88 ? '+' : '-'
      }
    }
    
    res.json({
      success: true,
      data: metrics
    })
  } catch (error) {
    console.error('Error fetching metrics:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch metrics'
    })
  }
})

// Get prompt templates with filtering and search
app.get('/api/templates', (req, res) => {
  try {
    const { category, difficulty, search, sortBy = 'usage', order = 'desc' } = req.query
    
    let filteredTemplates = [...promptTemplates]
    
    // Filter by category
    if (category && category !== 'all') {
      filteredTemplates = filteredTemplates.filter(template => 
        template.category.toLowerCase() === category.toLowerCase()
      )
    }
    
    // Filter by difficulty
    if (difficulty && difficulty !== 'all') {
      filteredTemplates = filteredTemplates.filter(template => 
        template.difficulty.toLowerCase() === difficulty.toLowerCase()
      )
    }
    
    // Search by name, description, or tags
    if (search) {
      const searchTerm = search.toString().toLowerCase()
      filteredTemplates = filteredTemplates.filter(template => 
        template.name.toLowerCase().includes(searchTerm) ||
        template.description.toLowerCase().includes(searchTerm) ||
        template.tags.some(tag => tag.toLowerCase().includes(searchTerm))
      )
    }
    
    // Sort templates
    filteredTemplates.sort((a, b) => {
      let aValue, bValue
      
      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase()
          bValue = b.name.toLowerCase()
          break
        case 'rating':
          aValue = a.rating
          bValue = b.rating
          break
        case 'usage':
          aValue = a.usage
          bValue = b.usage
          break
        case 'created':
          aValue = new Date(a.createdAt).getTime()
          bValue = new Date(b.createdAt).getTime()
          break
        default:
          aValue = a.usage
          bValue = b.usage
      }
      
      if (order === 'asc') {
        return aValue > bValue ? 1 : -1
      } else {
        return aValue < bValue ? 1 : -1
      }
    })
    
    // Get categories for filter options
    const categories = [...new Set(promptTemplates.map(t => t.category))]
    const difficulties = [...new Set(promptTemplates.map(t => t.difficulty))]
    
    res.json({
      success: true,
      data: filteredTemplates,
      meta: {
        total: filteredTemplates.length,
        categories,
        difficulties,
        filters: {
          category: category || 'all',
          difficulty: difficulty || 'all',
          search: search || '',
          sortBy,
          order
        }
      }
    })
  } catch (error) {
    console.error('Error fetching templates:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch templates'
    })
  }
})

// Get single template by ID
app.get('/api/templates/:id', (req, res) => {
  try {
    const { id } = req.params
    const template = promptTemplates.find(t => t.id === id)
    
    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      })
    }
    
    res.json({
      success: true,
      data: template
    })
  } catch (error) {
    console.error('Error fetching template:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch template'
    })
  }
})

// Use template (fill in parameters)
app.post('/api/templates/:id/use', (req, res) => {
  try {
    const { id } = req.params
    const { parameters } = req.body
    
    const template = promptTemplates.find(t => t.id === id)
    
    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      })
    }
    
    // Fill in the template with provided parameters
    let filledTemplate = template.template
    
    // Replace parameters in the template
    template.parameters.forEach(param => {
      const value = parameters[param] || `{${param}}`
      const regex = new RegExp(`{${param}}`, 'g')
      filledTemplate = filledTemplate.replace(regex, value)
    })
    
    // Update usage count
    template.usage += 1
    
    res.json({
      success: true,
      data: {
        filledTemplate,
        originalTemplate: template,
        parameters
      }
    })
  } catch (error) {
    console.error('Error using template:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to use template'
    })
  }
})

// Get template categories
app.get('/api/templates/categories', (req, res) => {
  try {
    const categories = [...new Set(promptTemplates.map(t => t.category))]
    const categoryStats = categories.map(category => {
      const templates = promptTemplates.filter(t => t.category === category)
      return {
        name: category,
        count: templates.length,
        totalUsage: templates.reduce((sum, t) => sum + t.usage, 0),
        avgRating: templates.reduce((sum, t) => sum + t.rating, 0) / templates.length
      }
    })
    
    res.json({
      success: true,
      data: categoryStats
    })
  } catch (error) {
    console.error('Error fetching categories:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch categories'
    })
  }
})

// Get optimization history
app.get('/api/history', (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10
    const offset = parseInt(req.query.offset as string) || 0
    
    const paginatedHistory = optimizationHistory
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(offset, offset + limit)
    
    res.json({
      success: true,
      data: paginatedHistory,
      pagination: {
        total: optimizationHistory.length,
        limit,
        offset,
        hasMore: offset + limit < optimizationHistory.length
      }
    })
  } catch (error) {
    console.error('Error fetching history:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch history'
    })
  }
})

// Optimize a prompt
app.post('/api/optimize', (req, res) => {
  try {
    const { prompt, optimizationType = 'general' } = req.body
    
    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: 'Prompt is required'
      })
    }
    
    // Simulate optimization process
    const optimizedPrompt = simulateOptimization(prompt, optimizationType)
    const metrics = calculatePromptMetrics(optimizedPrompt)
    
    const optimizationResult = {
      id: uuidv4(),
      original: prompt,
      optimized: optimizedPrompt,
      improvements: generateImprovements(prompt, optimizedPrompt),
      score: Math.round(metrics.overall),
      timestamp: new Date().toISOString(),
      metrics
    }
    
    // Add to history
    optimizationHistory.unshift(optimizationResult)
    
    // Keep only last 100 optimizations
    if (optimizationHistory.length > 100) {
      optimizationHistory = optimizationHistory.slice(0, 100)
    }
    
    res.json({
      success: true,
      data: optimizationResult
    })
  } catch (error) {
    console.error('Error optimizing prompt:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to optimize prompt'
    })
  }
})

// Get workspace data
app.get('/api/workspace', (req, res) => {
  try {
    // Simulate some variation in workspace data
    const variation = () => Math.random() * 2 - 1 // -1 to +1
    
    const workspace = {
      ...workspaceData,
      activePrompts: Math.max(0, workspaceData.activePrompts + Math.round(variation())),
      averageScore: Math.max(0, Math.min(100, workspaceData.averageScore + variation())),
      lastActivity: new Date().toISOString()
    }
    
    res.json({
      success: true,
      data: workspace
    })
  } catch (error) {
    console.error('Error fetching workspace data:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace data'
    })
  }
})

// Get workspace projects
app.get('/api/workspace/projects', (req, res) => {
  try {
    const projects = [
      {
        id: uuidv4(),
        name: "AI Content Generation",
        description: "Advanced prompt engineering for content creation",
        status: "active",
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        lastModified: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        promptCount: 15,
        averageScore: 87.5,
        tags: ["content", "generation", "ai"],
        templates: ["creative-writing", "code-gen"]
      },
      {
        id: uuidv4(),
        name: "Customer Support Automation",
        description: "Optimized prompts for customer service responses",
        status: "active",
        createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
        lastModified: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
        promptCount: 23,
        averageScore: 92.1,
        tags: ["support", "automation", "customer"],
        templates: ["few-shot-learning", "chain-of-thought"]
      },
      {
        id: uuidv4(),
        name: "Data Analysis Assistant",
        description: "Prompts for data interpretation and analysis",
        status: "draft",
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        lastModified: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        promptCount: 8,
        averageScore: 79.3,
        tags: ["data", "analysis", "assistant"],
        templates: ["meta-prompt", "code-gen"]
      }
    ]
    
    res.json({
      success: true,
      data: projects
    })
  } catch (error) {
    console.error('Error fetching workspace projects:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace projects'
    })
  }
})

// Get workspace analytics
app.get('/api/workspace/analytics', (req, res) => {
  try {
    const analytics = {
      overview: {
        totalProjects: 3,
        activeProjects: 2,
        totalPrompts: 46,
        averageScore: 86.3,
        optimizationRate: 78.5
      },
      performance: {
        weeklyOptimizations: [12, 15, 18, 22, 19, 25, 21],
        scoreTrend: [82, 84, 86, 87, 85, 88, 86],
        templateUsage: {
          "meta-prompt": 8,
          "chain-of-thought": 12,
          "few-shot-learning": 6,
          "code-gen": 15,
          "creative-writing": 5
        }
      },
      insights: [
        {
          type: "improvement",
          message: "Your clarity scores have improved by 15% this week",
          impact: "high"
        },
        {
          type: "suggestion",
          message: "Consider using the Meta-Prompt template for complex tasks",
          impact: "medium"
        },
        {
          type: "achievement",
          message: "You've reached 100+ optimizations this month!",
          impact: "high"
        }
      ]
    }
    
    res.json({
      success: true,
      data: analytics
    })
  } catch (error) {
    console.error('Error fetching workspace analytics:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace analytics'
    })
  }
})

// Get workspace settings
app.get('/api/workspace/settings', (req, res) => {
  try {
    const settings = {
      preferences: {
        autoOptimize: true,
        notifications: {
          email: true,
          browser: false,
          weekly: true
        },
        defaultTemplate: "meta-prompt",
        optimizationLevel: "balanced"
      },
      integrations: {
        openai: {
          enabled: true,
          model: "gpt-4",
          temperature: 0.7
        },
        anthropic: {
          enabled: false,
          model: "claude-3",
          temperature: 0.5
        }
      },
      workspace: {
        name: "My Prompt Workspace",
        description: "Advanced prompt processing and optimization",
        theme: "dark",
        language: "en"
      }
    }
    
    res.json({
      success: true,
      data: settings
    })
  } catch (error) {
    console.error('Error fetching workspace settings:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace settings'
    })
  }
})

// Update workspace settings
app.put('/api/workspace/settings', (req, res) => {
  try {
    const { preferences, integrations, workspace } = req.body
    
    // In a real application, you would save these settings to a database
    console.log('Updating workspace settings:', { preferences, integrations, workspace })
    
    res.json({
      success: true,
      message: 'Settings updated successfully',
      data: {
        preferences: preferences || {},
        integrations: integrations || {},
        workspace: workspace || {}
      }
    })
  } catch (error) {
    console.error('Error updating workspace settings:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to update workspace settings'
    })
  }
})

// Create new workspace project
app.post('/api/workspace/projects', (req, res) => {
  try {
    const { name, description, tags = [] } = req.body
    
    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Project name is required'
      })
    }
    
    const newProject = {
      id: uuidv4(),
      name,
      description: description || '',
      status: 'draft',
      createdAt: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      promptCount: 0,
      averageScore: 0,
      tags,
      templates: []
    }
    
    res.json({
      success: true,
      data: newProject,
      message: 'Project created successfully'
    })
  } catch (error) {
    console.error('Error creating workspace project:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to create workspace project'
    })
  }
})

// Get workspace templates
app.get('/api/workspace/templates', (req, res) => {
  try {
    const customTemplates = [
      {
        id: uuidv4(),
        name: "Custom Business Email",
        category: "Communication",
        description: "Professional email generation template",
        template: "Write a professional business email about {topic} to {recipient}. The tone should be {tone} and include {requirements}.",
        parameters: ["topic", "recipient", "tone", "requirements"],
        usage: 25,
        rating: 4.8,
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        isCustom: true
      },
      {
        id: uuidv4(),
        name: "Technical Documentation",
        category: "Documentation",
        description: "Generate technical documentation for APIs",
        template: "Create comprehensive technical documentation for {api_name} API. Include endpoints, parameters, examples, and error handling.",
        parameters: ["api_name"],
        usage: 18,
        rating: 4.6,
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        isCustom: true
      }
    ]
    
    res.json({
      success: true,
      data: customTemplates
    })
  } catch (error) {
    console.error('Error fetching workspace templates:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch workspace templates'
    })
  }
})

// Create custom template
app.post('/api/workspace/templates', (req, res) => {
  try {
    const { name, category, description, template, parameters = [] } = req.body
    
    if (!name || !template) {
      return res.status(400).json({
        success: false,
        error: 'Template name and content are required'
      })
    }
    
    const newTemplate = {
      id: uuidv4(),
      name,
      category: category || 'Custom',
      description: description || '',
      template,
      parameters,
      usage: 0,
      rating: 0,
      createdAt: new Date().toISOString(),
      isCustom: true
    }
    
    res.json({
      success: true,
      data: newTemplate,
      message: 'Template created successfully'
    })
  } catch (error) {
    console.error('Error creating custom template:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to create custom template'
    })
  }
})

// Update metrics (for testing)
app.post('/api/metrics/update', (req, res) => {
  try {
    const { clarity, specificity, effectiveness, coherence } = req.body
    
    if (clarity !== undefined) promptMetrics.clarity = Math.max(0, Math.min(100, clarity))
    if (specificity !== undefined) promptMetrics.specificity = Math.max(0, Math.min(100, specificity))
    if (effectiveness !== undefined) promptMetrics.effectiveness = Math.max(0, Math.min(100, effectiveness))
    if (coherence !== undefined) promptMetrics.coherence = Math.max(0, Math.min(100, coherence))
    
    promptMetrics.lastUpdated = new Date().toISOString()
    
    res.json({
      success: true,
      data: promptMetrics
    })
  } catch (error) {
    console.error('Error updating metrics:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to update metrics'
    })
  }
})

// Helper functions
function simulateOptimization(prompt: string, type: string): string {
  const optimizations = {
    clarity: () => addClarity(prompt),
    specificity: () => addSpecificity(prompt),
    effectiveness: () => addEffectiveness(prompt),
    coherence: () => addCoherence(prompt),
    general: () => addGeneralImprovements(prompt)
  }
  
  return optimizations[type as keyof typeof optimizations]?.() || addGeneralImprovements(prompt)
}

function addClarity(prompt: string): string {
  return `Please provide a clear and well-structured response to the following request: ${prompt}. Ensure your answer is easy to understand and follows a logical flow.`
}

function addSpecificity(prompt: string): string {
  return `${prompt}. Please be specific and detailed in your response, including relevant examples, data points, and concrete details where applicable.`
}

function addEffectiveness(prompt: string): string {
  return `${prompt}. Focus on providing actionable, practical, and immediately useful information that directly addresses the core question or request.`
}

function addCoherence(prompt: string): string {
  return `${prompt}. Ensure your response is well-organized, logically structured, and maintains consistency throughout.`
}

function addGeneralImprovements(prompt: string): string {
  return `Please provide a comprehensive and well-structured response to: ${prompt}. Include specific details, examples where relevant, and ensure your answer is clear, actionable, and logically organized.`
}

function calculatePromptMetrics(prompt: string) {
  const wordCount = prompt.split(' ').length
  const sentenceCount = prompt.split(/[.!?]+/).length - 1
  const avgWordsPerSentence = wordCount / Math.max(sentenceCount, 1)
  
  // Calculate metrics based on prompt characteristics
  const clarity = Math.min(100, Math.max(60, 100 - (avgWordsPerSentence - 15) * 2))
  const specificity = Math.min(100, Math.max(50, wordCount * 0.5))
  const effectiveness = Math.min(100, Math.max(70, 80 + Math.random() * 20))
  const coherence = Math.min(100, Math.max(60, 90 - Math.abs(avgWordsPerSentence - 12) * 3))
  
  return {
    clarity: Math.round(clarity),
    specificity: Math.round(specificity),
    effectiveness: Math.round(effectiveness),
    coherence: Math.round(coherence),
    overall: Math.round((clarity + specificity + effectiveness + coherence) / 4)
  }
}

function generateImprovements(original: string, optimized: string): string[] {
  const improvements = []
  
  if (optimized.length > original.length * 1.2) {
    improvements.push("Added more detail and specificity")
  }
  
  if (optimized.includes("Please") || optimized.includes("ensure")) {
    improvements.push("Enhanced clarity and structure")
  }
  
  if (optimized.includes("specific") || optimized.includes("detailed")) {
    improvements.push("Increased specificity")
  }
  
  if (optimized.includes("actionable") || optimized.includes("practical")) {
    improvements.push("Improved effectiveness")
  }
  
  if (optimized.includes("logically") || optimized.includes("organized")) {
    improvements.push("Enhanced coherence")
  }
  
  if (improvements.length === 0) {
    improvements.push("General prompt enhancement")
  }
  
  return improvements
}

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err)
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  })
})

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  })
})

app.listen(PORT, () => {
  console.log(`Prompt Engine service listening on port ${PORT}`)
})
