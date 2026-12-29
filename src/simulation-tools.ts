// Test generation and auto-optimization tools for the directory surface (the hosted OAuth
// connector). Not generated.
//
// The flow: generate_agent_tests writes an agent's tests and a simulation that runs them, or
// list_simulation_plans finds one that exists; estimate_auto_optimization prices it; and
// start_auto_optimization runs it in rounds under a cap. get_simulation_results reads each round.
//
// They call the customer-api routes through the SDK client's own get and post, as the model
// migration tools do, so they need no SDK release and run the same on every line of this package.
// The answers are cut down to what a client acts on: a generation alone can be 70 KB.
//
// The two starts are paid. Each takes `costConfirmed: true`, which the client sets once the person
// has said yes, and a `requestKey` sent as Idempotency-Key, so a repeated call starts nothing twice.

import { APIConnectionError, APIError, type Roark } from '@roarkanalytics/sdk';
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import {
  ToolError,
  ToolInputError,
  defineTool,
  isRecord,
  objectSchema,
  omitUndefined,
  optionalString,
  projectProperty,
  readAnnotations,
  scopedClient,
  toolErrorOf,
  writeAnnotations,
} from './directory-tools';
import { requireUuid, requireWholeNumber } from './model-migration-tools';
import { simulationOutputSchemas as schemas } from './simulation-output-schemas';
import {
  answeredGenerationSummary,
  autoOptimizationView,
  estimateSummary,
  generationNotRunningText,
  generationView,
  pausingAnswerProblem,
  planView,
  refusalText,
  stoppingGenerationView,
} from './simulation-tools-helpers';
import {
  ApiAgent,
  ApiAutoOptimization,
  ApiBody,
  ApiEndpoint,
  ApiEstimate,
  ApiGeneration,
  ApiPage,
  ApiPlan,
  ApiPlanRun,
  PlanLookups,
  RefusalWords,
  StartReply,
} from './simulation-tools-types';
import { McpRequestContext, McpTool, Metadata } from './types';

const GENERATIONS = '/v1/simulation/generations/resources';
const AUTO_OPTIMIZATIONS = '/v1/simulation/auto-optimization';
const PLANS = '/v1/simulation/plan';

/** The API's own limits. */
const MAX_ROUNDS = 12;
const MIN_SPEND_CAP_USD_MICROS = 10_000;
const MAX_SPEND_CAP_USD_MICROS = 2_000_000_000;
const MAX_TESTING_INSTRUCTIONS = 50_000;
const MAX_PRACTICE_CALLS = 25;
const MAX_PRACTICE_CALL_MINUTES = 15;
const MAX_ANSWER = 4_000;

const DEFAULT_PLANS = 10;
/** Each simulation on a page costs a few lookups, so a page is smaller than the API's own. */
const MAX_PLANS = 20;
/** How far back a simulation's newest auto-optimization is looked for: the list has no filter for it. */
const AUTO_OPTIMIZATION_PAGES = 4;
const AUTO_OPTIMIZATION_PAGE_SIZE = 25;

const INDUSTRIES = [
  'HEALTHCARE',
  'FINANCIAL_SERVICES',
  'INSURANCE',
  'DEBT_COLLECTION',
  'RETAIL',
  'TRAVEL_AND_HOSPITALITY',
  'TELECOMMUNICATIONS',
  'TECHNOLOGY',
  'PUBLIC_SECTOR',
  'UTILITIES',
  'LOGISTICS',
  'AUTOMOTIVE',
  'HOME_SERVICES',
  'RESTAURANTS',
  'EDUCATION',
  'RECRUITING_AND_STAFFING',
  'OTHER',
] as const;

type Args = Record<string, unknown>;

// ── Inputs ──────────────────────────────────────────────────────────────────────────────────────

const optionalUuid = (args: Args, key: string): string | undefined =>
  args[key] === undefined ? undefined : requireUuid(args, key);

const optionalText = (args: Args, key: string, max: number): string | undefined => {
  const value = optionalString(args, key);
  if (value !== undefined && value.length > max) {
    throw new ToolInputError(`${key} is ${value.length} characters long; the most is ${max}.`);
  }
  return value;
};

const requireText = (args: Args, key: string, max: number): string => {
  const value = (optionalText(args, key, max) ?? '').trim();
  if (value === '') throw new ToolInputError(`${key} is required and must not be blank.`);
  return value;
};

const optionalBoolean = (args: Args, key: string): boolean | undefined => {
  const value = args[key];
  if (value !== undefined && typeof value !== 'boolean')
    throw new ToolInputError(`${key} must be a boolean.`);
  return value;
};

