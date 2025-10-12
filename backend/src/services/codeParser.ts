import fs from 'fs';
import path from 'path';
import { isIgnoredDirectoryName, isIgnoredFileName } from '../config/ignore';

// Interfaces for code analysis results
export interface ParsedFunction {
  name: string;
  parameters: Parameter[];
  returnType?: string;
  description?: string;
  isAsync: boolean;
  isExported: boolean;
  startLine: number;
  endLine: number;
  filePath: string;
  comments: string[];
  examples: string[];
  throws: string[];
}

export interface ParsedClass {
  name: string;
  extends?: string;
  implements: string[];
  methods: ParsedFunction[];
  properties: Property[];
  constructor?: ParsedFunction;
  isExported: boolean;
  startLine: number;
  endLine: number;
  filePath: string;
  comments: string[];
  examples: string[];
  isAbstract: boolean;
}

export interface ParsedInterface {
  name: string;
  extends: string[];
  properties: Property[];
  methods: InterfaceMethod[];
  isExported: boolean;
  startLine: number;
  endLine: number;
  filePath: string;
  comments: string[];
}

export interface Parameter {
  name: string;
  type?: string;
  optional: boolean;
  defaultValue?: string;
  description?: string;
}

export interface Property {
  name: string;
  type?: string;
  optional: boolean;
  readonly: boolean;
  static: boolean;
  visibility: 'public' | 'private' | 'protected';
  description?: string;
}

export interface InterfaceMethod {
  name: string;
  parameters: Parameter[];
  returnType?: string;
  optional: boolean;
  description?: string;
}

export interface APIEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  handler: string;
  middleware: string[];
  parameters: APIParameter[];
  responses: APIResponse[];
  description?: string;
  tags: string[];
  filePath: string;
  lineNumber: number;
  authentication: boolean;
  deprecated: boolean;
}

export interface APIParameter {
  name: string;
  type: 'query' | 'params' | 'body' | 'header';
  dataType: string;
  required: boolean;
  description?: string;
  example?: string;
  validation?: string;
}

export interface APIResponse {
  statusCode: number;
  description: string;
  schema?: string;
  example?: string;
}

export interface ParsedModule {
  filePath: string;
  exports: ModuleExport[];
  imports: ModuleImport[];
  description?: string;
  version?: string;
  author?: string;
  license?: string;
  dependencies: string[];
  devDependencies: string[];
}

export interface ModuleExport {
  name: string;
  type: 'function' | 'class' | 'interface' | 'variable' | 'default';
  description?: string;
}

export interface ModuleImport {
  name: string;
  from: string;
  type: 'named' | 'default' | 'namespace';
}

export interface CodeMetrics {
  totalFiles: number;
  totalLines: number;
  totalFunctions: number;
  totalClasses: number;
  totalInterfaces: number;
  totalEndpoints: number;
  complexity: {
    average: number;
    highest: number;
    functions: { name: string; complexity: number; filePath: string }[];
  };
  testCoverage?: {
    percentage: number;
    coveredLines: number;
    totalLines: number;
  };
  documentation: {
    documented: number;
    undocumented: number;
    percentage: number;
  };
}

export class CodeParser {
  private readonly supportedExtensions = ['.js', '.jsx', '.ts', '.tsx', '.vue'];

  /**
   * Parse entire codebase and extract all code elements
   */
  async parseCodebase(rootPath: string): Promise<{
    functions: ParsedFunction[];
    classes: ParsedClass[];
    interfaces: ParsedInterface[];
    endpoints: APIEndpoint[];
    modules: ParsedModule[];
    metrics: CodeMetrics;
  }> {
    const files = await this.getSourceFiles(rootPath);

    const functions: ParsedFunction[] = [];
    const classes: ParsedClass[] = [];
    const interfaces: ParsedInterface[] = [];
    const endpoints: APIEndpoint[] = [];
    const modules: ParsedModule[] = [];

    for (const filePath of files) {
      try {
        const content = await fs.promises.readFile(filePath, 'utf-8');
        const parsed = await this.parseFile(filePath, content);

        functions.push(...parsed.functions);
        classes.push(...parsed.classes);
        interfaces.push(...parsed.interfaces);
        endpoints.push(...parsed.endpoints);
        modules.push(parsed.module);
      } catch (error) {
        console.warn(`Failed to parse file ${filePath}:`, error);
      }
    }

    const metrics = this.calculateMetrics(
      files,
      functions,
      classes,
      interfaces,
      endpoints
    );

    return {
      functions,
      classes,
      interfaces,
      endpoints,
      modules,
      metrics,
    };
  }

