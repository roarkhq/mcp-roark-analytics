import Roark from '@roarkanalytics/sdk';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv-provider.js';
import { configureLogger } from '../src/logger';
import { customerQuestionsOf, modelMigrationTools, uploadCurlCommand } from '../src/model-migration-tools';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { DIRECTORY_SERVER_INSTRUCTIONS, directoryServerInstructions } from '../src/directory-tools';
import { parseCLIOptions, parseQueryOptions } from '../src/options';
import { newMcpServer, selectTools } from '../src/server';
import { McpTool } from '../src/types';
import {
  MIGRATION_ID,
  PROJECT_ID,
  REPLAY_SET_ID,
  createdReplaySet,
  estimate,
  modelMigrationInputs,
  modelMigrationResponses,
  resultNotWrittenMigration,
  runningMigration,
} from './fixtures/model-migration';

configureLogger({ level: 'fatal', pretty: false });

// Each tool runs through a real SDK client whose fetch is a stub, so these check the request
// that leaves the connector (method, path, query, body, project header) against the routes of
// app-roark-analytics#4912, and what the tool makes of the answer. No server is involved.

type Seen = { method: string; url: URL; body: unknown; project: string | null };

const stubClient = (
  status: number,
  body: unknown,
  project?: string,
  responseHeaders: Record<string, string> = {},
) => {
  const seen: Seen[] = [];
  const client = new Roark({
    bearerToken: 'test-token',
    maxRetries: 0,
    ...(project ? { project } : {}),
    fetch: async (url, init) => {
      const headers = new Headers(init?.headers);
      seen.push({
        method: String(init?.method),
        url: new URL(String(url)),
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
        project: headers.get('x-roark-project-id'),
      });
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...responseHeaders },
      });
    },
  });
  return { client, seen };
};

const tools = modelMigrationTools();
const toolByName = (name: string): McpTool => {
  const found = tools.find((entry) => entry.tool.name === name);
  if (!found) throw new Error(`missing tool ${name}`);
  return found;
};

const run = async (
  name: string,
  args: Record<string, unknown>,
  {
    status = 200,
    body = modelMigrationResponses[name],
    project = PROJECT_ID,
    headers = {},
  }: { status?: number; body?: unknown; project?: string; headers?: Record<string, string> } = {},
) => {
  const { client, seen } = stubClient(status, body, project, headers);
  const result = await toolByName(name).handler({ reqContext: { client, project }, args });
  return { result, seen };
};

const text = (result: { content: unknown[] }) => (result.content[0] as { text: string }).text;
/** An error answer, which every tool gives as one JSON object. */
const errorOf = (result: { content: unknown[] }) =>
  (JSON.parse(text(result)) as { error: Record<string, unknown> & { message: string } }).error;

const choices = modelMigrationInputs['estimate_model_migration']!;