/** Refuses a paid start the person has not agreed to. Nothing has been sent when it does. */
const requireCostConfirmed = (args: Args, tellThem: string): void => {
  if (args['costConfirmed'] === true) return;
  throw new ToolInputError(
    `Nothing was started. This is paid work, so the customer has to agree first. ${tellThem} Set costConfirmed to true only once they have said yes.`,
  );
};

/** Exactly one of two ids, so a call cannot name two different things. */
const requireOneId = (args: Args, first: string, second: string): { key: string; id: string } => {
  const given = [first, second].filter((key) => args[key] !== undefined);
  const key = given[0];
  if (key === undefined || given.length !== 1) {
    throw new ToolInputError(`Pass exactly one of ${first} or ${second}.`);
  }
  return { key, id: requireUuid(args, key) };
};

const practiceCallsOf = (args: Args) => {
  const value = args['practiceCalls'];
  // Always said: left out of the request, the API places up to ten paid calls.
  if (value === undefined) return { enabled: false };
  if (!isRecord(value)) {
    throw new ToolInputError('practiceCalls must be an object of { maxCalls, maxMinutesPerCall }.');
  }
  return {
    enabled: true,
    maxConversations: requireWholeNumber(value, 'maxCalls', { min: 1, max: MAX_PRACTICE_CALLS }),
    maxConversationMinutes: requireWholeNumber(value, 'maxMinutesPerCall', {
      min: 1,
      max: MAX_PRACTICE_CALL_MINUTES,
    }),
  };
};

const planLimit = (args: Args): number =>
  args['limit'] === undefined ? DEFAULT_PLANS : requireWholeNumber(args, 'limit', { min: 1, max: MAX_PLANS });

// ── Requests ────────────────────────────────────────────────────────────────────────────────────

/** The `data` of an API answer. Anything else is reported rather than read as an empty result. */
const read = async <T>(request: Promise<ApiBody<T>>): Promise<T> => {
  const body: unknown = await request;
  if (!isRecord(body) || body['data'] === undefined || body['data'] === null) {
    throw new ToolError('Roark answered with something this tool cannot read. Try again.', {
      code: 'unexpected_response',
      status: null,
    });
  }
  return body['data'] as T;
};

/**
 * Sends a paid start with the caller's own key as Idempotency-Key. The API keeps a key for 24 hours
 * and answers a repeat with the first answer, marked in a header.
 *
 * The header is set by name: the SDK's own idempotencyKey option sends nothing on the 4.44 line.
 */
const startOnce = async <T>(
  client: Roark,
  path: string,
  body: Record<string, unknown>,
  requestKey: string,
): Promise<StartReply<T>> => {
  const { data, response } = await client
    .post<ApiBody<T>>(path, { body, headers: { 'Idempotency-Key': requestKey } })
    .withResponse();
  return {
    body: await read(Promise.resolve(data)),
    replayed: response.headers.get('idempotent-replayed') === 'true',
  };
};

/** Sends a stop or an answer to a generation, and explains a refusal by where the generation stands. */
const sendToGeneration = async (
  client: Roark,
  id: string,
  action: 'stop' | 'answer',
  send: () => Promise<ApiBody<ApiGeneration>>,
): Promise<ApiGeneration> => {
  try {
    return await read(send());
  } catch (error) {
    const { code, status } = toolErrorOf(error);
    if (code !== 'simulation_resource_generation_not_running') throw error;
    const generation = await read(client.get<ApiBody<ApiGeneration>>(`${GENERATIONS}/${id}`)).catch(
      () => null,
    );
    throw new ToolError(generationNotRunningText(generation, action), { code, status });
  }
};

const startNote = (replayed: boolean, started: string, readWith: string): string =>
  replayed ?
    `This requestKey was used before, so nothing new was started or charged. This is what it started then, as it stood then: ${readWith} shows where it stands now. To start another one on purpose, use a new requestKey.`
  : `${started} Read it with ${readWith}.`;

/** The newest auto-optimization of a simulation, looked for in the project's most recent ones. */
const newestAutoOptimizationOf = async (
  client: Roark,
  planId: string,
): Promise<ApiAutoOptimization | null> => {
  let after: string | null = null;
  for (let page = 0; page < AUTO_OPTIMIZATION_PAGES; page++) {
    const { data, pagination }: ApiPage<ApiAutoOptimization> = await client.get(AUTO_OPTIMIZATIONS, {
      query: { limit: AUTO_OPTIMIZATION_PAGE_SIZE, ...(after ? { after } : {}) },
    });
    const found = data.find((run) => run.simulationRunPlanId === planId);
    if (found) return found;
    if (!pagination?.hasMore || !pagination.nextCursor) return null;
    after = pagination.nextCursor;
  }
  return null;
};

