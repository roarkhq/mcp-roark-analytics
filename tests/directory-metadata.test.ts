import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv-provider.js';
import { configureLogger } from '../src/logger';
import { asResults, setLocalSearch } from '../src/docs-search-tool';
import { AGENT_IDS_PATTERN, DIRECTORY_SERVER_INSTRUCTIONS } from '../src/directory-tools';
import type { LocalDocsSearch } from '../src/local-docs-search';
import { initMcpServer, newMcpServer, selectTools } from '../src/server';
import { McpRequestContext, McpTool } from '../src/types';
import { modelMigrationInputs, modelMigrationResponses } from './fixtures/model-migration';
import { simulationInputs } from './fixtures/simulation-tools';

configureLogger({ level: 'fatal', pretty: false });

const directory = () =>
  selectTools({ toolSurface: 'directory', codeExecutionMode: 'local', modelMigrationTools: true });

const toolByName = (tools: McpTool[], name: string): McpTool => {
  const found = tools.find((entry) => entry.tool.name === name);
  if (!found) throw new Error(`missing tool ${name}`);
  return found;
};

/**
 * A client whose every SDK method resolves `response`, scoped or not. The resource is callable too,
 * for the tools that use the client's own get, post and put.
 */
const clientReturning = (response: unknown): McpRequestContext['client'] => {
  const resource = new Proxy(() => Promise.resolve(response), { get: () => () => Promise.resolve(response) });
  const client: Record<string, unknown> = new Proxy(
    {},
    { get: (_target, key) => (key === 'withOptions' ? () => client : resource) },
  );
  return client as unknown as McpRequestContext['client'];
};

