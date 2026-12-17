// Whether the hosted connector lists its model migration tools for a credential. Not generated.
//
// The tools are on for the server (`--model-migration-tools`), but customer-api refuses every
// /v1/model-migration route unless the project has both model migration switches. Listing them to
// everyone would offer most customers thirteen tools that only answer 403. So in remote OAuth mode
// the server asks customer-api first, through the list it already serves: GET /v1/projects reports
// `modelMigrationsAvailable` per project (app-roark-analytics, the projects route), read with the
// same rule the routes use.
//
// - A connector pinned to a project (`/mcp/<projectId>`) lists them when that project has them.
// - An unpinned connector (`/mcp`, or the origin) lists them when any project the credential
//   reaches has them, since each tool takes a project.
//
// One GET per credential and connector every five minutes, deduplicated while in flight. It fails
// closed. A refusal, a 5xx, a timeout or a body that is not a project list lists no model migration
// tools and is not cached, so the next request asks again. A project without the field (a
// customer-api that has not shipped it) reads as false, like a project without the switches.

import { createHash } from 'node:crypto';
import type { Connector } from './oauth';

const MODEL_MIGRATIONS_CACHE_TTL_MS = 5 * 60_000;
const MODEL_MIGRATIONS_CHECK_TIMEOUT_MS = 3_000;

/** Bounded, and keyed by a hash of the credential, for the same reasons as the bearer verdicts. */
const MODEL_MIGRATIONS_CACHE_MAX = 1_000;

const answers = new Map<string, { available: boolean; expiresAt: number }>();
const inFlight = new Map<string, Promise<boolean>>();

/** Test seam. */
export const clearModelMigrationsCache = (): void => {
  answers.clear();
  inFlight.clear();
};

const remember = (key: string, available: boolean, expiresAt: number): void => {
  if (answers.size >= MODEL_MIGRATIONS_CACHE_MAX) {
    const oldest = answers.keys().next();
    if (!oldest.done) answers.delete(oldest.value);
  }
  answers.set(key, { available, expiresAt });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the list says, or undefined when it is not a list this can read. */
const availableIn = (body: unknown, connector: Connector): boolean | undefined => {
  const data = isRecord(body) ? body['data'] : undefined;
  const projects = isRecord(data) ? data['projects'] : undefined;
  if (!Array.isArray(projects)) return undefined;
  const says = (project: unknown) => isRecord(project) && project['modelMigrationsAvailable'] === true;
  if (connector.kind === 'project') {
    return projects.some(
      (project) => isRecord(project) && project['id'] === connector.projectId && says(project),
    );
  }
  return projects.some(says);
};

export interface ModelMigrationsAvailableDeps {
  /** customer-api base URL, resolved as for the bearer check. */
  baseURL: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  ttlMs?: number;
  timeoutMs?: number;
}

/** Whether this credential, on this connector, reaches a project where model migrations can be used. */
export const modelMigrationsAvailable = async (
  token: string,
  connector: Connector,
  deps: ModelMigrationsAvailableDeps,
): Promise<boolean> => {
  const {
    baseURL,
    fetchImpl = fetch,
    now = Date.now,
    ttlMs = MODEL_MIGRATIONS_CACHE_TTL_MS,
    timeoutMs = MODEL_MIGRATIONS_CHECK_TIMEOUT_MS,
  } = deps;
  const pinned = connector.kind === 'project' ? connector.projectId : '*';
  const key = `${createHash('sha256').update(token).digest('hex')}:${pinned}`;

  const cached = answers.get(key);
  if (cached && cached.expiresAt > now()) return cached.available;

  const running = inFlight.get(key);
  if (running) return running;

  const check = (async (): Promise<boolean> => {
    let available: boolean | undefined;
    try {
      const response = await fetchImpl(`${baseURL.replace(/\/+$/, '')}/v1/projects`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(timeoutMs),
      });
      available = response.ok ? availableIn(await response.json(), connector) : undefined;
    } catch {
      available = undefined;
    }
    if (available === undefined) return false;
    remember(key, available, now() + ttlMs);
    return available;
  })();

  inFlight.set(key, check);
  try {
    return await check;
  } finally {
    inFlight.delete(key);
  }
};
