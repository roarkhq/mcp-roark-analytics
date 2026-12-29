// Bodies shaped like customer-api's for the simulation tools, with invented names and ids.

export const PROJECT_ID = '3f2a1b0c-9d8e-4f7a-8b6c-5d4e3f2a1b0c';
export const AGENT_ID = '11111111-1111-4111-8111-111111111111';
export const PLAN_ID = '22222222-2222-4222-8222-222222222222';
export const OTHER_PLAN_ID = '2b2b2b2b-2222-4222-8222-222222222222';
export const GENERATION_ID = '33333333-3333-4333-8333-333333333333';
export const AUTO_OPTIMIZATION_ID = '44444444-4444-4444-8444-444444444444';
export const QUESTION_ID = '55555555-5555-4555-8555-555555555555';
export const ENDPOINT_ID = '66666666-6666-4666-8666-666666666666';
export const RUN_ID = '77777777-7777-4777-8777-777777777777';
export const REQUEST_KEY = '88888888-8888-4888-8888-888888888888';

/** The time the tests run at. */
export const NOW = new Date('2026-12-20T10:00:00.000Z');

export const generation = {
  id: GENERATION_ID,
  agentIds: [AGENT_ID],
  status: 'COMPLETED',
  question: null,
  activity: [
    { kind: 'STATUS', text: 'Read the prompt', createdAt: '2026-12-20T09:40:00.000Z' },
    { kind: 'STATUS', text: 'The tests are ready', createdAt: '2026-12-20T09:50:00.000Z' },
  ],
  runPlanId: PLAN_ID,
  draftRunPlanId: null,
  explore: { enabled: false, maxConversations: 10, conversationsUsed: 0 },
  testDataNeeded: [{ label: 'An order number', reason: 'The agent asks for one' }],
  errorMessage: null,
  items: [
    { kind: 'FLOW', action: 'CREATED', resourceId: null, label: 'Change a booking', reason: 'In the prompt' },
    { kind: 'FLOW', action: 'SKIPPED', resourceId: null, label: 'Cancel', reason: 'It has one already' },
    { kind: 'CHECK', action: 'CREATED', resourceId: null, label: 'Reads the date back', reason: 'A rule' },
    { kind: 'METRIC', action: 'ATTACHED', resourceId: null, label: 'Call outcome', reason: 'Always' },
  ],
  createdAt: '2026-12-20T09:39:00.000Z',
  completedAt: '2026-12-20T09:50:00.000Z',
};

export const askingGeneration = {
  ...generation,
  status: 'NEEDS_INPUT',
  runPlanId: null,
  completedAt: null,
  question: {
    question: 'Which language do most callers speak?',
    options: ['English', 'Spanish'],
    defaultOption: 'English',
  },
  activity: [{ kind: 'QUESTION', text: 'Asked a question', createdAt: '2026-12-20T09:50:00.000Z' }],
};

const round = {
  number: 1,
  status: 'COMPLETED',
  aim: 'See how the agent does today',
  summary: '9 of 12 passed',
  conversationCount: 12,
  passedConversationCount: 9,
  simulationRunPlanJobIds: [RUN_ID],
};

export const autoOptimization = {
  id: AUTO_OPTIMIZATION_ID,
  status: 'RUNNING',
  endReason: null,
  statusLine: 'Running round 1',
  errorMessage: null,
  simulationRunPlanId: PLAN_ID,
  maxRounds: 4,
  spendCapUsdMicros: 20_000_000,
  spentUsdMicros: 6_400_000,
  capabilities: ['ADD_METRICS'],
  rounds: [round],
  questions: [],
  createdAt: '2026-12-20T09:00:00.000Z',
  concludedAt: null,
};

export const agentUpQuestion = {
  id: QUESTION_ID,
  text: 'Is the agent up?',
  options: ['It is back up, carry on', 'Stop here'],
  defaultOption: 'Stop here',
  pausedUntil: '2026-12-20T10:03:20.000Z',
  answer: null as string | null,
  wasDefault: null as boolean | null,
  answeredAt: null as string | null,
};

export const pausedAutoOptimization = {
  ...autoOptimization,
  status: 'NEEDS_INPUT',
  questions: [agentUpQuestion],
};

