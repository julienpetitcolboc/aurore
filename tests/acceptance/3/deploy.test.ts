// Acceptance tests for issue #3: the server is deployed on Coolify over HTTPS, /health is public,
// every other route needs a bearer token kept in the vault, and a smoke checks production after a
// merge. The offline tests run on Linux CI without any secret; the production checks live in prod.sh
// and run only when AURORE_PROD_URL is set (the smoke workflow sets it).
//
// Contract imposed by the tests:
//   - GET /health and GET /api/health are public, 200 {"status":"ok"}; /api/health is the existing
//     health check and must stay public for its locked test.
//   - every other route, known or unknown, is behind a bearer token read from AURORE_AUTH_TOKEN at
//     request time; without it, routes fail closed.
//   - GET /api/me with the right token answers 200 {"ok":true}; missing, malformed or wrong tokens
//     answer 401, including when the server has no configured token.
//   - a Dockerfile builds and runs apps/server/dist/index.js on port 3000 without a secret baked in.
//   - .github/workflows/smoke.yml runs after a merge on main, calls tests/acceptance/3/prod.sh with
//     AURORE_PROD_URL=https://aurore.sliiz.com and the AURORE_AUTH_TOKEN secret, and opens an issue
//     titled "incident: ..." on failure.
//   - AGENTS.md documents the production URL and the token variable; the repository contains no
//     token value.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../../apps/server/src/app';

const TOKEN = 'acceptance-token';
const PRODUCTION = 'https://aurore.sliiz.com';

