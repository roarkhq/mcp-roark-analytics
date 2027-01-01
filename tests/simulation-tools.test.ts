import Roark from '@roarkanalytics/sdk';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv-provider.js';
import { configureLogger } from '../src/logger';
import { selectTools } from '../src/server';
import { simulationTools } from '../src/simulation-tools';
import { McpTool } from '../src/types';
import {
  AGENT_ID,
  AUTO_OPTIMIZATION_ID,
  ENDPOINT_ID,
  GENERATION_ID,
  OTHER_PLAN_ID,
  PLAN_ID,
  PROJECT_ID,
  QUESTION_ID,
  REQUEST_KEY,
  RUN_ID,
  autoOptimization,
  generation,
  plan,
  simulationInputs,
  simulationRoutes,
} from './fixtures/simulation-tools';

configureLogger({ level: 'fatal', pretty: false });

// Each tool runs through a real SDK client whose fetch is a stub, so these check the requests that
// leave the connector and what the tool makes of the answers. No server is involved.

type Seen = {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
  project: string | null;
  key: string | null;
};
type Reply = { status?: number; body?: unknown; headers?: Record<string, string>; fail?: boolean };

const GENERATIONS = '/v1/simulation/generations/resources';
const AUTO_OPTIMIZATIONS = '/v1/simulation/auto-optimization';

const tools = simulationTools();
const toolByName = (name: string): McpTool => {
  const found = tools.find((entry) => entry.tool.name === name);
  if (!found) throw new Error(`missing tool ${name}`);
  return found;
};

/** Runs a tool against the fixture routes, with some of them answered differently. */
const run = async (
  name: string,
  args: Record<string, unknown> = simulationInputs[name] ?? {},
  replies: Record<string, Reply | ((seen: Seen) => Reply)> = {},
) => {
  const seen: Seen[] = [];
  const client = new Roark({
    bearerToken: 'test-token',
    maxRetries: 0,
    project: PROJECT_ID,
    fetch: async (input, init) => {
      const url = new URL(String(input));
      const headers = new Headers(init?.headers);
      const request: Seen = {
        method: String(init?.method).toUpperCase(),
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
        project: headers.get('x-roark-project-id'),
        key: headers.get('idempotency-key'),
      };
      seen.push(request);
      const route = `${request.method} ${request.path}`;
      const given = replies[route];
      const reply = typeof given === 'function' ? given(request) : given;
      if (reply?.fail) throw new TypeError('fetch failed');
      const body = reply && 'body' in reply ? reply.body : simulationRoutes[route];
      if (body === undefined) throw new Error(`no stub for ${route}`);
      return new Response(JSON.stringify(body), {
        status: reply?.status ?? 200,
        headers: { 'content-type': 'application/json', ...reply?.headers },
      });
    },
  });
  const result = await toolByName(name).handler({ reqContext: { client, project: PROJECT_ID }, args });
  return { result, seen, data: (result.structuredContent as { data: any } | undefined)?.data };
};

const errorOf = (result: { content: unknown[] }) =>
  (
    JSON.parse((result.content[0] as { text: string }).text) as {
      error: { message: string; code: string; status: number | null };
    }
  ).error;

const refusal = (
  code: string,
  status: number,
  message = 'As the API words it.',
  details?: unknown,
): Reply => ({
  status,
  body: { type: 'x', code, message, ...(details ? { details } : {}) },
});

