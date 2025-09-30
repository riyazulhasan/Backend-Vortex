import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { LanguageInfo } from './language-detector';

const execAsync = promisify(exec);

export interface ExecutionResult {
  success: boolean;
  output: string;
  error: string;
  exitCode: number;
  executionTime: number;
  memoryUsage?: number;
}

export interface CompilationResult {
  success: boolean;
  output: string;
  error: string;
  executablePath?: string;
  compilationTime: number;
}

export class CodeExecutor {
  private tempDir: string;
  private maxExecutionTime: number;
  private maxMemoryUsage: number;

  constructor() {
    this.tempDir = path.join(os.tmpdir(), 'vortex-meta-compiler');
    this.maxExecutionTime = 30000; // 30 seconds
    this.maxMemoryUsage = 100 * 1024 * 1024; // 100MB
    
    // Ensure temp directory exists
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }
  }

  async executeCode(sourceCode: string, language: LanguageInfo, input?: string): Promise<ExecutionResult> {
    const startTime = Date.now();
    
    try {
      // Create temporary file
      const tempFile = await this.createTempFile(sourceCode, language);
      
      let result: ExecutionResult;
      
      if (language.requiresCompilation) {
        // Compile first, then execute
        const compilation = await this.compileCode(tempFile, language);
        if (!compilation.success) {
          return {
            success: false,
            output: '',
            error: compilation.error,
            exitCode: 1,
            executionTime: Date.now() - startTime
          };
        }
        
        result = await this.runExecutable(compilation.executablePath!, input);
      } else {
        // Execute directly
        result = await this.runInterpretedCode(tempFile, language, input);
      }
      
      result.executionTime = Date.now() - startTime;
      
      // Cleanup
      await this.cleanup(tempFile);
      
      return result;
      
    } catch (error) {
      return {
        success: false,
        output: '',
        error: error instanceof Error ? error.message : 'Unknown error',
        exitCode: 1,
        executionTime: Date.now() - startTime
      };
    }
  }

  private async createTempFile(sourceCode: string, language: LanguageInfo): Promise<string> {
    const filename = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}${language.extension}`;
    const filepath = path.join(this.tempDir, filename);
    
    await fs.promises.writeFile(filepath, sourceCode, 'utf8');
    return filepath;
  }

  private async compileCode(filepath: string, language: LanguageInfo): Promise<CompilationResult> {
    const startTime = Date.now();
    const outputPath = filepath.replace(language.extension, os.platform() === 'win32' ? '.exe' : '');
    
    try {
      let command: string;
      
      switch (language.id) {
        case 'java':
          command = `javac -d ${this.tempDir} "${filepath}"`;
          break;
        case 'cpp':
          command = `g++ -o "${outputPath}" "${filepath}"`;
          break;
        case 'c':
          command = `gcc -o "${outputPath}" "${filepath}"`;
          break;
        case 'csharp':
          command = `csc -out:"${outputPath}" "${filepath}"`;
          break;
        case 'go':
          command = `go build -o "${outputPath}" "${filepath}"`;
          break;
        case 'rust':
          command = `rustc -o "${outputPath}" "${filepath}"`;
          break;
        case 'swift':
          command = `swiftc -o "${outputPath}" "${filepath}"`;
          break;
        case 'kotlin':
          command = `kotlinc "${filepath}" -include-runtime -d "${outputPath}.jar"`;
          break;
        default:
          throw new Error(`Compilation not supported for ${language.name}`);
      }
      
      const { stdout, stderr } = await execAsync(command, {
        timeout: this.maxExecutionTime,
        cwd: this.tempDir
      });
      
      return {
        success: true,
        output: stdout,
        error: stderr,
        executablePath: language.id === 'kotlin' ? `${outputPath}.jar` : outputPath,
        compilationTime: Date.now() - startTime
      };
      
    } catch (error: any) {
      return {
        success: false,
        output: '',
        error: error.stderr || error.message,
        compilationTime: Date.now() - startTime
      };
    }
  }

  private async runExecutable(executablePath: string, input?: string): Promise<ExecutionResult> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      const process = spawn(executablePath, [], {
        cwd: this.tempDir,
        stdio: ['pipe', 'pipe', 'pipe']
      });
      
      let output = '';
      let error = '';
      
      process.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      process.stderr.on('data', (data) => {
        error += data.toString();
      });
      
      process.on('close', (code) => {
        resolve({
          success: code === 0,
          output: output.trim(),
          error: error.trim(),
          exitCode: code || 0,
          executionTime: Date.now() - startTime
        });
      });
      
      process.on('error', (err) => {
        resolve({
          success: false,
          output: '',
          error: err.message,
          exitCode: 1,
          executionTime: Date.now() - startTime
        });
      });
      
      // Set timeout
      setTimeout(() => {
        process.kill();
        resolve({
          success: false,
          output: '',
          error: 'Execution timeout',
          exitCode: 1,
          executionTime: this.maxExecutionTime
        });
      }, this.maxExecutionTime);
      
      // Provide input if given
      if (input) {
        process.stdin.write(input);
        process.stdin.end();
      }
    });
  }

  private async runInterpretedCode(filepath: string, language: LanguageInfo, input?: string): Promise<ExecutionResult> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      let command: string;
      
      switch (language.id) {
        case 'javascript':
          command = `node "${filepath}"`;
          break;
        case 'typescript':
          command = `ts-node "${filepath}"`;
          break;
        case 'python':
          command = `python3 "${filepath}"`;
          break;
        case 'php':
          command = `php "${filepath}"`;
          break;
        case 'ruby':
          command = `ruby "${filepath}"`;
          break;
        case 'r':
          command = `Rscript "${filepath}"`;
          break;
        case 'matlab':
          command = `matlab -batch "run('${filepath}')"`;
          break;
        case 'bash':
          command = `bash "${filepath}"`;
          break;
        case 'powershell':
          command = `powershell -File "${filepath}"`;
          break;
        case 'lua':
          command = `lua "${filepath}"`;
          break;
        case 'perl':
          command = `perl "${filepath}"`;
          break;
        case 'go':
          command = `go run "${filepath}"`;
          break;
        case 'rust':
          command = `rust-script "${filepath}"`;
          break;
        default:
          resolve({
            success: false,
            output: '',
            error: `Execution not supported for ${language.name}`,
            exitCode: 1,
            executionTime: Date.now() - startTime
          });
          return;
      }
      
      const process = spawn(command, [], {
        shell: true,
        cwd: this.tempDir,
        stdio: ['pipe', 'pipe', 'pipe']
      });
      
      let output = '';
      let error = '';
      
      process.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      process.stderr.on('data', (data) => {
        error += data.toString();
      });
      
      process.on('close', (code) => {
        resolve({
          success: code === 0,
          output: output.trim(),
          error: error.trim(),
          exitCode: code || 0,
          executionTime: Date.now() - startTime
        });
      });
      
      process.on('error', (err) => {
        resolve({
          success: false,
          output: '',
          error: err.message,
          exitCode: 1,
          executionTime: Date.now() - startTime
        });
      });
      
      // Set timeout
      setTimeout(() => {
        process.kill();
        resolve({
          success: false,
          output: '',
          error: 'Execution timeout',
          exitCode: 1,
          executionTime: this.maxExecutionTime
        });
      }, this.maxExecutionTime);
      
      // Provide input if given
      if (input) {
        process.stdin.write(input);
        process.stdin.end();
      }
    });
  }

  private async cleanup(filepath: string): Promise<void> {
    try {
      // Remove the source file
      if (fs.existsSync(filepath)) {
        await fs.promises.unlink(filepath);
      }
      
      // Remove executable if it exists
      const executablePath = filepath.replace(/\.[^.]+$/, os.platform() === 'win32' ? '.exe' : '');
      if (fs.existsSync(executablePath)) {
        await fs.promises.unlink(executablePath);
      }
      
      // Remove JAR file if it exists
      const jarPath = `${filepath}.jar`;
      if (fs.existsSync(jarPath)) {
        await fs.promises.unlink(jarPath);
      }
      
    } catch (error) {
      console.warn('Cleanup failed:', error);
    }
  }

  // Specialized execution methods for different languages
  async executeJavaScript(sourceCode: string, input?: string): Promise<ExecutionResult> {
    // Wrap in a safe execution context
    const wrappedCode = `
      (function() {
        try {
          ${sourceCode}
        } catch (error) {
          console.error('Error:', error.message);
        }
      })();
    `;
    
    return this.executeCode(wrappedCode, { id: 'javascript', name: 'JavaScript', extension: '.js', icon: '🟨', mimeType: 'application/javascript', executable: true, requiresCompilation: false, runtime: 'node', keywords: [], patterns: [] }, input);
  }

  async executePython(sourceCode: string, input?: string): Promise<ExecutionResult> {
    // Add safety measures for Python
    const safeCode = `
import sys
import traceback

try:
${sourceCode.split('\n').map(line => `    ${line}`).join('\n')}
except Exception as e:
    print(f"Error: {e}", file=sys.stderr)
    traceback.print_exc()
`;
    
    return this.executeCode(safeCode, { id: 'python', name: 'Python', extension: '.py', icon: '🐍', mimeType: 'text/x-python', executable: true, requiresCompilation: false, runtime: 'python', keywords: [], patterns: [] }, input);
  }

  async executeHTML(sourceCode: string): Promise<ExecutionResult> {
    // For HTML, we'll return the processed HTML
    return {
      success: true,
      output: sourceCode,
      error: '',
      exitCode: 0,
      executionTime: 0
    };
  }

  async executeCSS(sourceCode: string): Promise<ExecutionResult> {
    // For CSS, we'll return the processed CSS
    return {
      success: true,
      output: sourceCode,
      error: '',
      exitCode: 0,
      executionTime: 0
    };
  }

  async executeSQL(sourceCode: string): Promise<ExecutionResult> {
    // For SQL, we'll return the formatted SQL
    return {
      success: true,
      output: sourceCode,
      error: '',
      exitCode: 0,
      executionTime: 0
    };
  }
}
