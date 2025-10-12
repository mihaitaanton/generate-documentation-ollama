import axios from 'axios';

export interface OllamaOptions {
  model?: string;
  baseUrl?: string;
  temperature?: number;
}

export class OllamaService {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(options?: OllamaOptions) {
    const baseUrl = options?.baseUrl ?? process.env.OLLAMA_BASE_URL;
    const model = options?.model ?? process.env.OLLAMA_MODEL;

    if (!baseUrl) {
      throw new Error('OLLAMA_BASE_URL environment variable is required');
    }
    if (!model) {
      throw new Error('OLLAMA_MODEL environment variable is required');
    }

    this.baseUrl = baseUrl;
    this.model = model;
  }

  // Getter methods for accessing private properties
  get getBaseUrl(): string {
    return this.baseUrl;
  }

  get getModel(): string {
    return this.model;
  }

  async generate(
    prompt: string,
    options?: { model?: string; temperature?: number }
  ): Promise<string> {
    const url = `${this.baseUrl.replace(/\/$/, '')}/api/generate`;
    const body = {
      model: options?.model ?? this.model,
      prompt,
      stream: false,
      options: {
        temperature:
          options?.temperature ??
          Number(process.env.OLLAMA_DEFAULT_TEMPERATURE),
      },
    };
    const logPrompt =
      (process.env.OLLAMA_LOG_PROMPT ?? '').toLowerCase() === 'true' ||
      process.env.OLLAMA_LOG_PROMPT === '1';
    const logResponse =
      (process.env.OLLAMA_LOG_RESPONSE ?? '').toLowerCase() === 'true' ||
      process.env.OLLAMA_LOG_RESPONSE === '1';
    const maxChars = Number(process.env.OLLAMA_LOG_MAX_CHARS);

    const startedAt = Date.now();
    console.log(
      `🧠 [Ollama] Request model=${body.model} temp=${body.options.temperature} promptChars=${prompt.length}`
    );
    if (logPrompt) {
      const preview =
        prompt.length > maxChars
          ? `${prompt.slice(0, maxChars)}... [truncated]`
          : prompt;
      console.log(`🧠 [Ollama] Prompt:\n${preview}`);
    }

    try {
      const response = await axios.post(url, body, {
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const durationMs = Date.now() - startedAt;
      const json = response.data as { response?: string };
      const content = (json.response ?? '').trim();
      console.log(
        `✅ [Ollama] Success durationMs=${durationMs} responseChars=${content.length}`
      );
      if (logResponse) {
        const preview =
          content.length > maxChars
            ? `${content.slice(0, maxChars)}... [truncated]`
            : content;
        console.log(`✅ [Ollama] Response:\n${preview}`);
      }
      return content;
    } catch (error: any) {
      const durationMs = Date.now() - startedAt;

      // Better error message extraction
      let errorMessage = 'Unknown error';
      let statusCode = 'unknown';

      if (error.response) {
        statusCode = error.response.status;
        // Try to get meaningful error message from response
        if (error.response.data) {
          if (typeof error.response.data === 'string') {
            errorMessage = error.response.data;
          } else if (error.response.data.error) {
            errorMessage = error.response.data.error;
          } else if (error.response.data.message) {
            errorMessage = error.response.data.message;
          } else {
            errorMessage = JSON.stringify(error.response.data);
          }
        } else if (error.response.statusText) {
          errorMessage = error.response.statusText;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }

      console.error(
        `❌ [Ollama] Failed durationMs=${durationMs} status=${statusCode} error=${errorMessage}`
      );

      if (logResponse) {
        const preview =
          String(errorMessage).length > maxChars
            ? `${String(errorMessage).slice(0, maxChars)}... [truncated]`
            : String(errorMessage);
        console.error(`❌ [Ollama] Error details:\n${preview}`);

        // Also log the full error for debugging
        if (error.response?.data) {
          console.error(
            `❌ [Ollama] Full response data:`,
            JSON.stringify(error.response.data, null, 2)
          );
        }
      }

      throw new Error(`Ollama request failed (${statusCode}): ${errorMessage}`);
    }
  }
}

// Factory function to create OllamaService after environment variables are loaded
let _ollamaServiceInstance: OllamaService | null = null;

export function getOllamaService(): OllamaService {
  if (!_ollamaServiceInstance) {
    _ollamaServiceInstance = new OllamaService();
  }
  return _ollamaServiceInstance;
}

// For backward compatibility
export const ollamaService = {
  get baseUrl() {
    return getOllamaService().getBaseUrl;
  },
  get model() {
    return getOllamaService().getModel;
  },
  generate: (...args: Parameters<OllamaService['generate']>) =>
    getOllamaService().generate(...args),
};