describe('simulation tools: the list', () => {
  it('has nine tools, on the directory surface without an option and nowhere else', () => {
    const names = tools.map(({ tool }) => tool.name);
    expect(names).toEqual([
      'list_simulation_plans',
      'generate_agent_tests',
      'get_test_generation',
      'cancel_test_generation',
      'estimate_auto_optimization',
      'start_auto_optimization',
      'get_auto_optimization',
      'cancel_auto_optimization',
      'answer_test_question',
    ]);
    const onSurface = (toolSurface?: 'directory') =>
      selectTools({ ...(toolSurface ? { toolSurface } : {}), codeExecutionMode: 'local' }).map(
        ({ tool }) => tool.name,
      );
    expect(onSurface('directory')).toEqual(expect.arrayContaining(names));
    expect(onSurface().filter((name) => names.includes(name))).toEqual([]);
  });

  it('writes no em dash and no route in what a customer reads', () => {
    for (const { tool } of tools) {
      expect(JSON.stringify(tool)).not.toMatch(/\u2014|\/v1\/|Idempotency/);
    }
  });

  it('says what the price leaves out and that the total can pass the cap, and names no call length the price assumes', () => {
    const start = simulationTools().find(({ tool }) => tool.name === 'start_auto_optimization');
    expect(start?.tool.description).toContain(
      'No round starts that is expected to pass the cap, but a started round is finished, so the total can end over it. Chats and provider costs are not in the price but count toward the cap.',
    );
    expect(JSON.stringify(simulationTools().map(({ tool }) => tool))).not.toMatch(
      /minute calls|calls longer than \d|slightly/i,
    );
  });

  it('tells the customer before a generation that it has no price and no cap', () => {
    expect(toolByName('generate_agent_tests').tool.description).toMatch(
      /costs money, and there is no price to show beforehand and no spending cap/,
    );
  });
});

describe('simulation tools: the request each one sends', () => {
  it.each([
    ['get_test_generation', 'GET', `${GENERATIONS}/${GENERATION_ID}`, undefined],
    ['cancel_test_generation', 'POST', `${GENERATIONS}/${GENERATION_ID}/cancel`, undefined],
    [
      'estimate_auto_optimization',
      'GET',
      `/v1/simulation/plan/${PLAN_ID}/auto-optimization-estimate`,
      undefined,
    ],
    ['get_auto_optimization', 'GET', `${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}`, undefined],
    ['cancel_auto_optimization', 'POST', `${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}/cancel`, undefined],
    [
      'generate_agent_tests',
      'POST',
      GENERATIONS,
      // Practice calls are on in the API when nothing is said, so off is always said.
      { agentIds: [AGENT_ID], explore: { enabled: false } },
    ],
    [
      'start_auto_optimization',
      'POST',
      AUTO_OPTIMIZATIONS,
      // Rewriting checks is allowed in the API when nothing is said, so what is allowed is always said.
      { planId: PLAN_ID, maxRounds: 4, spendCapUsdMicros: 20_000_000, capabilities: ['ADD_METRICS'] },
    ],
  ])('%s sends %s %s', async (name, method, path, body) => {
    const { result, seen } = await run(name);
    expect(result.isError).toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ method, path, query: {}, project: PROJECT_ID });
    expect(seen[0]!.body).toEqual(body);
  });

  it('sends everything a generation was given', async () => {
    const { seen } = await run('generate_agent_tests', {
      ...simulationInputs['generate_agent_tests'],
      testingInstructions: 'Test a refund.',
      websiteUrl: 'https://example.com',
      industry: 'OTHER',
      industryDescription: 'Boat hire',
      agentEndpointId: ENDPOINT_ID,
      practiceCalls: { maxCalls: 5, maxMinutesPerCall: 3 },
    });
    expect(seen[0]!.body).toEqual({
      agentIds: [AGENT_ID],
      testingInstructions: 'Test a refund.',
      websiteUrl: 'https://example.com',
      industry: 'OTHER',
      industryDescription: 'Boat hire',
      agentEndpointId: ENDPOINT_ID,
      explore: { enabled: true, maxConversations: 5, maxConversationMinutes: 3 },
    });
  });

  it('lets checks be rewritten only when asked', async () => {
    const { seen } = await run('start_auto_optimization', {
      ...simulationInputs['start_auto_optimization'],
      mayRewriteChecks: true,
    });
    expect(seen[0]!.body).toMatchObject({ capabilities: ['ADD_METRICS', 'EDIT_METRICS'] });
  });

  it.each(Object.keys(simulationInputs))('%s returns what its output schema accepts', async (name) => {
    const { result } = await run(name);
    expect(result.isError).toBeUndefined();
    const schema = toolByName(name).tool.outputSchema;
    const validator = new AjvJsonSchemaValidator();
    const check = validator.getValidator(schema as Parameters<typeof validator.getValidator>[0])(
      result.structuredContent,
    );
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
  });
});