export const unansweredAutoOptimization = {
  ...autoOptimization,
  status: 'COMPLETED',
  endReason: 'BLOCKED',
  statusLine: 'Stopped: conversations were not reaching the agent',
  questions: [
    { ...agentUpQuestion, answer: 'Stop here', wasDefault: true, answeredAt: '2026-12-20T10:03:20.000Z' },
  ],
  concludedAt: '2026-12-20T10:03:21.000Z',
};

export const plan = {
  id: PLAN_ID,
  name: 'Bookings',
  description: null,
  direction: 'INBOUND',
  flows: [{}, {}],
  flowSequences: [],
  metrics: [{}, {}, {}],
  agentEndpoints: [{ id: ENDPOINT_ID }],
  testCaseCount: 12,
  createdAt: '2026-12-19T09:00:00.000Z',
};

export const planRun = {
  simulationRunPlanJobId: RUN_ID,
  status: 'COMPLETED',
  createdAt: '2026-12-19T10:00:00.000Z',
  endedAt: '2026-12-19T10:20:00.000Z',
};

export const estimate = {
  conversationCount: 14,
  chatConversationCount: 2,
  firstRoundCostUsdMicros: 22_440_000,
  suggestedSpendCapUsdMicros: 50_000_000,
  suggestedMaxRounds: 4,
  problems: [] as { code: string; message: string }[],
};

const page = (data: unknown[]) => ({
  data,
  pagination: { hasMore: false, nextCursor: null, total: data.length },
});

/** What the API answers for each request, by method and path. The query is not looked at. */
export const simulationRoutes: Record<string, unknown> = {
  'GET /v1/simulation/plan': page([plan]),
  'GET /v1/simulation/plan/jobs': page([planRun]),
  [`GET /v1/agent/endpoint/${ENDPOINT_ID}`]: { data: { id: ENDPOINT_ID, agentId: AGENT_ID, type: 'PHONE' } },
  [`GET /v1/agent/${AGENT_ID}`]: { data: { id: AGENT_ID, name: 'Front desk' } },
  'GET /v1/simulation/auto-optimization': page([]),
  'POST /v1/simulation/generations/resources': {
    data: { ...generation, status: 'PENDING', runPlanId: null },
  },
  'GET /v1/simulation/generations/resources': page([generation]),
  [`GET /v1/simulation/generations/resources/${GENERATION_ID}`]: { data: generation },
  [`POST /v1/simulation/generations/resources/${GENERATION_ID}/cancel`]: {
    data: { ...generation, status: 'CANCELLED', runPlanId: null },
  },
  [`POST /v1/simulation/generations/resources/${GENERATION_ID}/answer`]: {
    data: { ...generation, status: 'RUNNING', runPlanId: null },
  },
  [`GET /v1/simulation/plan/${PLAN_ID}/auto-optimization-estimate`]: { data: estimate },
  'POST /v1/simulation/auto-optimization': { data: { ...autoOptimization, rounds: [] } },
  [`GET /v1/simulation/auto-optimization/${AUTO_OPTIMIZATION_ID}`]: { data: pausedAutoOptimization },
  [`POST /v1/simulation/auto-optimization/${AUTO_OPTIMIZATION_ID}/cancel`]: {
    data: { ...autoOptimization, status: 'CANCELLED', concludedAt: '2026-12-20T10:00:00.000Z' },
  },
  [`POST /v1/simulation/auto-optimization/${AUTO_OPTIMIZATION_ID}/questions/${QUESTION_ID}/answer`]: {
    data: autoOptimization,
  },
};

/** Inputs that each tool accepts. */
export const simulationInputs: Record<string, Record<string, unknown>> = {
  list_simulation_plans: {},
  generate_agent_tests: { agentId: AGENT_ID, costConfirmed: true, requestKey: REQUEST_KEY },
  get_test_generation: { generationId: GENERATION_ID },
  cancel_test_generation: { generationId: GENERATION_ID },
  estimate_auto_optimization: { planId: PLAN_ID },
  start_auto_optimization: {
    planId: PLAN_ID,
    maxRounds: 4,
    spendCapUsdMicros: 20_000_000,
    costConfirmed: true,
    requestKey: REQUEST_KEY,
  },
  get_auto_optimization: { autoOptimizationId: AUTO_OPTIMIZATION_ID },
  cancel_auto_optimization: { autoOptimizationId: AUTO_OPTIMIZATION_ID },
  answer_test_question: {
    autoOptimizationId: AUTO_OPTIMIZATION_ID,
    questionId: QUESTION_ID,
    answer: 'It is back up, carry on',
  },
};