describe('model migration tools: the request each one sends', () => {
  it.each([
    ['list_migration_models', 'GET', '/v1/model-migration/models', undefined],
    ['list_replay_sets', 'GET', '/v1/model-migration/replay-set', undefined],
    ['get_replay_set', 'GET', `/v1/model-migration/replay-set/${REPLAY_SET_ID}`, undefined],
    ['estimate_model_migration', 'POST', '/v1/model-migration/estimate', choices],
    ['get_model_migration', 'GET', `/v1/model-migration/${MIGRATION_ID}`, undefined],
    [
      'get_model_migration_download',
      'GET',
      `/v1/model-migration/${MIGRATION_ID}/download/CHANGE_LIST`,
      undefined,
    ],
    [
      'create_replay_set',
      'POST',
      '/v1/model-migration/replay-set',
      { name: 'payments-agent-december.ndjson', byteCount: 482113 },
    ],
    ['submit_replay_set', 'POST', `/v1/model-migration/replay-set/${REPLAY_SET_ID}/submit`, undefined],
    [
      'start_model_migration',
      'POST',
      '/v1/model-migration',
      {
        name: 'Move the payments agent',
        ...choices,
        noCallerDetailsConfirmed: true,
        spendCapUsdMicros: 52_000_000,
      },
    ],
    ['stop_model_migration', 'POST', `/v1/model-migration/${MIGRATION_ID}/cancel`, undefined],
    [
      'set_model_migration_spend_cap',
      'PUT',
      `/v1/model-migration/${MIGRATION_ID}/spend-cap`,
      { spendCapUsdMicros: 60_000_000 },
    ],
    [
      'continue_model_migration',
      'POST',
      `/v1/model-migration/${MIGRATION_ID}/continue`,
      { spendCapUsdMicros: 60_000_000 },
    ],
    ['finish_model_migration', 'POST', `/v1/model-migration/${MIGRATION_ID}/finish`, undefined],
    [
      'answer_model_migration_question',
      'POST',
      `/v1/model-migration/${MIGRATION_ID}/question/handover-to-self/answer`,
      { answerId: 'refused', resultVersion: 'rev-3', confirmedRerunUsdMicros: 840_000 },
    ],
    [
      'clear_model_migration_answer',
      'DELETE',
      `/v1/model-migration/${MIGRATION_ID}/question/handover-to-self/answer`,
      undefined,
    ],
  ])('%s sends %s %s', async (name, method, path, body) => {
    const { result, seen } = await run(name, modelMigrationInputs[name] ?? {});

    expect(result.isError).toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ method, project: PROJECT_ID });
    expect(seen[0]!.url.pathname).toBe(path);
    expect(seen[0]!.url.search).toBe('');
    expect(seen[0]!.body).toEqual(body);
  });

  it('agrees with the metadata path and method of every tool', () => {
    const covered = [
      ['list_migration_models', 'get', '/v1/model-migration/models'],
      ['estimate_model_migration', 'post', '/v1/model-migration/estimate'],
      ['list_model_migrations', 'get', '/v1/model-migration'],
      ['set_model_migration_spend_cap', 'put', '/v1/model-migration/{migrationId}/spend-cap'],
    ];
    for (const [name, httpMethod, httpPath] of covered) {
      expect(toolByName(name!).metadata).toMatchObject({ httpMethod, httpPath });
    }
  });

  it('pages list_model_migrations with after and limit as query parameters', async () => {
    const after = '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9';
    const { result, seen } = await run('list_model_migrations', { after, limit: 50 });

    expect(result.isError).toBeUndefined();
    expect(seen[0]!.method).toBe('GET');
    expect(seen[0]!.url.pathname).toBe('/v1/model-migration');
    expect(Object.fromEntries(seen[0]!.url.searchParams)).toEqual({ after, limit: '50' });
  });

  it('lists the first page with no query at all', async () => {
    const { seen } = await run('list_model_migrations', {});
    expect(seen[0]!.url.search).toBe('');
  });

  it('scopes an explicit project onto the request', async () => {
    const other = '7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a';
    const { client, seen } = stubClient(200, modelMigrationResponses['list_migration_models'], PROJECT_ID);
    await toolByName('list_migration_models').handler({
      reqContext: { client, project: PROJECT_ID },
      args: { project: other },
    });
    expect(seen[0]!.project).toBe(other);
  });

  it("sends a call that names no project without one when the connection is not pinned, so the API takes the credential's default", async () => {
    const { client, seen } = stubClient(200, modelMigrationResponses['list_replay_sets']);
    const result = await toolByName('list_replay_sets').handler({
      reqContext: { client, project: undefined },
      args: {},
    });

    expect(result.isError).toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0]!.project).toBeNull();
  });

  it('says to pass project when the API refuses a call that names none from a credential with no default', async () => {
    const { client } = stubClient(400, {
      type: 'validation',
      code: 'missing_required_field',
      message: 'This credential is not tied to a single project.',
    });
    const result = await toolByName('list_model_migrations').handler({
      reqContext: { client, project: undefined },
      args: {},
    });

    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/not tied to a single project/);
    expect(text(result)).toMatch(/pass project: .* has none it may use\. list_projects/);
  });

  it('adds no project advice to a refusal of a call that named its project', async () => {
    const { client } = stubClient(400, {
      type: 'validation',
      code: 'missing_required_field',
      message: 'Something else is missing.',
    });
    const result = await toolByName('list_model_migrations').handler({
      reqContext: { client, project: undefined },
      args: { project: PROJECT_ID },
    });

    expect(result.isError).toBe(true);
    expect(text(result)).not.toMatch(/pass project/);
  });

  it('sends up to the 13 settings the API takes', async () => {
    const candidates = Array.from({ length: 13 }, (_, index) => ({ model: `model-${index}` }));
    const { result, seen } = await run('estimate_model_migration', { ...choices, candidates });

    expect(result.isError).toBeUndefined();
    expect((seen[0]!.body as { candidates: unknown[] }).candidates).toHaveLength(13);
  });

  it('sends what a hand-over to the agent already speaking does when the customer knows it, and nothing when not', async () => {
    const platformAnswers = {
      apiFamilyMayChange: 'YES',
      reasoningEffortPerPrompt: 'NO',
      handoverToSelf: 'REFUSED',
    };
    for (const name of ['estimate_model_migration', 'start_model_migration']) {
      const { result, seen } = await run(name, { ...modelMigrationInputs[name], platformAnswers });
      expect(result.isError).toBeUndefined();
      expect((seen[0]!.body as { platformAnswers: unknown }).platformAnswers).toEqual(platformAnswers);
    }
    const { seen } = await run('start_model_migration', modelMigrationInputs['start_model_migration']!);
    expect((seen[0]!.body as { platformAnswers: object }).platformAnswers).not.toHaveProperty(
      'handoverToSelf',
    );
    const { inputSchema } = toolByName('start_model_migration').tool;
    const answers = (inputSchema.properties!['platformAnswers'] as { properties: Record<string, unknown> })
      .properties;
    expect(Object.keys(answers)).toEqual([
      'apiFamilyMayChange',
      'reasoningEffortPerPrompt',
      'handoverToSelf',
    ]);
  });

  it('sends a second effort for router, guard, signal and filler prompts', async () => {
    const candidates = [
      { model: 'gpt-5.1', reasoningEffort: 'low', helperReasoningEffort: 'none' },
      { model: 'gpt-5.1', reasoningEffort: 'medium', helperReasoningEffort: null },
    ];
    const platformAnswers = { apiFamilyMayChange: 'NO', reasoningEffortPerPrompt: 'YES' };
    for (const name of ['estimate_model_migration', 'start_model_migration']) {
      const { seen } = await run(name, { ...modelMigrationInputs[name], candidates, platformAnswers });
      expect([name, (seen[0]!.body as { candidates: unknown }).candidates]).toEqual([name, candidates]);
    }
  });

  it('sends the models recorded names stand for on the estimate and the start', async () => {
    const namedModels = [{ recordedName: 'quillmere-small', model: 'gpt-4.1-mini' }];
    for (const name of ['estimate_model_migration', 'start_model_migration']) {
      const { seen } = await run(name, { ...modelMigrationInputs[name], namedModels });
      expect([name, (seen[0]!.body as { namedModels: unknown }).namedModels]).toEqual([name, namedModels]);
    }
  });

  it("sends the customer's answers to the estimate's simulation questions on the start", async () => {
    const simulationAnswers = [
      { questionId: 'a1b2c3d4e5f60718', answer: 'YES' },
      { questionId: '0f1e2d3c4b5a6978', answer: 'NO' },
    ];
    const { seen } = await run('start_model_migration', {
      ...modelMigrationInputs['start_model_migration'],
      simulationAnswers,
    });

    expect((seen[0]!.body as { simulationAnswers: unknown }).simulationAnswers).toEqual(simulationAnswers);
  });

  it('sends a candidate with no reasoning effort without one, and a null one as null', async () => {
    const { seen } = await run('estimate_model_migration', {
      ...choices,
      candidates: [{ model: 'gpt-5.1' }, { model: 'gpt-5.1', reasoningEffort: null }],
    });
    expect((seen[0]!.body as { candidates: unknown }).candidates).toEqual([
      { model: 'gpt-5.1' },
      { model: 'gpt-5.1', reasoningEffort: null },
    ]);
  });
});