describe('simulation tools: a paid start', () => {
  const starts = ['generate_agent_tests', 'start_auto_optimization'];

  it.each(starts)(
    '%s sends the same header for a repeated requestKey, and another for a new one',
    async (name) => {
      const first = await run(name);
      const again = await run(name);
      const other = await run(name, { ...simulationInputs[name], requestKey: OTHER_PLAN_ID });
      expect(first.seen[0]!.key).toBe(REQUEST_KEY);
      expect(again.seen[0]!.key).toBe(first.seen[0]!.key);
      expect(other.seen[0]!.key).toBe(OTHER_PLAN_ID);
    },
  );

  it.each(starts)('%s says when nothing new was started', async (name) => {
    const path = name === 'generate_agent_tests' ? GENERATIONS : AUTO_OPTIMIZATIONS;
    expect((await run(name)).data).toMatchObject({
      alreadyStarted: false,
      note: expect.stringMatching(/^Started/),
    });
    const { data } = await run(name, simulationInputs[name], {
      [`POST ${path}`]: { headers: { 'idempotent-replayed': 'true' } },
    });
    expect(data).toMatchObject({
      alreadyStarted: true,
      note: expect.stringMatching(/nothing new was started/),
    });
  });

  it.each(
    starts.flatMap((name) =>
      [undefined, false, 'true', 1].map((costConfirmed) => [name, costConfirmed] as const),
    ),
  )('%s sends nothing with costConfirmed %p', async (name, costConfirmed) => {
    const { result, seen } = await run(name, { ...simulationInputs[name], costConfirmed });
    expect(result.isError).toBe(true);
    expect(seen).toEqual([]);
    expect(errorOf(result).message).toMatch(/^Nothing was started\. This is paid work/);
  });

  it.each(starts)('%s sends nothing without a requestKey', async (name) => {
    const { requestKey: _left, ...rest } = simulationInputs[name]!;
    const { result, seen } = await run(name, rest);
    expect(errorOf(result).message).toMatch(/requestKey/);
    expect(seen).toEqual([]);
  });

  it.each(starts)(
    '%s says to repeat with the same key when it is not known whether it started',
    async (name) => {
      const route = `POST ${name === 'generate_agent_tests' ? GENERATIONS : AUTO_OPTIMIZATIONS}`;
      for (const reply of [{ fail: true }, { status: 503, body: { message: 'x' } }]) {
        const { result } = await run(name, simulationInputs[name], { [route]: reply });
        expect(errorOf(result).message).toMatch(
          /It may have started: call it again with the same requestKey/,
        );
      }
    },
  );
});

describe('simulation tools: inputs refused with nothing sent', () => {
  it.each<[string, Record<string, unknown>, RegExp]>([
    ['list_simulation_plans', { limit: 21 }, /limit/],
    ['list_simulation_plans', { agentId: 'front desk' }, /agentId must be a UUID/],
    ['get_test_generation', {}, /exactly one of generationId or agentId/],
    ['get_test_generation', { generationId: GENERATION_ID, agentId: AGENT_ID }, /exactly one/],
    ['cancel_test_generation', { generationId: 'x' }, /generationId must be a UUID/],
    ['estimate_auto_optimization', { planId: 'x' }, /planId must be a UUID/],
    ['get_auto_optimization', {}, /exactly one of autoOptimizationId or planId/],
    ['cancel_auto_optimization', {}, /autoOptimizationId is required/],
    [
      'start_auto_optimization',
      { ...simulationInputs['start_auto_optimization'], maxRounds: 13 },
      /maxRounds/,
    ],
    [
      'start_auto_optimization',
      { ...simulationInputs['start_auto_optimization'], spendCapUsdMicros: 20 },
      /spendCapUsdMicros/,
    ],
    [
      'start_auto_optimization',
      { ...simulationInputs['start_auto_optimization'], mayRewriteChecks: 'yes' },
      /mayRewriteChecks must be a boolean/,
    ],
    [
      'generate_agent_tests',
      { ...simulationInputs['generate_agent_tests'], practiceCalls: { maxCalls: 26, maxMinutesPerCall: 5 } },
      /maxCalls/,
    ],
    [
      'generate_agent_tests',
      { ...simulationInputs['generate_agent_tests'], practiceCalls: true },
      /practiceCalls/,
    ],
    [
      'generate_agent_tests',
      { ...simulationInputs['generate_agent_tests'], testingInstructions: 'x'.repeat(50_001) },
      /50001 characters long; the most is 50000/,
    ],
    ['answer_test_question', { answer: 'Yes' }, /exactly one of generationId or autoOptimizationId/],
    ['answer_test_question', { autoOptimizationId: AUTO_OPTIMIZATION_ID, answer: 'Yes' }, /questionId/],
    ['answer_test_question', { generationId: GENERATION_ID }, /answer/],
    ['answer_test_question', { generationId: GENERATION_ID, answer: '  ' }, /answer is required/],
    [
      'answer_test_question',
      { generationId: GENERATION_ID, questionId: QUESTION_ID, answer: 'Yes' },
      /Leave questionId out/,
    ],
  ])('%s with %j', async (name, args, words) => {
    const { result, seen } = await run(name, args);
    expect(result.isError).toBe(true);
    expect(errorOf(result)).toMatchObject({ code: 'invalid_input', message: expect.stringMatching(words) });
    expect(seen).toEqual([]);
  });
});

