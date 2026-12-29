import Roark, { APIError } from '@roarkanalytics/sdk';
import { configureLogger } from '../src/logger';
import { selectTools } from '../src/server';
import { McpRequestContext, McpTool } from '../src/types';

// `execute` asks for the logger while the tool is being built, which is during
// this file's describe callbacks, before any beforeAll would run.
configureLogger({ level: 'fatal', pretty: false });

/**
 * A fake SDK client. Each resource method records the call and resolves a
 * marker, and `withOptions` returns a client that records the project it was
 * scoped to, so a test can see whether a tool pinned the call.
 */
const fakeClient = () => {
  const calls: { method: string; args: unknown[]; project?: string }[] = [];
  const resource = (name: string, project?: string) =>
    new Proxy(
      {},
      {
        get: (target, method) => {
          if (Object.prototype.hasOwnProperty.call(target, method)) {
            return (target as Record<string, unknown>)[String(method)];
          }
          return (...args: unknown[]) => {
            calls.push({ method: `${name}.${String(method)}`, args, ...(project ? { project } : {}) });
            return Promise.resolve({ data: { method: `${name}.${String(method)}` } });
          };
        },
      },
    );

  const build = (project?: string) => ({
    project: resource('project', project),
    agent: resource('agent', project),
    agentEndpoint: resource('agentEndpoint', project),
    call: resource('call', project),
    metric: resource('metric', project),
    simulationRunPlanJob: resource('simulationRunPlanJob', project),
    simulationPersona: resource('simulationPersona', project),
    customerFlow: resource('customerFlow', project),
    simulationEnvironment: resource('simulationEnvironment', project),
    simulation: resource('simulation', project),
    withOptions: ({ project: next }: { project: string }) => build(next),
  });

  return { client: build(), calls };
};

const context = (
  project?: string,
): { ctx: McpRequestContext; calls: ReturnType<typeof fakeClient>['calls'] } => {
  const { client, calls } = fakeClient();
  return {
    calls,
    ctx: { client: client as unknown as McpRequestContext['client'], project },
  };
};

const toolByName = (tools: McpTool[], name: string): McpTool => {
  const found = tools.find((entry) => entry.tool.name === name);
  if (!found) throw new Error(`missing tool ${name}`);
  return found;
};

const call = async (tool: McpTool, args: Record<string, unknown>, project?: string) => {
  const { ctx, calls } = context(project);
  const result = await tool.handler({ reqContext: ctx, args });
  return { result, calls };
};

const directory = () =>
  selectTools({ toolSurface: 'directory', codeExecutionMode: 'local', modelMigrationTools: true });
const codeSurface = () => selectTools({ toolSurface: 'code', codeExecutionMode: 'local' });

const READS = [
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
  'list_migration_models',
  'list_replay_sets',
  'get_replay_set',
  'estimate_model_migration',
  'list_model_migrations',
  'get_model_migration',
  'get_model_migration_download',
  'list_simulation_plans',
  'get_test_generation',
  'estimate_auto_optimization',
  'get_auto_optimization',
];

const WRITES = [
  'create_agent',
  'update_agent',
  'create_agent_endpoint',
  'create_persona',
  'create_customer_flow',
  'run_simulation',
  'create_replay_set',
  'submit_replay_set',
  'start_model_migration',
  'stop_model_migration',
  'set_model_migration_spend_cap',
  'continue_model_migration',
  'finish_model_migration',
  'answer_model_migration_question',
  'clear_model_migration_answer',
  'generate_agent_tests',
  'cancel_test_generation',
  'start_auto_optimization',
  'cancel_auto_optimization',
  'answer_test_question',
];

// Reads that are a POST because they take a body, and store nothing.
const READS_BY_POST = ['estimate_model_migration'];
// Writes that change what is already there, so they are a PUT.
const WRITES_BY_PUT = ['set_model_migration_spend_cap', 'update_agent'];
// Writes that take something back, so they are a DELETE.
const WRITES_BY_DELETE = ['clear_model_migration_answer'];

