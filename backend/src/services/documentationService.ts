import fs from 'fs';
import path from 'path';
import { isIgnoredDirectoryName, isIgnoredFileName } from '../config/ignore';
import { prisma } from '../config/database';
import { fileService } from './fileService';
import { ollamaService } from './ai/ollamaService';
import { exportService } from './exportService';
import { NotificationService } from './notificationService';
import {
  buildApplicationOverviewPrompt,
  buildApiListPrompt,
  buildReleaseNotesPrompt,
} from './ai/prompts';
import {
  buildAPIDocumentationPrompt,
  buildCodeReferencePrompt,
  buildArchitectureGuidePrompt,
  buildSecurityGuidePrompt,
  buildTestingGuidePrompt,
  buildDeploymentGuidePrompt,
  buildUserManualPrompt,
  buildDeveloperGuidePrompt,
  buildTroubleshootingPrompt,
  buildPerformanceGuidePrompt,
  buildMigrationGuidePrompt,
} from './ai/enterprisePrompts';
import { simpleCodeParser } from './simpleCodeParser';
import { generateDocumentWithTemplate } from '../templates/documentTemplates';

export type PendingDocType =
  | 'release-notes'
  | 'application-overview'
  | 'api-documentation'
  | 'api-list' // Legacy support
  | 'code-reference'
  | 'architecture-guide'
  | 'security-guide'
  | 'testing-guide'
  | 'deployment-guide'
  | 'user-manual'
  | 'developer-guide'
  | 'troubleshooting'
  | 'performance-guide'
  | 'migration-guide';