describe('simulation tools: what the API refuses, in plain words', () => {
  const start = `POST ${AUTO_OPTIMIZATIONS}`;
  const generate = `POST ${GENERATIONS}`;
  it.each<[string, string, Reply, RegExp]>([
    [
      'generate_agent_tests',
      generate,
      refusal('simulation_resource_generation_in_progress', 409),
      /Nothing was started: this agent already has a test generation running/,
    ],
    [
      'start_auto_optimization',
      start,
      refusal('simulation_auto_optimization_in_progress', 409, 'x', {
        simulationAutoOptimizationId: AUTO_OPTIMIZATION_ID,
      }),
      new RegExp(`already being auto-optimized \\(autoOptimizationId ${AUTO_OPTIMIZATION_ID}\\)`),
    ],
    [
      'start_auto_optimization',
      start,
      refusal('simulation_auto_optimization_spend_cap_too_low', 400, 'x', { roundCostUsdMicros: 22_440_000 }),
      /Nothing was started or charged: the first round alone costs about \$22\.44/,
    ],
    [
      'start_auto_optimization',
      start,
      refusal('simulation_auto_optimization_needs_values', 400, 'x', { variableNames: ['orderNumber'] }),
      /asks for values each time it is run \(orderNumber\)/,
    ],
    ['start_auto_optimization', start, refusal('resource_in_use', 409), /same requestKey/],
    [
      'start_auto_optimization',
      start,
      refusal('insufficient_permissions', 403),
      /needs simulation:run and metric:create.*Roark said: As the API words it\./,
    ],
    ['start_auto_optimization', start, refusal('permission_denied', 403), /needs simulation:run/],
    [
      'start_auto_optimization',
      start,
      refusal('resource_not_found', 404),
      /list_simulation_plans returns the ids/,
    ],
    ['start_auto_optimization', start, refusal('payment_method_required', 402), /^As the API words it\.$/],
    ['start_auto_optimization', start, refusal('insufficient_credits', 402), /^As the API words it\.$/],
    [
      'answer_test_question',
      `POST ${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}/questions/${QUESTION_ID}/answer`,
      refusal('simulation_auto_optimization_question_answered', 409),
      /already has one/,
    ],
    [
      'answer_test_question',
      `POST ${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}/questions/${QUESTION_ID}/answer`,
      refusal('simulation_auto_optimization_not_running', 409),
      /already ended/,
    ],
    [
      'get_test_generation',
      `GET ${GENERATIONS}/${GENERATION_ID}`,
      refusal('resource_not_found', 404),
      /no test generation with this id/,
    ],
    // The API has no such route: not to be read as a wrong id.
    [
      'estimate_auto_optimization',
      `GET /v1/simulation/plan/${PLAN_ID}/auto-optimization-estimate`,
      { status: 404, body: 'Not Found' },
      /^(?!.*There is no simulation)/,
    ],
    [
      'get_auto_optimization',
      `GET ${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}`,
      { fail: true },
      /could not be reached.*Try again/,
    ],
  ])('%s when %s is refused with %j', async (name, route, reply, words) => {
    const { result } = await run(name, simulationInputs[name], { [route]: reply });
    expect(result.isError).toBe(true);
    expect(errorOf(result).message).toMatch(words);
  });

  it('keeps the code and status of a refusal', async () => {
    const { result } = await run('start_auto_optimization', undefined, {
      [start]: refusal('simulation_auto_optimization_in_progress', 409),
    });
    expect(errorOf(result)).toMatchObject({ code: 'simulation_auto_optimization_in_progress', status: 409 });
  });

  it('says when a question for a test generation is no longer open', async () => {
    const { result } = await run(
      'answer_test_question',
      { generationId: GENERATION_ID, answer: 'English' },
      {
        [`POST ${GENERATIONS}/${GENERATION_ID}/answer`]: refusal(
          'simulation_resource_generation_not_waiting',
          409,
        ),
      },
    );
    expect(errorOf(result).message).toMatch(/not waiting for one/);
  });
});

