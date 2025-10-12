import fs from 'fs';
import path from 'path';
import { isIgnoredDirectoryName, isIgnoredFileName } from '../config/ignore';

// Simplified interfaces for basic code analysis
export interface BasicFunction {
  name: string;
  isAsync: boolean;
  isExported: boolean;
  filePath: string;
  lineNumber: number;
}

export interface BasicClass {
  name: string;
  isExported: boolean;
  filePath: string;
  lineNumber: number;
  methods: string[];
}

export interface BasicEndpoint {
  method: string;
  path: string;
  filePath: string;
  lineNumber: number;
}

export interface BasicParseResult {
  functions: BasicFunction[];
  classes: BasicClass[];
  endpoints: BasicEndpoint[];
  fileCount: number;
  summary: string;
}

export class SimpleCodeParser {
  private readonly supportedExtensions = ['.js', '.jsx', '.ts', '.tsx'];

  async parseCodebase(rootPath: string): Promise<BasicParseResult> {
    try {
      const files = await this.getSourceFiles(rootPath);
      const functions: BasicFunction[] = [];
      const classes: BasicClass[] = [];
      const endpoints: BasicEndpoint[] = [];

      for (const filePath of files.slice(0, 100)) {
        // Limit to first 100 files for performance
        try {
          const content = await fs.promises.readFile(filePath, 'utf-8');
          const lines = content.split('\n');

          // Extract functions
          functions.push(
            ...this.extractBasicFunctions(filePath, content, lines)
          );

          // Extract classes
          classes.push(...this.extractBasicClasses(filePath, content, lines));

          // Extract API endpoints
          endpoints.push(
            ...this.extractBasicEndpoints(filePath, content, lines)
          );
        } catch (error) {
          console.warn(`Failed to parse file ${filePath}:`, error);
        }
      }

      const summary = this.generateSummary(
        files,
        functions,
        classes,
        endpoints
      );

      return {
        functions,
        classes,
        endpoints,
        fileCount: files.length,
        summary,
      };
    } catch (error) {
      console.error('Error parsing codebase:', error);
      return {
        functions: [],
        classes: [],
        endpoints: [],
        fileCount: 0,
        summary: 'Unable to parse codebase',
      };
    }
  }

  private async getSourceFiles(rootPath: string): Promise<string[]> {
    const files: string[] = [];

    const traverse = async (currentPath: string) => {
      try {
        const entries = await fs.promises.readdir(currentPath, {
          withFileTypes: true,
        });

        for (const entry of entries) {
          const fullPath = path.join(currentPath, entry.name);

          if (entry.isDirectory()) {
            if (!isIgnoredDirectoryName(entry.name)) {
              await traverse(fullPath);
            }
          } else if (entry.isFile()) {
            if (
              !isIgnoredFileName(entry.name) &&
              this.supportedExtensions.includes(path.extname(entry.name))
            ) {
              files.push(fullPath);
            }
          }
        }
      } catch (error) {
        console.warn(`Failed to read directory ${currentPath}:`, error);
      }
    };

    await traverse(rootPath);
    return files;
  }