/** Runs lookups side by side. One that fails is left out, and counted. */
const lookUp = async <K, V>(
  keys: Iterable<K>,
  one: (key: K) => Promise<V>,
): Promise<{ found: Map<K, V>; failed: number }> => {
  const all = [...new Set(keys)];
  const settled = await Promise.allSettled(all.map(one));
  const found = new Map<K, V>();
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') found.set(all[index] as K, result.value);
  });
  return { found, failed: all.length - found.size };
};

/** The first page of each live status. `more` when there are others, which the caller has to say. */
const liveAutoOptimizationsByPlan = async (
  client: Roark,
): Promise<{ byPlan: Map<string, string>; more: boolean } | null> => {
  try {
    const pages = await Promise.all(
      ['RUNNING', 'NEEDS_INPUT'].map((status): Promise<ApiPage<ApiAutoOptimization>> =>
        client.get(AUTO_OPTIMIZATIONS, { query: { status, limit: AUTO_OPTIMIZATION_PAGE_SIZE } }),
      ),
    );
    const byPlan = new Map(
      pages.flatMap(({ data }) =>
        data.flatMap((run) => (run.simulationRunPlanId ? [[run.simulationRunPlanId, run.id] as const] : [])),
      ),
    );
    return { byPlan, more: pages.some(({ pagination }) => pagination?.hasMore === true) };
  } catch {
    return null;
  }
};

/** What a list of simulations leaves out: whose they are, their last run, and what is under way. */
const lookUpAround = async (
  client: Roark,
  plans: ApiPlan[],
): Promise<{ found: PlanLookups; notes: string[] }> => {
  const [endpoints, lastRuns, live] = await Promise.all([
    lookUp(
      plans.flatMap((plan) => (plan.agentEndpoints ?? []).map(({ id }) => id)),
      (id) => read(client.get<ApiBody<ApiEndpoint>>(`/v1/agent/endpoint/${id}`)),
    ),
    lookUp(
      plans.map((plan) => plan.id),
      async (simulationRunPlanId) => {
        const { data }: ApiPage<ApiPlanRun> = await client.get(`${PLANS}/jobs`, {
          query: { simulationRunPlanId, limit: 1 },
        });
        return data[0] ?? null;
      },
    ),
    liveAutoOptimizationsByPlan(client),
  ]);
  const agents = await lookUp(
    [...endpoints.found.values()].map((endpoint) => endpoint.agentId),
    async (id) => (await read(client.get<ApiBody<ApiAgent>>(`/v1/agent/${id}`))).name,
  );
  return {
    found: {
      endpoints: endpoints.found,
      agentNames: agents.found,
      lastRuns: lastRuns.found,
      liveAutoOptimizations: live?.byPlan ?? null,
    },
    notes: [
      ...(endpoints.failed + agents.failed > 0 ? ['The agent of some simulations could not be read.'] : []),
      ...(lastRuns.failed > 0 ?
        ['The last run of some simulations could not be read, so null there does not mean never run.']
      : []),
      ...(live === null ? ['Whether a simulation is being auto-optimized now could not be read.'] : []),
      ...(live?.more ?
        [
          'So many auto-optimizations are under way that not all were looked at: one of these simulations may be in one without it being shown. estimate_auto_optimization says for sure.',
        ]
      : []),
    ],
  };
};

// ── Refusals ────────────────────────────────────────────────────────────────────────────────────

/** Runs a tool and says in plain words what a refusal means and what to do about it. */
const wordRefusals =
  (words: RefusalWords, operation: Metadata['operation'], fn: ToolRun): ToolRun =>
  async (reqContext, args) => {
    try {
      return await fn(reqContext, args);
    } catch (error) {
      if (!(error instanceof APIError || error instanceof APIConnectionError)) throw error;
      const { code, status, message, details } = toolErrorOf(error);
      const text = refusalText({ code, status, message, details }, words, operation);
      if (text === null) throw error;
      throw new ToolError(text, { code, status, details });
    }
  };

type ToolRun = (reqContext: McpRequestContext, args: Args) => Promise<unknown>;