// The API refuses one that has not started and one that has ended with the same code, so the words
// come from the status read afterwards. The message is the same here to prove it is not used.
describe('a test generation that is not running', () => {
  const answer = { generationId: GENERATION_ID, answer: 'English' };
  const refusedWith = (action: 'cancel' | 'answer', reply: Reply) => ({
    [`POST ${GENERATIONS}/${GENERATION_ID}/${action}`]: refusal(
      'simulation_resource_generation_not_running',
      409,
    ),
    [`GET ${GENERATIONS}/${GENERATION_ID}`]: reply,
  });
  const at = (status: string): Reply => ({ body: { data: { ...generation, status, errorMessage: null } } });

  it.each<[string, Reply, RegExp]>([
    [
      'PENDING',
      at('PENDING'),
      /^It has not started yet, so it cannot be stopped yet\. It will still start\. Try again in a moment\.$/,
    ],
    ['COMPLETED', at('COMPLETED'), /^It has already ended, so there was nothing to stop\./],
    ['CANCELLED', at('CANCELLED'), /^It has already ended, .* Stopped on request/],
    ['FAILED', at('FAILED'), /^It has already ended, .* It failed/],
    [
      'started since',
      at('RUNNING'),
      /^Nothing was changed: it has only just started\. Try again now to stop it/,
    ],
    ['unreadable', { status: 500, body: { message: 'x' } }, /either not started yet or already ended/],
  ])('cancel_test_generation when it is %s', async (_status, reply, words) => {
    const { result, seen } = await run('cancel_test_generation', undefined, refusedWith('cancel', reply));
    expect(errorOf(result)).toMatchObject({
      code: 'simulation_resource_generation_not_running',
      status: 409,
      message: expect.stringMatching(words),
    });
    expect(seen.map(({ method }) => method)).toEqual(['POST', 'GET']);
  });

  it.each<[string, Reply, RegExp]>([
    [
      'PENDING',
      at('PENDING'),
      /^It has not started yet, so it has no question to answer\. get_test_generation shows a question once it asks one\./,
    ],
    ['COMPLETED', at('COMPLETED'), /^It has already ended, so the answer was not used\./],
    [
      'started since',
      at('RUNNING'),
      /^Nothing was changed: it has only just started\. get_test_generation shows whether it has a question/,
    ],
  ])('answer_test_question when it is %s', async (_status, reply, words) => {
    const { result } = await run('answer_test_question', answer, refusedWith('answer', reply));
    expect(errorOf(result).message).toMatch(words);
  });

  // The API answers a stop and an answer before the generation has read them, with its old status.
  it('says it is stopping, not still writing, once a stop was taken', async () => {
    const { data } = await run('cancel_test_generation', undefined, {
      [`POST ${GENERATIONS}/${GENERATION_ID}/cancel`]: { status: 202, ...at('RUNNING') },
    });
    expect(data).toMatchObject({ status: 'RUNNING', summary: expect.stringMatching(/^It is stopping/) });
  });

  it('says the answer was sent, not that it still waits for one', async () => {
    const { data } = await run('answer_test_question', answer, {
      [`POST ${GENERATIONS}/${GENERATION_ID}/answer`]: { status: 202, ...at('NEEDS_INPUT') },
    });
    expect(data).toMatchObject({
      status: 'NEEDS_INPUT',
      summary: expect.stringMatching(/^The answer was sent/),
    });
  });
});