describe('model migration tools: what they return', () => {
  const validator = new AjvJsonSchemaValidator();

  it.each(Object.keys(modelMigrationResponses))(
    '%s returns the API body as structuredContent its output schema accepts',
    async (name) => {
      const { result } = await run(name, modelMigrationInputs[name] ?? {});

      expect(result.isError).toBeUndefined();
      expect(result.structuredContent).toMatchObject(modelMigrationResponses[name] as object);
      const { tool } = toolByName(name);
      const check = validator.getValidator(tool.outputSchema as Parameters<typeof validator.getValidator>[0])(
        result.structuredContent,
      );
      expect([name, check.valid, check.errorMessage]).toEqual([name, true, undefined]);
    },
  );

  it('get_model_migration carries why a result was not written, and its output schema accepts it', async () => {
    const body = { data: resultNotWrittenMigration };
    const { result } = await run('get_model_migration', { migrationId: MIGRATION_ID }, { body });

    expect(result.structuredContent).toMatchObject(body);
    const { tool } = toolByName('get_model_migration');
    const check = validator.getValidator(tool.outputSchema as Parameters<typeof validator.getValidator>[0])(
      result.structuredContent,
    );
    expect(check.valid).toBe(true);
  });

  it('get_model_migration carries when a run last moved and that it is waiting, and tells the agent what to say', async () => {
    const waiting = {
      data: {
        ...runningMigration,
        run: { ...runningMigration.run, lastMovedAt: '2026-12-17T08:30:00.000Z', waiting: true },
      },
    };
    const { result } = await run('get_model_migration', { migrationId: MIGRATION_ID }, { body: waiting });

    expect(result.structuredContent).toMatchObject(waiting);
    const { tool } = toolByName('get_model_migration');
    const check = validator.getValidator(tool.outputSchema as Parameters<typeof validator.getValidator>[0])(
      result.structuredContent,
    );
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
    type Props = { properties?: Record<string, Props> };
    const runProps = (tool.outputSchema as Props).properties?.['data']?.properties?.['run']?.properties ?? {};
    expect(Object.keys(runProps)).toEqual(expect.arrayContaining(['lastMovedAt', 'waiting']));
    expect(tool.description).toMatch(/while run\.waiting is true it has not moved for 20 minutes or more/);
    expect(tool.description).toMatch(/Roark tries the stuck work again by itself/);
  });

  it('create_replay_set adds a ready curl command and the next steps, and does not send filePath', async () => {
    const { result, seen } = await run('create_replay_set', {
      name: 'payments-agent-december.ndjson',
      byteCount: 482113,
      filePath: '/home/me/exports/payments agent.ndjson',
    });

    expect(seen[0]!.body).toEqual({ name: 'payments-agent-december.ndjson', byteCount: 482113 });
    const content = result.structuredContent as { curlCommand: string; nextSteps: string[]; data: unknown };
    expect(content.data).toEqual(createdReplaySet.data);
    expect(content.curlCommand).toBe(
      "curl --fail-with-body --request 'PUT' --header 'Content-Type: application/x-ndjson' --upload-file '/home/me/exports/payments agent.ndjson' " +
        `'${createdReplaySet.data.upload.url}'`,
    );
    const steps = content.nextSteps.join(' ');
    expect(steps).toMatch(/submit_replay_set/);
    expect(steps).toMatch(/stays AWAITING_UPLOAD until it is submitted/);
    expect(steps).toContain(REPLAY_SET_ID);
    expect(steps).toMatch(/uploaded in the Roark app/);
    expect(steps).toMatch(/15 minutes/);
    expect(steps).toMatch(/make a new set: a set gets no second link/);
  });

  it('create_replay_set fills in a placeholder path when none is given', async () => {
    const { result } = await run('create_replay_set', modelMigrationInputs['create_replay_set']!);
    expect((result.structuredContent as { curlCommand: string }).curlCommand).toContain(
      "--upload-file './recorded-requests.ndjson'",
    );
  });

  it('create_replay_set adds no command for an upload that is not a PUT', async () => {
    const body = {
      data: { ...createdReplaySet.data, upload: { ...createdReplaySet.data.upload, method: 'POST' } },
    };
    const { result } = await run('create_replay_set', modelMigrationInputs['create_replay_set']!, { body });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toEqual(body);
  });

  it('leaves Content-Length out of the command, so curl sends the real size of the file', () => {
    const command = uploadCurlCommand(createdReplaySet.data.upload, './f.ndjson');
    expect(command).not.toMatch(/content-length/i);
    expect(command).toContain("--header 'Content-Type: application/x-ndjson'");
  });

  it('quotes every part of the curl command for a POSIX shell', () => {
    const command = uploadCurlCommand(
      {
        url: "https://x.test/a?b=1&c='2'",
        method: 'PUT',
        headers: { 'Content-Type': 'application/x-ndjson' },
      },
      "it's.ndjson",
    );
    expect(command).toBe(
      `curl --fail-with-body --request 'PUT' --header 'Content-Type: application/x-ndjson' --upload-file 'it'\\''s.ndjson' 'https://x.test/a?b=1&c='\\''2'\\'''`,
    );
  });
});