const tool = (
  name: string,
  title: string,
  description: string,
  inputSchema: Tool['inputSchema'],
  outputSchema: NonNullable<Tool['outputSchema']>,
  annotations: Tool['annotations'],
  metadata: Metadata,
  words: RefusalWords,
  fn: ToolRun,
): McpTool =>
  defineTool(
    name,
    title,
    description,
    inputSchema,
    outputSchema,
    annotations,
    metadata,
    wordRefusals(words, metadata.operation, fn),
  );

const meta = (operation: Metadata['operation'], httpMethod: 'get' | 'post', httpPath: string): Metadata => ({
  resource: 'simulation',
  operation,
  tags: [],
  httpMethod,
  httpPath,
});

// ── Shared descriptions ─────────────────────────────────────────────────────────────────────────

const generationIdProperty = {
  type: 'string' as const,
  description: 'Test generation id, from generate_agent_tests or get_test_generation.',
};
const autoOptimizationIdProperty = {
  type: 'string' as const,
  description: 'Auto-optimization id, from start_auto_optimization or get_auto_optimization.',
};
const planIdProperty = {
  type: 'string' as const,
  description: 'Simulation id: planId from list_simulation_plans, or from a finished get_test_generation.',
};
const requestKeyProperty = {
  type: 'string' as const,
  description:
    'A new random UUID for each start the customer agrees to. If a call fails, times out, or you are not sure it went through, send it again with the same key: for 24 hours the same key never starts a second one. After a refusal the same key can be used again. Use a new key when the customer agrees to something different.',
};
const costConfirmedProperty = (description: string) => ({
  type: 'boolean' as const,
  const: true,
  description,
});

const GENERATION_NOT_FOUND =
  'There is no test generation with this id in this project. get_test_generation with an agentId finds the newest one of an agent.';
const AUTO_OPTIMIZATION_NOT_FOUND =
  'There is no auto-optimization with this id in this project. get_auto_optimization with a planId finds the newest one of a simulation.';
const PLAN_NOT_FOUND =
  'There is no simulation with this planId in this project. list_simulation_plans returns the ids.';

/**
 * The tools, in the order a customer meets them: find or write the tests, price the
 * auto-optimization, run it, follow it, and answer what either one asks.
 */