const pagination = { hasMore: false, nextCursor: null, total: 1 };
const timestamps = { createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z' };

const agent = { id: 'a1', name: 'Front desk', description: null, customId: null, ...timestamps };
const agentId = '11111111-1111-4111-8111-111111111111';
/** An agent Roark runs, with everything the API returns null for on one it does not. */
const builtAgent = {
  ...agent,
  id: agentId,
  provider: 'roark',
  liveVersion: { id: 'v2', versionNumber: 2, publishedAt: '2026-11-01T10:00:00.000Z' },
  hasDraft: true,
  prompt: 'You are the front desk.',
  greeting: null,
  modalities: ['voice', 'chat'],
  language: null,
  stt: { provider: 'DEEPGRAM', model: 'nova-3' },
  llm: { provider: 'OPENAI', model: 'gpt-4.1' },
  tts: { provider: 'ELEVENLABS', voiceId: 'voice1', model: 'eleven_flash_v2_5' },
  tools: [{ toolDefinitionId: 't1', pinnedVersion: null }],
  knowledgeBases: [{ knowledgeBaseId: 'kb1', pinnedContentHash: null, indexed: true }],
  settings: { vadStopSecs: null, subAgents: [{ key: 'main', systemPrompt: 'You are the front desk.' }] },
  draft: { baseVersionId: 'v1', behindLive: true, needsReview: ['greeting'], revision: 3 },
};
const connectedAgent = {
  ...agent,
  id: agentId,
  provider: 'custom',
  liveVersion: null,
  hasDraft: false,
  prompt: null,
  greeting: null,
  modalities: null,
  language: null,
  stt: null,
  llm: null,
  tts: null,
  tools: null,
  knowledgeBases: null,
  settings: null,
  draft: null,
};
const endpoint = {
  id: 'e1',
  agentId: 'a1',
  type: 'PHONE',
  direction: 'INCOMING',
  value: '+14155550123',
  environment: 'production',
  outboundDialType: 'NONE',
  outboundDialHttpRequestDefinitionId: null,
  ...timestamps,
};
const liveCall = {
  id: 'c1',
  projectId: 'p1',
  callDirection: 'INBOUND',
  recordingUrlAccess: 'AVAILABLE',
  startedAt: '2026-11-01T10:00:00.000Z',
  endedAt: null,
  durationMs: null,
  status: 'IN_PROGRESS',
  title: null,
  summary: null,
  simulationJobId: null,
};
const persona = {
  id: 'pe1',
  name: 'Sam',
  language: 'EN',
  accent: 'US',
  gender: 'FEMALE',
  age: 'ADULT',
  baseEmotion: 'NEUTRAL',
  backstoryPrompt: null,
  description: null,
  ...timestamps,
};
const flow = {
  id: 'f1',
  title: 'Book an appointment',
  type: 'IMPROV',
  source: 'CUSTOM',
  description: null,
  agents: [{ id: 'a1' }],
  agentExpectations: [],
  happyPath: null,
  edgeCases: [],
  ...timestamps,
};

// Response bodies shaped like customer-api's, nulls included, one per tool.
const responses: Record<string, unknown> = {
  list_projects: {
    data: {
      projects: [
        {
          id: 'p1',
          name: 'Support',
          slug: 'support',
          grantedPermissions: ['read'],
          organization: { id: 'o1', name: 'Acme' },
        },
      ],
    },
  },
  list_agents: { data: [agent], pagination },
  list_agent_endpoints: { data: [endpoint], pagination },
  list_calls: { data: [liveCall], pagination },
  get_call: { data: liveCall },
  get_call_transcript: {
    data: {
      transcriptionSource: null,
      participants: [{ id: 'pa1', type: 'AGENT' }],
      entries: [{ participantId: null, role: null, text: 'Hello', startOffsetMs: 0, endOffsetMs: 900 }],
    },
  },
  list_call_metrics: {
    data: [
      {
        metricDefinitionId: 'md1',
        metricId: 'call_outcome',
        slug: 'call_outcome',
        name: 'Call outcome',
        description: 'Whether the caller got what they came for.',
        type: 'BOOLEAN',
        scope: 'GLOBAL',
        value: true,
        captureStatus: 'SUCCESS',
      },
    ],
  },
  list_metric_definitions: {
    data: [
      {
        id: 'md1',
        metricId: 'call_outcome',
        slug: 'call_outcome',
        name: 'Call outcome',
        description: 'Whether the caller got what they came for.',
        type: 'BOOLEAN',
        calculationType: 'LLM_JUDGE',
        scope: 'GLOBAL',
      },
    ],
    pagination: { hasMore: false, nextCursor: null, limit: 500 },
  },
  get_simulation_results: {
    data: {
      run: { simulationRunPlanJobId: 'j1', status: 'RUNNING_SIMULATIONS' },
      summary: { totalCalls: 1, score: null },
      verdict: null,
      metrics: [],
      calls: [],
      comparison: null,
      attemptSummary: { attemptCount: 1 },
      breakdowns: { byAgent: [], byPersona: [] },
      debrief: null,
      sweepAttribution: null,
    },
  },
  list_personas: { data: [persona], pagination },
  list_customer_flows: { data: [flow], pagination },
  list_simulation_environments: {
    data: [
      {
        id: 'en1',
        name: 'Quiet office',
        description: null,
        backgroundNoise: 'NONE',
        backgroundNoiseVolume: 0,
        ...timestamps,
      },
    ],
    pagination,
  },
  get_agent: { data: builtAgent },
  create_agent: { data: builtAgent },
  update_agent: {
    data: {
      ...builtAgent,
      update: {
        outcome: 'PUBLISHED',
        changed: ['prompt'],
        draft: { outcome: 'NEEDS_REVIEW', review: ['greeting'] },
      },
    },
  },
  create_agent_endpoint: { data: endpoint },
  create_persona: { data: persona },
  create_customer_flow: { data: flow },
  run_simulation: {
    data: {
      simulationRunPlanJobId: 'j1',
      simulationRunPlanId: 'rp1',
      status: 'PENDING',
      simulationJobCount: 4,
      savedAsPlan: false,
      createdAt: '2026-11-01T10:00:00.000Z',
    },
  },
};

// The local docs index's own result shape: a method match, a documentation match, and the
// truncation note it puts first when results were cut.
const docsResults = {
  results: [
    'Truncated; showing 2 of 3 results.',
    {
      method: 'client.simulationPersona.create',
      summary: 'Create a persona',
      description: 'Creates a simulated caller persona.',
      endpoint: 'POST /v1/persona',
    },
    { content: 'A persona is the simulated caller.', source: 'concepts/personas.md' },
  ],
};
responses['search_docs'] = docsResults;
Object.assign(responses, modelMigrationResponses);
setLocalSearch({ search: () => docsResults } as unknown as LocalDocsSearch);

// Inputs that pass each handler's own validation.
const inputs: Record<string, Record<string, unknown>> = {
  get_call: { callId: 'c1' },
  get_call_transcript: { callId: 'c1' },
  list_call_metrics: { callId: 'c1' },
  get_simulation_results: { jobId: 'j1' },
  search_docs: { query: 'create a persona', language: 'typescript' },
  get_agent: { agentId },
  create_agent: { name: 'Front desk' },
  update_agent: { agentId, saveAsDraft: false, prompt: 'You are the front desk.' },
  create_agent_endpoint: { agentId: 'a1', value: '+14155550123', direction: 'INCOMING' },
  create_persona: { name: 'Sam', language: 'EN', accent: 'US', gender: 'FEMALE' },
  create_customer_flow: {
    title: 'Book an appointment',
    agentIds: ['a1'],
    happyPath: { title: 'Books a slot', personaOverrideId: 'pe1', environmentId: 'en1' },
  },
  run_simulation: { planId: 'rp1' },
  ...modelMigrationInputs,
};

describe('server metadata', () => {
  it('advertises a title, description, website, and icons in the initialize handshake', async () => {
    const server = await newMcpServer({ toolSurface: 'directory' });
    const client = new Client({ name: 'metadata-test', version: '0.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const info = client.getServerVersion();
    expect(info).toMatchObject({
      name: 'roarkanalytics_sdk_api',
      title: 'Roark',
      websiteUrl: 'https://roark.ai',
    });
    expect(info?.description).toEqual(expect.any(String));
    expect(info?.icons).toEqual(
      expect.arrayContaining([expect.objectContaining({ mimeType: 'image/svg+xml' })]),
    );
    expect(client.getServerCapabilities()).toMatchObject({ tools: {}, logging: {} });

    await client.close();
  });
});

describe('directory server instructions', () => {
  it('say that an agent can be read and changed, live or as a draft', () => {
    expect(DIRECTORY_SERVER_INSTRUCTIONS).toMatch(/create and update agents/);
    expect(DIRECTORY_SERVER_INSTRUCTIONS).toMatch(/get_agent/);
    expect(DIRECTORY_SERVER_INSTRUCTIONS).toMatch(/update_agent .*live or as a draft/);
  });
});

describe('a tool call when the client cannot be made', () => {
  it('answers with the same JSON error object as every directory tool', async () => {
    const token = process.env['ROARK_API_BEARER_TOKEN'];
    delete process.env['ROARK_API_BEARER_TOKEN'];
    try {
      const server = await newMcpServer({ toolSurface: 'directory' });
      await initMcpServer({ server, mcpOptions: { toolSurface: 'directory', codeExecutionMode: 'local' } });
      const client = new Client({ name: 'init-test', version: '0.0.0' });
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const name = directory()[0]!.tool.name;
      const result = (await client.callTool({ name, arguments: {} })) as {
        isError?: boolean;
        content: { text: string }[];
      };
      expect(result.isError).toBe(true);
      expect(JSON.parse(result.content[0]!.text)).toEqual({
        error: {
          code: 'client_init_failed',
          status: null,
          message: expect.stringMatching(/^Failed to initialize client: .*ROARK_API_BEARER_TOKEN/),
        },
      });
      await client.close();
    } finally {
      if (token !== undefined) process.env['ROARK_API_BEARER_TOKEN'] = token;
    }
  });
});

describe('directory tool annotations', () => {
  const tools = directory();

  it('declares every behavior hint as a boolean', () => {
    for (const { tool } of tools) {
      for (const hint of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'] as const) {
        expect([tool.name, typeof tool.annotations?.[hint]]).toEqual([tool.name, 'boolean']);
      }
    }
  });

  // run_simulation places phone calls; a model migration's start and continue send the recorded
  // requests to the model providers, a higher cap lets a running one send more, and an answer
  // with a confirmed cost starts a re-run. Generating tests reads a website and can place calls, an
  // auto-optimization places them, and an answer can let it go on.
  it('marks only the tools that reach outside Roark as open-world', () => {
    const openWorld = tools
      .filter(({ tool }) => tool.annotations?.openWorldHint)
      .map(({ tool }) => tool.name)
      .sort();
    expect(openWorld).toEqual([
      'answer_model_migration_question',
      'answer_test_question',
      'continue_model_migration',
      'generate_agent_tests',
      'run_simulation',
      'set_model_migration_spend_cap',
      'start_auto_optimization',
      'start_model_migration',
    ]);
  });

  it('marks reads idempotent and writes not', () => {
    for (const { tool, metadata } of tools) {
      expect([tool.name, tool.annotations?.idempotentHint]).toEqual([
        tool.name,
        metadata.operation === 'read',
      ]);
    }
  });
});

// Tools that return the response body with fields of their own beside it.
const ADDS_TO_RESPONSE = ['create_replay_set', 'estimate_model_migration'];

describe('directory tool output schemas', () => {
  const tools = directory();
  const validator = new AjvJsonSchemaValidator();
  const withOutput = tools;

  it('declares an object output schema on every tool', () => {
    for (const { tool } of withOutput) {
      expect([tool.name, tool.outputSchema?.type]).toEqual([tool.name, 'object']);
    }
    // The simulation tools reshape what they read: tests/simulation-tools.test.ts checks theirs.
    expect([...Object.keys(responses), ...Object.keys(simulationInputs)].sort()).toEqual(
      withOutput.map(({ tool }) => tool.name).sort(),
    );
  });

  it.each(Object.keys(responses))(
    '%s returns structuredContent that its output schema accepts',
    async (name) => {
      const { tool, handler } = toolByName(tools, name);
      const response = responses[name];
      const result = await handler({
        reqContext: { client: clientReturning(response), project: 'p1' },
        args: inputs[name] ?? {},
      });

      expect(result.isError).toBeUndefined();
      if (ADDS_TO_RESPONSE.includes(name)) {
        expect(result.structuredContent).toMatchObject(response as Record<string, unknown>);
      } else {
        expect(result.structuredContent).toEqual(response);
      }
      expect(JSON.parse((result.content[0] as { text: string }).text)).toEqual(result.structuredContent);

      const check = validator.getValidator(tool.outputSchema as Parameters<typeof validator.getValidator>[0])(
        result.structuredContent,
      );
      expect([name, check.valid, check.errorMessage]).toEqual([name, true, undefined]);
    },
  );

  it.each(['get_agent', 'create_agent'])('%s accepts an agent Roark does not run', (name) => {
    const schema = toolByName(tools, name).tool.outputSchema;
    const check = validator.getValidator(schema as Parameters<typeof validator.getValidator>[0])({
      data: connectedAgent,
    });
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
  });

  it('accepts an update that left the draft alone', () => {
    const schema = toolByName(tools, 'update_agent').tool.outputSchema;
    const check = validator.getValidator(schema as Parameters<typeof validator.getValidator>[0])({
      data: { ...connectedAgent, update: { outcome: 'UPDATED', changed: ['name'], draft: null } },
    });
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
  });

  it('accepts grouped call metric rows as well as flattened ones', () => {
    const schema = toolByName(tools, 'list_call_metrics').tool.outputSchema;
    const grouped = {
      data: [
        {
          metricDefinitionId: 'md1',
          metricId: 'call_outcome',
          slug: 'call_outcome',
          name: 'Call outcome',
          description: 'Whether the caller got what they came for.',
          type: 'BOOLEAN',
          scope: 'GLOBAL',
          values: [{ value: true }],
        },
      ],
    };
    const check = validator.getValidator(schema as Parameters<typeof validator.getValidator>[0])(grouped);
    expect(check.valid).toBe(true);
  });

  it('returns no structuredContent on an error', async () => {
    const result = await toolByName(tools, 'get_call').handler({
      reqContext: { client: clientReturning({ data: {} }), project: 'p1' },
      args: {},
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
    // Every error answer is one JSON object with the plain words inside.
    const { error } = JSON.parse((result.content[0] as { text: string }).text);
    expect(error).toMatchObject({ code: 'invalid_input', status: null });
    expect(error.message).toMatch(/callId/);
  });

  it.each([[[]], [null], [undefined], ['ok']])(
    'reports a non-object API response (%p) as an error, not unstructured content',
    async (response) => {
      const result = await toolByName(tools, 'list_agents').handler({
        reqContext: { client: clientReturning(response), project: 'p1' },
        args: {},
      });

      expect(result.isError).toBe(true);
      expect(result.structuredContent).toBeUndefined();
      const { error } = JSON.parse((result.content[0] as { text: string }).text);
      expect(error).toMatchObject({ code: 'unexpected_response', status: null });
      expect(error.message).toMatch(/Unexpected response from the Roark API/);
    },
  );
});

describe('list_calls agentId pattern', () => {
  const pattern = new RegExp(AGENT_IDS_PATTERN);
  const id = '11111111-1111-4111-8111-111111111111';

  it('accepts what the handler accepts: 1 to 100 comma-separated UUIDs, in either case', () => {
    expect(pattern.test(id)).toBe(true);
    expect(pattern.test(`${id},${id.toUpperCase()}`)).toBe(true);
    expect(pattern.test(Array(100).fill(id).join(','))).toBe(true);
  });

  it('rejects what the handler rejects: spaces, a 101st id, or a value that is not a UUID', () => {
    expect(pattern.test(`${id}, ${id}`)).toBe(false);
    expect(pattern.test(Array(101).fill(id).join(','))).toBe(false);
    expect(pattern.test('agent-1')).toBe(false);
  });
});

describe('search_docs result wrapping', () => {
  it('passes through a body that already has a results array', () => {
    expect(asResults({ results: ['a'] }).structuredContent).toEqual({ results: ['a'] });
  });

  it('wraps an array as results and anything else as its only entry', () => {
    expect(asResults(['a', 'b']).structuredContent).toEqual({ results: ['a', 'b'] });
    expect(asResults({ hits: 3 }).structuredContent).toEqual({ results: [{ hits: 3 }] });
  });
});
