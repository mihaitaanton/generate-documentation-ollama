import puppeteer from 'puppeteer';
import { marked } from 'marked';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto-js';
import { prisma } from '../config/database';

export interface ExportMetadata {
  title: string;
  author?: string;
  createdAt: string;
  updatedAt: string;
  repositoryName?: string;
  version?: string;
  tags?: string[];
}

export interface ExportOptions {
  includeMetadata?: boolean;
  includeToc?: boolean;
  format?: 'markdown' | 'pdf';
  template?: 'default' | 'professional' | 'minimal';
}

export interface DownloadToken {
  id: string;
  token: string;
  filePath: string;
  fileName: string;
  format: string;
  expiresAt: Date;
  downloads: number;
  maxDownloads: number;
}

// In-memory store for download tokens (in production, use Redis)
const downloadTokens = new Map<string, DownloadToken>();

export class ExportService {
  private readonly exportsDir: string;
  private readonly templatesDir: string;

  constructor() {
    this.exportsDir = path.resolve(process.cwd(), '../user-documents/exports');
    this.templatesDir = path.resolve(__dirname, '../templates');
    this.ensureDirectories();
  }

  private async ensureDirectories(): Promise<void> {
    for (const dir of [this.exportsDir, this.templatesDir]) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  /**
   * Improved release notes format
   */
  public formatReleaseNotes(content: string, repositoryName: string): string {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    // Parse existing content to add new entry at the top
    const lines = content.split('\n');
    const titleIndex = lines.findIndex((line) =>
      line.trim().startsWith('# Release Notes')
    );

    if (titleIndex === -1) {
      // No existing release notes
      return [
        `# ${repositoryName} - Release Notes`,
        '',
        `## ${dateStr.toUpperCase()} UPDATE`,
        '',
        '- Repository updated with latest changes',
        '- Documentation regenerated',
        '',
        '---',
        '',
        content,
      ].join('\n');
    }

    // Insert new update at the top
    const beforeTitle = lines.slice(0, titleIndex + 1);
    const afterTitle = lines.slice(titleIndex + 1);

    const newEntry = [
      '',
      `## ${dateStr.toUpperCase()} UPDATE`,
      '',
      '- Repository updated with latest changes',
      '- Documentation regenerated',
      '',
      '---',
      '',
    ];

    return [...beforeTitle, ...newEntry, ...afterTitle].join('\n');
  }

  /**
   * Export documentation to Markdown with enhanced formatting
   */
  public async exportToMarkdown(
    docId: string,
    options: ExportOptions = {}
  ): Promise<{ filePath: string; metadata: ExportMetadata }> {
    const doc = await prisma.documentation.findUnique({
      where: { id: docId },
      include: { repository: true },
    });

    if (!doc) {
      throw new Error('Documentation not found');
    }

    const metadata: ExportMetadata = {
      title: `${doc.repository.name} - ${doc.type}`,
      author: 'SmartDocs AI',
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      repositoryName: doc.repository.name,
      version: '1.0.0',
      tags: [doc.type, 'auto-generated'],
    };

    let content = doc.content;

    // Add metadata header if requested
    if (options.includeMetadata) {
      const metadataHeader = [
        '---',
        `title: ${metadata.title}`,
        `author: ${metadata.author}`,
        `created: ${metadata.createdAt}`,
        `updated: ${metadata.updatedAt}`,
        `repository: ${metadata.repositoryName}`,
        `version: ${metadata.version}`,
        `tags: ${metadata.tags?.join(', ')}`,
        '---',
        '',
      ].join('\n');
      content = metadataHeader + content;
    }

    // Add table of contents if requested
    if (options.includeToc) {
      const toc = this.generateTableOfContents(content);
      const tocSection = ['## Table of Contents', '', toc, '', '---', ''].join(
        '\n'
      );

      // Insert after metadata or at the beginning
      const insertIndex = options.includeMetadata
        ? content.indexOf('---', content.indexOf('---') + 1) + 4
        : 0;
      content =
        content.slice(0, insertIndex) + tocSection + content.slice(insertIndex);
    }

    // Process and enhance markdown
    content = this.enhanceMarkdown(content);

    const fileName = `${doc.repository.name}_${doc.type}_${Date.now()}.md`;
    const filePath = path.join(this.exportsDir, fileName);

    fs.writeFileSync(filePath, content, 'utf-8');

    return { filePath, metadata };
  }

  /**
   * Export documentation to PDF with professional styling
   */
  public async exportToPDF(
    docId: string,
    options: ExportOptions = {}
  ): Promise<{ filePath: string; metadata: ExportMetadata }> {
    const doc = await prisma.documentation.findUnique({
      where: { id: docId },
      include: { repository: true },
    });

    if (!doc) {
      throw new Error('Documentation not found');
    }

    const metadata: ExportMetadata = {
      title: `${doc.repository.name} - ${doc.type}`,
      author: 'SmartDocs AI',
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      repositoryName: doc.repository.name,
      version: '1.0.0',
      tags: [doc.type, 'auto-generated'],
    };

    // Convert markdown to HTML
    let content = doc.content;
    content = this.enhanceMarkdown(content);

    const html = marked.parse(content, {
      breaks: true,
      gfm: true,
      pedantic: false,
    }) as string;

    // Generate TOC if requested
    const toc = options.includeToc ? this.generateTableOfContents(content) : '';

    // Create full HTML document
    const fullHtml = this.createPDFTemplate(
      html,
      metadata,
      toc,
      options.template || 'default'
    );

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(fullHtml, { waitUntil: 'networkidle0' });

      const fileName = `${doc.repository.name}_${doc.type}_${Date.now()}.pdf`;
      const filePath = path.join(this.exportsDir, fileName);

      await page.pdf({
        path: filePath,
        format: 'A4',
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: `
          <div style="font-size: 10px; padding: 5px; width: 100%; text-align: center;">
            ${metadata.title}
          </div>
        `,
        footerTemplate: `
          <div style="font-size: 10px; padding: 5px; width: 100%; text-align: center;">
            <span class="pageNumber"></span> / <span class="totalPages"></span>
          </div>
        `,
        margin: {
          top: '60px',
          bottom: '60px',
          left: '40px',
          right: '40px',
        },
      });

      return { filePath, metadata };
    } finally {
      await browser.close();
    }
  }

