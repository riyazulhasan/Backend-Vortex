import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { LanguageDetector, LanguageInfo } from './compilers/language-detector';
import { CodeExecutor, ExecutionResult } from './compilers/code-executor';
import { CodeOptimizer, OptimizationResult } from './compilers/optimizer';

const app = express();
const PORT = process.env.PORT || 3011;

// Initialize compilers
const languageDetector = new LanguageDetector();
const codeExecutor = new CodeExecutor();
const codeOptimizer = new CodeOptimizer();

// Middleware
app.use(cors({
  origin: [
    'http://localhost:3004',
    'http://127.0.0.1:3004',
    'http://192.168.1.60:3004',
    'http://localhost:3009',
    'http://127.0.0.1:3009',
    'http://192.168.1.60:3009'
  ],
  credentials: true
}));

app.use(express.json());

// Mock compilation data
const compilationHistory: any[] = [
  {
    id: 'comp-1',
    sourceCode: 'function fibonacci(n) {\n  if (n <= 1) return n;\n  return fibonacci(n - 1) + fibonacci(n - 2);\n}',
    compiledOutput: 'function fibonacci(n) {\n  if (n <= 1) return n;\n  return fibonacci(n - 1) + fibonacci(n - 2);\n}\n\n// Optimized version with memoization\nconst memo = new Map();\nfunction fibonacciOptimized(n) {\n  if (memo.has(n)) return memo.get(n);\n  if (n <= 1) return n;\n  const result = fibonacciOptimized(n - 1) + fibonacciOptimized(n - 2);\n  memo.set(n, result);\n  return result;\n}',
    language: 'javascript',
    optimizationLevel: 'high',
    compilationTime: 245,
    outputSize: 312,
    originalSize: 156,
    compressionRatio: 0.5,
    warnings: [],
    errors: [],
    timestamp: new Date().toISOString(),
    status: 'success'
  },
  {
    id: 'comp-2',
    sourceCode: 'const data = [1, 2, 3, 4, 5];\nconst doubled = data.map(x => x * 2);',
    compiledOutput: 'const data = [1, 2, 3, 4, 5];\nconst doubled = data.map(x => x * 2);\n\n// Optimized with for loop for better performance\nconst data = [1, 2, 3, 4, 5];\nconst doubled = new Array(data.length);\nfor (let i = 0; i < data.length; i++) {\n  doubled[i] = data[i] * 2;\n}',
    language: 'javascript',
    optimizationLevel: 'medium',
    compilationTime: 89,
    outputSize: 198,
    originalSize: 78,
    compressionRatio: 0.39,
    warnings: ['Consider using for loop for better performance'],
    errors: [],
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    status: 'success'
  },
  {
    id: 'comp-3',
    sourceCode: 'class User {\n  constructor(name, email) {\n    this.name = name;\n    this.email = email;\n  }\n}',
    compiledOutput: 'class User {\n  constructor(name, email) {\n    this.name = name;\n    this.email = email;\n  }\n}\n\n// Enhanced with validation and methods\nclass User {\n  constructor(name, email) {\n    this._name = this._validateName(name);\n    this._email = this._validateEmail(email);\n  }\n  \n  _validateName(name) {\n    if (!name || typeof name !== \'string\') {\n      throw new Error(\'Invalid name\');\n    }\n    return name;\n  }\n  \n  _validateEmail(email) {\n    const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;\n    if (!email || !emailRegex.test(email)) {\n      throw new Error(\'Invalid email\');\n    }\n    return email;\n  }\n  \n  get name() { return this._name; }\n  get email() { return this._email; }\n}',
    language: 'javascript',
    optimizationLevel: 'high',
    compilationTime: 156,
    outputSize: 456,
    originalSize: 89,
    compressionRatio: 0.19,
    warnings: [],
    errors: [],
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    status: 'success'
  }
];