describe('directory tool surface', () => {
  const tools = directory();

  it('exposes the named tools and docs search, and not execute', () => {
    expect(tools.map((entry) => entry.tool.name).sort()).toEqual([...READS, ...WRITES].sort());
  });

  it('gives every tool a title and a hint that matches whether it writes', () => {
    for (const { tool, metadata } of tools) {
      expect(tool.title).toEqual(expect.any(String));
      expect(tool.title!.length).toBeGreaterThan(0);
      expect(tool.annotations?.title).toBe(tool.title);
      expect(tool.name.length).toBeLessThanOrEqual(64);

      const readOnly = tool.annotations?.readOnlyHint === true;
      const destructive = tool.annotations?.destructiveHint === true;
      if (metadata.operation === 'read') {
        expect(readOnly).toBe(true);
        expect(destructive).toBe(false);
        expect([tool.name, metadata.httpMethod]).toEqual([
          tool.name,
          READS_BY_POST.includes(tool.name) ? 'post' : 'get',
        ]);
      } else {
        expect(readOnly).toBe(false);
        expect(destructive).toBe(true);
        expect([tool.name, metadata.httpMethod]).toEqual([
          tool.name,
          WRITES_BY_PUT.includes(tool.name) ? 'put'
          : WRITES_BY_DELETE.includes(tool.name) ? 'delete'
          : 'post',
        ]);
      }
    }
  });

  // The Claude directory sync rejects a parameter with no JSON Schema type ("Add a type to this
  // parameter"), and clients that convert schemas need one at every depth, not only the top level.
  it('declares a JSON Schema type on every parameter at every depth', () => {
    const untyped: string[] = [];
    const walk = (node: unknown, path: string): void => {
      if (!node || typeof node !== 'object') return;
      const schema = node as Record<string, unknown>;
      if (!('type' in schema)) untyped.push(path);
      const properties = (schema['properties'] ?? {}) as Record<string, unknown>;
      for (const [key, child] of Object.entries(properties)) walk(child, `${path}.${key}`);
      if (schema['items'] && typeof schema['items'] === 'object') walk(schema['items'], `${path}[]`);
      if (schema['additionalProperties'] && typeof schema['additionalProperties'] === 'object') {
        walk(schema['additionalProperties'], `${path}{}`);
      }
    };
    for (const { tool } of tools) walk(tool.inputSchema, tool.name);
    expect(untyped).toEqual([]);
  });

  it('tells create_customer_flow briefs about caller cues', () => {
    const properties = toolByName(tools, 'create_customer_flow').tool.inputSchema.properties as Record<
      string,
      any
    >;
    expect(properties['happyPath'].properties.prompt.description).toContain('#{interrupt}');
    expect(properties['edgeCases'].items.properties.prompt.description).toContain('#{interrupt}');
  });

  it('does not collect an intent parameter on any tool', () => {
    for (const { tool } of tools) {
      expect(tool.inputSchema.properties).not.toHaveProperty('intent');
      expect(tool.description ?? '').not.toMatch(/improving the service/i);
    }
  });

  it('keeps tool descriptions factual', () => {
    for (const { tool } of tools) {
      const description = tool.description ?? '';
      expect(description).not.toMatch(/you are a skilled/i);
      expect(description).not.toMatch(/do not add/i);
      expect(description).not.toMatch(/ignore previous/i);
      expect(description.length).toBeGreaterThan(20);
    }
  });

  it('ignores a request to put the code tool back on this surface', () => {
    const names = selectTools({
      toolSurface: 'directory',
      includeCodeTool: true,
      codeExecutionMode: 'local',
    }).map((entry) => entry.tool.name);

    expect(names).not.toContain('execute');
  });
});

describe('code tool surface', () => {
  const tools = codeSurface();

  it('keeps execute and docs search for local installs', () => {
    expect(tools.map((entry) => entry.tool.name).sort()).toEqual(['execute', 'search_docs']);
  });

  it('annotates execute as a write and drops the intent parameter', () => {
    const execute = toolByName(tools, 'execute').tool;

    expect(execute.title).toBe('Run Roark SDK code');
    expect(execute.annotations).toMatchObject({
      title: 'Run Roark SDK code',
      readOnlyHint: false,
      destructiveHint: true,
    });
    expect(execute.inputSchema.properties).not.toHaveProperty('intent');
    expect(execute.inputSchema.required).toEqual(['code']);
    expect(execute.description).not.toMatch(/you are a skilled/i);
    expect(execute.description).toMatch(/async function named run/);
  });

  it('annotates docs search as read-only', () => {
    const docs = toolByName(tools, 'search_docs').tool;

    expect(docs.title).toBe('Search Roark docs');
    expect(docs.annotations).toMatchObject({
      title: 'Search Roark docs',
      readOnlyHint: true,
      destructiveHint: false,
    });
  });
});

