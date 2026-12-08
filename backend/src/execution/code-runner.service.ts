import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ExecuteCodeDto,
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
} from './dto/execute-code.dto';

export type ExecutionProvider = 'judge0' | 'piston';

export interface ExecutionResult {
  provider: ExecutionProvider;
  language: string;
  stdout: string;
  stderr: string;
  output: string;
  exitCode: number | null;
  status: string;
  time: string | null;
  memory: number | null;
}

const JUDGE0_LANGUAGE_IDS: Record<SupportedLanguage, number> = {
  javascript: 63,
  typescript: 74,
  python: 71,
  java: 62,
  c: 50,
  cpp: 54,
  php: 68,
  bash: 46,
  go: 60,
  rust: 73,
};

const PISTON_LANGUAGES: Record<SupportedLanguage, string> = {
  javascript: 'javascript',
  typescript: 'typescript',
  python: 'python',
  java: 'java',
  c: 'c',
  cpp: 'c++',
  php: 'php',
  bash: 'bash',
  go: 'go',
  rust: 'rust',
};

/**
 * Passerelle vers un moteur d'exécution isolé (Judge0 ou Piston).
 *
 * Ce service ne fait que l'appel réseau : il est utilisé par le worker BullMQ,
 * jamais directement par le contrôleur.
 */
@Injectable()
export class CodeRunnerService {
  private readonly logger = new Logger(CodeRunnerService.name);
  private readonly judge0Url?: string;
  private readonly judge0ApiKey?: string;
  private readonly pistonUrl?: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.judge0Url = this.config.get<string>('JUDGE0_URL') || undefined;
    this.judge0ApiKey = this.config.get<string>('JUDGE0_API_KEY') || undefined;
    this.pistonUrl = this.config.get<string>('PISTON_URL') || undefined;
    this.timeoutMs = this.config.get<number>('EXECUTION_TIMEOUT_MS', 20_000);
  }

  provider(): ExecutionProvider | null {
    if (this.judge0Url) {
      return 'judge0';
    }
    if (this.pistonUrl) {
      return 'piston';
    }
    return null;
  }

  isConfigured(): boolean {
    return this.provider() !== null;
  }

  languages() {
    return {
      provider: this.provider(),
      languages: [...SUPPORTED_LANGUAGES],
      maxSourceBytes: 100_000,
      timeoutMs: this.timeoutMs,
    };
  }

  async run(dto: ExecuteCodeDto): Promise<ExecutionResult> {
    if (this.judge0Url) {
      return this.executeWithJudge0(dto);
    }
    if (this.pistonUrl) {
      return this.executeWithPiston(dto);
    }

    throw new ServiceUnavailableException(
      "Aucun moteur d'exécution configuré. Renseignez JUDGE0_URL ou PISTON_URL.",
    );
  }

  private signal(): AbortSignal {
    return AbortSignal.timeout(this.timeoutMs);
  }

  private transportError(provider: string, error: unknown): never {
    const name = error instanceof Error ? error.name : '';
    const message = error instanceof Error ? error.message : String(error);

    if (name === 'TimeoutError' || name === 'AbortError') {
      this.logger.error(
        `${provider} : délai d'exécution dépassé (${this.timeoutMs} ms)`,
      );
      throw new ServiceUnavailableException(
        `Le moteur d'exécution n'a pas répondu dans le délai imparti (${this.timeoutMs} ms).`,
      );
    }

    this.logger.error(`${provider} injoignable : ${message}`);
    throw new ServiceUnavailableException("Le moteur d'exécution est injoignable");
  }

  private async executeWithJudge0(
    dto: ExecuteCodeDto,
  ): Promise<ExecutionResult> {
    const base = this.judge0Url!.replace(/\/$/, '');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.judge0ApiKey) {
      headers['X-RapidAPI-Key'] = this.judge0ApiKey;
    }

    let response: Response;
    try {
      response = await fetch(
        `${base}/submissions?base64_encoded=false&wait=true`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            language_id: JUDGE0_LANGUAGE_IDS[dto.language],
            source_code: dto.sourceCode,
            stdin: dto.stdin ?? '',
          }),
          signal: this.signal(),
        },
      );
    } catch (error) {
      throw this.transportError('Judge0', error);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new BadRequestException(
        `Le moteur d'exécution a refusé la requête (${response.status}) : ${body.slice(0, 200)}`,
      );
    }

    const data = (await response.json()) as {
      stdout?: string | null;
      stderr?: string | null;
      compile_output?: string | null;
      message?: string | null;
      time?: string | null;
      memory?: number | null;
      status?: { id: number; description: string };
    };

    const stdout = data.stdout ?? '';
    const stderr = data.stderr ?? '';
    const compileOutput = data.compile_output ?? '';
    const status = data.status?.description ?? 'Unknown';

    return {
      provider: 'judge0',
      language: dto.language,
      stdout,
      stderr,
      output: stdout || stderr || compileOutput || data.message || '',
      exitCode: data.status && data.status.id === 3 ? 0 : 1,
      status,
      time: data.time ?? null,
      memory: data.memory ?? null,
    };
  }

  private async executeWithPiston(
    dto: ExecuteCodeDto,
  ): Promise<ExecutionResult> {
    const base = this.pistonUrl!.replace(/\/$/, '');

    let response: Response;
    try {
      response = await fetch(`${base}/api/v2/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: PISTON_LANGUAGES[dto.language],
          version: '*',
          files: [{ content: dto.sourceCode }],
          stdin: dto.stdin ?? '',
          run_timeout: 5000,
        }),
        signal: this.signal(),
      });
    } catch (error) {
      throw this.transportError('Piston', error);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new BadRequestException(
        `Le moteur d'exécution a refusé la requête (${response.status}) : ${body.slice(0, 200)}`,
      );
    }

    const data = (await response.json()) as {
      compile?: { stdout?: string; stderr?: string; output?: string };
      run?: {
        stdout?: string;
        stderr?: string;
        output?: string;
        code?: number | null;
        signal?: string | null;
      };
    };

    const stdout = data.run?.stdout ?? '';
    const stderr = (data.compile?.stderr ?? '') + (data.run?.stderr ?? '');
    const compileOutput = data.compile?.stdout ?? '';

    return {
      provider: 'piston',
      language: dto.language,
      stdout,
      stderr,
      output: stdout || stderr || compileOutput,
      exitCode: data.run?.code ?? null,
      status: data.run?.code === 0 ? 'Accepted' : 'Runtime Error',
      time: null,
      memory: null,
    };
  }
}
