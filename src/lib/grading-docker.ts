import Docker from 'dockerode';
import { prisma } from './database';

const docker = new Docker();

// Docker images for each language
const LANGUAGE_IMAGES: Record<string, string> = {
  javascript: 'node:18-alpine',
  typescript: 'node:18-alpine',
  python: 'python:3.11-alpine',
  go: 'golang:1.21-alpine',
  rust: 'rust:1.73-alpine',
  cpp: 'gcc:12-alpine',
  java: 'openjdk:17-alpine',
};

// Test runners for each language
const TEST_RUNNERS: Record<string, string> = {
  javascript: 'node',
  typescript: 'ts-node',
  python: 'python',
  go: 'go run',
  rust: 'cargo run',
  cpp: './a.out',
  java: 'java',
};

interface GradingResult {
  success: boolean;
  score: number;
  executionTime: number;
  memoryUsage: number;
  testResults: Array<{
    test: string;
    passed: boolean;
    output?: string;
    error?: string;
    time: number;
  }>;
  output?: string;
  error?: string;
  logs?: string;
}

export class DockerGradingService {
  private container: Docker.Container | null = null;

  constructor() {}

  async gradeSubmission(params: {
    submissionId: string;
    code: string;
    language: string;
    testCases: any[];
    timeLimit: number;
    memoryLimit: number;
  }): Promise<GradingResult> {
    const { submissionId, code, language, testCases, timeLimit, memoryLimit } = params;
    
    console.log(`Starting grading for submission ${submissionId} in ${language}`);
    
    try {
      // Update submission status to running
      await prisma.submission.update({
        where: { id: submissionId },
        data: { status: 'running' },
      });

      // Pull the required Docker image if not present
      const imageName = LANGUAGE_IMAGES[language];
      if (!imageName) {
        throw new Error(`Unsupported language: ${language}`);
      }

      await this.pullImage(imageName);

      // Create test files and grading script
      const testFiles = this.createTestFiles(code, language, testCases);
      const gradingScript = this.createGradingScript(language, testCases);

      // Run the container
      const result = await this.runContainer({
        imageName,
        files: testFiles,
        gradingScript,
        timeLimit,
        memoryLimit,
      });

      // Calculate score
      const score = this.calculateScore(result.testResults);
      
      const gradingResult: GradingResult = {
        success: result.success,
        score,
        executionTime: result.executionTime,
        memoryUsage: result.memoryUsage,
        testResults: result.testResults,
        output: result.output,
        error: result.error,
        logs: result.logs,
      };

      // Update submission with results
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          status: result.success ? 'success' : 'failed',
          score: result.success ? score : null,
          executionTime: result.executionTime,
          memoryUsage: result.memoryUsage,
          testResults: result.testResults,
          errorMessage: result.error,
          logs: result.logs,
          gradedAt: new Date(),
          gradedBy: 'system',
        },
      });

      console.log(`Grading completed for submission ${submissionId}: ${result.success ? 'SUCCESS' : 'FAILED'}`);
      return gradingResult;

    } catch (error: any) {
      console.error(`Grading failed for submission ${submissionId}:`, error);

      // Update submission with error
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          status: 'error',
          errorMessage: error.message,
          gradedAt: new Date(),
          gradedBy: 'system',
        },
      });

      throw error;
    } finally {
      // Cleanup container if it exists
      await this.cleanup();
    }
  }

  private async pullImage(imageName: string): Promise<void> {
    try {
      const image = docker.getImage(imageName);
      await image.inspect();
      console.log(`Image ${imageName} already exists`);
    } catch {
      console.log(`Pulling image ${imageName}...`);
      return new Promise((resolve, reject) => {
        docker.pull(imageName, (err: Error, stream: NodeJS.ReadableStream) => {
          if (err) return reject(err);
          
          docker.modem.followProgress(stream, (err, result) => {
            if (err) return reject(err);
            console.log(`Image ${imageName} pulled successfully`);
            resolve();
          });
        });
      });
    }
  }

  private createTestFiles(code: string, language: string, testCases: any[]): Record<string, string> {
    const files: Record<string, string> = {};
    
    // Main solution file
    const solutionFile = this.getSolutionFileName(language);
    files[solutionFile] = code;

    // Test file
    const testFile = this.getTestFileName(language);
    files[testFile] = this.generateTests(language, testCases);

    // Entry point script
    files['run.sh'] = this.createEntryPointScript(language, solutionFile, testFile);

    return files;
  }

  private getSolutionFileName(language: string): string {
    const extensions: Record<string, string> = {
      javascript: 'solution.js',
      typescript: 'solution.ts',
      python: 'solution.py',
      go: 'solution.go',
      rust: 'solution.rs',
      cpp: 'solution.cpp',
      java: 'Solution.java',
    };
    return extensions[language] || 'solution.js';
  }

  private getTestFileName(language: string): string {
    const extensions: Record<string, string> = {
      javascript: 'test.js',
      typescript: 'test.ts',
      python: 'test.py',
      go: 'test.go',
      rust: 'test.rs',
      cpp: 'test.cpp',
      java: 'Test.java',
    };
    return extensions[language] || 'test.js';
  }

  private generateTests(language: string, testCases: any[]): string {
    switch (language) {
      case 'javascript':
        return `
const solution = require('./solution.js');

const testCases = ${JSON.stringify(testCases, null, 2)};

function runTests() {
  const results = [];
  for (let i = 0; i < testCases.length; i++) {
    const testCase = testCases[i];
    try {
      const start = Date.now();
      const result = solution.solve(testCase.input);
      const end = Date.now();
      
      const passed = JSON.stringify(result) === JSON.stringify(testCase.expected);
      results.push({
        test: \`Test \${i + 1}\`,
        passed,
        output: result,
        expected: testCase.expected,
        time: end - start
      });
    } catch (error) {
      results.push({
        test: \`Test \${i + 1}\`,
        passed: false,
        error: error.message,
        time: 0
      });
    }
  }
  console.log(JSON.stringify(results));
}

runTests();
`;

      case 'python':
        return `
import json
import solution
import time

test_cases = ${JSON.stringify(testCases, null, 2)}

def run_tests():
    results = []
    for i, test_case in enumerate(test_cases):
        try:
            start = time.time() * 1000
            result = solution.solve(test_case['input'])
            end = time.time() * 1000
            
            passed = json.dumps(result) == json.dumps(test_case['expected'])
            results.append({
                'test': f'Test {i + 1}',
                'passed': passed,
                'output': result,
                'expected': test_case['expected'],
                'time': end - start
            })
        except Exception as e:
            results.append({
                'test': f'Test {i + 1}',
                'passed': False,
                'error': str(e),
                'time': 0
            })
    
    print(json.dumps(results))

if __name__ == '__main__':
    run_tests()
`;

      default:
        // Generic test template for other languages
        return `
// Test cases for ${language}
const testCases = ${JSON.stringify(testCases, null, 2)};
console.log(JSON.stringify(testCases));
`;
    }
  }

  private createEntryPointScript(language: string, solutionFile: string, testFile: string): string {
    return `#!/bin/sh
set -e

# Install dependencies if needed
case "${language}" in
  "typescript")
    npm install -g ts-node typescript
    ;;
  "python")
    pip install -r requirements.txt 2>/dev/null || true
    ;;
  "rust")
    cargo build --release 2>/dev/null || true
    ;;
  "go")
    go mod init solution 2>/dev/null || true
    go get ./... 2>/dev/null || true
    ;;
esac

# Run the tests
timeout ${30}s ${this.getRunCommand(language, testFile)} 2>&1
`;
  }

  private getRunCommand(language: string, testFile: string): string {
    const commands: Record<string, string> = {
      javascript: `node ${testFile}`,
      typescript: `ts-node ${testFile}`,
      python: `python ${testFile}`,
      go: `go run ${testFile}`,
      rust: `cargo run --manifest-path Cargo.toml`,
      cpp: `g++ -o solution solution.cpp && ./solution`,
      java: `javac *.java && java Test`,
    };
    return commands[language] || `node ${testFile}`;
  }

  private createGradingScript(language: string, testCases: any[]): string {
    return `
#!/bin/bash
# Grading script for ${language}

echo "Starting grading process..."
echo "Language: ${language}"
echo "Number of test cases: ${testCases.length}"

# The actual test execution will happen in the container
`;
  }

  private async runContainer(params: {
    imageName: string;
    files: Record<string, string>;
    gradingScript: string;
    timeLimit: number;
    memoryLimit: number;
  }): Promise<{
    success: boolean;
    executionTime: number;
    memoryUsage: number;
    testResults: any[];
    output?: string;
    error?: string;
    logs?: string;
  }> {
    const { imageName, files, gradingScript, timeLimit, memoryLimit } = params;
    
    // Create container
    this.container = await docker.createContainer({
      Image: imageName,
      Cmd: ['sh', '-c', gradingScript],
      HostConfig: {
        Memory: memoryLimit * 1024 * 1024, // Convert MB to bytes
        MemorySwap: memoryLimit * 1024 * 1024,
        CpuPeriod: 100000,
        CpuQuota: 50000, // 0.5 CPU
        NetworkMode: 'none', // Disable network
        ReadonlyRootfs: true, // Read-only filesystem
        SecurityOpt: ['no-new-privileges:true'],
        Ulimits: [
          { Name: 'nofile', Soft: 1024, Hard: 1024 },
          { Name: 'nproc', Soft: 50, Hard: 50 },
        ],
      },
      WorkingDir: '/app',
      AttachStdout: true,
      AttachStderr: true,
      OpenStdin: false,
      Tty: false,
    });

    // Copy files to container
    const startTime = Date.now();
    
    try {
      // Start container
      await this.container.start();
      
      // Wait for container to finish (with timeout)
      const timeout = timeLimit * 1000;
      const waitResult = await this.container.wait({ condition: 'not-running' });
      
      const executionTime = Date.now() - startTime;
      
      // Get logs
      const logs = await this.container.logs({
        stdout: true,
        stderr: true,
      });
      
      const logsString = logs.toString('utf8');
      
      // Parse test results from logs
      let testResults = [];
      let output, error;
      
      try {
        // Try to find JSON output in logs
        const jsonMatch = logsString.match(/\[.*\]/s);
        if (jsonMatch) {
          testResults = JSON.parse(jsonMatch[0]);
        }
      } catch (e) {
        // If JSON parsing fails, treat as error
        error = 'Failed to parse test results';
      }
      
      // Check if container was killed by timeout
      const killedByTimeout = waitResult.StatusCode === 137 || executionTime >= timeout;
      
      if (killedByTimeout) {
        error = `Time limit exceeded (${timeLimit}s)`;
      }
      
      // Get memory usage
      const stats = await this.container.stats({ stream: false });
      const memoryUsage = stats.memory_stats.usage || 0;
      
      return {
        success: !killedByTimeout && testResults.length > 0 && testResults.every((t: any) => t.passed),
        executionTime,
        memoryUsage: Math.round(memoryUsage / 1024), // Convert to KB
        testResults,
        output,
        error,
        logs: logsString,
      };
      
    } catch (error: any) {
      throw new Error(`Container execution failed: ${error.message}`);
    }
  }

  private calculateScore(testResults: any[]): number {
    if (testResults.length === 0) return 0;
    
    const passedTests = testResults.filter((t: any) => t.passed);
    const score = (passedTests.length / testResults.length) * 100;
    
    // Apply penalty for slow tests
    const averageTime = testResults.reduce((sum: number, t: any) => sum + (t.time || 0), 0) / testResults.length;
    const timePenalty = averageTime > 1000 ? 10 : 0; // Penalize if average time > 1 second
    
    return Math.max(0, score - timePenalty);
  }

  private async cleanup(): Promise<void> {
    if (this.container) {
      try {
        await this.container.stop();
        await this.container.remove();
      } catch (error) {
        console.warn('Failed to cleanup container:', error);
      } finally {
        this.container = null;
      }
    }
  }
}

// Singleton instance
export const gradingService = new DockerGradingService();

// Utility function to grade a submission
export async function gradeSubmission(submissionId: string) {
  try {
    // Get submission details
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: { challenge: true },
    });

    if (!submission) {
      throw new Error('Submission not found');
    }

    if (!submission.challenge.testCases) {
      throw new Error('No test cases defined for this challenge');
    }

    // Parse test cases
    let testCases;
    try {
      testCases = JSON.parse(submission.challenge.testCases as string);
    } catch {
      testCases = [];
    }

    // Grade the submission
    const result = await gradingService.gradeSubmission({
      submissionId,
      code: submission.code,
      language: submission.language,
      testCases,
      timeLimit: submission.challenge.timeLimit || 30,
      memoryLimit: submission.challenge.memoryLimit || 512,
    });

    return result;
  } catch (error: any) {
    console.error('Grading failed:', error);
    throw error;
  }
}