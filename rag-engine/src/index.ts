import 'dotenv/config';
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

// Search documents endpoint
app.post('/api/search', (req, res) => {
  try {
    const { query, knowledgeBaseId } = req.body
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Query is required'
      })
    }
    
    // Mock search results
    const searchResults = [
      {
        id: uuidv4(),
        title: `Search result for "${query}"`,
        content: `This is a mock search result for the query "${query}". The content would contain relevant information based on the search query.`,
        relevance: Math.floor(Math.random() * 20) + 80, // 80-100
        knowledgeBase: knowledgeBaseId || 'general',
        timestamp: new Date().toISOString(),
        metadata: {
          source: 'document.pdf',
          page: Math.floor(Math.random() * 50) + 1,
          section: 'Introduction'
        }
      },
      {
        id: uuidv4(),
        title: `Related information about ${query}`,
        content: `Additional context and information related to "${query}". This would be another relevant document or section.`,
        relevance: Math.floor(Math.random() * 15) + 75, // 75-90
        knowledgeBase: knowledgeBaseId || 'general',
        timestamp: new Date().toISOString(),
        metadata: {
          source: 'research-paper.pdf',
          page: Math.floor(Math.random() * 30) + 1,
          section: 'Methodology'
        }
      }
    ]
    
    res.json({
      success: true,
      data: {
        results: searchResults,
        total: searchResults.length,
        query,
        knowledgeBaseId: knowledgeBaseId || 'general',
        searchTime: Math.floor(Math.random() * 50) + 150 // 150-200ms
      }
    })
  } catch (error) {
    console.error('Error searching documents:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to search documents'
    })
  }
})

// Additional endpoints for frontend compatibility
app.get('/documents', (req, res) => {
  try {
    // Mock documents data
    const documents = [
      {
        id: uuidv4(),
        title: 'Machine Learning Fundamentals',
        type: 'PDF',
        size: '2.4 MB',
        status: 'indexed',
        createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
        lastModified: new Date(Date.now() - 3600000).toISOString(),
        knowledgeBase: 'general',
        tags: ['machine-learning', 'fundamentals', 'ai']
      },
      {
        id: uuidv4(),
        title: 'React Development Guide',
        type: 'Markdown',
        size: '1.2 MB',
        status: 'indexed',
        createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
        lastModified: new Date(Date.now() - 7200000).toISOString(),
        knowledgeBase: 'technical',
        tags: ['react', 'frontend', 'javascript']
      },
      {
        id: uuidv4(),
        title: 'Database Design Patterns',
        type: 'DOCX',
        size: '3.1 MB',
        status: 'indexing',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        lastModified: new Date(Date.now() - 1800000).toISOString(),
        knowledgeBase: 'technical',
        tags: ['database', 'design', 'patterns']
      }
    ]
    
    res.json({
      success: true,
      data: documents
    })
  } catch (error) {
    console.error('Error fetching documents:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to fetch documents'
    })
  }
})

app.get('/knowledge-bases', (req, res) => {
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

app.post('/query', (req, res) => {
  try {
    const { query, knowledgeBaseId, limit = 10 } = req.body
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Query is required'
      })
    }
    
    // Mock query results
    const results = [
      {
        id: uuidv4(),
        content: `Search result for "${query}" in knowledge base ${knowledgeBaseId || 'general'}`,
        relevance: Math.floor(Math.random() * 20) + 80,
        source: 'document.pdf',
        page: Math.floor(Math.random() * 50) + 1,
        timestamp: new Date().toISOString()
      }
    ]
    
    res.json({
      success: true,
      data: {
        results: results.slice(0, limit),
        total: results.length,
        query,
        knowledgeBaseId: knowledgeBaseId || 'general'
      }
    })
  } catch (error) {
    console.error('Error processing query:', error)
    res.status(500).json({
      success: false,
      error: 'Failed to process query'
    })
  }
})

// Start server
app.listen(PORT, () => {
  console.log(`🚀 RAG Engine service running on port ${PORT}`)
  console.log(`📊 Health check: http://localhost:${PORT}/health`)
  console.log(`🔧 API endpoints: http://localhost:${PORT}/api/*`)
})
