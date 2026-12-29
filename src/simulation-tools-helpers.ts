// What the test generation and auto-optimization tools say, worked out from the API's answers.
// Not generated. Pure: every function takes plain data, and the time where it needs one.

import {
  ApiAutoOptimization,
  ApiAutoOptimizationQuestion,
  ApiEstimate,
  ApiGeneration,
  ApiGenerationItem,
  ApiPlan,
  PlanLookups,
  RefusalWords,
} from './simulation-tools-types';

/** The API's own waits: a test generation's question, and the one question that pauses an auto-optimization. */
const GENERATION_ANSWER_MINUTES = 15;
const PAUSE_ANSWER_MINUTES = 5;

const MAX_LISTED = 40;
const MAX_TEXT = 240;
const MAX_LATEST = 5;

/** The endpoint types the API runs chat conversations on. Any other type is a voice call. */
const CHAT_ENDPOINT_TYPES = new Set(['WEBSOCKET', 'ELEVENLABS_WS', 'KORE', 'GOOGLE_CES']);

export const shorten = (text: string, max = MAX_TEXT): string =>
  text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`;

/** Millionths of a dollar as a person reads money. */
export const usd = (micros: number): string => `$${(micros / 1_000_000).toFixed(2)}`;

const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

/** Whole seconds until a time, never below 0. null for no time, or one that cannot be read. */
export const secondsUntil = (time: string | null, now: Date): number | null => {
  if (time === null) return null;
  const at = Date.parse(time);
  return Number.isNaN(at) ? null : Math.max(0, Math.ceil((at - now.getTime()) / 1000));
};

export const durationText = (seconds: number): string => {
  if (seconds < 60) return plural(seconds, 'second');
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? plural(minutes, 'minute') : `${plural(minutes, 'minute')} ${plural(rest, 'second')}`;
};

// ── Test generation ─────────────────────────────────────────────────────────────────────────────

const madeOf = (items: ApiGenerationItem[], kind: string) =>
  items.filter((item) => item.kind === kind && item.action !== 'SKIPPED');

const listed = (items: ApiGenerationItem[]) =>
  items.slice(0, MAX_LISTED).map((item) => ({ name: shorten(item.label), why: shorten(item.reason) }));

/** When a question stops waiting. The API gives the question's time, not its end. */
const generationAnswerBy = (generation: ApiGeneration): string | null => {
  const asked = [...(generation.activity ?? [])].reverse().find((entry) => entry.kind === 'QUESTION');
  const at = asked ? Date.parse(asked.createdAt) : Number.NaN;
  return Number.isNaN(at) ? null : new Date(at + GENERATION_ANSWER_MINUTES * 60_000).toISOString();
};

const generationSummary = (generation: ApiGeneration): string => {
  const said = [...(generation.activity ?? [])].reverse().find((entry) => entry.kind === 'STATUS')?.text;
  switch (generation.status) {
    case 'PENDING':
      return 'Accepted, and about to start.';
    case 'RUNNING':
      return 'Writing the tests.';
    case 'NEEDS_INPUT':
      return 'Waiting for an answer to its question.';
    case 'COMPLETED':
      return said ?? 'The tests are ready.';
    case 'CANCELLED':
      return 'Stopped on request. The flows and checks it had already made are kept; no simulation was made from them.';
    case 'FAILED':
      return `It failed${generation.errorMessage ? `: ${generation.errorMessage}` : '.'} The flows and checks it had already made are kept.`;
    default:
      return said ?? generation.status;
  }
};

export const generationView = (generation: ApiGeneration, now: Date) => {
  const items = generation.items ?? [];
  const flows = madeOf(items, 'FLOW');
  const checks = madeOf(items, 'CHECK');
  const answerBy = generation.question ? generationAnswerBy(generation) : null;
  const secondsLeft = secondsUntil(answerBy, now);
  return {
    generationId: generation.id,
    agentId: generation.agentIds?.[0] ?? null,
    status: generation.status,
    summary: generationSummary(generation),
    question: generation.question && {
      text: generation.question.question,
      options: generation.question.options,
      defaultAnswer: generation.question.defaultOption,
      answerBy,
      secondsLeft,
      ifNobodyAnswers: `${secondsLeft === null ? `After ${GENERATION_ANSWER_MINUTES} minutes` : `In ${durationText(secondsLeft)}`} it goes ahead with "${generation.question.defaultOption}".`,
    },
    planId: generation.status === 'COMPLETED' ? generation.runPlanId : null,
    quickTestPlanId: generation.draftRunPlanId ?? null,
    flowCount: flows.length,
    checkCount: checks.length,
    metricCount: madeOf(items, 'METRIC').length,
    flows: listed(flows),
    checks: listed(checks),
    notListedCount: Math.max(0, flows.length - MAX_LISTED) + Math.max(0, checks.length - MAX_LISTED),
    practiceCalls: {
      on: generation.explore?.enabled ?? false,
      placed: generation.explore?.conversationsUsed ?? 0,
      most: generation.explore?.enabled ? generation.explore.maxConversations : 0,
    },
    testDataNeeded: (generation.testDataNeeded ?? [])
      .slice(0, MAX_LISTED)
      .map(({ label, reason }) => ({ label: shorten(label), why: shorten(reason) })),
    latestActivity: (generation.activity ?? []).slice(-MAX_LATEST).map((entry) => shorten(entry.text)),
    createdAt: generation.createdAt,
    completedAt: generation.completedAt ?? null,
  };
};

const GENERATION_LIVE = ['RUNNING', 'NEEDS_INPUT'];

/** A generation that was just asked to stop. The API answers before it has, with the status it had. */
export const stoppingGenerationView = (generation: ApiGeneration, now: Date) => {
  const view = generationView(generation, now);
  if (!GENERATION_LIVE.includes(generation.status)) return view;
  return {
    ...view,
    question: null,
    summary:
      'It is stopping, which can take a moment: get_test_generation shows CANCELLED once it has. The flows and checks it had already made are kept; no simulation is made from them.',
  };
};

/** Where a generation stands once an answer was sent. The API answers before it has been read. */
export const answeredGenerationSummary = (generation: ApiGeneration): string =>
  generation.status === 'NEEDS_INPUT' ?
    'The answer was sent, and it goes on once it has read it. Do not send it again: get_test_generation shows where it stands.'
  : generationSummary(generation);

/**
 * Why a generation could not be stopped or answered. The API refuses one that has not started and
 * one that has ended with the same code, so this goes by the status read after the refusal, or null
 * when that could not be read.
 */
export const generationNotRunningText = (
  generation: ApiGeneration | null,
  action: 'stop' | 'answer',
): string => {
  const ended = action === 'stop' ? 'so there was nothing to stop' : 'so the answer was not used';
  if (generation === null) {
    return 'Nothing was changed: it has either not started yet or already ended. get_test_generation shows which.';
  }
  if (generation.status === 'PENDING') {
    return action === 'stop' ?
        'It has not started yet, so it cannot be stopped yet. It will still start. Try again in a moment.'
      : 'It has not started yet, so it has no question to answer yet. It will still start. get_test_generation shows a question once it asks one.';
  }
  if (GENERATION_LIVE.includes(generation.status)) {
    return `Nothing was changed: it had not started yet, and has started since. ${action === 'stop' ? 'Try again now to stop it.' : 'get_test_generation shows whether it has a question.'}`;
  }
  return `It has already ended, ${ended}. ${generationSummary(generation)}`;
};

// ── Auto-optimization ───────────────────────────────────────────────────────────────────────────

const NOTHING_FURTHER = 'No further rounds are started or charged.';

/** The question it stood still for, if it ever did: only one kind has a time it waits until. */
const pausingQuestionOf = (questions: ApiAutoOptimizationQuestion[]) =>
  [...questions].reverse().find((question) => question.pausedUntil !== null);

/** Why it ended, in words a customer can be told. */
const endedText = (run: ApiAutoOptimization): string => {
  const rounds = (run.rounds ?? []).length;
  const paused = pausingQuestionOf(run.questions ?? []);
  switch (run.endReason) {
    case 'RESULTS_HELD':
      return `Finished: round ${rounds} found nothing new, so it had no reason to run another.`;
    case 'ROUND_LIMIT':
      return `Finished: it ran all ${plural(run.maxRounds, 'round')} it was given.`;
    case 'SPEND_LIMIT':
      return `Finished: another round would have passed the spending cap of ${usd(run.spendCapUsdMicros)}.`;
    case 'BLOCKED':
      if (paused && paused.wasDefault === true) {
        return `Nobody answered "${paused.text}" within ${PAUSE_ANSWER_MINUTES} minutes, so it stopped. Its conversations were not reaching the agent. Nothing failed in the auto-optimization itself. ${NOTHING_FURTHER} Once the agent can be reached, it can be started again.`;
      }
      return `${run.statusLine ?? 'Stopped: it could not go on'}. ${NOTHING_FURTHER}`;
    default:
      return run.statusLine ?? 'Finished.';
  }
};

export const autoOptimizationSummary = (run: ApiAutoOptimization, now: Date): string => {
  const paused = pausingQuestionOf(run.questions ?? []);
  switch (run.status) {
    case 'RUNNING':
      return run.statusLine ?? 'Under way.';
    case 'NEEDS_INPUT': {
      const left = paused && paused.answeredAt === null ? secondsUntil(paused.pausedUntil, now) : null;
      return paused && left !== null ?
          `Paused: it needs an answer to "${paused.text}" within ${durationText(left)}. Without one it stops, and no further rounds are charged.`
        : 'Paused: it needs an answer to its question.';
    }
    case 'COMPLETED':
      return endedText(run);
    case 'CANCELLED':
      return paused && paused.wasDefault === false && /^\s*stop\b/i.test(paused.answer ?? '') ?
          `Stopped, because "${paused.text}" was answered with "${paused.answer}". ${NOTHING_FURTHER}`
        : `Stopped on request. ${NOTHING_FURTHER} Conversations already placed are still charged.`;
    case 'FAILED':
      return `It failed${run.errorMessage ? `: ${run.errorMessage}` : '.'} ${NOTHING_FURTHER}`;
    default:
      return run.statusLine ?? run.status;
  }
};

/**
 * Refuses free words for the question that pauses an auto-optimization: the API carries on, and
 * places more paid conversations, on any answer that does not start with "Stop", "No, it is down"
 * included. null when the answer can be sent.
 */
export const pausingAnswerProblem = (
  run: ApiAutoOptimization,
  questionId: string,
  answer: string,
): string | null => {
  const question = (run.questions ?? []).find(({ id }) => id === questionId);
  if (!question || question.pausedUntil === null || question.answer !== null) return null;
  const options = question.options ?? [];
  if (options.length === 0 || options.includes(answer)) return null;
  return `Nothing was sent. The answer to "${question.text}" decides whether more paid conversations are placed, so it has to be one of its options, word for word: ${options.map((option) => `"${option}"`).join(' or ')}. Ask the customer which.`;
};

const openQuestionView = (question: ApiAutoOptimizationQuestion, now: Date) => {
  const secondsLeft = secondsUntil(question.pausedUntil, now);
  return {
    questionId: question.id,
    text: question.text,
    options: question.options,
    defaultAnswer: question.defaultOption,
    holdsItUp: question.pausedUntil !== null,
    answerBy: question.pausedUntil,
    secondsLeft,
    ifNobodyAnswers:
      secondsLeft === null ?
        `It carries on meanwhile, and uses "${question.defaultOption}" when it next decides what to run, or when it ends.`
      : `In ${durationText(secondsLeft)} it takes "${question.defaultOption}".`,
  };
};

export const autoOptimizationView = (run: ApiAutoOptimization, now: Date) => {
  const live = run.status === 'RUNNING' || run.status === 'NEEDS_INPUT';
  const questions = run.questions ?? [];
  return {
    autoOptimizationId: run.id,
    planId: run.simulationRunPlanId,
    status: run.status,
    endReason: run.endReason,
    summary: autoOptimizationSummary(run, now),
    openQuestions:
      live ?
        questions
          .filter((question) => question.answeredAt === null)
          .map((question) => openQuestionView(question, now))
      : [],
    answeredQuestions: questions
      .filter((question) => question.answeredAt !== null)
      .map((question) => ({
        text: question.text,
        answer: question.answer,
        nobodyAnswered: question.wasDefault ?? false,
      })),
    rounds: [...(run.rounds ?? [])]
      .sort((a, b) => a.number - b.number)
      .map((round) => ({
        number: round.number,
        status: round.status,
        aim: round.aim,
        summary: round.summary,
        conversationCount: round.conversationCount,
        passedConversationCount: round.passedConversationCount,
        runIds: round.simulationRunPlanJobIds ?? [],
      })),
    maxRounds: run.maxRounds,
    spendCapUsdMicros: run.spendCapUsdMicros,
    spentUsdMicros: run.spentUsdMicros,
    spentNote:
      run.spentUsdMicros === null ?
        `This connection is not allowed to see spending. The cap is ${usd(run.spendCapUsdMicros)}; the Billing page in the Roark app shows what was charged.`
      : `Charged so far: ${usd(run.spentUsdMicros)} of the ${usd(run.spendCapUsdMicros)} cap.`,
    mayRewriteChecks: (run.capabilities ?? []).includes('EDIT_METRICS'),
    createdAt: run.createdAt,
    endedAt: run.concludedAt,
  };
};

// ── Estimate ────────────────────────────────────────────────────────────────────────────────────

/** The price and the cap in the words to put to the customer. */
export const estimateSummary = (estimate: ApiEstimate): string => {
  if (estimate.problems.length > 0) {
    return `This simulation cannot be auto-optimized as it is: ${estimate.problems.map(({ message }) => message).join(' ')}`;
  }
  const all = plural(estimate.conversationCount, 'conversation');
  const chats = estimate.chatConversationCount;
  if (chats > 0 && chats >= estimate.conversationCount) {
    return `The first round is ${all}, all by chat. Chat conversations are not priced here, so there is no price to give, and a cap does not limit how many run. Only the number of rounds does.`;
  }
  return (
    `The first round is ${all}, about ${usd(estimate.firstRoundCostUsdMicros)}. Suggested: at most ${plural(estimate.suggestedMaxRounds, 'round')} and a cap of ${usd(estimate.suggestedSpendCapUsdMicros)}. The price assumes 5-minute calls; longer calls cost more.` +
    (chats > 0 ? ` ${plural(chats, 'of them is', 'of them are')} by chat and not in the price.` : '')
  );
};

// ── Saved simulations ───────────────────────────────────────────────────────────────────────────

const channelOf = (types: string[]): string | null => {
  if (types.length === 0) return null;
  const chats = types.filter((type) => CHAT_ENDPOINT_TYPES.has(type)).length;
  if (chats === 0) return 'voice';
  return chats === types.length ? 'chat' : 'voice and chat';
};

export const planView = (plan: ApiPlan, found: PlanLookups) => {
  const endpoints = (plan.agentEndpoints ?? []).flatMap(({ id }) => found.endpoints.get(id) ?? []);
  const agentIds = [...new Set(endpoints.map((endpoint) => endpoint.agentId))];
  const flowCount = (plan.flows ?? []).length;
  const flowSequenceCount = (plan.flowSequences ?? []).length;
  const live = found.liveAutoOptimizations?.get(plan.id) ?? null;
  const reason =
    flowCount + flowSequenceCount === 0 ? 'It has no customer flows, and auto-optimizing runs those.'
    : live !== null ? 'It is being auto-optimized now. Follow it with get_auto_optimization.'
    : null;
  const lastRun = found.lastRuns.get(plan.id);
  return {
    planId: plan.id,
    name: plan.name,
    description: plan.description ? shorten(plan.description) : null,
    agents: agentIds.map((agentId) => ({ agentId, name: found.agentNames.get(agentId) ?? null })),
    channel: channelOf(endpoints.map((endpoint) => endpoint.type)),
    direction: plan.direction,
    flowCount,
    flowSequenceCount,
    metricCount: (plan.metrics ?? []).length,
    testCaseCount: plan.testCaseCount,
    lastRun:
      lastRun ?
        {
          runId: lastRun.simulationRunPlanJobId,
          status: lastRun.status,
          startedAt: lastRun.createdAt,
          endedAt: lastRun.endedAt ?? null,
        }
      : null,
    canAutoOptimize: reason === null,
    cannotAutoOptimizeReason: reason,
    runningAutoOptimizationId: live,
    createdAt: plan.createdAt,
  };
};

// ── Refusals ────────────────────────────────────────────────────────────────────────────────────

const detailOf = (details: Record<string, unknown> | undefined, key: string): unknown => details?.[key];

/** What a refusal these tools know means, or undefined for one that is passed on as the API words it. */
const knownRefusal = (code: string, details: Record<string, unknown> | undefined): string | undefined => {
  switch (code) {
    case 'simulation_resource_generation_in_progress':
      return 'Nothing was started: this agent already has a test generation running, and it can have only one at a time. A new agent gets one by itself. Follow it with get_test_generation and the agentId.';
    case 'simulation_resource_generation_not_waiting':
      return 'The answer was not used: it is not waiting for one. Either somebody has answered, or it went ahead with its default. get_test_generation shows where it stands.';
    case 'simulation_auto_optimization_in_progress': {
      const id = detailOf(details, 'simulationAutoOptimizationId');
      return `Nothing was started: this simulation is already being auto-optimized${typeof id === 'string' ? ` (autoOptimizationId ${id})` : ''}. Follow that one with get_auto_optimization, or stop it with cancel_auto_optimization.`;
    }
    case 'simulation_auto_optimization_needs_values': {
      const names = detailOf(details, 'variableNames');
      return `Nothing was started: this simulation asks for values each time it is run${Array.isArray(names) && names.length > 0 ? ` (${names.join(', ')})` : ''}, and an auto-optimization runs with nobody there to give them. The customer sets them on the simulation in the Roark app, then it can be started.`;
    }
    case 'simulation_auto_optimization_spend_cap_too_low': {
      const cost = detailOf(details, 'roundCostUsdMicros');
      return `Nothing was started or charged: the first round alone costs ${typeof cost === 'number' ? `about ${usd(cost)}` : 'more than the cap'}, which is over the cap. Ask the customer for a higher cap, or a smaller simulation.`;
    }
    case 'simulation_auto_optimization_not_running':
      return 'Nothing was changed: this auto-optimization has already ended. get_auto_optimization says why.';
    case 'simulation_auto_optimization_question_answered':
      return 'The answer was not used: this question already has one, from somebody else or from its own default. get_auto_optimization shows it.';
    case 'resource_in_use':
      return 'The first call with this requestKey is still being handled, and nothing was started twice. Wait a few seconds, then call it again with the same requestKey.';
    default:
      return undefined;
  }
};

/** The words for a refusal, or null to pass on what the API said. */
export const refusalText = (
  refusal: {
    code: string;
    status: number | null;
    message: string;
    details?: Record<string, unknown> | undefined;
  },
  words: RefusalWords,
  operation: 'read' | 'write',
): string | null => {
  const { code, status, message, details } = refusal;
  const known = knownRefusal(code, details);
  if (known !== undefined) return known;
  if (code === 'insufficient_permissions' || code === 'permission_denied') {
    return `This connection may not do this. It needs ${words.needs}. A project admin signs the connector in again and grants it on the consent page. Roark said: ${message}`;
  }
  // By its code: a 404 without one is a route the API does not have, not a wrong id.
  if (code === 'resource_not_found') return words.notFound;
  if (code === 'CONNECTION_ERROR') {
    return `Roark could not be reached, or did not answer in time. ${words.whenUnsure}`;
  }
  if (operation === 'write' && status !== null && status >= 500) {
    return `Roark answered with an error (status ${status}), so it is not known whether this was done. ${words.whenUnsure}`;
  }
  return null;
};
