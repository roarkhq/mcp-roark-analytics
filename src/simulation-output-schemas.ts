// Output schemas for the test generation and auto-optimization tools. Not generated.
//
// The same rules as directory-output-schemas.ts: no enums, no closed objects, every nullable field
// says so. These describe what the tools build (simulation-tools-helpers.ts), not the API's body,
// which is far larger than a client needs.

import {
  array,
  boolean,
  list,
  nullableNumber,
  nullableObject,
  nullableString,
  number,
  object,
  paginationWithTotal,
  single,
  string,
} from './directory-output-schemas';

const planId = string(
  'Simulation id. estimate_auto_optimization, start_auto_optimization and run_simulation take it as planId.',
);

const why = string('Why it was made.');

const generationFields = {
  generationId: string('Test generation id. get_test_generation takes it as generationId.'),
  agentId: nullableString('The agent the tests are for.'),
  status: string(
    'PENDING or RUNNING: under way. NEEDS_INPUT: it asked a question, see question. COMPLETED: the tests are ready. FAILED or CANCELLED: it ended without a simulation.',
  ),
  summary: string('Where it stands, in words to pass on.'),
  question: nullableObject('The question it is waiting on. null when there is none.', {
    text: string('The question. Put it to the customer.'),
    options: array('The answers it offers.', string('An answer.')),
    defaultAnswer: string('What it goes ahead with when nobody answers.'),
    answerBy: nullableString('When it stops waiting, ISO 8601.'),
    secondsLeft: nullableNumber('Seconds left to answer, as of this response.'),
    ifNobodyAnswers: string('What happens without an answer, and when.'),
  }),
  planId: nullableString(
    'The finished simulation: pass it to estimate_auto_optimization or run_simulation as planId. null until it has COMPLETED, and when no simulation could be made, such as for an agent with no endpoint.',
  ),
  quickTestPlanId: nullableString(
    'With practice calls: a smaller simulation that can be run while the rest is still being written. null when there is none.',
  ),
  flowCount: number('Customer flows it made or added to.'),
  checkCount: number('Pass or fail checks it made.'),
  metricCount: number('Metrics it attached.'),
  flows: array('The first 40 flows.', object('A flow.', { name: string('Flow title.'), why })),
  checks: array('The first 40 checks.', object('A check.', { name: string('What it checks.'), why })),
  notListedCount: number('Flows and checks beyond the 40 of each listed here.'),
  practiceCalls: object('The paid calls it may place to learn how the agent behaves.', {
    on: boolean('Whether it places them.'),
    placed: number('How many it has placed.'),
    most: number('The most it may place.'),
  }),
  testDataNeeded: array(
    'Details the agent asked for that Roark did not have, such as an account number.',
    object('A detail.', { label: string('What is needed.'), why: string('Where it came up.') }),
  ),
  latestActivity: array('The last few things it did, oldest first.', string('One step.')),
  createdAt: string('When it was started, ISO 8601.'),
  completedAt: nullableString('When it ended, ISO 8601. null while it has not.'),
};

const autoOptimizationFields = {
  autoOptimizationId: string('Auto-optimization id. get_auto_optimization takes it.'),
  planId: nullableString('The simulation it was started on. It is left as it is: the rounds run on a copy.'),
  status: string(
    'RUNNING: under way. NEEDS_INPUT: paused on a question, see openQuestions. COMPLETED, CANCELLED or FAILED: ended, and summary says why.',
  ),
  endReason: nullableString(
    'RESULTS_HELD: nothing new turned up. ROUND_LIMIT, SPEND_LIMIT: it reached a limit. BLOCKED: it could not go on. null unless COMPLETED.',
  ),
  summary: string('Where it stands, or why it ended, in words to pass on.'),
  openQuestions: array(
    'Questions nobody has answered yet. Put them to the customer.',
    object('A question.', {
      questionId: string('answer_test_question takes it as questionId.'),
      text: string('The question.'),
      options: array('The answers it offers.', string('An answer.')),
      defaultAnswer: string('What it uses when nobody answers.'),
      holdsItUp: boolean('Whether everything waits for this answer.'),
      answerBy: nullableString('When it stops waiting, ISO 8601. null for a question it does not wait for.'),
      secondsLeft: nullableNumber('Seconds left to answer, as of this response. null when it does not wait.'),
      ifNobodyAnswers: string('What happens without an answer, and when.'),
    }),
  ),
  answeredQuestions: array(
    'Questions already settled.',
    object('A question.', {
      text: string('The question.'),
      answer: nullableString('The answer it used.'),
      nobodyAnswered: boolean('Whether nobody answered, so it used its own default.'),
    }),
  ),
  rounds: array(
    'Its rounds, in order.',
    object('A round.', {
      number: number('1 for the first round.'),
      status: string(
        'PLANNED, RUNNING, COMPLETED, FAILED, or STOPPED when it was cancelled during the round.',
      ),
      aim: string('What the round is for.'),
      summary: nullableString('What the round showed. null until it has ended.'),
      conversationCount: nullableNumber('Conversations it placed.'),
      passedConversationCount: nullableNumber('How many passed every check. null until graded.'),
      runIds: array('Its runs. get_simulation_results takes each as jobId.', string('A run id.')),
    }),
  ),
  maxRounds: number('The most rounds it runs.'),
  spendCapUsdMicros: number('The spending cap, in millionths of a dollar: 1000000 is $1.'),
  spentUsdMicros: nullableNumber(
    'Charged so far, in millionths of a dollar. null when this connection may not see spending.',
  ),
  spentNote: string('The spending in words.'),
  mayRewriteChecks: boolean('Whether it may change existing checks.'),
  createdAt: string('When it was started, ISO 8601.'),
  endedAt: nullableString('When it ended, ISO 8601. null while it has not.'),
};