describe('directory tool handlers', () => {
  const tools = directory();

  it('lists projects without a project id', async () => {
    const { result, calls } = await call(toolByName(tools, 'list_projects'), {});

    expect(result.isError).toBeUndefined();
    expect(calls.map((entry) => entry.method)).toEqual(['project.list']);
  });

  it("sends a call that names no project unscoped when the connection is not pinned, for the credential's default project", async () => {
    const { result, calls } = await call(toolByName(tools, 'list_agents'), {});

    expect(result.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ method: 'agent.list' });
    expect(calls[0]!.project).toBeUndefined();
  });

  it('uses the pinned project without calling withOptions', async () => {
    const { calls } = await call(toolByName(tools, 'list_agents'), { limit: 10 }, 'proj_pinned');

    expect(calls).toEqual([{ method: 'agent.list', args: [{ limit: 10 }] }]);
  });

  it('scopes an explicit project onto the client', async () => {
    const { calls } = await call(
      toolByName(tools, 'get_call'),
      { callId: 'call_1', project: 'proj_other' },
      'proj_pinned',
    );

    expect(calls).toEqual([{ method: 'call.getByID', args: ['call_1'], project: 'proj_other' }]);
  });

  it('rejects a simulation run that names more than one way to start', async () => {
    const { result } = await call(toolByName(tools, 'run_simulation'), {
      planId: 'plan_1',
      template: 'live-bench',
      project: 'proj_1',
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/exactly one of planId, plan, or template/);
  });

  it('starts a run from a plan id', async () => {
    const { result, calls } = await call(toolByName(tools, 'run_simulation'), {
      planId: 'plan_1',
      project: 'proj_1',
    });

    expect(result.isError).toBeUndefined();
    expect(calls[0]).toMatchObject({
      method: 'simulation.run',
      args: [{ planId: 'plan_1' }],
      project: 'proj_1',
    });
  });

  it("declares flowSequences on run_simulation's inline plan", () => {
    const properties = toolByName(tools, 'run_simulation').tool.inputSchema.properties as Record<
      string,
      { properties: Record<string, unknown> }
    >;
    expect(properties['plan']?.properties['flowSequences']).toMatchObject({
      type: 'array',
      items: { type: 'object', required: ['name', 'steps'] },
    });
  });

  it("passes an inline plan's flow sequences through to the run", async () => {
    const flowSequences = [
      {
        name: 'Book, move, cancel',
        steps: [{ id: 'flow_book' }, { id: 'flow_move' }, { id: 'flow_cancel', edgeCase: { id: 'ec_late' } }],
        waitBetweenStepsSeconds: 30,
        onStepFailure: 'STOP',
        customers: [{ personaId: 'persona_emma', label: 'Emma', variables: { accountNumber: '10042' } }],
      },
    ];
    const { result, calls } = await call(toolByName(tools, 'run_simulation'), {
      plan: {
        direction: 'INBOUND',
        agentEndpoints: [{ id: 'ep_1' }],
        maxSimulationDurationSeconds: 300,
        flowSequences,
      },
      project: 'proj_1',
    });

    expect(result.isError).toBeUndefined();
    expect(calls[0]).toMatchObject({ method: 'simulation.run', args: [{ plan: { flowSequences } }] });
  });

  it('rejects a persona that is missing a required field', async () => {
    const { result, calls } = await call(toolByName(tools, 'create_persona'), {
      name: 'Maria',
      language: 'ES',
      project: 'proj_1',
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/accent/);
    expect(calls).toEqual([]);
  });

  it('rejects a persona accent the API does not accept', async () => {
    const { result } = await call(toolByName(tools, 'create_persona'), {
      name: 'Maria',
      language: 'ES',
      accent: 'MARS',
      gender: 'FEMALE',
      project: 'proj_1',
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/accent must be one of/);
  });

  it('creates a persona with the required fields', async () => {
    const { calls } = await call(toolByName(tools, 'create_persona'), {
      name: 'Maria',
      language: 'ES',
      accent: 'ES',
      gender: 'FEMALE',
      backstoryPrompt: 'Calling to reschedule',
      project: 'proj_1',
    });

    expect(calls[0]).toMatchObject({
      method: 'simulationPersona.create',
      args: [
        {
          name: 'Maria',
          language: 'ES',
          accent: 'ES',
          gender: 'FEMALE',
          backstoryPrompt: 'Calling to reschedule',
        },
      ],
    });
  });

  it('rejects a customer flow whose happy path has no environment', async () => {
    const { result } = await call(toolByName(tools, 'create_customer_flow'), {
      title: 'Reschedule',
      agentIds: ['agent_1'],
      happyPath: { title: 'Standard', personaOverrideId: 'persona_1' },
      project: 'proj_1',
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/environmentId/);
  });

  describe('agents', () => {
    const agentId = '11111111-1111-4111-8111-111111111111';
    const messageOf = (result: { content: unknown[] }) =>
      JSON.parse((result.content[0] as { text: string }).text).error.message as string;

    it('reads one agent by its id', async () => {
      const { calls } = await call(toolByName(tools, 'get_agent'), { agentId, project: 'proj_1' });

      expect(calls).toEqual([{ method: 'agent.getByID', args: [agentId], project: 'proj_1' }]);
    });

    // The API answers a non-UUID id with a 500, which says nothing about what to fix.
    it.each(['get_agent', 'update_agent'])('%s refuses an id that is not a UUID', async (name) => {
      const { result, calls } = await call(toolByName(tools, name), {
        agentId: 'front-desk',
        saveAsDraft: false,
        project: 'proj_1',
      });

      expect(result.isError).toBe(true);
      expect(messageOf(result)).toMatch(/agentId must be one agent id/);
      expect(calls).toEqual([]);
    });

    it('requires update_agent to say whether the change goes live', async () => {
      const update = toolByName(tools, 'update_agent');
      expect(update.tool.inputSchema.required).toEqual(['agentId', 'saveAsDraft']);
      expect(update.tool.inputSchema.properties!['saveAsDraft']).not.toHaveProperty('default');

      for (const saveAsDraft of [undefined, null, 'false']) {
        const { result, calls } = await call(update, {
          agentId,
          prompt: 'Be brief.',
          project: 'proj_1',
          ...(saveAsDraft === undefined ? {} : { saveAsDraft }),
        });
        expect(result.isError).toBe(true);
        expect(messageOf(result)).toMatch(/saveAsDraft is required/);
        expect(calls).toEqual([]);
      }
    });

    it('sends a live change with saveAsDraft false', async () => {
      const { calls } = await call(toolByName(tools, 'update_agent'), {
        agentId,
        saveAsDraft: false,
        prompt: 'Be brief.',
        project: 'proj_1',
      });

      expect(calls).toEqual([
        {
          method: 'agent.update',
          args: [agentId, { saveAsDraft: false, prompt: 'Be brief.' }],
          project: 'proj_1',
        },
      ]);
    });

    it('saves a change as a draft, nulls and nested settings as they were sent', async () => {
      const body = {
        greeting: null,
        addKnowledgeBases: ['kb_1'],
        settings: { vadStopSecs: 0.8, interruptionMode: null },
        summary: 'Slower turn taking',
      };
      const { calls } = await call(toolByName(tools, 'update_agent'), {
        agentId,
        saveAsDraft: true,
        project: 'proj_1',
        ...body,
      });

      expect(calls[0]!.args).toEqual([agentId, { ...body, saveAsDraft: true }]);
    });

    it.each([
      ['update_agent', { agentId, saveAsDraft: false, promt: 'Be brief.' }],
      ['create_agent', { name: 'Front desk', promt: 'Be brief.' }],
    ])('%s refuses a field it does not take instead of dropping it', async (name, args) => {
      const { result, calls } = await call(toolByName(tools, name), { ...args, project: 'proj_1' });

      expect(result.isError).toBe(true);
      expect(messageOf(result)).toMatch(/does not take promt/);
      expect(calls).toEqual([]);
    });

    it('refuses an update that names no project when the credential reaches several', async () => {
      const { ctx, calls } = context();
      (ctx.client.project as unknown as { list: () => Promise<unknown> }).list = () =>
        Promise.resolve({ data: { projects: [{ id: 'p1' }, { id: 'p2' }] } });
      const result = await toolByName(tools, 'update_agent').handler({
        reqContext: ctx,
        args: { agentId, saveAsDraft: false, prompt: 'Be brief.' },
      });

      expect(result.isError).toBe(true);
      expect(messageOf(result)).toMatch(/must name one/);
      expect(calls).toEqual([]);
    });

    it('creates an agent the customer runs from a name alone', async () => {
      const { calls } = await call(toolByName(tools, 'create_agent'), {
        name: 'Front desk',
        project: 'proj_1',
      });

      expect(calls[0]).toMatchObject({ method: 'agent.create', args: [{ name: 'Front desk' }, {}] });
    });

    it('creates an agent Roark runs', async () => {
      const body = {
        name: 'Front desk',
        provider: 'roark',
        prompt: 'You are the front desk.',
        llm: { provider: 'OPENAI', model: 'gpt-4.1' },
        settings: { callMaxDurationSeconds: 600 },
      };
      const { calls } = await call(toolByName(tools, 'create_agent'), { ...body, project: 'proj_1' });

      expect(calls[0]!.method).toBe('agent.create');
      expect(calls[0]!.args[0]).toEqual(body);
    });

    it('sends an update as PUT /v1/agent/{agentId}', async () => {
      const seen: { url: string; method: string | undefined; body: unknown }[] = [];
      const client = new Roark({
        bearerToken: 'test-token',
        fetch: async (url, init) => {
          seen.push({ url: String(url), method: init?.method, body: JSON.parse(String(init?.body)) });
          return new Response(JSON.stringify({ data: { id: agentId } }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      });
      const { metadata, handler } = toolByName(tools, 'update_agent');
      const result = await handler({
        reqContext: { client, project: 'proj_1' },
        args: { agentId, saveAsDraft: true, tts: { provider: 'ELEVENLABS', voiceId: 'v1' } },
      });

      expect(result.isError).toBeUndefined();
      expect(seen).toHaveLength(1);
      expect(new URL(seen[0]!.url).pathname).toBe(metadata.httpPath!.replace('{agentId}', agentId));
      expect(seen[0]!.method?.toLowerCase()).toBe(metadata.httpMethod);
      expect(seen[0]!.body).toEqual({ saveAsDraft: true, tts: { provider: 'ELEVENLABS', voiceId: 'v1' } });
    });
  });

  const agentA = '11111111-1111-4111-8111-111111111111';
  const agentB = '22222222-2222-4222-8222-222222222222';

  it('exposes agent, property, and sort filters on list_calls', () => {
    const schema = toolByName(tools, 'list_calls').tool;
    const properties = schema.inputSchema.properties ?? {};

    expect(properties).toHaveProperty('agentId');
    expect(properties).toHaveProperty('properties');
    expect(properties).toHaveProperty('sortBy');
    expect(properties).toHaveProperty('sortDirection');
    expect(properties['sortBy']).toMatchObject({
      enum: ['createdAt', 'startedAt', 'endedAt', 'duration', 'title', 'status'],
    });
    expect(properties['sortDirection']).toMatchObject({ enum: ['asc', 'desc'] });
    expect(properties['properties']).toMatchObject({
      type: 'object',
      additionalProperties: {
        type: 'object',
        properties: {
          eq: { type: 'string' },
          exists: { type: 'boolean' },
        },
      },
    });
    const filterDescription = (properties['properties'] as { description?: string }).description ?? '';
    expect(filterDescription).toMatch(/agent_name/);
    expect(filterDescription).toMatch(/agentName/);
    expect(filterDescription).toMatch(/agent_id/);
    expect(filterDescription).toMatch(/\beq\b/);
  });

  it('passes agent, property, and sort filters through to call.list', async () => {
    const { calls } = await call(toolByName(tools, 'list_calls'), {
      project: 'proj_1',
      agentId: `${agentA},${agentB}`,
      properties: {
        agent_name: { eq: 'Front Desk' },
        agentName: { eq: 'Front Desk' },
        agent_id: { eq: agentA },
        plan_tier: { exists: false },
      },
      sortBy: 'startedAt',
      sortDirection: 'asc',
      status: 'ENDED',
    });

    expect(calls[0]).toMatchObject({
      method: 'call.list',
      project: 'proj_1',
      args: [
        {
          agentId: `${agentA},${agentB}`,
          properties: {
            agent_name: { eq: 'Front Desk' },
            agentName: { eq: 'Front Desk' },
            agent_id: { eq: agentA },
            plan_tier: { exists: false },
          },
          sortBy: 'startedAt',
          sortDirection: 'asc',
          status: 'ENDED',
        },
      ],
    });
  });

  it('serializes list_calls filters as GET /v1/call query parameters', async () => {
    const seen: string[] = [];
    const client = new Roark({
      bearerToken: 'test-token',
      fetch: async (url) => {
        seen.push(String(url));
        return new Response(
          JSON.stringify({ data: [], pagination: { hasMore: false, nextCursor: null, total: 0 } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    const result = await toolByName(tools, 'list_calls').handler({
      reqContext: { client, project: 'proj_1' },
      args: {
        project: 'proj_1',
        agentId: `${agentA},${agentB}`,
        properties: {
          agent_name: { eq: 'Front Desk' },
          agent_id: { eq: agentA },
          plan_tier: { exists: true },
        },
        sortBy: 'duration',
        sortDirection: 'desc',
      },
    });

    expect(result.isError).toBeUndefined();
    expect(seen).toHaveLength(1);
    const url = new URL(seen[0] ?? '');
    expect(url.pathname).toBe('/v1/call');
    expect(url.searchParams.get('agentId')).toBe(`${agentA},${agentB}`);
    expect(url.searchParams.get('properties[agent_name][eq]')).toBe('Front Desk');
    expect(url.searchParams.get('properties[agent_id][eq]')).toBe(agentA);
    expect(url.searchParams.get('properties[plan_tier][exists]')).toBe('true');
    expect(url.searchParams.get('sortBy')).toBe('duration');
    expect(url.searchParams.get('sortDirection')).toBe('desc');
  });

  it('rejects an agentId list the API would answer with 400', async () => {
    const spaced = await call(toolByName(tools, 'list_calls'), {
      project: 'proj_1',
      agentId: `${agentA}, ${agentB}`,
    });
    expect(spaced.result.isError).toBe(true);
    expect((spaced.result.content[0] as { text: string }).text).toMatch(/no spaces/);
    expect(spaced.calls).toEqual([]);

    const malformed = await call(toolByName(tools, 'list_calls'), {
      project: 'proj_1',
      agentId: 'not-a-uuid',
    });
    expect(malformed.result.isError).toBe(true);
    expect((malformed.result.content[0] as { text: string }).text).toMatch(/UUID/);
    expect(malformed.calls).toEqual([]);

    const tooMany = await call(toolByName(tools, 'list_calls'), {
      project: 'proj_1',
      agentId: Array.from({ length: 101 }, () => agentA).join(','),
    });
    expect(tooMany.result.isError).toBe(true);
    expect((tooMany.result.content[0] as { text: string }).text).toMatch(/100/);
    expect(tooMany.calls).toEqual([]);
  });

  it('rejects a property filter that sets more than one operator', async () => {
    const { result, calls } = await call(toolByName(tools, 'list_calls'), {
      project: 'proj_1',
      properties: { agent_name: { eq: 'Frontdesk', exists: true } },
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/exactly one of eq or exists/);
    expect(calls).toEqual([]);
  });

  it('rejects an agent_id property that is not one UUID', async () => {
    const { result, calls } = await call(toolByName(tools, 'list_calls'), {
      project: 'proj_1',
      properties: { agent_id: { eq: `${agentA},${agentB}` } },
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toMatch(/agent_id/);
    expect(calls).toEqual([]);
  });

  it('returns the API error message when the SDK rejects the call', async () => {
    const { ctx } = context('proj_1');
    (ctx.client.agent as unknown as { list: () => Promise<never> }).list = () => {
      throw new APIError(400, { message: 'status is not a call filter' }, undefined, new Headers());
    };
    const result = await toolByName(tools, 'list_agents').handler({
      reqContext: ctx,
      args: { status: 'ENDED' },
    });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('status is not a call filter');
  });
});