export class DocumentationService {
  async processPendingForRepository(repositoryId: string): Promise<void> {
    const [pending, inProgress, done, failed] = await Promise.all([
      prisma.pendingDocumentation.findMany({
        where: { repositoryId, status: 'pending' },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.pendingDocumentation.findMany({
        where: { repositoryId, status: 'in-progress' },
      }),
      prisma.pendingDocumentation.findMany({
        where: { repositoryId, status: 'done' },
      }),
      prisma.pendingDocumentation.findMany({
        where: { repositoryId, status: 'failed' },
      }),
    ]);
    console.log(
      `📄 [Docs] Queue status repo=${repositoryId} ⇒ pending=${pending.length}, in-progress=${inProgress.length}, done=${done.length}, failed=${failed.length}`
    );

    for (const item of pending) {
      console.log(
        `📄 [Docs] Queueing processing for pendingId=${item.id} type=${item.type} repo=${item.repositoryId}`
      );
      await this.processSingle(item.id).catch((err) => {
        console.error('Failed processing pending documentation', item.id, err);
      });
    }
  }

  async processSingle(pendingId: string): Promise<void> {
    const item = await prisma.pendingDocumentation.findUnique({
      where: { id: pendingId },
      include: { repository: true },
    });
    if (!item) return;

    await prisma.pendingDocumentation.update({
      where: { id: pendingId },
      data: { status: 'in-progress' },
    });
    console.log(
      `🚧 [Docs] Started processing pendingId=${pendingId} type=${item.type} repo=${item.repositoryId}`
    );

    // TODO: Send notification to the repository owner when we have user ownership
    // For now, we'll need to find the authenticated user somehow
    // This is a placeholder for when user-repository relationships are established
    try {
      const io = require('./socketService');
    } catch {}

    try {
      const content = await this.generateContent(
        item.repositoryId,
        item.type as PendingDocType
      );
      const existing = await prisma.documentation.findFirst({
        where: { repositoryId: item.repositoryId, type: item.type },
      });
      if (existing) {
        let newContent = content;
        if (item.type === 'release-notes') {
          newContent = `${existing.content.trim()}\n\n${content.trim()}`;
        }
        const updated = await prisma.documentation.update({
          where: { id: existing.id },
          data: { content: newContent },
        });
        console.log(
          `✅ [Docs] Updated documentation id=${updated.id} type=${updated.type} for repo=${item.repositoryId}`
        );
        const preview =
          newContent.length > 300
            ? `${newContent.slice(0, 300)}...`
            : newContent;
        console.log(`📄 [Docs] Content preview:\n${preview}`);
      } else {
        const created = await prisma.documentation.create({
          data: {
            repositoryId: item.repositoryId,
            type: item.type,
            content,
          },
        });
        console.log(
          `✅ [Docs] Generated documentation id=${created.id} type=${created.type} for repo=${item.repositoryId}`
        );
        const preview =
          content.length > 300 ? `${content.slice(0, 300)}...` : content;
        console.log(`📄 [Docs] Content preview:\n${preview}`);
      }

      await prisma.pendingDocumentation.update({
        where: { id: pendingId },
        data: { status: 'done' },
      });
      console.log(`✅ [Docs] Marked pendingId=${pendingId} as done`);

      // TODO: Send success notification to the repository owner when we have user ownership
      // For now, we'll need to find the authenticated user somehow
      // This is a placeholder for when user-repository relationships are established
    } catch (error) {
      await prisma.pendingDocumentation.update({
        where: { id: pendingId },
        data: { status: 'failed' },
      });
      console.error(`❌ [Docs] Failed pendingId=${pendingId}`, error);

      // TODO: Send failure notification to the repository owner when we have user ownership
      // For now, we'll need to find the authenticated user somehow
      // This is a placeholder for when user-repository relationships are established

      throw error;
    }
  }

  private async generateContent(
    repositoryId: string,
    type: PendingDocType
  ): Promise<string> {
    const repo = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });
    const baseExtractPath = fileService.getExtractPath(repositoryId);

    const jsSummary = await this.buildJavaScriptSummary(baseExtractPath);

    if (type === 'release-notes') {
      // First-time initial entry without Ollama
      const existingRL = await prisma.documentation.findFirst({
        where: { repositoryId, type: 'release-notes' },
      });
      if (!existingRL) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        return [
          `# ${repo?.name || 'Repository'} - Release Notes`,
          '',
          `## ${dateStr.toUpperCase()} UPDATE`,
          '',
          '- Initial commit: repository uploaded to SmartDocs AI',
          '- Documentation system initialized',
          '- Ready for AI-powered documentation generation',
        ].join('\n');
      }

      // For existing release notes, generate new content and format properly
      const prompt = buildReleaseNotesPrompt(
        repo?.name || 'Repository',
        jsSummary
      );
      console.log(
        `🧠 [Docs] Calling Ollama for release-notes (repo=${repositoryId}) promptChars=${prompt.length}`
      );
      const aiGeneratedContent = await ollamaService.generate(prompt);

      // Format with proper date structure
      return exportService.formatReleaseNotes(
        aiGeneratedContent,
        repo?.name || 'Repository'
      );
    }

    if (type === 'application-overview') {
      const prompt = buildApplicationOverviewPrompt(
        repo?.name || 'Repository',
        jsSummary
      );
      console.log(
        `🧠 [Docs] Calling Ollama for application-overview (repo=${repositoryId}) promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'api-documentation') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const contextData = {
        endpoints: parseResult.endpoints,
        functions: parseResult.functions.filter(
          (f: any) => f.name.includes('router') || f.name.includes('app')
        ),
        summary: parseResult.summary,
      };

      const prompt = buildAPIDocumentationPrompt(
        repo?.name || 'Repository',
        JSON.stringify(contextData, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for api-documentation (repo=${repositoryId}) endpoints=${parseResult.endpoints.length} promptChars=${prompt.length}`
      );
      const aiContent = await ollamaService.generate(prompt);
      return generateDocumentWithTemplate(
        'api-documentation',
        {
          projectName: repo?.name,
          endpoints: parseResult.endpoints,
          baseUrl: process.env.BASE_URL || 'https://api.example.com',
          apiVersion: '1.0',
        },
        aiContent
      );
    }

    if (type === 'code-reference') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const contextData = {
        functions: parseResult.functions,
        classes: parseResult.classes,
        summary: parseResult.summary,
      };