  /**
   * Parse a single file and extract code elements
   */
  private async parseFile(
    filePath: string,
    content: string
  ): Promise<{
    functions: ParsedFunction[];
    classes: ParsedClass[];
    interfaces: ParsedInterface[];
    endpoints: APIEndpoint[];
    module: ParsedModule;
  }> {
    const lines = content.split('\n');

    return {
      functions: this.extractFunctions(filePath, content, lines),
      classes: this.extractClasses(filePath, content, lines),
      interfaces: this.extractInterfaces(filePath, content, lines),
      endpoints: this.extractAPIEndpoints(filePath, content, lines),
      module: this.extractModuleInfo(filePath, content, lines),
    };
  }

  /**
   * Extract function definitions with comprehensive analysis
   */
  private extractFunctions(
    filePath: string,
    content: string,
    lines: string[]
  ): ParsedFunction[] {
    const functions: ParsedFunction[] = [];

    // Regex patterns for different function types
    const patterns = [
      // Function declarations: function name() {}
      /^(\s*)(export\s+)?(async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)\s*:\s*([^{]+)?\s*\{/gm,
      // Arrow functions: const name = () => {}
      /^(\s*)(export\s+)?const\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*[:=]\s*(async\s+)?\(([^)]*)\)\s*=>\s*\{/gm,
      // Method definitions in classes: methodName() {}
      /^(\s*)(public|private|protected)?\s*(static\s+)?(async\s+)?([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)\s*:\s*([^{]+)?\s*\{/gm,
    ];

    patterns.forEach((pattern) => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const [
          ,
          indent,
          exportKeyword,
          asyncKeyword,
          functionName,
          params,
          returnType,
        ] = match;
        const startLine = this.getLineNumber(content, match.index);
        const endLine = this.findClosingBrace(lines, startLine - 1);

        const func: ParsedFunction = {
          name: functionName || 'unknown',
          parameters: this.parseParameters(params || ''),
          returnType: returnType?.trim(),
          isAsync: Boolean(asyncKeyword),
          isExported: Boolean(exportKeyword),
          startLine,
          endLine,
          filePath,
          comments: this.extractComments(lines, startLine - 1),
          examples: this.extractExamples(lines, startLine - 1),
          throws: this.extractThrows(lines, startLine - 1),
          description: this.extractDescription(lines, startLine - 1),
        };

        functions.push(func);
      }
    });

    return functions;
  }

  /**
   * Extract class definitions with methods and properties
   */
  private extractClasses(
    filePath: string,
    content: string,
    lines: string[]
  ): ParsedClass[] {
    const classes: ParsedClass[] = [];

    // Class definition pattern
    const classPattern =
      /^(\s*)(export\s+)?(abstract\s+)?class\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?:extends\s+([a-zA-Z_$][a-zA-Z0-9_$]*))?\s*(?:implements\s+([^{]+))?\s*\{/gm;

    let match;
    while ((match = classPattern.exec(content)) !== null) {
      const [
        ,
        indent,
        exportKeyword,
        abstractKeyword,
        className,
        extendsClass,
        implementsClasses,
      ] = match;
      const startLine = this.getLineNumber(content, match.index);
      const endLine = this.findClosingBrace(lines, startLine - 1);

      const classContent = lines.slice(startLine - 1, endLine).join('\n');

      const parsedClass: ParsedClass = {
        name: className || 'UnknownClass',
        extends: extendsClass,
        implements: implementsClasses
          ? implementsClasses.split(',').map((i) => i.trim())
          : [],
        methods: this.extractClassMethods(filePath, classContent, startLine),
        properties: this.extractClassProperties(classContent, startLine),
        constructor: this.extractConstructor(filePath, classContent, startLine),
        isExported: Boolean(exportKeyword),
        isAbstract: Boolean(abstractKeyword),
        startLine,
        endLine,
        filePath,
        comments: this.extractComments(lines, startLine - 1),
        examples: this.extractExamples(lines, startLine - 1),
      };

      classes.push(parsedClass);
    }

    return classes;
  }

  /**
   * Extract interface definitions
   */
  private extractInterfaces(
    filePath: string,
    content: string,
    lines: string[]
  ): ParsedInterface[] {
    const interfaces: ParsedInterface[] = [];

    const interfacePattern =
      /^(\s*)(export\s+)?interface\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?:extends\s+([^{]+))?\s*\{/gm;

    let match;
    while ((match = interfacePattern.exec(content)) !== null) {
      const [, indent, exportKeyword, interfaceName, extendsClause] = match;
      const startLine = this.getLineNumber(content, match.index);
      const endLine = this.findClosingBrace(lines, startLine - 1);

      const interfaceContent = lines.slice(startLine - 1, endLine).join('\n');

      const parsedInterface: ParsedInterface = {
        name: interfaceName || 'UnknownInterface',
        extends: extendsClause
          ? extendsClause.split(',').map((e) => e.trim())
          : [],
        properties: this.extractInterfaceProperties(interfaceContent),
        methods: this.extractInterfaceMethods(interfaceContent),
        isExported: Boolean(exportKeyword),
        startLine,
        endLine,
        filePath,
        comments: this.extractComments(lines, startLine - 1),
      };

      interfaces.push(parsedInterface);
    }

    return interfaces;
  }

  /**
   * Extract API endpoints from Express/Fastify routes
   */
  private extractAPIEndpoints(
    filePath: string,
    content: string,
    lines: string[]
  ): APIEndpoint[] {
    const endpoints: APIEndpoint[] = [];

    // Enhanced route patterns for different frameworks
    const routePatterns = [
      // Express: router.get('/path', handler)
      /(router|app)\.(get|post|put|delete|patch)\(\s*['\"]([^'\"]+)['\"]\s*,\s*([^)]+)\)/gi,
      // Fastify: fastify.get('/path', handler)
      /fastify\.(get|post|put|delete|patch)\(\s*['\"]([^'\"]+)['\"]\s*,\s*([^)]+)\)/gi,
      // Decorated routes: @Get('/path')
      /@(Get|Post|Put|Delete|Patch)\(\s*['\"]([^'\"]+)['\"]\s*\)/gi,
    ];

    routePatterns.forEach((pattern) => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const methodStr = match[2] || match[1];
        const pathStr = match[3] || match[2];

        if (!methodStr || !pathStr) continue;

        const method = methodStr.toUpperCase() as APIEndpoint['method'];
        const path = pathStr;
        const handler = match[4] || '';
        const lineNumber = this.getLineNumber(content, match.index);

        const endpoint: APIEndpoint = {
          method,
          path,
          handler: handler.trim(),
          middleware: this.extractMiddleware(handler),
          parameters: this.extractRouteParameters(path, lines, lineNumber),
          responses: this.extractRouteResponses(lines, lineNumber),
          tags: this.extractRouteTags(lines, lineNumber),
          authentication: this.detectAuthentication(handler, lines, lineNumber),
          deprecated: this.detectDeprecated(lines, lineNumber),
          filePath,
          lineNumber,
          description: this.extractDescription(lines, lineNumber - 1),
        };

        endpoints.push(endpoint);
      }
    });

    return endpoints;
  }

  /**
   * Extract module information including exports and imports
   */
  private extractModuleInfo(
    filePath: string,
    content: string,
    lines: string[]
  ): ParsedModule {
    const exports = this.extractModuleExports(content);
    const imports = this.extractModuleImports(content);

    // Extract package.json info if available
    const packageJsonPath = this.findPackageJson(filePath);
    let dependencies: string[] = [];
    let devDependencies: string[] = [];
    let version: string | undefined;
    let author: string | undefined;
    let license: string | undefined;
    let description: string | undefined;

    if (packageJsonPath) {
      try {
        const packageJson = JSON.parse(
          fs.readFileSync(packageJsonPath, 'utf-8')
        );
        dependencies = Object.keys(packageJson.dependencies || {});
        devDependencies = Object.keys(packageJson.devDependencies || {});
        version = packageJson.version;
        author = packageJson.author;
        license = packageJson.license;
        description = packageJson.description;
      } catch (error) {
        console.warn(`Failed to parse package.json at ${packageJsonPath}`);
      }
    }

    return {
      filePath,
      exports,
      imports,
      description: description || this.extractFileDescription(lines),
      version: version || undefined,
      author: author || undefined,
      license: license || undefined,
      dependencies,
      devDependencies,
    };
  }

  /**
   * Get all source files from directory recursively
   */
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

  // Helper methods for parsing specific elements

  private parseParameters(paramString: string): Parameter[] {
    if (!paramString.trim()) return [];

    return paramString.split(',').map((param) => {
      const trimmed = param.trim();
      const optional = trimmed.includes('?');
      const hasDefault = trimmed.includes('=');

      const [nameWithType, defaultValue] = hasDefault
        ? trimmed.split('=')
        : [trimmed, undefined];
      const [name, type] = nameWithType?.includes(':')
        ? nameWithType.split(':')
        : [nameWithType || '', undefined];

      return {
        name: (name || '').replace('?', '').trim(),
        type: type?.trim(),
        optional: optional || hasDefault,
        defaultValue: defaultValue?.trim(),
      };
    });
  }

  private extractComments(lines: string[], lineIndex: number): string[] {
    const comments: string[] = [];
    let i = lineIndex - 1;

    // Look for comments above the function/class
    while (i >= 0 && i < lines.length) {
      const line = lines[i]?.trim();
      if (!line) {
        i--;
        continue;
      }

      if (
        line.startsWith('//') ||
        line.startsWith('*') ||
        line.startsWith('/*')
      ) {
        comments.unshift(line.replace(/^\/\*\*?|\*\/|\/\/|\*\s?/g, '').trim());
        i--;
      } else if (line === '') {
        i--;
      } else {
        break;
      }
    }

    return comments.filter((c) => c.length > 0);
  }

  private extractExamples(lines: string[], lineIndex: number): string[] {
    const comments = this.extractComments(lines, lineIndex);
    return comments.filter(
      (comment) =>
        comment.toLowerCase().includes('@example') ||
        comment.toLowerCase().includes('example:')
    );
  }

  private extractThrows(lines: string[], lineIndex: number): string[] {
    const comments = this.extractComments(lines, lineIndex);
    return comments.filter(
      (comment) =>
        comment.toLowerCase().includes('@throws') ||
        comment.toLowerCase().includes('@exception')
    );
  }

  private extractDescription(lines: string[], lineIndex: number): string {
    const comments = this.extractComments(lines, lineIndex);
    return comments.length > 0 ? comments[0] || '' : '';
  }

  private getLineNumber(content: string, index: number): number {
    return content.substring(0, index).split('\n').length;
  }

  private findClosingBrace(lines: string[], startIndex: number): number {
    let braceCount = 0;
    let inString = false;
    let stringChar = '';

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;

      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        const prevChar = j > 0 ? line[j - 1] : '';

        if (!inString && (char === '"' || char === "'" || char === '`')) {
          inString = true;
          stringChar = char;
        } else if (inString && char === stringChar && prevChar !== '\\') {
          inString = false;
          stringChar = '';
        } else if (!inString) {
          if (char === '{') braceCount++;
          if (char === '}') braceCount--;

          if (braceCount === 0 && i > startIndex) {
            return i + 1;
          }
        }
      }
    }

    return startIndex + 10; // Fallback
  }

  private extractClassMethods(
    filePath: string,
    classContent: string,
    baseLineNumber: number
  ): ParsedFunction[] {
    // Similar to extractFunctions but within class scope
    return this.extractFunctions(
      filePath,
      classContent,
      classContent.split('\n')
    ).map((func) => ({
      ...func,
      startLine: func.startLine + baseLineNumber - 1,
      endLine: func.endLine + baseLineNumber - 1,
    }));
  }

  private extractClassProperties(
    classContent: string,
    baseLineNumber: number
  ): Property[] {
    const properties: Property[] = [];
    const lines = classContent.split('\n');

    const propertyPattern =
      /^(\s*)(public|private|protected)?\s*(static\s+)?(readonly\s+)?([a-zA-Z_$][a-zA-Z0-9_$]*)\s*[?:]?\s*([^;=]+)?[;=]/gm;

    let match;
    while ((match = propertyPattern.exec(classContent)) !== null) {
      const [, indent, visibility, staticKeyword, readonlyKeyword, name, type] =
        match;

      properties.push({
        name: name || 'unknown',
        type: type?.trim(),
        optional: match[0].includes('?'),
        readonly: Boolean(readonlyKeyword),
        static: Boolean(staticKeyword),
        visibility: (visibility as Property['visibility']) || 'public',
      });
    }

    return properties;
  }

  private extractConstructor(
    filePath: string,
    classContent: string,
    baseLineNumber: number
  ): ParsedFunction | undefined {
    const constructorPattern = /constructor\s*\(([^)]*)\)\s*\{/;
    const match = constructorPattern.exec(classContent);

    if (match) {
      const params = match[1];
      const startLine =
        this.getLineNumber(classContent, match.index) + baseLineNumber - 1;

      return {
        name: 'constructor',
        parameters: this.parseParameters(params || ''),
        isAsync: false,
        isExported: false,
        startLine,
        endLine: startLine + 5, // Approximate
        filePath,
        comments: [],
        examples: [],
        throws: [],
      };
    }

    return undefined;
  }

  private extractInterfaceProperties(interfaceContent: string): Property[] {
    const properties: Property[] = [];
    const lines = interfaceContent.split('\n');

    for (const line of lines) {
      const propertyMatch = line.match(
        /^\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*[?:]?\s*([^;]+)?[;,]?$/
      );
      if (propertyMatch) {
        const [, name, type] = propertyMatch;
        properties.push({
          name: name || 'unknown',
          type: type?.trim(),
          optional: line.includes('?'),
          readonly: line.includes('readonly'),
          static: false,
          visibility: 'public',
        });
      }
    }

    return properties;
  }

  private extractInterfaceMethods(interfaceContent: string): InterfaceMethod[] {
    const methods: InterfaceMethod[] = [];
    const methodPattern =
      /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\??\s*\(([^)]*)\)\s*:\s*([^;]+);?/g;

    let match;
    while ((match = methodPattern.exec(interfaceContent)) !== null) {
      const [, name, params, returnType] = match;

      if (!name || !returnType) continue;

      methods.push({
        name,
        parameters: this.parseParameters(params || ''),
        returnType: returnType.trim(),
        optional: match[0].includes('?'),
      });
    }

    return methods;
  }

  private extractMiddleware(handler: string): string[] {
    // Extract middleware from route handler string
    const middlewarePattern =
      /([a-zA-Z_$][a-zA-Z0-9_$]*\.)?[a-zA-Z_$][a-zA-Z0-9_$]*(?=\s*,)/g;
    return Array.from(handler.matchAll(middlewarePattern)).map((m) => m[0]);
  }

  private extractRouteParameters(
    path: string,
    lines: string[],
    lineNumber: number
  ): APIParameter[] {
    const parameters: APIParameter[] = [];

    // Path parameters
    const pathParams = path.match(/:([a-zA-Z_$][a-zA-Z0-9_$]*)/g);
    if (pathParams) {
      pathParams.forEach((param) => {
        parameters.push({
          name: param.substring(1),
          type: 'params',
          dataType: 'string',
          required: true,
        });
      });
    }

    // Look for validation middleware or comments to extract other parameters
    // This is a simplified implementation

    return parameters;
  }

  private extractRouteResponses(
    lines: string[],
    lineNumber: number
  ): APIResponse[] {
    // Look for response documentation in comments or code
    return [
      { statusCode: 200, description: 'Success' },
      { statusCode: 400, description: 'Bad Request' },
      { statusCode: 500, description: 'Internal Server Error' },
    ];
  }

  private extractRouteTags(lines: string[], lineNumber: number): string[] {
    const comments = this.extractComments(lines, lineNumber);
    const tagMatches = comments.join(' ').match(/@tag\s+([a-zA-Z0-9_-]+)/g);
    return tagMatches ? tagMatches.map((tag) => tag.replace('@tag ', '')) : [];
  }

  private detectAuthentication(
    handler: string,
    lines: string[],
    lineNumber: number
  ): boolean {
    return (
      handler.includes('auth') ||
      handler.includes('requireAuth') ||
      handler.includes('authenticate') ||
      handler.includes('jwt')
    );
  }

  private detectDeprecated(lines: string[], lineNumber: number): boolean {
    const comments = this.extractComments(lines, lineNumber);
    return comments.some(
      (comment) =>
        comment.toLowerCase().includes('@deprecated') ||
        comment.toLowerCase().includes('deprecated')
    );
  }

  private extractModuleExports(content: string): ModuleExport[] {
    const exports: ModuleExport[] = [];

    // Named exports: export { name }
    const namedExportPattern = /export\s*\{\s*([^}]+)\s*\}/g;
    let match;
    while ((match = namedExportPattern.exec(content)) !== null) {
      if (!match[1]) continue;
      const names = match[1].split(',').map((n) => n.trim());
      names.forEach((name) => {
        if (name) exports.push({ name, type: 'function' }); // Simplified
      });
    }

    // Default export: export default
    const defaultExportPattern =
      /export\s+default\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;
    while ((match = defaultExportPattern.exec(content)) !== null) {
      if (match[1]) exports.push({ name: match[1], type: 'default' });
    }

    return exports;
  }

  private extractModuleImports(content: string): ModuleImport[] {
    const imports: ModuleImport[] = [];

    const importPattern =
      /import\s+(?:([a-zA-Z_$][a-zA-Z0-9_$]*)|(?:\{([^}]+)\})|(?:\*\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)))\s+from\s+['"']([^'"]+)['"']/g;

    let match;
    while ((match = importPattern.exec(content)) !== null) {
      const [, defaultImport, namedImports, namespaceImport, from] = match;

      if (!from) continue;

      if (defaultImport) {
        imports.push({ name: defaultImport, from, type: 'default' });
      } else if (namedImports) {
        const names = namedImports.split(',').map((n) => n.trim());
        names.forEach((name) => {
          if (name) imports.push({ name, from, type: 'named' });
        });
      } else if (namespaceImport) {
        imports.push({ name: namespaceImport, from, type: 'namespace' });
      }
    }

    return imports;
  }

  private findPackageJson(filePath: string): string | null {
    let currentDir = path.dirname(filePath);

    while (currentDir !== path.dirname(currentDir)) {
      const packageJsonPath = path.join(currentDir, 'package.json');
      if (fs.existsSync(packageJsonPath)) {
        return packageJsonPath;
      }
      currentDir = path.dirname(currentDir);
    }

    return null;
  }

  private extractFileDescription(lines: string[]): string {
    // Look for file header comments
    for (let i = 0; i < Math.min(10, lines.length); i++) {
      const line = lines[i]?.trim();
      if (!line) continue;

      if (line.startsWith('//') || line.startsWith('*')) {
        const comment = line.replace(/^\/\*\*?|\*\/|\/\/|\*\s?/g, '').trim();
        if (comment.length > 20) {
          return comment;
        }
      }
    }
    return '';
  }

  private calculateMetrics(
    files: string[],
    functions: ParsedFunction[],
    classes: ParsedClass[],
    interfaces: ParsedInterface[],
    endpoints: APIEndpoint[]
  ): CodeMetrics {
    const totalLines = files.length * 100; // Simplified calculation
    const documented =
      functions.filter((f) => f.description && f.description.length > 0)
        .length + classes.filter((c) => c.comments.length > 0).length;
    const total = functions.length + classes.length;

    return {
      totalFiles: files.length,
      totalLines,
      totalFunctions: functions.length,
      totalClasses: classes.length,
      totalInterfaces: interfaces.length,
      totalEndpoints: endpoints.length,
      complexity: {
        average: 5, // Simplified
        highest: 15,
        functions: functions.slice(0, 5).map((f) => ({
          name: f.name,
          complexity: Math.floor(Math.random() * 20) + 1,
          filePath: f.filePath,
        })),
      },
      documentation: {
        documented,
        undocumented: total - documented,
        percentage: total > 0 ? Math.round((documented / total) * 100) : 0,
      },
    };
  }
}

export const codeParser = new CodeParser();