describe('model migration tools: refusals', () => {
  const refusal = (code: string, message: string, extra: Record<string, unknown> = {}) => ({
    type: 'forbidden',
    code,
    message,
    ...extra,
  });

  it.each([
    ['model_migration_not_enabled', /not switched on for this project/],
    ['model_migration_run_not_enabled', /may not run model migrations itself/],
  ])('answers %s plainly, on a read as on a write', async (code, plain) => {
    for (const name of ['list_model_migrations', 'start_model_migration']) {
      const { result } = await run(name, modelMigrationInputs[name] ?? {}, {
        status: 403,
        body: refusal(code, 'Model migrations are not switched on for this project.'),
      });

      expect(result.isError).toBe(true);
      expect(result.structuredContent).toBeUndefined();
      expect(errorOf(result).message).toMatch(plain);
      expect(errorOf(result).message).toMatch(/ask Roark/);
      expect(errorOf(result)).toMatchObject({ code, status: 403 });
    }
  });

  it.each([
    'create_replay_set',
    'start_model_migration',
    'set_model_migration_spend_cap',
    'continue_model_migration',
  ])(
    'says %s needs a credential that acts as a person, without sending the customer to the app',
    async (name) => {
      const { result } = await run(name, modelMigrationInputs[name]!, {
        status: 403,
        body: refusal(
          'model_migration_personal_credential_required',
          'Starting a model migration needs a credential that acts as a person: ...',
        ),
      });
      expect(result.isError).toBe(true);
      expect(errorOf(result).message).toMatch(
        /a personal API key with write access, or the credential this connector received when someone signed it in/,
      );
      expect(errorOf(result).message).toMatch(/may no longer update agents in this project/);
      expect(errorOf(result).message).toMatch(
        /A project admin who may update agents signs the connector in again/,
      );
      expect(errorOf(result)).toMatchObject({
        code: 'model_migration_personal_credential_required',
        status: 403,
      });
      expect(errorOf(result).message).not.toMatch(
        /Roark app|Model migrations page|switches the organization/,
      );
    },
  );

  it.each([
    ['This API key does not have write permissions. Please use an API key with write scope.'],
    ["This API key does not have the 'agent:update' permission. Contact your project owner to enable it."],
  ])('on a write, says to reconnect granting WRITE with agent update, and keeps "%s"', async (message) => {
    for (const name of ['create_replay_set', 'start_model_migration', 'stop_model_migration']) {
      const { result } = await run(name, modelMigrationInputs[name]!, {
        status: 403,
        body: refusal('insufficient_permissions', message),
      });
      expect(result.isError).toBe(true);
      expect(errorOf(result).message).toMatch(/has them only if they were granted when it was signed in/);
      expect(errorOf(result).message).not.toMatch(/defaults|READ access only/);
      expect(errorOf(result).message).toMatch(
        /A project admin signs the connector in again and, on the consent page, grants WRITE with the agent update permission/,
      );
      expect(errorOf(result)).toMatchObject({ code: 'insufficient_permissions', status: 403 });
      expect(errorOf(result).message).toContain(`The API said: ${message}`);
    }
  });

  it('on a read, names the agent read permission rather than WRITE', async () => {
    const message =
      "This API key does not have the 'agent:read' permission. Contact your project owner to enable it.";
    for (const name of ['list_model_migrations', 'estimate_model_migration']) {
      const { result } = await run(name, modelMigrationInputs[name] ?? {}, {
        status: 403,
        body: refusal('insufficient_permissions', message),
      });
      expect(errorOf(result).message).toMatch(/may not read model migrations in this project/);
      expect(errorOf(result).message).toMatch(/agent:read/);
      expect(errorOf(result).message).not.toMatch(/may not change model migrations/);
      expect(errorOf(result).message).toContain(`The API said: ${message}`);
    }
  });

  it('tells the writes what consent they need, and the person-recorded ones who they act as', () => {
    for (const name of ['submit_replay_set', 'stop_model_migration', 'finish_model_migration']) {
      const { description } = toolByName(name).tool;
      expect(description).toMatch(/WRITE access and the agent update permission \(agent:update\)/);
      expect(description).not.toMatch(/person who signed the connector in/);
    }
    for (const name of [
      'create_replay_set',
      'start_model_migration',
      'set_model_migration_spend_cap',
      'continue_model_migration',
    ]) {
      const { description } = toolByName(name).tool;
      expect(description).toMatch(/WRITE access and the agent update permission \(agent:update\)/);
      expect(description).toMatch(/done by the person who signed the connector in/);
    }
    for (const name of ['list_model_migrations', 'estimate_model_migration']) {
      expect(toolByName(name).tool.description).not.toMatch(/WRITE access/);
    }
    for (const { tool } of modelMigrationTools()) {
      expect(tool.description).not.toMatch(/defaults|READ access only/);
    }
  });

  it('passes on the details a refusal carries', async () => {
    const { result } = await run('start_model_migration', modelMigrationInputs['start_model_migration']!, {
      status: 409,
      body: {
        type: 'conflict',
        code: 'model_migration_already_running',
        message: 'Another model migration of this project has not ended.',
        details: { migrationId: MIGRATION_ID },
      },
    });
    expect(errorOf(result)).toMatchObject({
      code: 'model_migration_already_running',
      status: 409,
      details: { migrationId: MIGRATION_ID },
    });
    expect(errorOf(result).message).toMatch(/one at a time/);
  });

  it('answers a connection error or a timeout with its code and says to try again, never the bare SDK text', async () => {
    const unreachable = (fault: () => Error) =>
      new Roark({
        bearerToken: 'test-token',
        maxRetries: 0,
        project: PROJECT_ID,
        fetch: async () => {
          throw fault();
        },
      });
    const faults: [string, () => Error][] = [
      ['connection', () => new TypeError('fetch failed')],
      ['timeout', () => Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' })],
    ];
    for (const [, fault] of faults) {
      for (const name of ['get_model_migration', 'list_model_migrations']) {
        const result = await toolByName(name).handler({
          reqContext: { client: unreachable(fault), project: PROJECT_ID },
          args: modelMigrationInputs[name] ?? {},
        });
        expect(result.isError).toBe(true);
        expect(errorOf(result)).toEqual({
          code: 'CONNECTION_ERROR',
          status: null,
          message:
            'The Roark API could not be reached, or did not answer in time, so nothing came back. Try again.',
        });
      }
      // Each write names the read that shows whether it went through.
      for (const [name, check] of [
        ['continue_model_migration', 'get_model_migration'],
        ['stop_model_migration', 'get_model_migration'],
        ['create_replay_set', 'list_replay_sets'],
        ['submit_replay_set', 'get_replay_set'],
        ['start_model_migration', 'list_model_migrations'],
      ] as const) {
        const write = await toolByName(name).handler({
          reqContext: { client: unreachable(fault), project: PROJECT_ID },
          args: modelMigrationInputs[name]!,
        });
        expect(errorOf(write)).toEqual({
          code: 'CONNECTION_ERROR',
          status: null,
          message: `The Roark API could not be reached, or did not answer in time, so nothing came back. The change may still have been made: check with ${check}, then try again if it was not.`,
        });
      }
    }
  });

  it("keeps the API's message for a refusal it has no plain words for", async () => {
    const { result } = await run('finish_model_migration', modelMigrationInputs['finish_model_migration']!, {
      status: 409,
      body: {
        type: 'conflict',
        code: 'model_migration_cannot_finish',
        message: 'It cannot be finished yet.',
      },
    });
    expect(result.isError).toBe(true);
    expect(errorOf(result)).toEqual({
      code: 'model_migration_cannot_finish',
      status: 409,
      message: 'It cannot be finished yet.',
    });
  });

  it('answers a database outage as JSON with its message and how long to wait', async () => {
    const { result } = await run('get_model_migration', modelMigrationInputs['get_model_migration']!, {
      status: 503,
      headers: { 'retry-after': '5' },
      body: {
        type: 'service_unavailable',
        code: 'service_unavailable',
        message: 'Roark could not reach its database in time. Try again in 5 seconds.',
      },
    });
    expect(result.isError).toBe(true);
    expect(errorOf(result)).toEqual({
      code: 'service_unavailable',
      status: 503,
      message: 'Roark could not reach its database in time. Try again in 5 seconds.',
      retryAfterSeconds: 5,
    });
  });

  it("says an unexpected error is on Roark's side, and on a write where to check it", async () => {
    const internal = { status: 500, body: { code: 'internal', message: 'Internal server error' } };
    const read = await run('get_model_migration', modelMigrationInputs['get_model_migration']!, internal);
    expect(errorOf(read.result)).toEqual({
      code: 'internal',
      status: 500,
      message:
        'Roark hit an unexpected error on its side, and the API names no cause for it. Try again. If it keeps happening, tell Roark.',
    });
    const write = await run('create_replay_set', modelMigrationInputs['create_replay_set']!, internal);
    expect(errorOf(write.result).message).toMatch(
      /check with list_replay_sets, then try again if it was not/,
    );
  });

  it('says on a write cut by a gateway error where to check whether it went through', async () => {
    const timedOut = { status: 504, body: { message: 'Endpoint request timed out' } };
    const start = await run(
      'start_model_migration',
      modelMigrationInputs['start_model_migration']!,
      timedOut,
    );
    expect(errorOf(start.result)).toEqual({
      code: 'error',
      status: 504,
      message:
        'The Roark API answered with status 504, so it is not known whether the request was done. The change may still have been made: check with list_model_migrations, then try again if it was not. The API said: Endpoint request timed out',
    });
    const cap = await run(
      'set_model_migration_spend_cap',
      modelMigrationInputs['set_model_migration_spend_cap']!,
      { status: 502, body: 'Bad Gateway' },
    );
    expect(errorOf(cap.result)).toMatchObject({ code: 'error', status: 502 });
    expect(errorOf(cap.result).message).toMatch(
      /check with get_model_migration, then try again if it was not\.$/,
    );
    // A read answers as the API did, and a 503 on a write keeps the API's words and wait.
    const read = await run('get_model_migration', modelMigrationInputs['get_model_migration']!, timedOut);
    expect(errorOf(read.result)).toEqual({
      code: 'error',
      status: 504,
      message: 'Endpoint request timed out',
    });
    const busy = await run('continue_model_migration', modelMigrationInputs['continue_model_migration']!, {
      status: 503,
      headers: { 'retry-after': '5' },
      body: { code: 'service_unavailable', message: 'Try again in 5 seconds.' },
    });
    expect(errorOf(busy.result)).toEqual({
      code: 'service_unavailable',
      status: 503,
      message: 'Try again in 5 seconds.',
      retryAfterSeconds: 5,
    });
  });
});

describe('model migration tools: inputs refused before any request', () => {
  const start = modelMigrationInputs['start_model_migration']!;

  it.each([
    [
      'start_model_migration',
      { ...start, noCallerDetailsConfirmed: false },
      /noCallerDetailsConfirmed must be true/,
    ],
    [
      'start_model_migration',
      { ...start, noCallerDetailsConfirmed: 'yes' },
      /noCallerDetailsConfirmed must be true/,
    ],
    [
      'start_model_migration',
      { ...start, noCallerDetailsConfirmed: undefined },
      /noCallerDetailsConfirmed must be true/,
    ],
    ['start_model_migration', { ...start, spendCapUsdMicros: undefined }, /spendCapUsdMicros is required/],
    ['start_model_migration', { ...start, spendCapUsdMicros: 52.5 }, /spendCapUsdMicros .* whole number/],
    ['start_model_migration', { ...start, spendCapUsdMicros: 0 }, /spendCapUsdMicros/],
    ['start_model_migration', { ...start, spendCapUsdMicros: 10_000_000_001 }, /spendCapUsdMicros/],
    ['start_model_migration', { ...start, candidates: [] }, /candidates is required/],
    [
      'start_model_migration',
      { ...start, candidates: Array.from({ length: 14 }, () => ({ model: 'gpt-5.1' })) },
      /1 to 13/,
    ],
    [
      'start_model_migration',
      { ...start, candidates: [{ model: 'gpt-5.1', helperReasoningEffort: '' }] },
      /candidates\[0\]\.helperReasoningEffort must be a non-empty string or null/,
    ],
    [
      'estimate_model_migration',
      { ...choices, namedModels: [{ recordedName: 'quillmere-small' }] },
      /namedModels\[0\]\.model is required/,
    ],
    [
      'start_model_migration',
      {
        ...start,
        namedModels: [
          { recordedName: 'quillmere-small', model: 'gpt-4.1-mini' },
          { recordedName: 'quillmere-small', model: 'gpt-4.1' },
        ],
      },
      /namedModels gives recordedName quillmere-small more than once/,
    ],
    [
      'start_model_migration',
      { ...start, simulationAnswers: [{ questionId: 'a1b2c3d4e5f60718', answer: 'MAYBE' }] },
      /simulationAnswers\[0\]\.answer must be one of: YES, NO/,
    ],
    [
      'start_model_migration',
      {
        ...start,
        simulationAnswers: [
          { questionId: 'a1b2c3d4e5f60718', answer: 'YES' },
          { questionId: 'a1b2c3d4e5f60718', answer: 'NO' },
        ],
      },
      /simulationAnswers gives questionId a1b2c3d4e5f60718 more than once/,
    ],
    ['start_model_migration', { ...start, simulationAnswers: 'YES' }, /simulationAnswers must be an array/],
    [
      'start_model_migration',
      { ...start, candidates: [{ reasoningEffort: 'low' }] },
      /candidates\[0\]\.model/,
    ],
    [
      'estimate_model_migration',
      { ...choices, platformAnswers: { apiFamilyMayChange: 'MAYBE', reasoningEffortPerPrompt: 'NO' } },
      /apiFamilyMayChange must be one of: YES, NO, NOT_KNOWN/,
    ],
    ['estimate_model_migration', { ...choices, replaySetId: 'set-1' }, /replaySetId must be a UUID/],
    [
      'start_model_migration',
      {
        ...modelMigrationInputs['start_model_migration'],
        platformAnswers: {
          apiFamilyMayChange: 'YES',
          reasoningEffortPerPrompt: 'NO',
          handoverToSelf: 'MAYBE',
        },
      },
      /handoverToSelf must be one of: CARRIES_ON, REFUSED, NOT_KNOWN/,
    ],
    ['get_model_migration', { migrationId: '../replay-set' }, /migrationId must be a UUID/],
    ['get_model_migration_download', { migrationId: MIGRATION_ID, kind: '../cancel' }, /kind must be one of/],
    ['stop_model_migration', {}, /migrationId is required/],
    ['continue_model_migration', { migrationId: MIGRATION_ID, spendCapUsdMicros: 0 }, /spendCapUsdMicros/],
    ['list_model_migrations', { limit: 51 }, /limit .* 1 to 50/],
    ['list_model_migrations', { after: 'not-a-cursor' }, /after must be a UUID/],
    ['create_replay_set', { name: 'x.ndjson', byteCount: 250 * 1024 * 1024 + 1 }, /byteCount/],
    ['create_replay_set', { byteCount: 10 }, /name is required/],
  ])('%s refuses %j', async (name, args, message) => {
    const { result, seen } = await run(name, args);

    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(message);
    expect(seen).toEqual([]);
  });
});

describe('continuing a run that only writes its result again', () => {
  it('sends no cap when none is given, and the API keeps the one it has', async () => {
    const { result, seen } = await run('continue_model_migration', { migrationId: MIGRATION_ID });

    expect(result.isError).toBeFalsy();
    expect(seen.map(({ method, url, body }) => [method, url.pathname, body])).toEqual([
      ['POST', `/v1/model-migration/${MIGRATION_ID}/continue`, {}],
    ]);
  });

  it('is described: a cap is left out when run.resultOnlyFrom is set', () => {
    const tool = toolByName('continue_model_migration').tool;
    expect(tool.description).toMatch(/run\.resultOnlyFrom/);
    expect(tool.inputSchema.required).toEqual(['migrationId']);
  });
});

describe('model migration tool descriptions', () => {
  it('tell an agent why a run stopped at its time limit, and how long a run takes', () => {
    type Props = { properties?: Record<string, Props> };
    const detail = toolByName('get_model_migration').tool.outputSchema as Props;
    const run = detail.properties?.['data']?.properties?.['run']?.properties ?? {};
    expect(Object.keys(run['timeLimitStop']?.properties ?? {})).toEqual(
      expect.arrayContaining(['reason', 'stoppedIn', 'doneStages', 'continueAtMostUsdMicros', 'message']),
    );
    expect(toolByName('get_model_migration').tool.description).toMatch(/run\.timeLimitStop\.message/);
    expect(toolByName('continue_model_migration').tool.description).toMatch(
      /run\.timeLimitStop\.continueAtMostUsdMicros/,
    );
    const estimate = toolByName('estimate_model_migration').tool.outputSchema as Props;
    expect(Object.keys(estimate.properties?.['data']?.properties?.['duration']?.properties ?? {})).toEqual([
      'lowSeconds',
      'highSeconds',
      'segmentSeconds',
    ]);
    expect(toolByName('estimate_model_migration').tool.description).toMatch(/goes on by itself/);
  });

  it('tell an agent where the result lists its files, and how to get a link to one', () => {
    expect(toolByName('get_model_migration').tool.description).toMatch(/result\.downloads/);
    expect(toolByName('get_model_migration').tool.description).toMatch(/get_model_migration_download/);
    expect(toolByName('get_model_migration_download').tool.description).toMatch(/five minutes/);
  });

  it('say what a run costs and what it needs from the customer', () => {
    const start = toolByName('start_model_migration').tool.description ?? '';
    expect(start).toMatch(/Roark credit/);
    expect(start).toMatch(/no caller details/);
    expect(start).toMatch(/noCallerDetailsConfirmed true only after they confirm/);
    expect(start).toMatch(/estimate_model_migration/);
    expect(toolByName('continue_model_migration').tool.description).toMatch(/Roark credit/);
    expect(toolByName('set_model_migration_spend_cap').tool.description).toMatch(/Roark credit/);
  });

  it('tell an agent that COMPLETED after a re-run is not the answer in the result, and who pays when it is not kept', () => {
    const answer = toolByName('answer_model_migration_question').tool.description;
    expect(answer).toMatch(/COMPLETED alone does not mean the answer is in the result/);
    expect(answer).toMatch(/result\.resultVersion/);
    expect(answer).toMatch(/rerun\.notKeptReason/);
    for (const reason of [
      'STOPPED_BY_MEMBER',
      'STOPPED_AT_SPEND_CAP',
      'STOPPED_AT_TIME_LIMIT',
      'FEWER_REQUESTS',
      'NOT_PLAYED_AGAIN',
      'FAILED',
    ]) {
      expect(answer).toContain(reason);
    }
    expect(answer).toMatch(/are charged for what they used/);
    expect(answer).toMatch(/goes back to the organization's credit/);
    expect(toolByName('get_model_migration').tool.description).toMatch(/whether or not its result was kept/);
  });

  it('tell an agent that the file can be uploaded in the app instead', () => {
    expect(toolByName('create_replay_set').tool.description).toMatch(/uploaded in the Roark app/);
  });

  it('mark reads read-only and the run controls destructive', () => {
    const hints = Object.fromEntries(
      tools.map(({ tool }) => [
        tool.name,
        [tool.annotations?.readOnlyHint, tool.annotations?.destructiveHint],
      ]),
    );
    for (const name of [
      'list_migration_models',
      'list_replay_sets',
      'get_replay_set',
      'estimate_model_migration',
      'list_model_migrations',
      'get_model_migration',
    ]) {
      expect([name, hints[name]]).toEqual([name, [true, false]]);
    }
    for (const name of [
      'start_model_migration',
      'stop_model_migration',
      'continue_model_migration',
      'set_model_migration_spend_cap',
    ]) {
      expect([name, hints[name]]).toEqual([name, [false, true]]);
    }
  });
});

describe('model migration tools: off unless the server is started with them', () => {
  const ORIGINAL = [
    'search_docs',
    'list_projects',
    'list_agents',
    'get_agent',
    'list_agent_endpoints',
    'list_calls',
    'get_call',
    'get_call_transcript',
    'list_call_metrics',
    'list_metric_definitions',
    'get_simulation_results',
    'list_personas',
    'list_customer_flows',
    'list_simulation_environments',
    'create_agent',
    'update_agent',
    'create_agent_endpoint',
    'create_persona',
    'create_customer_flow',
    'run_simulation',
  ];
  const names = (options: Parameters<typeof selectTools>[0]) =>
    selectTools(options)
      .map(({ tool }) => tool.name)
      .sort();

  it('lists only the tools 4.44.7 lists when the option is unset or false', () => {
    expect(names({ toolSurface: 'directory', codeExecutionMode: 'local' })).toEqual([...ORIGINAL].sort());
    expect(
      names({ toolSurface: 'directory', codeExecutionMode: 'local', modelMigrationTools: false }),
    ).toEqual([...ORIGINAL].sort());
  });

  it('lists the sixteen when the option is true, on the directory surface only', () => {
    const on = names({ toolSurface: 'directory', codeExecutionMode: 'local', modelMigrationTools: true });
    expect(on).toHaveLength(ORIGINAL.length + 16);
    expect(on).toEqual(expect.arrayContaining(tools.map(({ tool }) => tool.name)));
    expect(names({ toolSurface: 'code', codeExecutionMode: 'local', modelMigrationTools: true })).toEqual([
      'execute',
      'search_docs',
    ]);
  });

  it('keeps the server instructions unchanged unless the option is on', () => {
    expect(directoryServerInstructions()).toBe(DIRECTORY_SERVER_INSTRUCTIONS);
    expect(directoryServerInstructions({ modelMigrationTools: false })).toBe(DIRECTORY_SERVER_INSTRUCTIONS);
    expect(DIRECTORY_SERVER_INSTRUCTIONS).not.toMatch(/model migration/i);
    expect(directoryServerInstructions({ modelMigrationTools: true })).toMatch(/model migrations/);
  });

  it('tells the client the same through the handshake', async () => {
    const instructionsOf = async (modelMigrationTools?: boolean) => {
      const server = await newMcpServer({ toolSurface: 'directory', modelMigrationTools });
      const client = new Client({ name: 'dark-launch-test', version: '0.0.0' });
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const instructions = client.getInstructions();
      await client.close();
      return instructions;
    };
    expect(await instructionsOf()).toBe(DIRECTORY_SERVER_INSTRUCTIONS);
    expect(await instructionsOf(true)).toMatch(/model migrations/);
  });

  it('cannot be turned on by a query string', () => {
    const parsed = parseQueryOptions(
      { codeExecutionMode: 'local', toolSurface: 'directory', modelMigrationTools: false },
      { tools: ['code', 'docs'], tool: ['start_model_migration'] },
    );
    expect(parsed.modelMigrationTools).toBe(false);
  });

  describe('from the command line and the environment', () => {
    const ENV = 'MCP_SERVER_MODEL_MIGRATION_TOOLS';
    let savedEnv: string | undefined;
    let savedArgv: string[];
    beforeEach(() => {
      savedEnv = process.env[ENV];
      savedArgv = process.argv;
      delete process.env[ENV];
    });
    afterEach(() => {
      if (savedEnv === undefined) delete process.env[ENV];
      else process.env[ENV] = savedEnv;
      process.argv = savedArgv;
    });
    const parse = (args: string[]) => {
      process.argv = ['node', 'test.js', ...args];
      return parseCLIOptions().modelMigrationTools;
    };

    it('is off by default', () => {
      expect(parse([])).toBe(false);
    });

    it('is on with --model-migration-tools', () => {
      expect(parse(['--model-migration-tools'])).toBe(true);
    });

    it(`is on with ${ENV}=true, and off with ${ENV}=false`, () => {
      process.env[ENV] = 'true';
      expect(parse([])).toBe(true);
      process.env[ENV] = 'false';
      expect(parse([])).toBe(false);
    });
  });
});

describe('model migration tools: what the customer is asked before a start', () => {
  const callerDetails = customerQuestionsOf({}).at(-1)!;
  const question = {
    id: 'a1b2c3d4e5f60718',
    kind: 'SIGNAL_RECORD',
    question:
      "May Roark rebuild the running record in signal's notes from tool calls only? Rebuilt that way, it matched 12 of the 15 notes Roark read from your recordings.",
    promptKey: 'signal',
    toolName: null,
    toPromptKey: null,
    callCount: null,
    conversationCount: null,
    rebuiltNoteCount: 12,
    noteCount: 15,
  };
  const body = {
    data: {
      ...estimate.data,
      simulationQuestions: [question],
      unnamedRecordedNames: ['quillmere-large', 'quillmere-small'],
      suggestedNamedModels: [{ recordedName: 'quillmere-small', model: 'gpt-4.1-mini' }],
    },
  };

  it('estimate_model_migration puts each question, guess and unknown name in askTheCustomer', async () => {
    const { result } = await run('estimate_model_migration', choices, { body });

    expect(result.isError).toBeUndefined();
    const content = result.structuredContent as { askTheCustomer: string[]; data: unknown };
    expect(content.data).toEqual(body.data);
    expect(content.askTheCustomer).toHaveLength(4);
    const [simulation, unnamed, suggested, callerDetails] = content.askTheCustomer;
    expect(callerDetails).toMatch(/noCallerDetailsConfirmed: true on start_model_migration/);
    expect(simulation).toContain(question.question);
    expect(simulation).toContain(`simulationAnswers as { questionId: '${question.id}', answer }`);
    expect(simulation).toContain("with answer 'YES' or 'NO'");
    expect(simulation).toMatch(/YES: the run simulates .* NO: it does not take the guess/);
    expect(simulation).toMatch(/Do not answer it from the recordings/);
    expect(simulation).toMatch(/If you cannot ask the customer, send no answer/);
    expect(simulation).not.toContain("answer: 'YES'");
    expect(unnamed).toContain("'quillmere-large'");
    expect(unnamed).toMatch(/run as currentModel/);
    expect(unnamed).not.toMatch(/guess/);
    expect(suggested).toContain("'quillmere-small'");
    expect(suggested).toMatch(/Roark's guess is that it is gpt-4\.1-mini/);
    expect(suggested).toMatch(/Send it only once they say, in namedModels/);
    expect(suggested).toMatch(/start_model_migration/);

    const validator = new AjvJsonSchemaValidator();
    const check = validator.getValidator(
      toolByName('estimate_model_migration').tool.outputSchema as Parameters<
        typeof validator.getValidator
      >[0],
    )(result.structuredContent);
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
  });

  it('estimate_model_migration asks nothing more about names namedModels has named, though their guesses stay', async () => {
    const confirmed = {
      data: {
        ...estimate.data,
        unnamedRecordedNames: [],
        suggestedNamedModels: [
          { recordedName: 'quillmere-large', model: 'gpt-4.1' },
          { recordedName: 'quillmere-small', model: 'gpt-4.1-mini' },
        ],
      },
    };
    const { result } = await run(
      'estimate_model_migration',
      {
        ...choices,
        namedModels: [
          { recordedName: 'quillmere-large', model: 'gpt-4.1' },
          { recordedName: 'quillmere-small', model: 'gpt-4.1-mini' },
        ],
      },
      { body: confirmed },
    );

    expect((result.structuredContent as { askTheCustomer: string[] }).askTheCustomer).toEqual([
      callerDetails,
    ]);
  });

  it('estimate_model_migration asks what the platform does when an agent hands over to itself', async () => {
    const withSelf = { data: { ...estimate.data, handoverToSelfPromptKeys: ['loans-agent'] } };
    const { result } = await run('estimate_model_migration', choices, { body: withSelf });

    const [handover] = (result.structuredContent as { askTheCustomer: string[] }).askTheCustomer;
    expect(handover).toContain("'loans-agent' can hand the conversation over to the agent already speaking");
    expect(handover).toContain('platformAnswers.handoverToSelf');
    expect(handover).toMatch(/CARRIES_ON .* REFUSED .* NOT_KNOWN/);
    expect(handover).toMatch(/Do not answer it for them/);
    const validator = new AjvJsonSchemaValidator();
    const check = validator.getValidator(
      toolByName('estimate_model_migration').tool.outputSchema as Parameters<
        typeof validator.getValidator
      >[0],
    )(result.structuredContent);
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
  });

  it.each(['CARRIES_ON', 'REFUSED', 'NOT_KNOWN'])(
    'estimate_model_migration does not ask about a hand-over to self once it was sent %s',
    async (answer) => {
      const withSelf = { data: { ...estimate.data, handoverToSelfPromptKeys: ['loans-agent'] } };
      const platformAnswers = {
        ...(choices['platformAnswers'] as Record<string, unknown>),
        handoverToSelf: answer,
      };
      const { result, seen } = await run(
        'estimate_model_migration',
        { ...choices, platformAnswers },
        { body: withSelf },
      );

      expect(seen[0]?.body).toMatchObject({ platformAnswers: { handoverToSelf: answer } });
      const asked = (result.structuredContent as { askTheCustomer: string[] }).askTheCustomer;
      expect(asked.some((question) => question.includes('hand the conversation over'))).toBe(false);
    },
  );

  it('estimate_model_migration says in creditNote whether the credit covers the cap, never the amount', async () => {
    const noteOf = async (data: Record<string, unknown>) => {
      const { result } = await run('estimate_model_migration', choices, {
        body: { data: { ...estimate.data, ...data } },
      });
      return (result.structuredContent as { creditNote: string | null }).creditNote;
    };
    expect(await noteOf({ creditCoversCap: true, creditNotShownReason: 'BILLING_READ_REQUIRED' })).toMatch(
      /credit covers totalHighUsdMicros/,
    );
    expect(await noteOf({ creditCoversCap: false, creditNotShownReason: 'BILLING_READ_REQUIRED' })).toMatch(
      /does not cover totalHighUsdMicros.*try a lower cap/,
    );
    const cannotTell = await noteOf({ creditCoversCap: null, creditNotShownReason: 'BILLING_READ_REQUIRED' });
    expect(cannotTell).toMatch(/cannot tell/);
    expect(cannotTell).toMatch(/Owners and Admins/);
    expect(cannotTell).toMatch(/Billing page of the organization's settings/);
    expect(cannotTell).not.toMatch(/billing:read/);
    expect(await noteOf({ chargeSet: false, creditCoversCap: null })).toBeNull();
    expect(
      await noteOf({ creditCoversCap: null, creditNotShownReason: null, totalHighUsdMicros: null }),
    ).toBeNull();
  });

  it('estimate_model_migration asks only for the caller details when the estimate asks nothing else', async () => {
    const { result } = await run('estimate_model_migration', choices);
    expect((result.structuredContent as { askTheCustomer: string[] }).askTheCustomer).toEqual([
      callerDetails,
    ]);
  });

  it('estimate_model_migration asks the customer to confirm, every time, that the recordings hold no caller details', () => {
    expect(callerDetails).toMatch(/hold no caller details, such as names, phone numbers or account numbers/);
    expect(callerDetails).toMatch(/exactly as uploaded/);
    expect(callerDetails).toMatch(/only once they confirm it\. Do not confirm it for them/);
    expect(callerDetails).toMatch(/Without it, the start is refused/);
    expect(callerDetails).not.toContain('\u2014');
  });

  it('tells the client to put the questions to the customer and send the answers on the start', () => {
    const estimateText = toolByName('estimate_model_migration').tool.description ?? '';
    expect(estimateText).toMatch(/askTheCustomer/);
    expect(estimateText).toMatch(/never answer them yourself/);
    expect(estimateText).toMatch(
      /simulationAnswers, platformAnswers\.handoverToSelf, namedModels and noCallerDetailsConfirmed/,
    );
    expect(estimateText).toMatch(/creditNote/);
    expect(toolByName('start_model_migration').tool.description).toMatch(/askTheCustomer/);
  });
});

describe('model migration tools: the choices their input schemas take', () => {
  type Properties = Record<string, { maxItems?: number; items?: { properties?: Record<string, unknown> } }>;
  const propertiesOf = (name: string) => toolByName(name).tool.inputSchema.properties as Properties;

  it.each(['estimate_model_migration', 'start_model_migration'])(
    '%s takes 13 settings, a second effort for helper prompts, and namedModels',
    (name) => {
      const properties = propertiesOf(name);
      expect(properties['candidates']!.maxItems).toBe(13);
      expect(Object.keys(properties['candidates']!.items!.properties!)).toEqual([
        'model',
        'reasoningEffort',
        'helperReasoningEffort',
      ]);
      expect(Object.keys(properties['namedModels']!.items!.properties!)).toEqual(['recordedName', 'model']);
      expect(toolByName(name).tool.inputSchema.required).not.toContain('namedModels');
    },
  );

  it('start_model_migration takes simulationAnswers, and the estimate does not', () => {
    expect(
      Object.keys(propertiesOf('start_model_migration')['simulationAnswers']!.items!.properties!),
    ).toEqual(['questionId', 'answer']);
    expect(propertiesOf('estimate_model_migration')['simulationAnswers']).toBeUndefined();
    expect(toolByName('start_model_migration').tool.inputSchema.required).not.toContain('simulationAnswers');
  });

  it('agrees with the setting limit list_migration_models reports', () => {
    const { data } = modelMigrationResponses['list_migration_models'] as {
      data: { maxSettingCount: number };
    };
    expect(propertiesOf('start_model_migration')['candidates']!.maxItems).toBe(data.maxSettingCount);
  });
});

describe('a write that names no project on an unpinned connection', () => {
  const projectsBody = (count: number) => ({
    data: {
      projects: Array.from({ length: count }, (_, index) => ({
        id: `project-${index}`,
        name: `Project ${index}`,
      })),
    },
  });

  /** A client whose GET /v1/projects lists `count` projects and whose other calls answer `body`. */
  const listingClient = (count: number, body: unknown) => {
    const seen: string[] = [];
    const client = new Roark({
      bearerToken: 'test-token',
      maxRetries: 0,
      fetch: async (url, init) => {
        const { pathname } = new URL(String(url));
        seen.push(`${String(init?.method)} ${pathname}`);
        const answer = pathname === '/v1/projects' ? projectsBody(count) : body;
        return new Response(JSON.stringify(answer), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });
    return { client, seen };
  };

  /** A client whose GET /v1/projects answers with `list`, and whose other calls answer 200. */
  const clientListing = (list: (signal?: AbortSignal | null) => Promise<Response>) => {
    const seen: string[] = [];
    const client = new Roark({
      bearerToken: 'test-token',
      maxRetries: 0,
      timeout: 200,
      fetch: async (url, init) => {
        const { pathname } = new URL(String(url));
        seen.push(`${String(init?.method)} ${pathname}`);
        if (pathname === '/v1/projects') return list(init?.signal);
        return new Response(JSON.stringify(createdReplaySet), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });
    return { client, seen };
  };

  const json = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  const never = (signal?: AbortSignal | null) =>
    new Promise<Response>((_, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    });

  it.each([
    [
      'the list fails with a 500',
      json(500, { type: 'internal', code: 'internal', message: 'Something broke.' }),
    ],
    ['the list times out', never],
    ['the list answers in a shape the guard cannot read', json(200, { data: [{ id: 'a' }, { id: 'b' }] })],
    ['the list holds no project', json(200, { data: { projects: [] } })],
  ])('is refused, and nothing is written, when %s', async (_, list) => {
    const { client, seen } = clientListing(list);
    const result = await toolByName('create_replay_set').handler({
      reqContext: { client, project: undefined },
      args: modelMigrationInputs['create_replay_set']!,
    });

    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/nothing was written\. Pass project/);
    expect(seen).toEqual(['GET /v1/projects']);
  });

  it('is refused, and nothing is written, while the credential reaches more than one project', async () => {
    const { client, seen } = listingClient(2, createdReplaySet);
    const result = await toolByName('create_replay_set').handler({
      reqContext: { client, project: undefined },
      args: modelMigrationInputs['create_replay_set']!,
    });

    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/reaches 2 projects, so a write must name one/);
    expect(text(result)).toMatch(/pass it as project/);
    expect(seen).toEqual(['GET /v1/projects']);
  });

  it("goes to the credential's default project when it reaches only that one", async () => {
    const { client, seen } = listingClient(1, createdReplaySet);
    const result = await toolByName('create_replay_set').handler({
      reqContext: { client, project: undefined },
      args: modelMigrationInputs['create_replay_set']!,
    });

    expect(result.isError).toBeUndefined();
    expect(seen).toEqual(['GET /v1/projects', 'POST /v1/model-migration/replay-set']);
  });

  it('lists nothing for a write that names its project, a pinned connection, or a read', async () => {
    const named = listingClient(2, createdReplaySet);
    await toolByName('create_replay_set').handler({
      reqContext: { client: named.client, project: undefined },
      args: { ...modelMigrationInputs['create_replay_set'], project: PROJECT_ID },
    });
    const pinned = listingClient(2, createdReplaySet);
    await toolByName('create_replay_set').handler({
      reqContext: { client: pinned.client, project: PROJECT_ID },
      args: modelMigrationInputs['create_replay_set']!,
    });
    const read = listingClient(2, { data: [] });
    await toolByName('list_replay_sets').handler({
      reqContext: { client: read.client, project: undefined },
      args: {},
    });

    expect(named.seen).toEqual(['POST /v1/model-migration/replay-set']);
    expect(pinned.seen).toEqual(['POST /v1/model-migration/replay-set']);
    expect(read.seen).toEqual(['GET /v1/model-migration/replay-set']);
  });

  it('applies to every write tool that takes a project, across the directory', async () => {
    const writes = selectTools({
      toolSurface: 'directory',
      codeExecutionMode: 'local',
      modelMigrationTools: true,
    }).filter(
      ({ tool }) =>
        tool.annotations?.readOnlyHint === false && 'project' in (tool.inputSchema.properties ?? {}),
    );
    expect(writes.map(({ tool }) => tool.name)).toContain('start_model_migration');
    expect(writes.length).toBeGreaterThan(5);

    for (const { tool, handler } of writes) {
      const { client, seen } = listingClient(3, {});
      const result = await handler({ reqContext: { client, project: undefined }, args: {} });
      expect([tool.name, result.isError, seen]).toEqual([tool.name, true, ['GET /v1/projects']]);
    }
  });

  it('tells the client to name the project when the person has more than one', () => {
    const description = (
      toolByName('start_model_migration').tool.inputSchema.properties as Record<
        string,
        { description: string }
      >
    )['project']!.description;
    expect(description).toMatch(/When the person has more than one project, name the one they mean/);
    expect(DIRECTORY_SERVER_INSTRUCTIONS).toMatch(
      /a write is refused while the credential reaches more than one project/,
    );
  });
});
