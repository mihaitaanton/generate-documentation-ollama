import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import yauzl from 'yauzl';
import { promisify } from 'util';

const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);
const access = promisify(fs.access);

export interface UploadedFile {
  originalName: string;
  filename: string;
  path: string;
  size: number;
  mimetype: string;
}

export interface ExtractedRepository {
  repositoryId: string;
  extractPath: string;
  files: string[];
  totalSize: number;
}

export class FileService {
  private readonly uploadsDir: string;
  private readonly extractedDir: string;

  constructor() {
    // Paths relative to project root
    // Since we're in backend/src/services, go up to project root
    this.uploadsDir = path.resolve(process.cwd(), '../user-uploads');
    this.extractedDir = path.join(this.uploadsDir, 'extracted');
    this.ensureDirectories();
  }

  private async ensureDirectories(): Promise<void> {
    try {
      await access(this.uploadsDir);
    } catch {
      await mkdir(this.uploadsDir, { recursive: true });
    }

    try {
      await access(this.extractedDir);
    } catch {
      await mkdir(this.extractedDir, { recursive: true });
    }
  }

  getUploadPath(filename: string): string {
    return path.join(this.uploadsDir, filename);
  }

  getExtractPath(repositoryId: string): string {
    return path.join(this.extractedDir, repositoryId);
  }

  getTempExtractPath(repositoryId: string): string {
    const ts = Date.now();
    return path.join(this.extractedDir, 'tmp', `${repositoryId}-${ts}`);
  }

  async extractZip(
    repositoryId: string,
    zipPath: string
  ): Promise<ExtractedRepository> {
    const extractPath = this.getExtractPath(repositoryId);
    return this.extractZipToPath(repositoryId, zipPath, extractPath);
  }