const compilationStats = {
  totalCompilations: 47,
  successfulCompilations: 43,
  failedCompilations: 4,
  averageCompilationTime: 189,
  totalSourceLines: 1247,
  totalOutputLines: 2156,
  successRate: 91.5,
  averageOutputSize: 342,
  totalOptimizations: 156,
  languages: {
    javascript: 28,
    typescript: 12,
    python: 5,
    java: 2
  },
  optimizationLevels: {
    low: 8,
    medium: 23,
    high: 16
  }
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'meta-compiler',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Get compilation statistics
app.get('/api/stats', (req, res) => {
  try {
    // Calculate real-time success rate
    const successRate = compilationStats.totalCompilations > 0 
      ? Math.round((compilationStats.successfulCompilations / compilationStats.totalCompilations) * 100 * 10) / 10
      : 0;
    
    const updatedStats = {
      ...compilationStats,
      successRate,
      timestamp: new Date().toISOString()
    };
    
    res.json({
      success: true,
      data: updatedStats
    });
  } catch (error) {
    console.error('Error fetching compilation stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch compilation statistics'
    });
  }
});

// Get real-time statistics for dashboard cards
app.get('/api/stats/cards', (req, res) => {
  try {
    const successRate = compilationStats.totalCompilations > 0 
      ? Math.round((compilationStats.successfulCompilations / compilationStats.totalCompilations) * 100 * 10) / 10
      : 0;
    
    const cards = [
      {
        id: 'total-compilations',
        title: 'Total Compilations',
        value: compilationStats.totalCompilations,
        icon: 'Code',
        color: 'purple',
        trend: '+12%',
        description: 'All time compilations'
      },
      {
        id: 'success-rate',
        title: 'Success Rate',
        value: `${successRate}%`,
        icon: 'CheckCircle',
        color: 'green',
        trend: '+2.3%',
        description: 'Successful compilations'
      },
      {
        id: 'avg-compile-time',
        title: 'Avg. Compile Time',
        value: `${compilationStats.averageCompilationTime}ms`,
        icon: 'Clock',
        color: 'blue',
        trend: '-15ms',
        description: 'Average processing time'
      },
      {
        id: 'total-lines',
        title: 'Total Lines',
        value: compilationStats.totalSourceLines.toLocaleString(),
        icon: 'FileText',
        color: 'orange',
        trend: '+234',
        description: 'Lines of code processed'
      }
    ];
    
    res.json({
      success: true,
      data: cards,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching stats cards:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch statistics cards'
    });
  }
});

// Get compilation history
app.get('/api/history', (req, res) => {
  try {
    const { limit = 10, offset = 0, language, status } = req.query;
    
    let filteredHistory = [...compilationHistory];
    
    if (language && language !== 'all') {
      filteredHistory = filteredHistory.filter(comp => comp.language === language);
    }
    
    if (status && status !== 'all') {
      filteredHistory = filteredHistory.filter(comp => comp.status === status);
    }
    
    const paginatedHistory = filteredHistory
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(Number(offset), Number(offset) + Number(limit));
    
    res.json({
      success: true,
      data: paginatedHistory,
      meta: {
        total: filteredHistory.length,
        limit: Number(limit),
        offset: Number(offset),
        hasMore: Number(offset) + Number(limit) < filteredHistory.length
      }
    });
  } catch (error) {
    console.error('Error fetching compilation history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch compilation history'
    });
  }
});