const startFields = {
  alreadyStarted: boolean(
    'true when this requestKey had been used before: this is what it started then, and nothing new was started.',
  ),
  note: string('What this call did, in words to pass on.'),
};

const plansPage = list(
  'Simulations on this page, newest first.',
  object('A saved simulation.', {
    planId,
    name: string('Its name.'),
    description: nullableString('What it tests.'),
    agents: array(
      'The agents it tests.',
      object('An agent.', {
        agentId: string('Agent id.'),
        name: nullableString('Agent name. null when it could not be read.'),
      }),
    ),
    channel: nullableString('voice, chat, or voice and chat. null when it could not be read.'),
    direction: string('INBOUND: the simulated customer calls the agent. OUTBOUND: the agent calls them.'),
    flowCount: number('Customer flows in it.'),
    flowSequenceCount: number('Sequences of flows in it, each run in order for one customer.'),
    metricCount: number('Metrics and checks set on it. Its flows can bring more of their own.'),
    testCaseCount: number('Different conversations it is made of.'),
    lastRun: nullableObject('Its newest run. null when it has never run, or that could not be read.', {
      runId: string('get_simulation_results takes it as jobId.'),
      status: string('Run status, such as RUNNING_SIMULATIONS, COMPLETED, or FAILED.'),
      startedAt: string('When it was started, ISO 8601.'),
      endedAt: nullableString('When it ended, ISO 8601. null while it has not.'),
    }),
    canAutoOptimize: boolean(
      'false when it is already known that it cannot be. true otherwise: estimate_auto_optimization makes the full check.',
    ),
    cannotAutoOptimizeReason: nullableString('Why not. null when it can.'),
    runningAutoOptimizationId: nullableString(
      'The auto-optimization under way on it. null when there is none.',
    ),
    createdAt: string('When it was made, ISO 8601.'),
  }),
  paginationWithTotal,
);

export const simulationOutputSchemas = {
  listSimulationPlans: {
    ...plansPage,
    properties: {
      ...plansPage.properties,
      notes: array('What could not be read for this page. Empty when everything was.', string('A note.')),
    },
  },
  generateAgentTests: single(object('The test generation.', { ...startFields, ...generationFields })),
  getTestGeneration: single(
    nullableObject(
      'The test generation. null when the agent has none, or there is no such agent.',
      generationFields,
    ),
  ),
  cancelTestGeneration: single(
    object(
      'The test generation, stopping. status can still read RUNNING or NEEDS_INPUT for a moment.',
      generationFields,
    ),
  ),
  estimateAutoOptimization: single(
    object('The estimate.', {
      planId,
      summary: string('The price and the suggested cap in words. Show it to the customer.'),
      canStart: boolean('Whether it can be started. When false, problems says what to change.'),
      problems: array(
        'What stops a start.',
        object('A problem.', { code: string('Its code.'), message: string('What to change.') }),
      ),
      conversationCount: number('Conversations in the first round.'),
      chatConversationCount: number('How many of them are by chat, which the price does not include.'),
      firstRoundCostUsdMicros: nullableNumber(
        'Price of the first round, in millionths of a dollar: 1000000 is $1. null when there is no price to give.',
      ),
      suggestedSpendCapUsdMicros: nullableNumber(
        'A cap to propose, in millionths of a dollar. start_auto_optimization takes it as spendCapUsdMicros.',
      ),
      suggestedMaxRounds: nullableNumber('Rounds to propose. start_auto_optimization takes it as maxRounds.'),
    }),
  ),
  startAutoOptimization: single(
    object('The auto-optimization.', { ...startFields, ...autoOptimizationFields }),
  ),
  getAutoOptimization: single(
    nullableObject(
      "The auto-optimization. null when the simulation has none among the project's last 100, or there is no such simulation.",
      autoOptimizationFields,
    ),
  ),
  cancelAutoOptimization: single(object('The auto-optimization, as it ended.', autoOptimizationFields)),
  answerTestQuestion: single(
    object('What the answer did.', {
      generationId: nullableString('The test generation answered. null for an auto-optimization.'),
      autoOptimizationId: nullableString('The auto-optimization answered. null for a test generation.'),
      status: string(
        'Its status as of this response. A test generation can take a moment to read the answer.',
      ),
      summary: string('Where it stands now, in words to pass on.'),
    }),
  ),
};
