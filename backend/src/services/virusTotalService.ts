import crypto from 'crypto';
import fs from 'fs/promises';
import FormData from 'form-data';
import axios from 'axios';
import { MalwareScanResult } from './malwareScanService';

export interface VirusTotalConfig {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  usePrivateScanning?: boolean;
}

export interface VirusTotalScanResult {
  scan_id: string;
  scan_date: string;
  permalink: string;
  verbose_msg: string;
  response_code: number;
  sha256: string;
  positives: number;
  total: number;
  scans: Record<
    string,
    {
      detected: boolean;
      version: string;
      result: string | null;
      update: string;
    }
  >;
}

export class VirusTotalService {
  private config: VirusTotalConfig;
  private axiosInstance;

  constructor(config: VirusTotalConfig) {
    this.config = {
      baseUrl: 'https://www.virustotal.com/api/v3',
      timeout: 30000,
      usePrivateScanning: false,
      ...config,
    };

    const axiosConfig = {
      baseURL: this.config.baseUrl || 'https://www.virustotal.com/api/v3',
      timeout: this.config.timeout || 30000,
      headers: {
        'User-Agent': 'SmartDocs-AI/1.0',
        'x-apikey': this.config.apiKey,
      },
    };

    this.axiosInstance = axios.create(axiosConfig);
  }