// Compile and execute source code
app.post('/api/compile', async (req, res) => {
  try {
    const { 
      sourceCode, 
      language: requestedLanguage, 
      optimizationLevel = 'medium',
      execute = true,
      input = '',
      filename 
    } = req.body;
    
    if (!sourceCode || !sourceCode.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Source code is required'
      });
    }
    
    const startTime = Date.now();
    
    // Detect language automatically if not specified
    const detectedLanguage = requestedLanguage 
      ? LanguageDetector.getLanguage(requestedLanguage)
      : LanguageDetector.detectLanguage(sourceCode, filename);
    
    if (!detectedLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Unsupported language or unable to detect language'
      });
    }
    
    let compilationResult: any = {
      id: uuidv4(),
      sourceCode,
      language: detectedLanguage.id,
      languageInfo: detectedLanguage,
      optimizationLevel,
      timestamp: new Date().toISOString(),
      status: 'success'
    };
    
    // Optimize code
    const optimization = codeOptimizer.optimize(
      sourceCode, 
      detectedLanguage, 
      optimizationLevel as 'low' | 'medium' | 'high'
    );
    
    compilationResult.optimizedCode = optimization.optimizedCode;
    compilationResult.optimizations = optimization.optimizations;
    compilationResult.warnings = optimization.warnings;
    compilationResult.performanceGains = optimization.performanceGains;
    
    // Execute code if requested and language supports execution
    if (execute && detectedLanguage.executable) {
      try {
        const executionResult = await codeExecutor.executeCode(
          sourceCode, // Use original source code, not optimized
          detectedLanguage, 
          input
        );
        
        compilationResult.execution = {
          success: executionResult.success,
          output: executionResult.output,
          error: executionResult.error,
          executionTime: executionResult.executionTime,
          exitCode: executionResult.exitCode
        };
        
        compilationResult.status = executionResult.success ? 'success' : 'error';
        
      } catch (executionError) {
        compilationResult.execution = {
          success: false,
          output: '',
          error: executionError instanceof Error ? executionError.message : 'Execution failed',
          executionTime: 0,
          exitCode: 1
        };
        compilationResult.status = 'error';
      }
    } else if (execute && !detectedLanguage.executable) {
      // For non-executable languages, return the processed code
      compilationResult.execution = {
        success: true,
        output: optimization.optimizedCode,
        error: '',
        executionTime: 0,
        exitCode: 0
      };
    } else {
      // If not executing, just return the optimized code
      compilationResult.execution = {
        success: true,
        output: optimization.optimizedCode,
        error: '',
        executionTime: 0,
        exitCode: 0
      };
    }
    
    // Calculate metrics
    const compilationTime = Date.now() - startTime;
    const originalSize = sourceCode.length;
    const outputSize = optimization.optimizedCode.length;
    const compressionRatio = originalSize > 0 ? (1 - outputSize / originalSize) * 100 : 0;
    
    compilationResult.compilationTime = compilationTime;
    compilationResult.originalSize = originalSize;
    compilationResult.outputSize = outputSize;
    compilationResult.compressionRatio = compressionRatio;
    compilationResult.errors = compilationResult.execution?.error ? [compilationResult.execution.error] : [];
    
    // Add to history
    compilationHistory.unshift(compilationResult);
    
    // Update stats
    compilationStats.totalCompilations++;
    if (compilationResult.status === 'success') {
      compilationStats.successfulCompilations++;
    } else {
      compilationStats.failedCompilations++;
    }
    
    // Update average compilation time
    const totalComps = compilationStats.totalCompilations;
    compilationStats.averageCompilationTime = Math.round(
      ((compilationStats.averageCompilationTime * (totalComps - 1)) + compilationTime) / totalComps
    );
    
    compilationStats.totalSourceLines += sourceCode.split('\n').length;
    compilationStats.totalOutputLines += optimization.optimizedCode.split('\n').length;
    (compilationStats.languages as any)[detectedLanguage.id] = ((compilationStats.languages as any)[detectedLanguage.id] || 0) + 1;
    (compilationStats.optimizationLevels as any)[optimizationLevel] = ((compilationStats.optimizationLevels as any)[optimizationLevel] || 0) + 1;
    
    // Update success rate
    compilationStats.successRate = Math.round((compilationStats.successfulCompilations / compilationStats.totalCompilations) * 100 * 10) / 10;
    
    res.json({
      success: true,
      data: compilationResult
    });
    
  } catch (error) {
    console.error('Error compiling source code:', error);
    res.status(500).json({
      success: false,
      error: 'Compilation failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Validate source code
app.post('/api/validate', (req, res) => {
  try {
    const { sourceCode, language = 'javascript' } = req.body;
    
    if (!sourceCode || !sourceCode.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Source code is required'
      });
    }
    
    const validation = validateSourceCode(sourceCode, language);
    
    res.json({
      success: true,
      data: validation
    });
  } catch (error) {
    console.error('Error validating source code:', error);
    res.status(500).json({
      success: false,
      error: 'Validation failed'
    });
  }
});

// Get supported languages
app.get('/api/languages', (req, res) => {
  try {
    const { executable, compilable } = req.query;
    
    let languages = LanguageDetector.getAllLanguages();
    
    // Filter by executable languages
    if (executable === 'true') {
      languages = languages.filter(lang => lang.executable);
    }
    
    // Filter by compilable languages
    if (compilable === 'true') {
      languages = languages.filter(lang => lang.requiresCompilation);
    }
    
    // Format for API response
    const formattedLanguages = languages.map(lang => ({
      id: lang.id,
      name: lang.name,
      extension: lang.extension,
      icon: lang.icon,
      mimeType: lang.mimeType,
      executable: lang.executable,
      requiresCompilation: lang.requiresCompilation,
      runtime: lang.runtime,
      compiler: lang.compiler
    }));
    
    res.json({
      success: true,
      data: formattedLanguages,
      meta: {
        total: formattedLanguages.length,
        executable: formattedLanguages.filter(l => l.executable).length,
        compilable: formattedLanguages.filter(l => l.requiresCompilation).length
      }
    });
  } catch (error) {
    console.error('Error fetching languages:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch languages'
    });
  }
});