  async extractZipToPath(
    repositoryId: string,
    zipPath: string,
    extractPath: string
  ): Promise<ExtractedRepository> {
    // Ensure extract directory exists
    try {
      await access(extractPath);
    } catch {
      await mkdir(extractPath, { recursive: true });
    }

    return new Promise((resolve, reject) => {
      const files: string[] = [];
      let totalSize = 0;

      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err) {
          reject(new Error(`Failed to open ZIP file: ${err.message}`));
          return;
        }

        if (!zipfile) {
          reject(new Error('ZIP file is invalid'));
          return;
        }

        zipfile.readEntry();

        zipfile.on('entry', (entry) => {
          const entryPath = entry.fileName;

          // Skip directories and hidden files
          if (entryPath.endsWith('/') || entryPath.startsWith('.')) {
            zipfile.readEntry();
            return;
          }

          // Skip files that are too large (100MB per file)
          if (entry.uncompressedSize > 100 * 1024 * 1024) {
            zipfile.readEntry();
            return;
          }

          const fullPath = path.join(extractPath, entryPath);
          const dir = path.dirname(fullPath);

          // Ensure directory exists
          fs.mkdir(dir, { recursive: true }, (mkdirErr) => {
            if (mkdirErr) {
              reject(
                new Error(`Failed to create directory: ${mkdirErr.message}`)
              );
              return;
            }

            zipfile.openReadStream(entry, (readErr, readStream) => {
              if (readErr) {
                reject(new Error(`Failed to read entry: ${readErr.message}`));
                return;
              }

              if (!readStream) {
                reject(new Error('Failed to create read stream'));
                return;
              }

              const writeStream = fs.createWriteStream(fullPath);

              readStream.on('end', () => {
                files.push(entryPath);
                totalSize += entry.uncompressedSize;
                zipfile.readEntry();
              });

              readStream.on('error', (streamErr) => {
                reject(new Error(`Stream error: ${streamErr.message}`));
              });

              writeStream.on('error', (writeErr) => {
                reject(new Error(`Write error: ${writeErr.message}`));
              });

              readStream.pipe(writeStream);
            });
          });
        });

        zipfile.on('end', () => {
          resolve({
            repositoryId,
            extractPath,
            files,
            totalSize,
          });
        });

        zipfile.on('error', (zipErr) => {
          reject(new Error(`ZIP processing error: ${zipErr.message}`));
        });
      });
    });
  }

  async deleteExtractedFiles(repositoryId: string): Promise<void> {
    const extractPath = this.getExtractPath(repositoryId);

    try {
      await fs.promises.rm(extractPath, { recursive: true, force: true });
    } catch (error) {
      console.error(
        `Failed to delete extracted files for ${repositoryId}:`,
        error
      );
      // Don't throw - this is cleanup, not critical
    }
  }

  async deleteUploadedFile(filePath: string): Promise<void> {
    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      console.error(`Failed to delete uploaded file ${filePath}:`, error);
      // Don't throw - this is cleanup, not critical
    }
  }

  async deleteDirectory(dirPath: string): Promise<void> {
    try {
      await fs.promises.rm(dirPath, { recursive: true, force: true });
    } catch (error) {
      // ignore
    }
  }

  async moveDirectory(src: string, dest: string): Promise<void> {
    const parent = path.dirname(dest);
    await fs.promises.mkdir(parent, { recursive: true }).catch(() => {});
    await this.deleteDirectory(dest);
    await fs.promises.rename(src, dest);
  }

  private async listFilesRecursive(root: string): Promise<string[]> {
    const out: string[] = [];
    const stack: string[] = [root];
    while (stack.length) {
      const current = stack.pop()!;
      const entries = await fs.promises
        .readdir(current, { withFileTypes: true })
        .catch(() => [] as fs.Dirent[]);
      for (const e of entries) {
        const full = path.join(current, e.name);
        if (e.isDirectory()) stack.push(full);
        else out.push(full);
      }
    }
    return out;
  }

  private async hashFileSha1(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha1');
      const stream = fs.createReadStream(filePath);
      stream.on('error', (e) => resolve(''));
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
    });
  }

  async computeDirectoryManifest(
    root: string
  ): Promise<Map<string, { size: number; hash: string }>> {
    const manifest = new Map<string, { size: number; hash: string }>();
    try {
      const files = await this.listFilesRecursive(root);
      for (const full of files) {
        const rel = path.relative(root, full).replace(/\\/g, '/');
        try {
          const stat = await fs.promises.stat(full);
          const hash = await this.hashFileSha1(full);
          manifest.set(rel, { size: stat.size, hash });
        } catch {
          // ignore per-file errors
        }
      }
    } catch {
      // ignore
    }
    return manifest;
  }

  async compareDirectories(
    a: string,
    b: string
  ): Promise<{
    added: string[];
    removed: string[];
    changed: string[];
    totalDifferences: number;
  }> {
    const [ma, mb] = await Promise.all([
      this.computeDirectoryManifest(a),
      this.computeDirectoryManifest(b),
    ]);
    const added: string[] = [];
    const removed: string[] = [];
    const changed: string[] = [];

    const allKeys = new Set<string>([...ma.keys(), ...mb.keys()]);
    for (const k of allKeys) {
      const va = ma.get(k);
      const vb = mb.get(k);
      if (va && !vb) removed.push(k);
      else if (!va && vb) added.push(k);
      else if (va && vb && (va.size !== vb.size || va.hash !== vb.hash))
        changed.push(k);
    }

    return {
      added,
      removed,
      changed,
      totalDifferences: added.length + removed.length + changed.length,
    };
  }

  validateZipFile(
    file: Express.Multer.File,
    maxSizeBytes?: number
  ): {
    valid: boolean;
    error?: string;
  } {
    // Check file type
    if (
      !file.mimetype.includes('zip') &&
      !file.originalname.toLowerCase().endsWith('.zip')
    ) {
      return { valid: false, error: 'File must be a ZIP archive' };
    }

    // Check file size with user-specific or default limit
    const maxSize = maxSizeBytes || 100 * 1024 * 1024; // Default 100MB
    if (file.size > maxSize) {
      const maxSizeMB = Math.round((maxSize / (1024 * 1024)) * 100) / 100;
      return {
        valid: false,
        error: `File size must be less than ${maxSizeMB}MB`,
      };
    }

    return { valid: true };
  }

  getFileStats(
    repositoryId: string
  ): Promise<{ fileCount: number; totalSize: number }> {
    return new Promise((resolve, reject) => {
      const extractPath = this.getExtractPath(repositoryId);

      const getStats = (
        dir: string
      ): Promise<{ fileCount: number; totalSize: number }> => {
        return new Promise((resolveStats, rejectStats) => {
          fs.readdir(dir, { withFileTypes: true }, (err, entries) => {
            if (err) {
              rejectStats(err);
              return;
            }

            let fileCount = 0;
            let totalSize = 0;
            let pending = entries.length;

            if (pending === 0) {
              resolveStats({ fileCount, totalSize });
              return;
            }

            entries.forEach((entry) => {
              const fullPath = path.join(dir, entry.name);

              if (entry.isDirectory()) {
                getStats(fullPath)
                  .then((subStats) => {
                    fileCount += subStats.fileCount;
                    totalSize += subStats.totalSize;
                    pending--;
                    if (pending === 0) {
                      resolveStats({ fileCount, totalSize });
                    }
                  })
                  .catch(rejectStats);
              } else {
                fs.stat(fullPath, (statErr, stats) => {
                  if (!statErr) {
                    fileCount++;
                    totalSize += stats.size;
                  }
                  pending--;
                  if (pending === 0) {
                    resolveStats({ fileCount, totalSize });
                  }
                });
              }
            });
          });
        });
      };

      getStats(extractPath).then(resolve).catch(reject);
    });
  }
}

export const fileService = new FileService();
