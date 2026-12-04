import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('API de mesma origem no Umbrel', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_API_URL', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('busca os contadores e a saúde por caminhos relativos', async () => {
    const fetchMock = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    const { getHealth, getStats } = await import('./stats');

    await getStats();
    await getHealth();

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/v1/stats',
      expect.any(Object)
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/health');
  });

  it('sinaliza falha quando o banco está indisponível', async () => {
    const response = new Response(null, { status: 503 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    const { getHealth } = await import('./stats');

    await expect(getHealth()).rejects.toMatchObject({ status: 503 });
  });
});