export const simulationTools = (): McpTool[] => [
  tool(
    'list_simulation_plans',
    'List simulation plans',
    'Lists the saved simulations of a Roark project, newest first. A simulation is a set of customer flows and checks that can be run against an agent. Returns for each its planId, name, agent, how many flows, checks and different conversations it has, its last run, and whether it can be auto-optimized. Use it to find the planId that run_simulation, estimate_auto_optimization and start_auto_optimization take.',
    objectSchema({
      project: projectProperty,
      searchText: {
        type: 'string',
        description: 'Text to match against simulation names. When omitted, every simulation is listed.',
      },
      agentId: { type: 'string', description: 'Only simulations of this agent. An id from list_agents.' },
      after: {
        type: 'string',
        description:
          'Paging cursor: pass pagination.nextCursor from the previous response to get the next page. Omit for the first page.',
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: MAX_PLANS,
        description: `How many to return, 1 to ${MAX_PLANS}. When omitted, ${DEFAULT_PLANS}.`,
      },
    }),
    schemas.listSimulationPlans,
    readAnnotations('List simulation plans'),
    meta('read', 'get', PLANS),
    { needs: 'simulation:read', whenUnsure: 'Try again.', notFound: PLAN_NOT_FOUND },
    async (reqContext, args) => {
      const query = omitUndefined({
        searchText: optionalString(args, 'searchText'),
        agentId: optionalUuid(args, 'agentId'),
        after: optionalString(args, 'after'),
        limit: planLimit(args),
      });
      const client = scopedClient(reqContext, args);
      const page: ApiPage<ApiPlan> = await client.get(PLANS, { query });
      const plans = await read<ApiPlan[]>(Promise.resolve(page));
      const { found, notes } = await lookUpAround(client, plans);
      return { data: plans.map((plan) => planView(plan, found)), pagination: page.pagination, notes };
    },
  ),
  tool(
    'generate_agent_tests',
    'Generate agent tests',
    "Writes the tests for one agent in a Roark project: customer flows, checks, and a simulation that is ready to run. This costs money, and there is no price to show beforehand and no spending cap: Roark charges for the AI work it takes, however much that is. Tell the customer exactly that, and get their yes, before you call it. Look with get_test_generation first: a new agent gets tests by itself, and an agent can have only one generation running at a time. It reads the agent's prompt, website, recent calls and open issues, and any testingInstructions. It does not run the finished simulation and does not change how the agent behaves. It keeps what the agent already has and adds what is missing. It takes a few minutes, or up to about 40 with practiceCalls, which also places paid calls to the agent. Follow it with get_test_generation.",
    objectSchema(
      {
        project: projectProperty,
        agentId: { type: 'string', description: 'The agent to write tests for. An id from list_agents.' },
        costConfirmed: costConfirmedProperty(
          'true only once the customer, told that there is no price and no cap, has said yes. The call is refused otherwise.',
        ),
        requestKey: requestKeyProperty,
        testingInstructions: {
          type: 'string',
          maxLength: MAX_TESTING_INSTRUCTIONS,
          description:
            'What the customer wants tested, in their words, up to 50000 characters. Each scenario described becomes a flow of its own. Rows of a spreadsheet of test cases can be pasted here as text; Roark writes a flow from each scenario, which may not match the rows one to one.',
        },
        websiteUrl: {
          type: 'string',
          description:
            "A page about the business for Roark to read, starting with https://. Saved as the agent's website.",
        },
        industry: {
          type: 'string',
          enum: [...INDUSTRIES],
          description: "The industry the agent serves. Saved on the agent. When omitted, the agent's own.",
        },
        industryDescription: {
          type: 'string',
          maxLength: 120,
          description:
            'The industry in a few words, with industry OTHER. Up to 120 characters. Saved on the agent.',
        },
        agentEndpointId: {
          type: 'string',
          description:
            "The endpoint the simulation will reach the agent on, from list_agent_endpoints. When omitted, the agent's newest.",
        },
        practiceCalls: {
          type: 'object',
          description:
            'Lets Roark place paid calls to the agent first, to learn how it behaves. Leave it out unless the customer asks for it and agrees to the extra cost; without it, no call is placed.',
          properties: {
            maxCalls: {
              type: 'integer',
              minimum: 1,
              maximum: MAX_PRACTICE_CALLS,
              description: `The most calls it places, 1 to ${MAX_PRACTICE_CALLS}.`,
            },
            maxMinutesPerCall: {
              type: 'integer',
              minimum: 1,
              maximum: MAX_PRACTICE_CALL_MINUTES,
              description: `The longest one call may last, 1 to ${MAX_PRACTICE_CALL_MINUTES} minutes.`,
            },
          },
          required: ['maxCalls', 'maxMinutesPerCall'],
        },
      },
      ['agentId', 'costConfirmed', 'requestKey'],
    ),
    schemas.generateAgentTests,
    writeAnnotations('Generate agent tests', { openWorld: true }),
    meta('write', 'post', GENERATIONS),
    {
      needs: 'agent:update, simulation:create and metric:create, and simulation:run for practiceCalls',
      whenUnsure:
        'It may have started: call it again with the same requestKey, which never starts a second one, or look with get_test_generation.',
      notFound:
        'There is no such agent in this project, or the endpoint is not one of its own. list_agents and list_agent_endpoints return the ids.',
    },
    async (reqContext, args) => {
      requireCostConfirmed(
        args,
        'Tell them that writing the tests is charged as AI usage, with no price beforehand and no spending cap.',
      );
      const body = omitUndefined({
        agentIds: [requireUuid(args, 'agentId')],
        testingInstructions: optionalText(args, 'testingInstructions', MAX_TESTING_INSTRUCTIONS),
        websiteUrl: optionalString(args, 'websiteUrl'),
        industry: optionalString(args, 'industry'),
        industryDescription: optionalText(args, 'industryDescription', 120),
        agentEndpointId: optionalUuid(args, 'agentEndpointId'),
        explore: practiceCallsOf(args),
      });
      const { body: generation, replayed } = await startOnce<ApiGeneration>(
        scopedClient(reqContext, args),
        GENERATIONS,
        body,
        requireUuid(args, 'requestKey'),
      );
      return {
        data: {
          alreadyStarted: replayed,
          note: startNote(
            replayed,
            'Started. It usually takes a few minutes, longer with practice calls.',
            'get_test_generation',
          ),
          ...generationView(generation, new Date()),
        },
      };
    },
  ),
  tool(
    'get_test_generation',
    'Get test generation',
    'Reads a test generation: where it stands, what it has made, and any question it is waiting on. Pass generationId, or agentId for the newest one of an agent. When question is set, put it to the customer with its options: after 15 minutes without an answer it goes ahead with its default. When it has COMPLETED, planId is the simulation to pass to estimate_auto_optimization or run_simulation. Check at most once a minute, and offer to look again later rather than waiting.',
    objectSchema({
      project: projectProperty,
      generationId: generationIdProperty,
      agentId: {
        type: 'string',
        description: 'An agent id from list_agents, to read its newest generation.',
      },
    }),
    schemas.getTestGeneration,
    readAnnotations('Get test generation'),
    meta('read', 'get', `${GENERATIONS}/{generationId}`),
    { needs: 'agent:read', whenUnsure: 'Try again.', notFound: GENERATION_NOT_FOUND },
    async (reqContext, args) => {
      const { key, id } = requireOneId(args, 'generationId', 'agentId');
      const client = scopedClient(reqContext, args);
      const generation =
        key === 'generationId' ?
          await read(client.get<ApiBody<ApiGeneration>>(`${GENERATIONS}/${id}`))
        : (
            await read(
              client.get<ApiBody<ApiGeneration[]>>(GENERATIONS, { query: { agentIds: id, limit: 1 } }),
            )
          )[0];
      return { data: generation ? generationView(generation, new Date()) : null };
    },
  ),
  tool(
    'cancel_test_generation',
    'Cancel test generation',
    'Stops a test generation that is running. The flows and checks it has already made stay in the project, but no simulation is made from them. What it has used so far is still charged. One that has not started yet cannot be stopped yet and will still start: try again in a moment. One that has already ended cannot be stopped.',
    objectSchema({ project: projectProperty, generationId: generationIdProperty }, ['generationId']),
    schemas.cancelTestGeneration,
    writeAnnotations('Cancel test generation'),
    meta('write', 'post', `${GENERATIONS}/{generationId}/cancel`),
    {
      needs: 'agent:update',
      whenUnsure: 'It may have been stopped: check with get_test_generation.',
      notFound: GENERATION_NOT_FOUND,
    },
    async (reqContext, args) => {
      const id = requireUuid(args, 'generationId');
      const client = scopedClient(reqContext, args);
      const generation = await sendToGeneration(client, id, 'stop', () =>
        client.post<ApiBody<ApiGeneration>>(`${GENERATIONS}/${id}/cancel`),
      );
      return { data: stoppingGenerationView(generation, new Date()) };
    },
  ),
  tool(
    'estimate_auto_optimization',
    'Estimate auto-optimization',
    'Says what auto-optimizing a simulation would cost before anything starts: the price of its first round, how many conversations that is, and a cap and number of rounds to suggest. It only reads: nothing is run or charged. Show the customer the price, the cap and the number of rounds, and ask them to agree, before start_auto_optimization. The price assumes 5-minute calls, so longer calls cost more. Chat conversations are not in the price, and a cap does not limit them.',
    objectSchema({ project: projectProperty, planId: planIdProperty }, ['planId']),
    schemas.estimateAutoOptimization,
    readAnnotations('Estimate auto-optimization'),
    meta('read', 'get', `${PLANS}/{planId}/auto-optimization-estimate`),
    { needs: 'simulation:read', whenUnsure: 'Try again.', notFound: PLAN_NOT_FOUND },
    async (reqContext, args) => {
      const planId = requireUuid(args, 'planId');
      const estimate = await read(
        scopedClient(reqContext, args).get<ApiBody<ApiEstimate>>(
          `${PLANS}/${planId}/auto-optimization-estimate`,
        ),
      );
      return {
        data: {
          planId,
          summary: estimateSummary(estimate),
          canStart: estimate.problems.length === 0,
          problems: estimate.problems,
          conversationCount: estimate.conversationCount,
          chatConversationCount: estimate.chatConversationCount,
          firstRoundCostUsdMicros: estimate.firstRoundCostUsdMicros,
          suggestedSpendCapUsdMicros: estimate.suggestedSpendCapUsdMicros,
          suggestedMaxRounds: estimate.suggestedMaxRounds,
        },
      };
    },
  ),
  tool(
    'start_auto_optimization',
    'Start auto-optimization',
    'Starts a paid auto-optimization of a saved simulation: Roark runs it against the agent, looks at what the agent got wrong, sharpens the tests, and runs again, until nothing new turns up or a limit is reached. It improves the tests, not the agent: the agent is not changed. It places real conversations with the agent. Before it: call estimate_auto_optimization, show the customer the price, the cap and the number of rounds, and set costConfirmed true only after they agree. No round starts that would pass the cap at its estimated price; calls that run longer than 5 minutes can take the total slightly over. Chat conversations are not counted against the cap. It may add up to five checks of its own to the tests. With mayRewriteChecks it may also change existing checks, everywhere they are used, including on live calls. Amounts are in millionths of a dollar: 1000000 is $1, 20000000 is $20. Follow it with get_auto_optimization.',
    objectSchema(
      {
        project: projectProperty,
        planId: planIdProperty,
        maxRounds: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_ROUNDS,
          description: `The most rounds it runs, the first included: 1 to ${MAX_ROUNDS}. The estimate suggests a number.`,
        },
        spendCapUsdMicros: {
          type: 'integer',
          minimum: MIN_SPEND_CAP_USD_MICROS,
          maximum: MAX_SPEND_CAP_USD_MICROS,
          description:
            'The spending cap the customer agreed to, in millionths of a dollar: 20000000 is $20. From 10000 ($0.01) to 2000000000 ($2,000). Refused when the first round alone costs more.',
        },
        costConfirmed: costConfirmedProperty(
          'true only once the customer has seen the price, the cap and the number of rounds, and has said yes. The call is refused otherwise.',
        ),
        requestKey: requestKeyProperty,
        mayRewriteChecks: {
          type: 'boolean',
          description:
            'Whether it may reword existing checks. A reworded check changes everywhere it is used, including how live calls are scored, and is not changed back afterwards. When omitted, false. Set it to true only when the customer asks for it.',
        },
      },
      ['planId', 'maxRounds', 'spendCapUsdMicros', 'costConfirmed', 'requestKey'],
    ),
    schemas.startAutoOptimization,
    writeAnnotations('Start auto-optimization', { openWorld: true }),
    meta('write', 'post', AUTO_OPTIMIZATIONS),
    {
      needs: 'simulation:run and metric:create, and metric:update for mayRewriteChecks',
      whenUnsure:
        'It may have started: call it again with the same requestKey, which never starts a second one, or look with get_auto_optimization.',
      notFound: PLAN_NOT_FOUND,
    },
    async (reqContext, args) => {
      requireCostConfirmed(
        args,
        'Show them the price from estimate_auto_optimization, the spending cap and the number of rounds.',
      );
      const mayRewriteChecks = optionalBoolean(args, 'mayRewriteChecks') ?? false;
      const body = {
        planId: requireUuid(args, 'planId'),
        maxRounds: requireWholeNumber(args, 'maxRounds', { min: 1, max: MAX_ROUNDS }),
        spendCapUsdMicros: requireWholeNumber(args, 'spendCapUsdMicros', {
          min: MIN_SPEND_CAP_USD_MICROS,
          max: MAX_SPEND_CAP_USD_MICROS,
        }),
        // Always said: left out of the request, the API allows everything the credential may do.
        capabilities: mayRewriteChecks ? ['ADD_METRICS', 'EDIT_METRICS'] : ['ADD_METRICS'],
      };
      const { body: run, replayed } = await startOnce<ApiAutoOptimization>(
        scopedClient(reqContext, args),
        AUTO_OPTIMIZATIONS,
        body,
        requireUuid(args, 'requestKey'),
      );
      return {
        data: {
          alreadyStarted: replayed,
          note: startNote(replayed, 'Started. A round can take many minutes.', 'get_auto_optimization'),
          ...autoOptimizationView(run, new Date()),
        },
      };
    },
  ),
  tool(
    'get_auto_optimization',
    'Get auto-optimization',
    "Reads an auto-optimization: where it stands, its rounds with how many conversations passed, the questions it has asked, and, once it has ended, why. Pass autoOptimizationId, or planId for the newest one of a simulation. Show the customer any openQuestions with their options. One with holdsItUp true pauses everything until answerBy, a few minutes at most, and says how many seconds are left; the others do not hold it up. Read a round's conversations by passing each of its runIds to get_simulation_results as jobId. Check at most once a minute, and offer to look again later rather than waiting: a round can take many minutes.",
    objectSchema({
      project: projectProperty,
      autoOptimizationId: autoOptimizationIdProperty,
      planId: {
        type: 'string',
        description:
          "A simulation id from list_simulation_plans, to read its newest auto-optimization among the project's last 100.",
      },
    }),
    schemas.getAutoOptimization,
    readAnnotations('Get auto-optimization'),
    meta('read', 'get', `${AUTO_OPTIMIZATIONS}/{autoOptimizationId}`),
    { needs: 'simulation:read', whenUnsure: 'Try again.', notFound: AUTO_OPTIMIZATION_NOT_FOUND },
    async (reqContext, args) => {
      const { key, id } = requireOneId(args, 'autoOptimizationId', 'planId');
      const client = scopedClient(reqContext, args);
      const run =
        key === 'planId' ?
          await newestAutoOptimizationOf(client, id)
        : await read(client.get<ApiBody<ApiAutoOptimization>>(`${AUTO_OPTIMIZATIONS}/${id}`));
      return { data: run ? autoOptimizationView(run, new Date()) : null };
    },
  ),
  tool(
    'cancel_auto_optimization',
    'Cancel auto-optimization',
    'Stops an auto-optimization, and the round it is running. No further round is started. Conversations already placed are still charged. One that has already ended is returned as it ended.',
    objectSchema({ project: projectProperty, autoOptimizationId: autoOptimizationIdProperty }, [
      'autoOptimizationId',
    ]),
    schemas.cancelAutoOptimization,
    writeAnnotations('Cancel auto-optimization'),
    meta('write', 'post', `${AUTO_OPTIMIZATIONS}/{autoOptimizationId}/cancel`),
    {
      needs: 'simulation:run',
      whenUnsure:
        'It may have been stopped: check with get_auto_optimization, or call this again, which is safe.',
      notFound: AUTO_OPTIMIZATION_NOT_FOUND,
    },
    async (reqContext, args) => {
      const id = requireUuid(args, 'autoOptimizationId');
      const run = await read(
        scopedClient(reqContext, args).post<ApiBody<ApiAutoOptimization>>(
          `${AUTO_OPTIMIZATIONS}/${id}/cancel`,
        ),
      );
      return { data: autoOptimizationView(run, new Date()) };
    },
  ),
  tool(
    'answer_test_question',
    'Answer test question',
    "Answers a question that a test generation or an auto-optimization has asked. Ask the customer, and pass on only what they say: never answer for them. A question with holdsItUp true takes only one of its options, word for word: 'Stop here' ends the auto-optimization, and the other one carries on, which places more paid conversations within its cap.",
    objectSchema(
      {
        project: projectProperty,
        generationId: {
          type: 'string',
          description: 'The test generation that asked. Pass this or autoOptimizationId, not both.',
        },
        autoOptimizationId: {
          type: 'string',
          description: 'The auto-optimization that asked. Pass this or generationId, not both.',
        },
        questionId: {
          type: 'string',
          description:
            "For an auto-optimization, and required there: the question's questionId in openQuestions of get_auto_optimization. Leave it out for a test generation, which asks one question at a time.",
        },
        answer: {
          type: 'string',
          maxLength: MAX_ANSWER,
          description:
            "The customer's answer: one of the question's options, word for word, or what they say instead.",
        },
      },
      ['answer'],
    ),
    schemas.answerTestQuestion,
    writeAnnotations('Answer test question', { openWorld: true }),
    meta('write', 'post', `${AUTO_OPTIMIZATIONS}/{autoOptimizationId}/questions/{questionId}/answer`),
    {
      needs:
        'simulation:run for an auto-optimization, and agent:update, simulation:create and metric:create for a test generation',
      whenUnsure:
        'The answer may have been taken: check with get_auto_optimization or get_test_generation before sending it again.',
      notFound:
        'There is no such test generation, auto-optimization or question in this project. get_test_generation and get_auto_optimization show the questions that are open.',
    },
    async (reqContext, args) => {
      const { key, id } = requireOneId(args, 'generationId', 'autoOptimizationId');
      const text = requireText(args, 'answer', MAX_ANSWER);
      const client = scopedClient(reqContext, args);
      if (key === 'generationId') {
        if (args['questionId'] !== undefined) {
          throw new ToolInputError(
            'Leave questionId out for a test generation: it asks one question at a time.',
          );
        }
        const generation = await sendToGeneration(client, id, 'answer', () =>
          client.post<ApiBody<ApiGeneration>>(`${GENERATIONS}/${id}/answer`, { body: { text } }),
        );
        return {
          data: {
            generationId: id,
            autoOptimizationId: null,
            status: generation.status,
            summary: answeredGenerationSummary(generation),
          },
        };
      }
      const questionId = requireUuid(args, 'questionId');
      const problem = pausingAnswerProblem(
        await read(client.get<ApiBody<ApiAutoOptimization>>(`${AUTO_OPTIMIZATIONS}/${id}`)),
        questionId,
        text,
      );
      if (problem !== null) throw new ToolInputError(problem);
      const run = await read(
        client.post<ApiBody<ApiAutoOptimization>>(
          `${AUTO_OPTIMIZATIONS}/${id}/questions/${questionId}/answer`,
          { body: { text } },
        ),
      );
      const { status, summary } = autoOptimizationView(run, new Date());
      return { data: { generationId: null, autoOptimizationId: id, status, summary } };
    },
  ),
];