  private extractBasicFunctions(
    filePath: string,
    content: string,
    lines: string[]
  ): BasicFunction[] {
    const functions: BasicFunction[] = [];

    // Simple regex patterns for functions
    const patterns = [
      /(?:^|\n)(\s*)(export\s+)?(async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g,
      /(?:^|\n)(\s*)(export\s+)?const\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(async\s+)?/g,
      /(?:^|\n)(\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:\s*(async\s+)?\(/g,
    ];

    patterns.forEach((pattern, patternIndex) => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const isExported = Boolean(match[2] && match[2].includes('export'));
        const isAsync =
          Boolean(match[3] && match[3].includes('async')) ||
          Boolean(match[4] && match[4].includes('async'));
        const functionName =
          patternIndex === 2 ? match[2] : match[4] || match[3];

        if (functionName && functionName.length > 0) {
          const lineNumber = content
            .substring(0, match.index)
            .split('\n').length;

          functions.push({
            name: functionName,
            isAsync,
            isExported,
            filePath,
            lineNumber,
          });
        }
      }
    });

    return functions;
  }

  private extractBasicClasses(
    filePath: string,
    content: string,
    lines: string[]
  ): BasicClass[] {
    const classes: BasicClass[] = [];

    // Simple class detection
    const classPattern =
      /(?:^|\n)(\s*)(export\s+)?class\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;

    let match;
    while ((match = classPattern.exec(content)) !== null) {
      const isExported = Boolean(match[2] && match[2].includes('export'));
      const className = match[3];
      const lineNumber = content.substring(0, match.index).split('\n').length;

      // Extract method names (simplified)
      const methods = this.extractClassMethods(content, match.index);

      classes.push({
        name: className || 'UnknownClass',
        isExported,
        filePath,
        lineNumber,
        methods,
      });
    }

    return classes;
  }

  private extractClassMethods(
    content: string,
    classStartIndex: number
  ): string[] {
    const methods: string[] = [];

    // Find the class body
    const classContent = content.substring(classStartIndex);
    const methodPattern =
      /(?:^|\n)\s*(?:public|private|protected)?\s*(?:static\s+)?([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g;

    let match;
    let methodCount = 0;
    while (
      (match = methodPattern.exec(classContent)) !== null &&
      methodCount < 20
    ) {
      const methodName = match[1];
      if (
        methodName &&
        methodName !== 'constructor' &&
        !methods.includes(methodName)
      ) {
        methods.push(methodName);
        methodCount++;
      }
    }

    return methods;
  }

  private extractBasicEndpoints(
    filePath: string,
    content: string,
    lines: string[]
  ): BasicEndpoint[] {
    const endpoints: BasicEndpoint[] = [];

    // Simple endpoint detection for Express/Fastify
    const endpointPattern =
      /(router|app|fastify)\.(get|post|put|delete|patch)\(\s*['\"]([^'\"]+)['\"]/g;

    let match;
    while ((match = endpointPattern.exec(content)) !== null) {
      const methodStr = match[2];
      const pathStr = match[3];

      if (!methodStr || !pathStr) continue;

      const method = methodStr.toUpperCase();
      const path = pathStr;
      const lineNumber = content
        .substring(0, match.index || 0)
        .split('\n').length;

      endpoints.push({
        method,
        path,
        filePath,
        lineNumber,
      });
    }

    return endpoints;
  }

  private generateSummary(
    files: string[],
    functions: BasicFunction[],
    classes: BasicClass[],
    endpoints: BasicEndpoint[]
  ): string {
    const fileTypes = files.reduce(
      (acc, file) => {
        const ext = path.extname(file);
        acc[ext] = (acc[ext] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    const exportedFunctions = functions.filter((f) => f.isExported).length;
    const asyncFunctions = functions.filter((f) => f.isAsync).length;
    const exportedClasses = classes.filter((c) => c.isExported).length;

    return `
# Code Analysis Summary

## File Overview
- Total Files: ${files.length}
- File Types: ${Object.entries(fileTypes)
      .map(([ext, count]) => `${ext}: ${count}`)
      .join(', ')}

## Functions
- Total Functions: ${functions.length}
- Exported Functions: ${exportedFunctions}
- Async Functions: ${asyncFunctions}

## Classes
- Total Classes: ${classes.length}
- Exported Classes: ${exportedClasses}
- Total Methods: ${classes.reduce((sum, c) => sum + c.methods.length, 0)}

## API Endpoints
- Total Endpoints: ${endpoints.length}
- Methods: ${Array.from(new Set(endpoints.map((e) => e.method))).join(', ')}

## Top Functions
${functions
  .slice(0, 10)
  .map((f) => `- ${f.name} (${f.filePath}:${f.lineNumber})`)
  .join('\n')}

## Top Classes
${classes
  .slice(0, 5)
  .map((c) => `- ${c.name} (${c.methods.length} methods)`)
  .join('\n')}

## API Routes
${endpoints
  .slice(0, 10)
  .map((e) => `- ${e.method} ${e.path}`)
  .join('\n')}
`.trim();
  }
}

export const simpleCodeParser = new SimpleCodeParser();
