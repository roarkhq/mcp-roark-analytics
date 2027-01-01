import {
  autoOptimizationView,
  durationText,
  estimateSummary,
  generationView,
  pausingAnswerProblem,
  planView,
  secondsUntil,
  shorten,
  usd,
} from '../src/simulation-tools-helpers';
import {
  AUTO_OPTIMIZATION_ID,
  NOW,
  PLAN_ID,
  QUESTION_ID,
  RUN_ID,
  agentUpQuestion,
  askingGeneration,
  autoOptimization,
  estimate,
  generation,
  pausedAutoOptimization,
  plan,
  unansweredAutoOptimization,
} from './fixtures/simulation-tools';

describe('small words', () => {
  it('shortens, prices and counts down', () => {
    expect(shorten('abc', 3)).toBe('abc');
    expect(shorten('abcdefgh', 6)).toBe('abc...');
    expect(usd(22_440_000)).toBe('$22.44');
    expect(secondsUntil('2026-12-20T10:03:20.000Z', NOW)).toBe(200);
    expect(secondsUntil('2026-12-20T09:00:00.000Z', NOW)).toBe(0);
    expect(secondsUntil('soon', NOW)).toBeNull();
    expect([1, 60, 61, 200].map(durationText)).toEqual([
      '1 second',
      '1 minute',
      '1 minute 1 second',
      '3 minutes 20 seconds',
    ]);
  });
});

describe('generationView', () => {
  it('counts what was made, not what was skipped, and gives the finished simulation', () => {
    expect(generationView(generation, NOW)).toMatchObject({
      summary: 'The tests are ready',
      planId: PLAN_ID,
      question: null,
      flowCount: 1,
      checkCount: 1,
      metricCount: 1,
      flows: [{ name: 'Change a booking', why: 'In the prompt' }],
      notListedCount: 0,
      practiceCalls: { on: false, placed: 0, most: 0 },
    });
  });

  it('shows an open question with the time left', () => {
    const { question, planId } = generationView(askingGeneration, NOW);
    expect(planId).toBeNull();
    expect(question).toEqual({
      text: 'Which language do most callers speak?',
      options: ['English', 'Spanish'],
      defaultAnswer: 'English',
      answerBy: '2026-12-20T10:05:00.000Z',
      secondsLeft: 300,
      ifNobodyAnswers: 'In 5 minutes it goes ahead with "English".',
    });
  });

  it('lists 40 flows with short reasons, and counts the rest', () => {
    const items = Array.from({ length: 55 }, (_, index) => ({
      kind: 'FLOW',
      action: 'CREATED',
      resourceId: null,
      label: `Flow ${index}`,
      reason: 'r'.repeat(2_000),
    }));
    const view = generationView({ ...generation, items }, NOW);
    expect(view.flows).toHaveLength(40);
    expect(view.flows[0]!.why).toHaveLength(240);
    expect([view.flowCount, view.notListedCount]).toEqual([55, 15]);
  });
});

describe('autoOptimizationView', () => {
  const summaryOf = (over: object) => autoOptimizationView({ ...autoOptimization, ...over }, NOW).summary;
  const answered = (over: object) => ({
    ...agentUpQuestion,
    answeredAt: '2026-12-20T10:01:00.000Z',
    ...over,
  });

  it('shows the question that holds it up with the time left', () => {
    const view = autoOptimizationView(pausedAutoOptimization, NOW);
    expect(view.summary).toBe(
      'Paused: it needs an answer to "Is the agent up?" within 3 minutes 20 seconds. Without one it stops, and no further rounds are charged.',
    );
    expect(view.openQuestions).toEqual([
      {
        questionId: QUESTION_ID,
        text: 'Is the agent up?',
        options: ['It is back up, carry on', 'Stop here'],
        defaultAnswer: 'Stop here',
        holdsItUp: true,
        answerBy: '2026-12-20T10:03:20.000Z',
        secondsLeft: 200,
        ifNobodyAnswers: 'In 3 minutes 20 seconds it takes "Stop here".',
      },
    ]);
  });

  it('says plainly that it stopped because nobody answered', () => {
    const view = autoOptimizationView(unansweredAutoOptimization, NOW);
    expect(view.summary).toBe(
      'None of the last round\'s conversations with the agent worked, and nobody answered "Is the agent up?" within 5 minutes, so it stopped. No further rounds are charged. Check that the agent can be reached before starting again.',
    );
    expect(view.openQuestions).toEqual([]);
    expect(view.answeredQuestions).toEqual([
      { text: 'Is the agent up?', answer: 'Stop here', nobodyAnswered: true },
    ]);
  });

  it('does not blame an unanswered question for a round that did not finish', () => {
    const over = {
      status: 'COMPLETED',
      endReason: 'BLOCKED',
      statusLine: 'Stopped: a round did not finish in time',
    };
    const expected = 'Stopped: a round did not finish in time. No further rounds are charged.';
    expect(summaryOf(over)).toBe(expected);
    const carriedOn = answered({ answer: 'It is back up, carry on', wasDefault: false });
    expect(summaryOf({ ...over, questions: [carriedOn] })).toBe(expected);
  });

  it.each([
    [{ status: 'COMPLETED', endReason: 'RESULTS_HELD' }, /round 1 found nothing new/],
    [{ status: 'COMPLETED', endReason: 'ROUND_LIMIT' }, /ran all 4 rounds/],
    [{ status: 'COMPLETED', endReason: 'SPEND_LIMIT' }, /passed the spending cap of \$20\.00/],
    [{ status: 'CANCELLED' }, /^Stopped on request/],
    [
      { status: 'CANCELLED', questions: [answered({ answer: 'Stop here', wasDefault: false })] },
      /because "Is the agent up\?" was answered with "Stop here"/,
    ],
    [{ status: 'FAILED', errorMessage: 'The agent was deleted' }, /^It failed: The agent was deleted/],
  ])('says why it ended: %j', (over, words) => {
    expect(summaryOf(over)).toMatch(words);
  });

  it('gives the runs of each round, in order, and the spending in words', () => {
    const [first] = autoOptimization.rounds;
    const view = autoOptimizationView(
      { ...autoOptimization, rounds: [{ ...first!, number: 2 }, first!] },
      NOW,
    );
    expect(view.rounds.map(({ number }) => number)).toEqual([1, 2]);
    expect(view.rounds[0]!.runIds).toEqual([RUN_ID]);
    expect(view.spentNote).toBe('Charged so far: $6.40 of the $20.00 cap.');
    expect(view.autoOptimizationId).toBe(AUTO_OPTIMIZATION_ID);
  });

  it('does not show spending it may not see as zero', () => {
    const view = autoOptimizationView({ ...autoOptimization, spentUsdMicros: null }, NOW);
    expect(view.spentUsdMicros).toBeNull();
    expect(view.spentNote).toMatch(/not allowed to see spending/);
  });
});