// Detect language from source code
app.post('/api/detect-language', (req, res) => {
  try {
    const { sourceCode, filename } = req.body;
    
    if (!sourceCode || !sourceCode.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Source code is required'
      });
    }
    
    const detectedLanguage = LanguageDetector.detectLanguage(sourceCode, filename);
    
    if (!detectedLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Unable to detect language'
      });
    }
    
    res.json({
      success: true,
      data: {
        language: detectedLanguage,
        confidence: this.calculateConfidence(sourceCode, detectedLanguage)
      }
    });
    
  } catch (error) {
    console.error('Error detecting language:', error);
    res.status(500).json({
      success: false,
      error: 'Language detection failed'
    });
  }
});

// Execute code without compilation
app.post('/api/execute', async (req, res) => {
  try {
    const { sourceCode, language, input = '' } = req.body;
    
    if (!sourceCode || !sourceCode.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Source code is required'
      });
    }
    
    const detectedLanguage = language 
      ? LanguageDetector.getLanguage(language)
      : LanguageDetector.detectLanguage(sourceCode);
    
    if (!detectedLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Unsupported language or unable to detect language'
      });
    }
    
    if (!detectedLanguage.executable) {
      return res.status(400).json({
        success: false,
        error: 'Language does not support execution'
      });
    }
    
    const executionResult = await codeExecutor.executeCode(sourceCode, detectedLanguage, input);
    
    res.json({
      success: true,
      data: {
        language: detectedLanguage,
        execution: executionResult
      }
    });
    
  } catch (error) {
    console.error('Error executing code:', error);
    res.status(500).json({
      success: false,
      error: 'Execution failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Helper function to calculate confidence
function calculateConfidence(sourceCode: string, language: LanguageInfo): number {
  let score = 0;
  let totalChecks = 0;
  
  // Check keywords
  for (const keyword of language.keywords) {
    totalChecks++;
    if (sourceCode.includes(keyword)) {
      score++;
    }
  }
  
  // Check patterns
  for (const pattern of language.patterns) {
    totalChecks++;
    if (pattern.test(sourceCode)) {
      score += 2;
    }
  }
  
  return totalChecks > 0 ? Math.min((score / totalChecks) * 100, 100) : 0;
}

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Meta Compiler service running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔧 API endpoints: http://localhost:${PORT}/api/*`);
});
