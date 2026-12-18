import Roark from '@roarkanalytics/sdk';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv-provider.js';
import { configureLogger } from '../src/logger';
import { modelMigrationTools, uploadCurlCommand } from '../src/model-migration-tools';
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
  modelMigrationInputs,
  modelMigrationResponses,
} from './fixtures/model-migration';

configureLogger({ level: 'fatal', pretty: false });

// Each tool runs through a real SDK client whose fetch is a stub, so these check the request
// that leaves the connector (method, path, query, body, project header) against the routes of
// app-roark-analytics#4912, and what the tool makes of the answer. No server is involved.

type Seen = { method: string; url: URL; body: unknown; project: string | null };

const stubClient = (status: number, body: unknown, project?: string) => {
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
        headers: { 'content-type': 'application/json' },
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
  { status = 200, body = modelMigrationResponses[name], project = PROJECT_ID } = {},
) => {
  const { client, seen } = stubClient(status, body, project);
  const result = await toolByName(name).handler({ reqContext: { client, project }, args });
  return { result, seen };
};

const text = (result: { content: unknown[] }) => (result.content[0] as { text: string }).text;

const choices = modelMigrationInputs['estimate_model_migration']!;

describe('model migration tools: the request each one sends', () => {
  it.each([
    ['list_migration_models', 'GET', '/v1/model-migration/models', undefined],
    ['list_replay_sets', 'GET', '/v1/model-migration/replay-set', undefined],
    ['get_replay_set', 'GET', `/v1/model-migration/replay-set/${REPLAY_SET_ID}`, undefined],
    ['estimate_model_migration', 'POST', '/v1/model-migration/estimate', choices],
    ['get_model_migration', 'GET', `/v1/model-migration/${MIGRATION_ID}`, undefined],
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

  it('asks for a project when the connection is not pinned, and sends nothing', async () => {
    const { client, seen } = stubClient(200, {});
    const result = await toolByName('list_model_migrations').handler({
      reqContext: { client, project: undefined },
      args: {},
    });

    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/project id/);
    expect(seen).toEqual([]);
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
    expect(steps).toContain(REPLAY_SET_ID);
    expect(steps).toMatch(/uploaded in the Roark app/);
    expect(steps).toMatch(/15 minutes/);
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
      expect(text(result)).toMatch(plain);
      expect(text(result)).toMatch(/ask Roark/);
      expect(text(result)).toContain(`(${code}, HTTP 403)`);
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
      expect(text(result)).toMatch(
        /a personal API key with write access, or the credential this connector received when someone signed it in/,
      );
      expect(text(result)).toMatch(/may no longer update agents in this project/);
      expect(text(result)).toMatch(/A project admin who may update agents signs the connector in again/);
      expect(text(result)).toContain('(model_migration_personal_credential_required, HTTP 403)');
      expect(text(result)).not.toMatch(/Roark app|Model migrations page|switches the organization/);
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
      expect(text(result)).toMatch(/has them only if they were granted when it was signed in/);
      expect(text(result)).not.toMatch(/defaults|READ access only/);
      expect(text(result)).toMatch(
        /A project admin signs the connector in again and, on the consent page, grants WRITE with the agent update permission/,
      );
      expect(text(result)).toContain('(insufficient_permissions, HTTP 403)');
      expect(text(result)).toContain(`The API said: ${message}`);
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
      expect(text(result)).toMatch(/may not read model migrations in this project/);
      expect(text(result)).toMatch(/agent:read/);
      expect(text(result)).not.toMatch(/may not change model migrations/);
      expect(text(result)).toContain(`The API said: ${message}`);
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
    expect(text(result)).toMatch(/one at a time/);
    expect(text(result)).toContain(`"migrationId":"${MIGRATION_ID}"`);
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
    expect(text(result)).toBe('409 It cannot be finished yet.');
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
      { ...start, candidates: Array.from({ length: 7 }, () => ({ model: 'gpt-5.1' })) },
      /1 to 6/,
    ],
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
    ['get_model_migration', { migrationId: '../replay-set' }, /migrationId must be a UUID/],
    ['stop_model_migration', {}, /migrationId is required/],
    ['continue_model_migration', { migrationId: MIGRATION_ID }, /spendCapUsdMicros is required/],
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

describe('model migration tool descriptions', () => {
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

  it('lists the fifteen when the option is true, on the directory surface only', () => {
    const on = names({ toolSurface: 'directory', codeExecutionMode: 'local', modelMigrationTools: true });
    expect(on).toHaveLength(ORIGINAL.length + 15);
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
