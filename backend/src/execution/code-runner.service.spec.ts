import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CodeRunnerService } from './code-runner.service';

describe('CodeRunnerService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('signale l’absence de moteur configuré', async () => {
    const runner = new CodeRunnerService(new ConfigService({}));

    expect(runner.provider()).toBeNull();
    expect(runner.isConfigured()).toBe(false);
    expect(runner.languages().provider).toBeNull();
    expect(runner.languages().languages).toContain('python');

    await expect(
      runner.run({ language: 'python', sourceCode: 'print(1)' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('privilégie Judge0 quand les deux moteurs sont configurés', () => {
    const runner = new CodeRunnerService(
      new ConfigService({
        JUDGE0_URL: 'http://judge0.test',
        PISTON_URL: 'http://piston.test',
      }),
    );

    expect(runner.provider()).toBe('judge0');
  });

  it('normalise la réponse de Piston', async () => {
    const runner = new CodeRunnerService(
      new ConfigService({ PISTON_URL: 'http://piston.test/' }),
    );

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          run: { stdout: 'bonjour\n', stderr: '', code: 0, signal: null },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const result = await runner.run({
      language: 'python',
      sourceCode: 'print("bonjour")',
      stdin: '',
    });

    expect(result).toMatchObject({
      provider: 'piston',
      language: 'python',
      stdout: 'bonjour\n',
      output: 'bonjour\n',
      exitCode: 0,
      status: 'Accepted',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://piston.test/api/v2/execute',
      expect.objectContaining({ method: 'POST' }),
    );

    const body = JSON.parse(
      (fetchMock.mock.calls[0][1] as RequestInit).body as string,
    );
    expect(body).toMatchObject({
      language: 'python',
      version: '*',
      files: [{ content: 'print("bonjour")' }],
    });
  });

  it('convertit une erreur réseau en 503', async () => {
    const runner = new CodeRunnerService(
      new ConfigService({ PISTON_URL: 'http://piston.test' }),
    );

    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(
      runner.run({ language: 'python', sourceCode: 'print(1)' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('remonte un refus du moteur en 400', async () => {
    const runner = new CodeRunnerService(
      new ConfigService({ PISTON_URL: 'http://piston.test' }),
    );

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('boom', { status: 500 }));

    await expect(
      runner.run({ language: 'python', sourceCode: 'FAIL' }),
    ).rejects.toThrow('a refusé la requête');
  });
});