      const prompt = buildCodeReferencePrompt(
        repo?.name || 'Repository',
        JSON.stringify(contextData, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for code-reference (repo=${repositoryId}) functions=${parseResult.functions.length} classes=${parseResult.classes.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'architecture-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const contextData = {
        endpoints: parseResult.endpoints,
        classes: parseResult.classes,
        functions: parseResult.functions,
        summary: parseResult.summary,
        fileStructure: jsSummary,
      };

      const prompt = buildArchitectureGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(contextData, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for architecture-guide (repo=${repositoryId}) files=${parseResult.fileCount} promptChars=${prompt.length}`
      );
      const aiContent = await ollamaService.generate(prompt);
      return generateDocumentWithTemplate(
        'architecture-guide',
        {
          projectName: repo?.name,
          systemPurpose: 'Core application functionality',
          technologyStack: 'Modern web technologies',
        },
        aiContent
      );
    }

    if (type === 'security-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const securityContext = {
        endpoints: parseResult.endpoints,
        functions: parseResult.functions.filter(
          (f: any) =>
            f.name.includes('auth') ||
            f.name.includes('security') ||
            f.name.includes('validate') ||
            f.name.includes('sanitize')
        ),
        summary: parseResult.summary,
      };

      const prompt = buildSecurityGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(securityContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for security-guide (repo=${repositoryId}) securityFunctions=${securityContext.functions.length} promptChars=${prompt.length}`
      );
      const aiContent = await ollamaService.generate(prompt);
      return generateDocumentWithTemplate(
        'security-guide',
        {
          projectName: repo?.name,
          threatAssessment: 'Standard web application threats apply',
          authenticationMethods:
            securityContext.endpoints.length > 0
              ? 'JWT, API Keys'
              : 'Basic authentication',
        },
        aiContent
      );
    }

    if (type === 'testing-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const testContext = {
        functions: parseResult.functions.filter(
          (f: any) =>
            f.filePath.includes('test') ||
            f.filePath.includes('spec') ||
            f.name.includes('test') ||
            f.name.includes('spec')
        ),
        summary: parseResult.summary,
        fileCount: parseResult.fileCount,
      };

      const prompt = buildTestingGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(testContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for testing-guide (repo=${repositoryId}) testFunctions=${testContext.functions.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'deployment-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const deploymentContext = {
        functions: parseResult.functions.filter(
          (f: any) =>
            f.filePath.includes('docker') ||
            f.filePath.includes('deploy') ||
            f.filePath.includes('config') ||
            f.filePath.includes('infra')
        ),
        endpoints: parseResult.endpoints,
        summary: parseResult.summary,
        fileCount: parseResult.fileCount,
      };

      const prompt = buildDeploymentGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(deploymentContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for deployment-guide (repo=${repositoryId}) configFiles=${deploymentContext.functions.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'user-manual') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const userContext = {
        endpoints: parseResult.endpoints.filter((e: any) => e.method === 'GET'),
        functions: parseResult.functions.filter(
          (f: any) =>
            f.filePath.includes('component') ||
            f.filePath.includes('page') ||
            f.filePath.includes('ui')
        ),
        summary: parseResult.summary,
      };

      const prompt = buildUserManualPrompt(
        repo?.name || 'Repository',
        JSON.stringify(userContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for user-manual (repo=${repositoryId}) getEndpoints=${userContext.endpoints.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'developer-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const devContext = {
        functions: parseResult.functions.filter((f: any) => f.isExported),
        classes: parseResult.classes.filter((c: any) => c.isExported),
        endpoints: parseResult.endpoints,
        summary: parseResult.summary,
        fileStructure: jsSummary,
      };

      const prompt = buildDeveloperGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(devContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for developer-guide (repo=${repositoryId}) exportedFunctions=${devContext.functions.length} exportedClasses=${devContext.classes.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'troubleshooting') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const troubleshootingContext = {
        endpoints: parseResult.endpoints,
        functions: parseResult.functions.filter(
          (f: any) =>
            f.name.includes('error') ||
            f.name.includes('handle') ||
            f.name.includes('catch')
        ),
        summary: parseResult.summary,
      };

      const prompt = buildTroubleshootingPrompt(
        repo?.name || 'Repository',
        JSON.stringify(troubleshootingContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for troubleshooting (repo=${repositoryId}) errorHandlers=${troubleshootingContext.functions.length} endpoints=${troubleshootingContext.endpoints.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'performance-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const performanceContext = {
        functions: parseResult.functions.filter((f: any) => f.isAsync),
        classes: parseResult.classes,
        endpoints: parseResult.endpoints,
        summary: parseResult.summary,
      };

      const prompt = buildPerformanceGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(performanceContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for performance-guide (repo=${repositoryId}) asyncFunctions=${performanceContext.functions.length} classes=${performanceContext.classes.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    if (type === 'migration-guide') {
      const parseResult = await simpleCodeParser.parseCodebase(baseExtractPath);
      const migrationContext = {
        functions: parseResult.functions.filter(
          (f: any) => f.name.includes('legacy') || f.name.includes('migrate')
        ),
        classes: parseResult.classes,
        endpoints: parseResult.endpoints,
        summary: parseResult.summary,
      };

      const prompt = buildMigrationGuidePrompt(
        repo?.name || 'Repository',
        JSON.stringify(migrationContext, null, 2)
      );
      console.log(
        `🧠 [Docs] Calling Ollama for migration-guide (repo=${repositoryId}) migrationFunctions=${migrationContext.functions.length} totalClasses=${migrationContext.classes.length} promptChars=${prompt.length}`
      );
      return await ollamaService.generate(prompt);
    }

    // Fallback
    return '# Documentation\n\nNo content generated.';
  }

  // composePrompt moved to centralized prompts module

  private async buildJavaScriptSummary(rootPath: string): Promise<string> {
    // Walk folder and summarize filenames and top-level exports
    const files: string[] = [];
    try {
      const pending: string[] = [rootPath];
      while (pending.length) {
        const current = pending.pop()!;
        const entries = await fs.promises.readdir(current, {
          withFileTypes: true,
        });
        for (const entry of entries) {
          const full = path.join(current, entry.name);
          if (entry.isDirectory()) {
            if (!isIgnoredDirectoryName(entry.name)) {
              pending.push(full);
            }
          } else if (
            !isIgnoredFileName(entry.name) &&
            /\.(js|ts|jsx|tsx)$/.test(entry.name)
          ) {
            files.push(full);
          }
        }
      }
    } catch {
      // ignore
    }

    const limited = files.slice(0, 50);
    const snippets: string[] = [];
    for (const file of limited) {
      try {
        const text = await fs.promises.readFile(file, 'utf-8');
        const head = text.split('\n').slice(0, 80).join('\n');
        const rel = path.relative(rootPath, file);
        snippets.push(`// File: ${rel}\n${head}`);
      } catch {
        // ignore
      }
    }
    return snippets.join('\n\n---\n\n');
  }

  private async extractExpressRoutes(rootPath: string): Promise<string[]> {
    const routes: string[] = [];
    const visit = async (dir: string) => {
      const entries = await fs.promises.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!isIgnoredDirectoryName(entry.name)) {
            await visit(full);
          }
        } else if (
          !isIgnoredFileName(entry.name) &&
          /\.(js|ts)$/.test(entry.name)
        ) {
          const text = await fs.promises.readFile(full, 'utf-8');
          const regex =
            /(router|app)\.(get|post|put|delete|patch)\(\s*['\"]([^'\"]+)['\"]/gi;
          for (const m of text.matchAll(regex)) {
            const method = m[2] ? m[2].toUpperCase() : undefined;
            const pathStr = m[3];
            if (method && pathStr) {
              routes.push(`${method} ${pathStr}`);
            }
          }
        }
      }
    };

    try {
      await visit(rootPath);
    } catch {
      // ignore
    }
    return Array.from(new Set(routes));
  }
}

export const documentationService = new DocumentationService();