describe('pausingAnswerProblem', () => {
  it('lets only an option through while the question is open', () => {
    const problem = (answer: string) => pausingAnswerProblem(pausedAutoOptimization, QUESTION_ID, answer);
    expect(problem('Stop here')).toBeNull();
    expect(problem('It is back up, carry on')).toBeNull();
    expect(problem('No, it is down')).toMatch(/Nothing was sent/);
    // Settled already, or not one of its questions: the API says so better.
    expect(pausingAnswerProblem(unansweredAutoOptimization, QUESTION_ID, 'No')).toBeNull();
    expect(pausingAnswerProblem(pausedAutoOptimization, PLAN_ID, 'No')).toBeNull();
  });
});

describe('estimateSummary', () => {
  it('gives the price, the cap and what the price leaves out', () => {
    expect(estimateSummary(estimate)).toBe(
      'The first round is 14 conversations, about $22.44. Suggested: at most 4 rounds and a cap of $50.00. The price is an estimate: longer calls cost more. The 2 chats and provider costs (phone line, voice, speech to text, language model) are not in the price but count toward the cap. No round starts that is expected to pass the cap, but a started round is finished, so the total can end over it.',
    );
  });

  it('says that provider costs come on top when there are no chats', () => {
    expect(estimateSummary({ ...estimate, chatConversationCount: 0 })).toMatch(
      /longer calls cost more\. Provider costs \(.*\) are not in the price but count toward the cap\./,
    );
  });

  it('never shows chats alone as free', () => {
    const chats = { ...estimate, conversationCount: 3, chatConversationCount: 3, firstRoundCostUsdMicros: 0 };
    expect(estimateSummary(chats)).toBe(
      'The first round is 3 conversations, all by chat. There is no price to give for chats, but what they cost counts toward the cap.',
    );
    expect(estimateSummary(chats)).not.toMatch(/\$/);
  });

  it('says what stops a start', () => {
    const problems = [{ code: 'invalid_parameter', message: 'Add a customer flow.' }];
    expect(estimateSummary({ ...estimate, problems })).toBe(
      'This simulation cannot be auto-optimized as it is: Add a customer flow.',
    );
  });
});

describe('planView', () => {
  const nothingFound = {
    endpoints: new Map(),
    agentNames: new Map(),
    lastRuns: new Map(),
    liveAutoOptimizations: new Map<string, string>(),
  };

  it('says why one cannot be auto-optimized', () => {
    expect(planView({ ...plan, flows: [] }, nothingFound)).toMatchObject({
      canAutoOptimize: false,
      cannotAutoOptimizeReason: expect.stringMatching(/no customer flows/),
    });
    const liveAutoOptimizations = new Map([[PLAN_ID, AUTO_OPTIMIZATION_ID]]);
    expect(planView(plan, { ...nothingFound, liveAutoOptimizations })).toMatchObject({
      canAutoOptimize: false,
      cannotAutoOptimizeReason: expect.stringMatching(/being auto-optimized now/),
      runningAutoOptimizationId: AUTO_OPTIMIZATION_ID,
    });
  });
});