  /**
   * Scan a file using VirusTotal
   */
  async scanFile(filePath: string): Promise<MalwareScanResult> {
    try {
      console.log(`🔍 Starting VirusTotal scan for: ${filePath}`);
      const scanStartTime = new Date();

      // Calculate file hash
      const fileBuffer = await fs.readFile(filePath);
      const fileHash = crypto
        .createHash('sha256')
        .update(fileBuffer)
        .digest('hex');

      // Check if file was already scanned recently
      const existingReport = await this.getFileReport(fileHash);
      if (existingReport && this.isReportRecent(existingReport)) {
        console.log(
          `📋 Using existing VirusTotal report for hash: ${fileHash}`
        );
        return this.convertToMalwareScanResult(
          existingReport,
          scanStartTime,
          fileHash
        );
      }

      // Upload file for scanning
      const scanId = await this.uploadFile(filePath, fileBuffer);
      console.log(`📤 File uploaded to VirusTotal. Scan ID: ${scanId}`);

      // Check if we got an existing report (409 conflict resolved)
      if (scanId.startsWith('existing-')) {
        const existingHash = scanId.replace('existing-', '');
        const existingReport = await this.getFileReport(existingHash);
        if (existingReport) {
          console.log(`✅ Using existing VirusTotal report for: ${filePath}`);
          return this.convertToMalwareScanResult(
            existingReport,
            scanStartTime,
            fileHash
          );
        }
      }

      // Wait for scan to complete and get results
      const report = await this.waitForScanCompletion(scanId);
      console.log(`✅ VirusTotal scan completed for: ${filePath}`);

      return this.convertToMalwareScanResult(report, scanStartTime, fileHash);
    } catch (error) {
      console.error(`❌ VirusTotal scan failed for ${filePath}:`, error);
      throw new Error(
        `VirusTotal scan failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Upload file to VirusTotal for scanning
   */
  private async uploadFile(
    filePath: string,
    fileBuffer: Buffer
  ): Promise<string> {
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: require('path').basename(filePath),
    });

    const endpoint = '/files';

    try {
      const response = await this.axiosInstance.post(endpoint, formData, {
        headers: {
          ...formData.getHeaders(),
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      });

      if (!response.data.data || !response.data.data.id) {
        throw new Error(`Upload failed: Invalid response format`);
      }

      return response.data.data.id;
    } catch (error: any) {
      if (error.response?.status === 409) {
        // 409 Conflict: File already exists or is being processed
        const fileHash = crypto
          .createHash('sha256')
          .update(fileBuffer)
          .digest('hex');

        console.log(
          `⚠️  File already exists in VirusTotal (409 Conflict), checking for existing report: ${fileHash}`
        );

        // Try to get the existing report
        const existingReport = await this.getFileReport(fileHash);
        if (existingReport) {
          // Return a temporary ID using the hash - we'll use the existing report
          return `existing-${fileHash}`;
        }

        // If no existing report found, throw original error
        throw new Error(
          `File upload conflict (409): ${error.response.data?.error?.message || 'File may already be processing'}`
        );
      }

      // Re-throw other errors
      throw error;
    }
  }

  /**
   * Get scan report by file hash
   */
  private async getFileReport(
    fileHash: string
  ): Promise<VirusTotalScanResult | null> {
    try {
      const response = await this.axiosInstance.get(`/files/${fileHash}`);

      if (response.data && response.data.data) {
        // Convert v3 format to our internal format
        const analysis = response.data.data.attributes.last_analysis_stats;
        return {
          scan_id: response.data.data.id,
          sha256: fileHash,
          response_code: 1,
          scan_date: response.data.data.attributes.last_analysis_date,
          permalink: `https://www.virustotal.com/gui/file/${fileHash}`,
          verbose_msg: 'Scan finished',
          total: analysis.total || 0,
          positives: analysis.malicious || 0,
          scans: response.data.data.attributes.last_analysis_results || {},
        };
      }

      return null;
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log(`📋 No existing report found for hash ${fileHash}`);
      } else {
        console.warn(
          `Could not get existing report for hash ${fileHash}:`,
          error
        );
      }
      return null;
    }
  }

  /**
   * Wait for scan to complete and return results
   */
  private async waitForScanCompletion(
    scanId: string,
    maxAttempts: number = 20
  ): Promise<VirusTotalScanResult> {
    let attempts = 0;
    const delay = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    while (attempts < maxAttempts) {
      try {
        // Use v3 API endpoint for getting analysis results
        const response = await this.axiosInstance.get(`/analyses/${scanId}`);

        if (response.data && response.data.data) {
          const analysis = response.data.data.attributes;

          if (analysis.status === 'completed') {
            // Scan completed - convert to v2 format for compatibility
            const stats = analysis.stats;
            const results = analysis.results || {};

            console.log(
              `✅ Scan ${scanId} completed with ${stats.malicious}/${stats.harmless + stats.malicious + stats.suspicious + stats.undetected} detections`
            );

            return {
              scan_id: scanId,
              sha256: response.data.data.id.split('-')[0], // Extract hash from analysis ID
              response_code: 1,
              scan_date: new Date().toISOString(),
              permalink: `https://www.virustotal.com/gui/file-analysis/${scanId}`,
              verbose_msg: 'Scan finished',
              total:
                stats.harmless +
                stats.malicious +
                stats.suspicious +
                stats.undetected,
              positives: stats.malicious,
              scans: results,
            };
          } else {
            // Still processing
            console.log(
              `⏳ Scan ${scanId} status: ${analysis.status}, waiting... (attempt ${attempts + 1}/${maxAttempts})`
            );
            await delay(15000); // Wait 15 seconds
            attempts++;
          }
        } else {
          throw new Error(`Invalid response format from VirusTotal`);
        }
      } catch (error: any) {
        if (error.response?.status === 404) {
          console.log(
            `⏳ Analysis ${scanId} not ready yet, waiting... (attempt ${attempts + 1}/${maxAttempts})`
          );
        } else {
          console.error(
            `Error checking scan ${scanId}:`,
            error.response?.data || error.message
          );
        }

        if (attempts === maxAttempts - 1) {
          throw error;
        }
        await delay(15000);
        attempts++;
      }
    }

    throw new Error('Scan timeout: VirusTotal scan took too long to complete');
  }

  /**
   * Check if a report is recent enough to use
   */
  private isReportRecent(
    report: VirusTotalScanResult,
    maxAgeHours: number = 24
  ): boolean {
    const reportDate = new Date(report.scan_date);
    const ageHours = (Date.now() - reportDate.getTime()) / (1000 * 60 * 60);
    return ageHours < maxAgeHours;
  }

  /**
   * Convert VirusTotal result to our standard format
   */
  private convertToMalwareScanResult(
    vtResult: VirusTotalScanResult,
    scanTime: Date,
    fileHash: string
  ): MalwareScanResult {
    const isClean = vtResult.positives === 0;
    const detectedThreats = Object.entries(vtResult.scans || {})
      .filter(([_, scan]) => scan.detected)
      .map(([engine, scan]) => ({ engine, threat: scan.result || 'Unknown' }));

    const result: MalwareScanResult = {
      isClean,
      scanEngine: 'VirusTotal',
      scanTime,
      fileHash,
      details: {
        positives: vtResult.positives,
        total: vtResult.total,
        scanId: vtResult.scan_id,
        permalink: vtResult.permalink,
        detectedThreats,
        scanDate: vtResult.scan_date,
        engines: Object.keys(vtResult.scans || {}),
        detectionRate: `${vtResult.positives}/${vtResult.total}`,
      },
    };

    // Only add threatName if threats were detected
    if (!isClean && detectedThreats.length > 0) {
      result.threatName = detectedThreats[0]?.threat || 'Unknown Threat';
    }

    return result;
  }

  /**
   * Get API quota information
   */
  async getQuotaInfo(): Promise<{
    allowed: number;
    used: number;
    remaining: number;
  }> {
    try {
      // VirusTotal doesn't provide direct quota endpoint for v2 API
      // This is a placeholder - you'd track usage in your own database
      return {
        allowed: 4, // Free tier: 4 requests per minute
        used: 0,
        remaining: 4,
      };
    } catch (error) {
      console.error('Failed to get VirusTotal quota info:', error);
      return { allowed: 0, used: 0, remaining: 0 };
    }
  }

  /**
   * Scan multiple files with rate limiting
   */
  async scanFiles(filePaths: string[]): Promise<MalwareScanResult[]> {
    const results: MalwareScanResult[] = [];

    for (const filePath of filePaths) {
      try {
        const result = await this.scanFile(filePath);
        results.push(result);

        // Rate limiting for free tier (4 requests per minute)
        if (!this.config.usePrivateScanning) {
          await new Promise((resolve) => setTimeout(resolve, 15000)); // 15 second delay
        }
      } catch (error) {
        console.error(`Failed to scan ${filePath}:`, error);
        // Continue with other files
      }
    }

    return results;
  }
}

// Factory function to create VirusTotal service
export function createVirusTotalService(): VirusTotalService | null {
  const apiKey = process.env.VIRUSTOTAL_API_KEY;

  if (!apiKey) {
    console.warn(
      '⚠️  VirusTotal API key not configured. Malware scanning will use basic detection only.'
    );
    return null;
  }

  return new VirusTotalService({
    apiKey,
    usePrivateScanning: process.env.VIRUSTOTAL_PRIVATE === 'true',
  });
}