describe('answer_test_question', () => {
  const answerPath = `${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}/questions/${QUESTION_ID}/answer`;

  it('answers a test generation', async () => {
    const { data, seen } = await run('answer_test_question', {
      generationId: GENERATION_ID,
      answer: 'English',
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      path: `${GENERATIONS}/${GENERATION_ID}/answer`,
      body: { text: 'English' },
    });
    expect(data).toEqual({
      generationId: GENERATION_ID,
      autoOptimizationId: null,
      status: 'RUNNING',
      summary: 'Writing the tests.',
    });
  });

  it('answers the question that pauses an auto-optimization with one of its options', async () => {
    const { data, seen } = await run('answer_test_question');
    expect(seen.at(-1)).toMatchObject({ path: answerPath, body: { text: 'It is back up, carry on' } });
    expect(data).toMatchObject({ autoOptimizationId: AUTO_OPTIMIZATION_ID, status: 'RUNNING' });
  });

  it('sends an answer without the space around it', async () => {
    const { seen } = await run('answer_test_question', {
      ...simulationInputs['answer_test_question'],
      answer: ' Stop here ',
    });
    expect(seen.at(-1)).toMatchObject({ path: answerPath, body: { text: 'Stop here' } });
  });

  // The API carries on, and charges, on anything that does not start with "Stop".
  it('sends no other words for it', async () => {
    const { result, seen } = await run('answer_test_question', {
      ...simulationInputs['answer_test_question'],
      answer: 'No, it is down',
    });
    expect(errorOf(result).message).toMatch(/"It is back up, carry on" or "Stop here"/);
    expect(seen.filter(({ method }) => method === 'POST')).toEqual([]);
  });

  it('sends free words for a question that does not pause it', async () => {
    const { seen } = await run(
      'answer_test_question',
      { ...simulationInputs['answer_test_question'], answer: 'Only refunds over 50 dollars' },
      {
        [`GET ${AUTO_OPTIMIZATIONS}/${AUTO_OPTIMIZATION_ID}`]: {
          body: {
            data: {
              ...autoOptimization,
              questions: [
                {
                  id: QUESTION_ID,
                  text: 'Which refunds?',
                  options: ['All'],
                  pausedUntil: null,
                  answer: null,
                },
              ],
            },
          },
        },
      },
    );
    expect(seen.at(-1)).toMatchObject({ path: answerPath, body: { text: 'Only refunds over 50 dollars' } });
  });
});

describe('reading the newest one', () => {
  it('finds the newest generation of an agent, and null when it has none', async () => {
    const { data, seen } = await run('get_test_generation', { agentId: AGENT_ID });
    expect(seen[0]).toMatchObject({ path: GENERATIONS, query: { agentIds: AGENT_ID, limit: '1' } });
    expect(data.generationId).toBe(GENERATION_ID);
    const none = await run(
      'get_test_generation',
      { agentId: AGENT_ID },
      { [`GET ${GENERATIONS}`]: { body: { data: [] } } },
    );
    expect(none.result.structuredContent).toEqual({ data: null });
  });

  it('pages back to the newest auto-optimization of a simulation, and gives up after 100', async () => {
    const other = { ...autoOptimization, id: RUN_ID, simulationRunPlanId: OTHER_PLAN_ID };
    const page = (data: unknown[], nextCursor: string | null) => ({
      body: { data, pagination: { hasMore: nextCursor !== null, nextCursor } },
    });
    const list = `GET ${AUTO_OPTIMIZATIONS}`;
    const found = await run(
      'get_auto_optimization',
      { planId: PLAN_ID },
      { [list]: ({ query }) => (query['after'] ? page([autoOptimization], null) : page([other], 'c1')) },
    );
    expect(found.seen.map(({ query }) => query['after'])).toEqual([undefined, 'c1']);
    expect(found.data.autoOptimizationId).toBe(AUTO_OPTIMIZATION_ID);

    const none = await run(
      'get_auto_optimization',
      { planId: PLAN_ID },
      { [list]: () => page([other], 'more') },
    );
    expect(none.seen).toHaveLength(4);
    expect(none.result.structuredContent).toEqual({ data: null });
  });
});

