export interface LanguageInfo {
  id: string;
  name: string;
  extension: string;
  icon: string;
  mimeType: string;
  executable: boolean;
  requiresCompilation: boolean;
  runtime?: string;
  compiler?: string;
  keywords: string[];
  patterns: RegExp[];
}

export class LanguageDetector {
  private static languages: LanguageInfo[] = [
    // Web Technologies
    {
      id: 'javascript',
      name: 'JavaScript',
      extension: '.js',
      icon: '🟨',
      mimeType: 'application/javascript',
      executable: true,
      requiresCompilation: false,
      runtime: 'node',
      keywords: ['function', 'const', 'let', 'var', 'if', 'else', 'for', 'while', 'return', 'class', 'import', 'export'],
      patterns: [
        /function\s+\w+\s*\(/,
        /const\s+\w+\s*=/,
        /let\s+\w+\s*=/,
        /var\s+\w+\s*=/,
        /=>\s*{?/,
        /import\s+.*\s+from/,
        /export\s+/
      ]
    },
    {
      id: 'typescript',
      name: 'TypeScript',
      extension: '.ts',
      icon: '🔷',
      mimeType: 'application/typescript',
      executable: true,
      requiresCompilation: true,
      runtime: 'ts-node',
      compiler: 'tsc',
      keywords: ['interface', 'type', 'enum', 'namespace', 'declare', 'public', 'private', 'protected', 'readonly'],
      patterns: [
        /interface\s+\w+/,
        /type\s+\w+\s*=/,
        /enum\s+\w+/,
        /:\s*\w+/,
        /<\w+>/,
        /as\s+\w+/
      ]
    },
    {
      id: 'html',
      name: 'HTML',
      extension: '.html',
      icon: '🌐',
      mimeType: 'text/html',
      executable: false,
      requiresCompilation: false,
      keywords: ['<html>', '<head>', '<body>', '<div>', '<span>', '<p>', '<h1>', '<script>', '<style>'],
      patterns: [
        /<html[^>]*>/i,
        /<head[^>]*>/i,
        /<body[^>]*>/i,
        /<div[^>]*>/i,
        /<script[^>]*>/i,
        /<style[^>]*>/i
      ]
    },
    {
      id: 'css',
      name: 'CSS',
      extension: '.css',
      icon: '🎨',
      mimeType: 'text/css',
      executable: false,
      requiresCompilation: false,
      keywords: ['color', 'background', 'margin', 'padding', 'border', 'font', 'display', 'position', 'width', 'height'],
      patterns: [
        /\w+\s*:\s*[^;]+;/,
        /@media\s+/,
        /@keyframes\s+/,
        /\.\w+\s*{/,
        /#\w+\s*{/
      ]
    },

    // Python
    {
      id: 'python',
      name: 'Python',
      extension: '.py',
      icon: '🐍',
      mimeType: 'text/x-python',
      executable: true,
      requiresCompilation: false,
      runtime: 'python',
      keywords: ['def', 'class', 'import', 'from', 'if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'with', 'as'],
      patterns: [
        /def\s+\w+\s*\(/,
        /class\s+\w+/,
        /import\s+\w+/,
        /from\s+\w+\s+import/,
        /if\s+__name__\s*==\s*['"]__main__['"]/,
        /print\s*\(/,
        /:\s*$/
      ]
    },

    // Java
    {
      id: 'java',
      name: 'Java',
      extension: '.java',
      icon: '☕',
      mimeType: 'text/x-java',
      executable: true,
      requiresCompilation: true,
      runtime: 'java',
      compiler: 'javac',
      keywords: ['public', 'private', 'protected', 'class', 'interface', 'extends', 'implements', 'static', 'final', 'abstract'],
      patterns: [
        /public\s+class\s+\w+/,
        /private\s+\w+\s+\w+/,
        /public\s+static\s+void\s+main/,
        /import\s+java\./,
        /@Override/,
        /@Deprecated/
      ]
    },

    // C/C++
    {
      id: 'cpp',
      name: 'C++',
      extension: '.cpp',
      icon: '⚙️',
      mimeType: 'text/x-c++',
      executable: true,
      requiresCompilation: true,
      runtime: './a.out',
      compiler: 'g++',
      keywords: ['#include', 'int', 'main', 'void', 'char', 'float', 'double', 'bool', 'string', 'vector', 'cout', 'cin'],
      patterns: [
        /#include\s*<[^>]+>/,
        /int\s+main\s*\(/,
        /using\s+namespace\s+std/,
        /std::/,
        /cout\s*<</
      ]
    },
    {
      id: 'c',
      name: 'C',
      extension: '.c',
      icon: '⚙️',
      mimeType: 'text/x-c',
      executable: true,
      requiresCompilation: true,
      runtime: './a.out',
      compiler: 'gcc',
      keywords: ['#include', 'int', 'main', 'void', 'char', 'float', 'double', 'printf', 'scanf', 'malloc', 'free'],
      patterns: [
        /#include\s*<[^>]+>/,
        /int\s+main\s*\(/,
        /printf\s*\(/,
        /scanf\s*\(/,
        /malloc\s*\(/
      ]
    },

    // C#
    {
      id: 'csharp',
      name: 'C#',
      extension: '.cs',
      icon: '🔷',
      mimeType: 'text/x-csharp',
      executable: true,
      requiresCompilation: true,
      runtime: 'dotnet',
      compiler: 'csc',
      keywords: ['using', 'namespace', 'class', 'public', 'private', 'static', 'void', 'Main', 'Console', 'WriteLine'],
      patterns: [
        /using\s+System/,
        /namespace\s+\w+/,
        /public\s+static\s+void\s+Main/,
        /Console\.WriteLine/,
        /class\s+\w+/
      ]
    },

    // Go
    {
      id: 'go',
      name: 'Go',
      extension: '.go',
      icon: '🐹',
      mimeType: 'text/x-go',
      executable: true,
      requiresCompilation: true,
      runtime: 'go run',
      compiler: 'go build',
      keywords: ['package', 'import', 'func', 'main', 'var', 'const', 'type', 'struct', 'interface', 'fmt'],
      patterns: [
        /package\s+main/,
        /import\s+\(/,
        /func\s+main\s*\(/,
        /fmt\.Print/,
        /var\s+\w+\s+\w+/
      ]
    },

    // Rust
    {
      id: 'rust',
      name: 'Rust',
      extension: '.rs',
      icon: '🦀',
      mimeType: 'text/x-rust',
      executable: true,
      requiresCompilation: true,
      runtime: 'cargo run',
      compiler: 'rustc',
      keywords: ['fn', 'main', 'let', 'mut', 'const', 'static', 'struct', 'enum', 'impl', 'trait', 'use'],
      patterns: [
        /fn\s+main\s*\(/,
        /let\s+mut\s+\w+/,
        /println!\s*\(/,
        /use\s+std/,
        /struct\s+\w+/
      ]
    },

    // PHP
    {
      id: 'php',
      name: 'PHP',
      extension: '.php',
      icon: '🐘',
      mimeType: 'application/x-httpd-php',
      executable: true,
      requiresCompilation: false,
      runtime: 'php',
      keywords: ['<?php', 'function', 'class', 'public', 'private', 'protected', 'echo', 'print', 'if', 'else', 'foreach'],
      patterns: [
        /<\?php/,
        /function\s+\w+\s*\(/,
        /class\s+\w+/,
        /echo\s+/,
        /\$\w+/
      ]
    },

    // Ruby
    {
      id: 'ruby',
      name: 'Ruby',
      extension: '.rb',
      icon: '💎',
      mimeType: 'text/x-ruby',
      executable: true,
      requiresCompilation: false,
      runtime: 'ruby',
      keywords: ['def', 'class', 'end', 'if', 'else', 'elsif', 'unless', 'while', 'for', 'each', 'puts', 'print'],
      patterns: [
        /def\s+\w+/,
        /class\s+\w+/,
        /puts\s+/,
        /end\s*$/,
        /@\w+/
      ]
    },

    // Swift
    {
      id: 'swift',
      name: 'Swift',
      extension: '.swift',
      icon: '🦉',
      mimeType: 'text/x-swift',
      executable: true,
      requiresCompilation: true,
      runtime: 'swift',
      compiler: 'swiftc',
      keywords: ['import', 'func', 'class', 'struct', 'enum', 'var', 'let', 'if', 'else', 'for', 'while', 'print'],
      patterns: [
        /import\s+Foundation/,
        /func\s+\w+\s*\(/,
        /class\s+\w+/,
        /var\s+\w+/,
        /print\s*\(/
      ]
    },

    // Kotlin
    {
      id: 'kotlin',
      name: 'Kotlin',
      extension: '.kt',
      icon: '🟣',
      mimeType: 'text/x-kotlin',
      executable: true,
      requiresCompilation: true,
      runtime: 'kotlin',
      compiler: 'kotlinc',
      keywords: ['fun', 'class', 'data', 'object', 'companion', 'val', 'var', 'if', 'else', 'when', 'for', 'while', 'println'],
      patterns: [
        /fun\s+main\s*\(/,
        /class\s+\w+/,
        /val\s+\w+/,
        /var\s+\w+/,
        /println\s*\(/
      ]
    },

    // R
    {
      id: 'r',
      name: 'R',
      extension: '.r',
      icon: '📊',
      mimeType: 'text/x-r',
      executable: true,
      requiresCompilation: false,
      runtime: 'Rscript',
      keywords: ['function', 'if', 'else', 'for', 'while', 'repeat', 'break', 'next', 'return', 'print', 'cat'],
      patterns: [
        /function\s*\(/,
        /print\s*\(/,
        /cat\s*\(/,
        /<-\s+/,
        /#\s+/
      ]
    },

    // MATLAB
    {
      id: 'matlab',
      name: 'MATLAB',
      extension: '.m',
      icon: '🧮',
      mimeType: 'text/x-matlab',
      executable: true,
      requiresCompilation: false,
      runtime: 'matlab',
      keywords: ['function', 'end', 'if', 'else', 'elseif', 'for', 'while', 'disp', 'fprintf', 'plot', 'figure'],
      patterns: [
        /function\s+\w+/,
        /disp\s*\(/,
        /fprintf\s*\(/,
        /plot\s*\(/,
        /end\s*$/
      ]
    },

    // SQL
    {
      id: 'sql',
      name: 'SQL',
      extension: '.sql',
      icon: '🗄️',
      mimeType: 'application/sql',
      executable: false,
      requiresCompilation: false,
      keywords: ['SELECT', 'FROM', 'WHERE', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER', 'JOIN', 'GROUP BY', 'ORDER BY'],
      patterns: [
        /SELECT\s+.*\s+FROM/i,
        /INSERT\s+INTO/i,
        /UPDATE\s+\w+\s+SET/i,
        /DELETE\s+FROM/i,
        /CREATE\s+TABLE/i
      ]
    },

    // Shell/Bash
    {
      id: 'bash',
      name: 'Bash',
      extension: '.sh',
      icon: '🐚',
      mimeType: 'text/x-sh',
      executable: true,
      requiresCompilation: false,
      runtime: 'bash',
      keywords: ['#!/bin/bash', 'echo', 'if', 'then', 'else', 'fi', 'for', 'while', 'do', 'done', 'function'],
      patterns: [
        /#!/bin/bash/,
        /echo\s+/,
        /if\s+\[/,
        /for\s+\w+\s+in/,
        /function\s+\w+/
      ]
    },

    // PowerShell
    {
      id: 'powershell',
      name: 'PowerShell',
      extension: '.ps1',
      icon: '💙',
      mimeType: 'application/x-powershell',
      executable: true,
      requiresCompilation: false,
      runtime: 'powershell',
      keywords: ['Write-Host', 'if', 'else', 'foreach', 'while', 'function', 'param', 'return', 'Get-Content', 'Set-Content'],
      patterns: [
        /Write-Host\s+/,
        /if\s+\(/,
        /foreach\s+\(/,
        /function\s+\w+/,
        /\$\w+/
      ]
    },

    // Lua
    {
      id: 'lua',
      name: 'Lua',
      extension: '.lua',
      icon: '🌙',
      mimeType: 'text/x-lua',
      executable: true,
      requiresCompilation: false,
      runtime: 'lua',
      keywords: ['function', 'end', 'if', 'then', 'else', 'elseif', 'for', 'while', 'repeat', 'until', 'print', 'local'],
      patterns: [
        /function\s+\w+/,
        /print\s*\(/,
        /local\s+\w+/,
        /end\s*$/,
        /if\s+\w+\s+then/
      ]
    },

    // Perl
    {
      id: 'perl',
      name: 'Perl',
      extension: '.pl',
      icon: '🐪',
      mimeType: 'text/x-perl',
      executable: true,
      requiresCompilation: false,
      runtime: 'perl',
      keywords: ['#!/usr/bin/perl', 'print', 'my', 'our', 'local', 'if', 'else', 'elsif', 'for', 'foreach', 'while', 'sub'],
      patterns: [
        /#!/usr/bin/perl/,
        /print\s+/,
        /my\s+\$\w+/,
        /sub\s+\w+/,
        /if\s+\(/
      ]
    }
  ];

  static detectLanguage(sourceCode: string, filename?: string): LanguageInfo | null {
    // First, try to detect by file extension
    if (filename) {
      const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));
      const languageByExtension = this.languages.find(lang => lang.extension === extension);
      if (languageByExtension) {
        return languageByExtension;
      }
    }

    // Then, try to detect by content patterns
    const lines = sourceCode.split('\n');
    const firstLine = lines[0]?.trim() || '';
    const firstFewLines = lines.slice(0, 5).join('\n');

    // Check for shebang
    if (firstLine.startsWith('#!')) {
      if (firstLine.includes('bash')) return this.getLanguage('bash');
      if (firstLine.includes('python')) return this.getLanguage('python');
      if (firstLine.includes('perl')) return this.getLanguage('perl');
      if (firstLine.includes('lua')) return this.getLanguage('lua');
    }

    // Check for specific language markers
    for (const language of this.languages) {
      let score = 0;
      
      // Check keywords
      for (const keyword of language.keywords) {
        if (sourceCode.includes(keyword)) {
          score += 1;
        }
      }

      // Check patterns
      for (const pattern of language.patterns) {
        if (pattern.test(sourceCode)) {
          score += 2;
        }
      }

      // Check for language-specific markers
      if (language.id === 'html' && /<html[^>]*>/i.test(sourceCode)) score += 5;
      if (language.id === 'css' && /\w+\s*:\s*[^;]+;/.test(sourceCode)) score += 5;
      if (language.id === 'sql' && /SELECT\s+.*\s+FROM/i.test(sourceCode)) score += 5;
      if (language.id === 'javascript' && /function\s+\w+\s*\(/.test(sourceCode)) score += 3;
      if (language.id === 'python' && /def\s+\w+\s*\(/.test(sourceCode)) score += 3;
      if (language.id === 'java' && /public\s+class\s+\w+/.test(sourceCode)) score += 3;

      // If score is high enough, return this language
      if (score >= 3) {
        return language;
      }
    }

    // Default to JavaScript if no specific language detected
    return this.getLanguage('javascript');
  }

  static getLanguage(id: string): LanguageInfo | null {
    return this.languages.find(lang => lang.id === id) || null;
  }

  static getAllLanguages(): LanguageInfo[] {
    return [...this.languages];
  }

  static getExecutableLanguages(): LanguageInfo[] {
    return this.languages.filter(lang => lang.executable);
  }

  static getCompilableLanguages(): LanguageInfo[] {
    return this.languages.filter(lang => lang.requiresCompilation);
  }
}
