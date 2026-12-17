import { clearModelMigrationsCache, modelMigrationsAvailable } from '../src/model-migration-gate';
import type { Connector } from '../src/oauth';

const BASE = 'https://api.roark.test/';
const PINNED = '3f2b7c9e-1d4a-4b6c-9e8f-0a1b2c3d4e5f';
const OTHER = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const ORG_WIDE: Connector = { kind: 'mcp' };
const ORIGIN: Connector = { kind: 'origin' };
const PROJECT: Connector = { kind: 'project', projectId: PINNED };

const project = (id: string, modelMigrationsAvailable?: boolean) => ({
  id,
  name: 'Support',
  slug: 'support',
  organization: { id: 'org', name: 'Example' },
  grantedPermissions: ['agent:read'],
  ...(modelMigrationsAvailable === undefined ? {} : { modelMigrationsAvailable }),
});

const listing = (...projects: unknown[]) =>
  new Response(JSON.stringify({ data: { projects } }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const fetchReturning = (respond: () => Response | Promise<Response>) => jest.fn(async () => respond());

beforeEach(() => clearModelMigrationsCache());

describe('modelMigrationsAvailable', () => {
  it('asks GET /v1/projects with the bearer, once', async () => {
    const fetchImpl = fetchReturning(() => listing(project(PINNED, true)));

    expect(
      await modelMigrationsAvailable('tok', ORG_WIDE, { baseURL: BASE, fetchImpl: fetchImpl as any }),
    ).toBe(true);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.roark.test/v1/projects');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer tok');
  });

  it.each([
    [
      'an unpinned connector, one project of several has them',
      ORG_WIDE,
      [project(OTHER, false), project(PINNED, true)],
      true,
    ],
    ['the origin connector, as unpinned', ORIGIN, [project(OTHER, true)], true],
    [
      'an unpinned connector, no project has them',
      ORG_WIDE,
      [project(OTHER, false), project(PINNED, false)],
      false,
    ],
    [
      'a pinned connector whose project has them',
      PROJECT,
      [project(OTHER, false), project(PINNED, true)],
      true,
    ],
    [
      'a pinned connector whose project lacks them, though another has them',
      PROJECT,
      [project(OTHER, true), project(PINNED, false)],
      false,
    ],
    ['a pinned connector whose project is not in the list', PROJECT, [project(OTHER, true)], false],
    ['a customer-api that does not send the field yet', ORG_WIDE, [project(PINNED)], false],
    ['an empty list', ORG_WIDE, [], false],
  ] as const)('answers for %s', async (_name, connector, projects, expected) => {
    const fetchImpl = fetchReturning(() => listing(...projects));
    expect(
      await modelMigrationsAvailable('tok', connector, { baseURL: BASE, fetchImpl: fetchImpl as any }),
    ).toBe(expected);
  });

  it('counts only a literal true', async () => {
    const fetchImpl = fetchReturning(() => listing({ ...project(PINNED), modelMigrationsAvailable: 'true' }));
    expect(
      await modelMigrationsAvailable('tok', ORG_WIDE, { baseURL: BASE, fetchImpl: fetchImpl as any }),
    ).toBe(false);
  });

  it('keeps an answer for five minutes per credential, then asks again', async () => {
    let clock = 0;
    let available = true;
    const fetchImpl = fetchReturning(() => listing(project(PINNED, available)));
    const deps = { baseURL: BASE, fetchImpl: fetchImpl as any, now: () => clock };

    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(true);
    available = false;
    clock = 5 * 60_000 - 1;
    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    clock = 5 * 60_000 + 1;
    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('matches the pinned project whatever the case of the connector URL', async () => {
    const fetchImpl = fetchReturning(() => listing(project(PINNED, true)));
    const upper: Connector = { kind: 'project', projectId: PINNED.toUpperCase() };
    const deps = { baseURL: BASE, fetchImpl: fetchImpl as any };

    expect(await modelMigrationsAvailable('tok', upper, deps)).toBe(true);
    // One answer for the project, however its id is typed.
    expect(await modelMigrationsAvailable('tok', PROJECT, deps)).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('keeps answers apart per credential and per pinned project', async () => {
    const fetchImpl = fetchReturning(() => listing(project(OTHER, true), project(PINNED, false)));
    const deps = { baseURL: BASE, fetchImpl: fetchImpl as any };

    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(true);
    expect(await modelMigrationsAvailable('tok', PROJECT, deps)).toBe(false);
    expect(await modelMigrationsAvailable('other-tok', ORG_WIDE, deps)).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['a 401', () => new Response(null, { status: 401 })],
    ['a 403', () => new Response(null, { status: 403 })],
    ['a 500', () => new Response(null, { status: 500 })],
    ['a body that is not JSON', () => new Response('<html>', { status: 200 })],
    ['a body that is not a project list', () => new Response(JSON.stringify({ data: {} }), { status: 200 })],
    [
      'a failed connection',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
  ] as const)('fails closed on %s, and keeps that answer for thirty seconds only', async (_name, failure) => {
    let clock = 0;
    let failing = true;
    const fetchImpl = jest.fn(async () => (failing ? failure() : listing(project(PINNED, true))));
    const deps = { baseURL: BASE, fetchImpl: fetchImpl as any, now: () => clock };

    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(false);
    failing = false;
    clock = 30_000 - 1;
    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    clock = 30_000 + 1;
    expect(await modelMigrationsAvailable('tok', ORG_WIDE, deps)).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('fails closed when customer-api does not answer in time', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    expect(
      await modelMigrationsAvailable('tok', ORG_WIDE, {
        baseURL: BASE,
        fetchImpl: fetchImpl as any,
        timeoutMs: 20,
      }),
    ).toBe(false);
  });

  it('holds at most 1,000 answers, dropping the oldest first', async () => {
    const fetchImpl = fetchReturning(() => listing(project(PINNED, true)));
    const deps = { baseURL: BASE, fetchImpl: fetchImpl as any };

    for (let i = 0; i <= 1_000; i++) await modelMigrationsAvailable(`tok-${i}`, ORG_WIDE, deps);
    expect(fetchImpl).toHaveBeenCalledTimes(1_001);

    await modelMigrationsAvailable('tok-1', ORG_WIDE, deps);
    expect(fetchImpl).toHaveBeenCalledTimes(1_001);
    await modelMigrationsAvailable('tok-0', ORG_WIDE, deps);
    expect(fetchImpl).toHaveBeenCalledTimes(1_002);
  });

  it('makes one call for concurrent requests with the same credential', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const fetchImpl = jest.fn(async () => {
      await gate;
      return listing(project(PINNED, true));
    });
    const deps = { baseURL: BASE, fetchImpl: fetchImpl as any };

    const both = Promise.all([
      modelMigrationsAvailable('tok', ORG_WIDE, deps),
      modelMigrationsAvailable('tok', ORG_WIDE, deps),
    ]);
    release();

    expect(await both).toEqual([true, true]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