describe('list_simulation_plans', () => {
  it('passes the filters on and says whose each one is, its last run, and that it can be auto-optimized', async () => {
    const { result, seen } = await run('list_simulation_plans', {
      searchText: 'book',
      agentId: AGENT_ID,
      after: 'c1',
      limit: 5,
    });
    expect(seen[0]).toMatchObject({
      path: '/v1/simulation/plan',
      query: { searchText: 'book', agentId: AGENT_ID, after: 'c1', limit: '5' },
    });
    expect(result.structuredContent).toEqual({
      data: [
        {
          planId: PLAN_ID,
          name: 'Bookings',
          description: null,
          agents: [{ agentId: AGENT_ID, name: 'Front desk' }],
          channel: 'voice',
          direction: 'INBOUND',
          flowCount: 2,
          flowSequenceCount: 0,
          metricCount: 3,
          testCaseCount: 12,
          lastRun: {
            runId: RUN_ID,
            status: 'COMPLETED',
            startedAt: '2026-12-19T10:00:00.000Z',
            endedAt: '2026-12-19T10:20:00.000Z',
          },
          canAutoOptimize: true,
          cannotAutoOptimizeReason: null,
          runningAutoOptimizationId: null,
          createdAt: '2026-12-19T09:00:00.000Z',
        },
      ],
      pagination: { hasMore: false, nextCursor: null, total: 1 },
      notes: [],
    });
  });

  it('asks once for an agent that several simulations share', async () => {
    const { seen } = await run(
      'list_simulation_plans',
      {},
      {
        'GET /v1/simulation/plan': {
          body: {
            data: [plan, { ...plan, id: OTHER_PLAN_ID }],
            pagination: { hasMore: false, nextCursor: null, total: 2 },
          },
        },
      },
    );
    const asked = seen.map(({ path }) => path);
    expect(asked.filter((path) => path === `/v1/agent/${AGENT_ID}`)).toHaveLength(1);
    expect(asked.filter((path) => path === `/v1/agent/endpoint/${ENDPOINT_ID}`)).toHaveLength(1);
    expect(asked.filter((path) => path === '/v1/simulation/plan/jobs')).toHaveLength(2);
  });

  it('still lists them, and says what is missing, when a lookup beside it fails', async () => {
    const down = { status: 500, body: { message: 'x' } };
    const { result, data } = await run(
      'list_simulation_plans',
      {},
      {
        'GET /v1/simulation/plan/jobs': down,
        [`GET /v1/agent/endpoint/${ENDPOINT_ID}`]: down,
        [`GET ${AUTO_OPTIMIZATIONS}`]: down,
      },
    );
    expect(result.isError).toBeUndefined();
    expect(data[0]).toMatchObject({ planId: PLAN_ID, agents: [], channel: null, lastRun: null });
    expect((result.structuredContent as { notes: string[] }).notes).toHaveLength(3);
  });

  it('says when more are being auto-optimized than it looked at', async () => {
    const { result } = await run(
      'list_simulation_plans',
      {},
      {
        [`GET ${AUTO_OPTIMIZATIONS}`]: {
          body: { data: [autoOptimization], pagination: { hasMore: true, nextCursor: 'c1' } },
        },
      },
    );
    expect(result.structuredContent).toMatchObject({
      data: [{ canAutoOptimize: false, runningAutoOptimizationId: AUTO_OPTIMIZATION_ID }],
      notes: [expect.stringMatching(/^Not every auto-optimization under way was checked/)],
    });
  });

  it('is an error when the list itself fails', async () => {
    const { result } = await run(
      'list_simulation_plans',
      {},
      {
        'GET /v1/simulation/plan': { status: 500, body: { message: 'x' } },
      },
    );
    expect(result.isError).toBe(true);
  });
});