  /**
   * Create a secure download token
   */
  public async createDownloadToken(
    filePath: string,
    fileName: string,
    format: string,
    maxDownloads: number = 5
  ): Promise<string> {
    const tokenId = uuidv4();
    const token = crypto
      .SHA256(`${tokenId}-${Date.now()}-${Math.random()}`)
      .toString();

    const downloadToken: DownloadToken = {
      id: tokenId,
      token,
      filePath,
      fileName,
      format,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      downloads: 0,
      maxDownloads,
    };

    downloadTokens.set(token, downloadToken);

    // Cleanup expired tokens
    this.cleanupExpiredTokens();

    return token;
  }

  /**
   * Validate and consume download token
   */
  public validateDownloadToken(token: string): DownloadToken | null {
    const downloadToken = downloadTokens.get(token);

    if (!downloadToken) {
      return null;
    }

    if (downloadToken.expiresAt < new Date()) {
      downloadTokens.delete(token);
      return null;
    }

    if (downloadToken.downloads >= downloadToken.maxDownloads) {
      return null;
    }

    downloadToken.downloads++;
    return downloadToken;
  }

  /**
   * Enhanced markdown processing
   */
  private enhanceMarkdown(content: string): string {
    // Fix code block formatting
    content = content.replace(
      /```(\w+)?\n([\s\S]*?)\n```/g,
      (match, lang, code) => {
        const language = lang || 'text';
        return `\`\`\`${language}\n${code.trim()}\n\`\`\``;
      }
    );

    // Enhance inline code
    content = content.replace(/`([^`]+)`/g, '`$1`');

    // Ensure proper header formatting (remove any stray # characters that might not be headers)
    content = content.replace(/^#{1,6}\s+/gm, (match) => match);

    // Fix list formatting
    content = content.replace(/^\*\s+/gm, '- ');
    content = content.replace(/^\+\s+/gm, '- ');

    // Add line breaks for better readability
    content = content.replace(/\n{3,}/g, '\n\n');

    // Ensure proper spacing around headers
    content = content.replace(/\n(#{1,6}\s+.*)\n/g, '\n\n$1\n\n');

    return content;
  }

  /**
   * Generate table of contents from markdown headers
   */
  private generateTableOfContents(content: string): string {
    const headers: { level: number; text: string; anchor: string }[] = [];
    const lines = content.split('\n');

    for (const line of lines) {
      const match = line.match(/^(#{1,6})\s+(.+)$/);
      if (match && match[1] && match[2]) {
        const level = match[1].length;
        const text = match[2].trim();
        const anchor = text
          .toLowerCase()
          .replace(/[^\w\s-]/g, '')
          .replace(/\s+/g, '-');
        headers.push({ level, text, anchor });
      }
    }

    return headers
      .map((header) => {
        const indent = '  '.repeat(header.level - 1);
        return `${indent}- [${header.text}](#${header.anchor})`;
      })
      .join('\n');
  }

  /**
   * Create HTML template for PDF generation
   */
  private createPDFTemplate(
    htmlContent: string,
    metadata: ExportMetadata,
    toc: string,
    template: string
  ): string {
    const tocHtml = toc
      ? `
              <div class="toc">
          <h2>Table of Contents</h2>
          ${marked.parse(toc)}
        </div>
      <div class="page-break"></div>
    `
      : '';

    const styles = this.getPDFStyles(template);

    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${metadata.title}</title>
      <style>${styles}</style>
    </head>
    <body>
      <div class="document">
        <div class="header">
          <h1>${metadata.title}</h1>
          <div class="metadata">
            <p><strong>Repository:</strong> ${metadata.repositoryName}</p>
            <p><strong>Generated:</strong> ${new Date(metadata.updatedAt).toLocaleDateString()}</p>
            <p><strong>Version:</strong> ${metadata.version}</p>
          </div>
        </div>
        
        ${tocHtml}
        
        <div class="content">
          ${htmlContent}
        </div>
      </div>
    </body>
    </html>
    `;
  }

  /**
   * Get CSS styles for PDF templates
   */
  private getPDFStyles(template: string): string {
    const baseStyles = `
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        line-height: 1.6;
        color: #333;
        margin: 0;
        padding: 0;
      }
      
      .document {
        max-width: 800px;
        margin: 0 auto;
        padding: 20px;
      }
      
      .header {
        border-bottom: 2px solid #eee;
        padding-bottom: 20px;
        margin-bottom: 30px;
      }
      
      .header h1 {
        margin: 0 0 15px 0;
        color: #2563eb;
      }
      
      .metadata p {
        margin: 5px 0;
        font-size: 14px;
        color: #666;
      }
      
      .toc {
        background: #f8f9fa;
        padding: 20px;
        border-radius: 8px;
        margin-bottom: 30px;
      }
      
      .toc h2 {
        margin-top: 0;
        color: #374151;
      }
      
      .page-break {
        page-break-after: always;
      }
      
      h1, h2, h3, h4, h5, h6 {
        color: #1f2937;
        margin-top: 30px;
        margin-bottom: 15px;
        line-height: 1.3;
        font-weight: 600;
      }
      
      h1 { 
        font-size: 2em;
        border-bottom: 2px solid #e5e7eb;
        padding-bottom: 10px;
      }
      h2 { 
        font-size: 1.5em;
        border-bottom: 1px solid #f3f4f6;
        padding-bottom: 8px;
      }
      h3 { font-size: 1.3em; }
      h4 { font-size: 1.1em; }
      h5 { font-size: 1em; }
      h6 { font-size: 0.9em; }
      
      pre {
        background: #f1f5f9;
        padding: 15px;
        border-radius: 6px;
        overflow-x: auto;
        font-family: 'Monaco', 'Consolas', monospace;
        font-size: 13px;
      }
      
      code {
        background: #e2e8f0;
        padding: 2px 6px;
        border-radius: 3px;
        font-family: 'Monaco', 'Consolas', monospace;
        font-size: 13px;
      }
      
      pre code {
        background: none;
        padding: 0;
      }
      
      blockquote {
        border-left: 4px solid #3b82f6;
        margin: 20px 0;
        padding-left: 20px;
        color: #4b5563;
      }
      
      ul, ol {
        padding-left: 25px;
      }
      
      li {
        margin-bottom: 5px;
      }
      
      table {
        width: 100%;
        border-collapse: collapse;
        margin: 20px 0;
      }
      
      th, td {
        border: 1px solid #d1d5db;
        padding: 12px;
        text-align: left;
      }
      
      th {
        background-color: #f3f4f6;
        font-weight: 600;
      }
      
      td {
        padding: 8px 12px;
        border-bottom: 1px solid #e5e7eb;
      }
      
      /* Ensure any remaining markdown syntax is hidden or handled */
      p {
        margin-bottom: 15px;
        line-height: 1.6;
      }
      
      /* Handle any missed markdown headers that might show as plain text */
      .content > p:first-child {
        margin-top: 0;
      }
      
      /* Style for emphasis */
      strong, b {
        font-weight: 600;
        color: #374151;
      }
      
      em, i {
        font-style: italic;
        color: #4b5563;
      }
      
      /* Better spacing for nested lists */
      ul ul, ol ol, ul ol, ol ul {
        margin-top: 5px;
        margin-bottom: 5px;
      }
    `;

    // Add template-specific styles
    switch (template) {
      case 'professional':
        return (
          baseStyles +
          `
          .header { border-bottom-color: #1f2937; }
          h1, h2, h3 { color: #1f2937; }
          .toc { background: #f9fafb; border: 1px solid #e5e7eb; }
        `
        );
      case 'minimal':
        return (
          baseStyles +
          `
          .header { border-bottom: 1px solid #e5e7eb; }
          .toc { background: none; border: none; padding: 0; }
          h1, h2, h3 { color: #374151; }
        `
        );
      default:
        return baseStyles;
    }
  }

  /**
   * Cleanup expired download tokens
   */
  private cleanupExpiredTokens(): void {
    const now = new Date();
    for (const [token, tokenData] of downloadTokens.entries()) {
      if (tokenData.expiresAt < now) {
        downloadTokens.delete(token);
        // Also cleanup the file if it exists
        try {
          if (fs.existsSync(tokenData.filePath)) {
            fs.unlinkSync(tokenData.filePath);
          }
        } catch (error) {
          console.error('Failed to cleanup file:', error);
        }
      }
    }
  }

  /**
   * Get download statistics
   */
  public getDownloadStats(): {
    totalTokens: number;
    activeTokens: number;
    totalDownloads: number;
  } {
    const now = new Date();
    let totalDownloads = 0;
    let activeTokens = 0;

    for (const tokenData of downloadTokens.values()) {
      totalDownloads += tokenData.downloads;
      if (tokenData.expiresAt > now) {
        activeTokens++;
      }
    }

    return {
      totalTokens: downloadTokens.size,
      activeTokens,
      totalDownloads,
    };
  }
}

export const exportService = new ExportService();