// A brace glob with README avoids the glob engine throwing when Dockerfile is absent.
const rootFiles = import.meta.glob('../../../{Dockerfile,README.md}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const agentsFiles = import.meta.glob('../../../AGENTS.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const envFiles = import.meta.glob('../../../.env.example', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const workflowFiles = import.meta.glob('../../../.github/workflows/*.yml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const sourceFiles = import.meta.glob(
  ['../../../apps/server/src/**/*.ts', '../../../packages/shared/src/**/*.ts'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const first = (files: Record<string, string>): string | null => Object.values(files)[0] ?? null;
const dockerfileOf = (files: Record<string, string>): string | null =>
  Object.entries(files).find(([path]) => /\/Dockerfile$/.test(path))?.[1] ?? null;

const request = (path: string, token?: string) =>
  app.request(path, token === undefined ? undefined : { headers: { Authorization: `Bearer ${token}` } });

const originalToken = process.env.AURORE_AUTH_TOKEN;

beforeEach(() => {
  process.env.AURORE_AUTH_TOKEN = TOKEN;
});

afterAll(() => {
  if (originalToken === undefined) delete process.env.AURORE_AUTH_TOKEN;
  else process.env.AURORE_AUTH_TOKEN = originalToken;
});

describe('#3 the health check is public and everything else needs the bearer token', () => {
  it('serves /health and the existing /api/health without a token', async () => {
    for (const path of ['/health', '/api/health']) {
      const res = await request(path);
      expect(res.status, path).toBe(200);
      expect(await res.json(), path).toEqual({ status: 'ok' });
    }
  });

  it('serves the protected route with the right token', async () => {
    const res = await request('/api/me', TOKEN);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('refuses a protected route without a token', async () => {
    expect((await request('/api/me')).status).toBe(401);
  });

  it('refuses a wrong or malformed token', async () => {
    for (const token of ['wrong-token', '', 'Basic abc', TOKEN.toUpperCase()]) {
      expect((await request('/api/me', token)).status, token).toBe(401);
    }
    const basic = await app.request('/api/me', { headers: { Authorization: 'Basic YWJjOjEyMw==' } });
    expect(basic.status).toBe(401);
    const empty = await app.request('/api/me', { headers: { Authorization: 'Bearer ' } });
    expect(empty.status).toBe(401);
  });

  it('guards unknown routes too, not only the known ones', async () => {
    expect((await request('/api/unknown')).status).toBe(401);
    expect((await app.request('/api/unknown', { method: 'POST' })).status).toBe(401);
    expect((await request('/api/unknown', TOKEN)).status).toBe(404);
  });

  it('fails closed when the server has no configured token', async () => {
    delete process.env.AURORE_AUTH_TOKEN;
    expect((await request('/api/me', 'any-token')).status).toBe(401);
    expect((await request('/api/me', TOKEN)).status).toBe(401);
  });
});

describe('#3 the deployment artifacts', () => {
  it('has a Dockerfile that builds the server and runs it on port 3000', () => {
    const dockerfile = dockerfileOf(rootFiles);
    expect(dockerfile, 'Dockerfile is missing').toBeTruthy();
    const text = dockerfile!;
    expect(text, 'the image is not based on Node 24').toMatch(/FROM\s+node:24/);
    expect(text, 'the Docker image does not install the workspace').toMatch(/pnpm\s+install[^\n]*--frozen-lockfile/);
    expect(text, 'the Docker image does not build the server').toMatch(/pnpm\s+build|--filter\s+@aurore\/server\s+build/);
    expect(text, 'the Docker image does not run the built server').toMatch(/apps\/server\/dist\/index\.js/);
    expect(text, 'the Docker image does not expose the server port').toMatch(/EXPOSE\s+3000/);
    expect(text, 'the Docker image copies a .env').not.toMatch(/(?:COPY|ADD)\s+\.env/);
    expect(text, 'a token is baked into the image').not.toMatch(/(?:AURORE_AUTH_TOKEN|COOLIFY_API_KEY)\s*=\s*\S/);
  });

  it('documents the production URL and the token in AGENTS.md', () => {
    const agents = first(agentsFiles);
    expect(agents, 'AGENTS.md is missing').toBeTruthy();
    expect(agents!, 'the production URL is not documented').toContain('aurore.sliiz.com');
    expect(agents!, 'the token variable is not documented').toContain('AURORE_AUTH_TOKEN');
    expect(agents!, 'the Coolify deployment is not documented').toMatch(/coolify/i);
  });

  it('documents an empty token placeholder and leaves no token in the repository', () => {
    const envExample = first(envFiles);
    expect(envExample, '.env.example is missing').toBeTruthy();
    expect(envExample!, 'AURORE_AUTH_TOKEN is not in .env.example').toMatch(/^AURORE_AUTH_TOKEN=\s*$/m);
    expect(envExample!, 'the .env.example carries a token value').not.toMatch(/AURORE_AUTH_TOKEN=\s*[^\s<"$]/);

    const texts = [
      ...Object.values(sourceFiles),
      ...Object.values(workflowFiles),
      dockerfileOf(rootFiles) ?? '',
      first(agentsFiles) ?? '',
      envExample ?? '',
    ];
    for (const text of texts) {
      expect(text, 'a token value is committed').not.toMatch(/(?:AURORE_AUTH_TOKEN|COOLIFY_API_KEY)\s*=\s*[^\s<"$][^\s]*/);
      expect(text, 'a bearer token is committed').not.toMatch(/Bearer\s+[A-Za-z0-9._~+/-]{20,}/);
    }
  });

  it('has a smoke workflow after main that checks production and opens an incident issue', () => {
    const smoke = Object.entries(workflowFiles).find(([path]) => /\/smoke\.yml$/.test(path))?.[1] ?? null;
    expect(smoke, '.github/workflows/smoke.yml is missing').toBeTruthy();
    const text = smoke!;
    expect(text, 'the smoke does not run after a merge on main').toMatch(/workflow_run|push:/);
    expect(text, 'the smoke does not target main').toMatch(/branches:\s*\[?main/);
    expect(text, 'the smoke does not run on a Linux runner').toMatch(/runs-on:\s*ubuntu-latest/);
    expect(text, 'the smoke does not call the production acceptance script').toMatch(/tests\/acceptance\/3\/prod\.sh/);
    expect(text, 'the smoke does not set the production URL').toMatch(/AURORE_PROD_URL/);
    expect(text, 'the smoke does not target aurore.sliiz.com').toContain(PRODUCTION);
    expect(text, 'the smoke does not use the vault token').toMatch(/AURORE_AUTH_TOKEN/);
    expect(text, 'the smoke does not read the token from secrets').toMatch(/secrets\.AURORE_AUTH_TOKEN/);
    expect(text, 'the smoke cannot open an issue').toMatch(/issues:\s*write/);
    expect(text, 'the smoke does not report an incident title').toContain('incident:');
    expect(text, 'the incident issue is not tied to a failure').toMatch(/failure\(\)/);
    expect(text, 'the smoke does not create a GitHub issue').toMatch(/gh\s+issue\s+create|issues\.create/);
  });
});
