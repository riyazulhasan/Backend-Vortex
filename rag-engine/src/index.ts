import express from 'express'
import cors from 'cors'
import { v4 as uuidv4 } from 'uuid'

const app = express()
const PORT = process.env.PORT || 3012

// CORS configuration
const corsOptions = {
  origin: [
    'http://localhost:3004',
    'http://localhost:3000',
    'http://127.0.0.1:3004',
    'http://127.0.0.1:3000',
    'http://192.168.1.60:3004',
    'http://192.168.1.60:3000'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}

app.use(cors(corsOptions))
app.use(express.json())

// Mock data for RAG Engine
let ragMetrics = {
  totalDocuments: 2595,
  knowledgeBases: 3,
  avgRelevance: 91,
  querySpeed: 210,
  totalQueries: 1247,
  successRate: 96,
  cacheHitRate: 87,
  indexedDocuments: 2048,
  pendingDocuments: 547
}

let knowledgeBases = [
  {
    id: 'general',
    name: 'General Knowledge',
    description: 'Comprehensive general knowledge base',
    documents: 1247,
    size: '2.4 GB',
    lastUpdated: new Date(Date.now() - 3600000).toISOString(),
    status: 'active',
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    tags: ['general', 'knowledge', 'reference'],
    indexingProgress: 100
  },
  {
    id: 'technical',
    name: 'Technical Documentation',
    description: 'Programming and technical resources',
    documents: 892,
    size: '1.8 GB',
    lastUpdated: new Date(Date.now() - 7200000).toISOString(),
    status: 'active',
    createdAt: new Date(Date.now() - 86400000 * 45).toISOString(),
    tags: ['programming', 'technical', 'documentation'],
    indexingProgress: 100
  },
  {
    id: 'research',
    name: 'Research Papers',
    description: 'Academic and research publications',
    documents: 456,
    size: '3.1 GB',
    lastUpdated: new Date(Date.now() - 1800000).toISOString(),
    status: 'indexing',
    createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
    tags: ['research', 'academic', 'papers'],
    indexingProgress: 67
  }
]

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'RAG Engine',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  })
})

// Get RAG metrics
app.get('/api/metrics', (req, res) => {
  try {
    const metrics = [
      {
        id: 'total-documents',
        label: 'Total Documents',
        value: ragMetrics.totalDocuments.toLocaleString(),
        trend: '+127',
        description: 'Indexed documents',
        icon: 'Database',
        color: 'blue'
      },
      {
        id: 'knowledge-bases',
        label: 'Knowledge Bases',
        value: ragMetrics.knowledgeBases.toString(),
        trend: '+1',
        description: 'Active collections',
        icon: 'BookOpen',
        color: 'green'
      },
      {
        id: 'avg-relevance',
        label: 'Avg Relevance',
        value: `${ragMetrics.avgRelevance}%`,
        trend: '+2%',
        description: 'Search accuracy',
        icon: 'Target',
        color: 'purple'
      },
      {
        id: 'query-speed',
        label: 'Query Speed',
        value: `${ragMetrics.querySpeed}ms`,
        trend: '-15ms',
        description: 'Average response time',
        icon: 'Zap',
        color: 'orange'
      }
    ]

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

// Get knowledge bases
app.get('/api/knowledge-bases', (req, res) => {
  try {
    res.json({
      success: true,
      data: knowledgeBases
    })
  } catch (error) {
    console.error('Error fetching knowledge bases:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch knowledge bases'
    })
  }
})

// Get analytics
app.get('/api/analytics', (req, res) => {
  try {
    const analytics = {
      metrics: ragMetrics,
      topQueries: [
        { topic: 'Machine Learning', queries: 234 },
        { topic: 'React Development', queries: 189 },
        { topic: 'Database Design', queries: 156 },
        { topic: 'API Development', queries: 142 },
        { topic: 'DevOps', queries: 98 }
      ],
      performance: {
        avgQueryTime: ragMetrics.querySpeed,
        cacheHitRate: ragMetrics.cacheHitRate,
        successRate: ragMetrics.successRate,
        totalQueries: ragMetrics.totalQueries
      },
      documents: {
        total: ragMetrics.totalDocuments,
        indexed: ragMetrics.indexedDocuments,
        pending: ragMetrics.pendingDocuments,
        byType: {
          PDF: 1200,
          Markdown: 800,
          DOCX: 400,
          TXT: 195
        }
      }
    }

    res.json({
      success: true,
      data: analytics
    })
  } catch (error) {
    console.error('Error fetching analytics:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics'
    })
  }
})

// Start server
app.listen(PORT, () => {
  console.log(`🚀 RAG Engine service running on port ${PORT}`)
  console.log(`📊 Health check: http://localhost:${PORT}/health`)
  console.log(`🔧 API endpoints: http://localhost:${PORT}/api/*`)
})
