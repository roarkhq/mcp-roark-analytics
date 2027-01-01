// Response bodies for the model migration tools, shaped as the /v1/model-migration routes of
// app-roark-analytics#4912 answer, nulls included: `{ data }` from wrapResult, and
// `{ data, pagination }` from the list. Built from that PR's customer-api schema.ts at ef281c1c1d
// and parsed with its own zod response schemas, not captured from a running server: no stage
// serves these routes until #4912 merges and deploys.

export const PROJECT_ID = '0b7c1f9e-55f3-4c52-9a51-6f2d1e8a4c10';
export const REPLAY_SET_ID = '5f0e2a7c-3d1b-4e8f-9c6a-2b4d7e9f1a03';
export const MIGRATION_ID = '9a3c5e7f-1b2d-4f6a-8c0e-3d5f7a9b1c24';

const replaySetBase = {
  id: REPLAY_SET_ID,
  name: 'payments-agent-december.ndjson',
  byteCount: 482113,
  refusedReason: null,
  refusedLineCount: 0,
  issues: [],
  createdAt: '2026-12-17T09:00:00.000Z',
};

export const awaitingUploadSet = {
  ...replaySetBase,
  status: 'AWAITING_UPLOAD',
  requestCount: null,
  usableRequestCount: null,
  conversationCount: null,
  models: [],
  unusable: [],
  prompts: [],
  warnings: [],
  tokenCheck: null,
  submittedAt: null,
  checkedAt: null,
  awaitingUpload: {
    fileReceived: true,
    nextStep:
      'The file has arrived, but it is checked only once the set is submitted. Submit it now. A set not submitted within an hour of being made is removed.',
  },
  checkOutOfDate: false,
};

export const checkingSet = {
  ...awaitingUploadSet,
  status: 'CHECKING',
  awaitingUpload: null,
  submittedAt: '2026-12-17T09:04:00.000Z',
};

export const readySet = {
  ...checkingSet,
  status: 'READY',
  requestCount: 1840,
  usableRequestCount: 1812,
  conversationCount: 212,
  models: ['gpt-4.1'],
  tokenCheck: { checkedRequestCount: 1812, differingRequestCount: 0, unchecked: [], differingLines: [] },
  checkedAt: '2026-12-17T09:07:00.000Z',
};

export const refusedSet = {
  ...checkingSet,
  id: '6a1f3b8d-4e2c-4f9a-8d7b-3c5e8a0b2d14',
  status: 'REFUSED',
  refusedReason: 'INVALID_LINES',
  refusedLineCount: 3,
  issues: [{ line: 4, path: 'request.messages', reason: 'is not an array' }],
  checkedAt: '2026-12-17T09:06:00.000Z',
};

export const createdReplaySet = {
  data: {
    replaySet: awaitingUploadSet,
    upload: {
      url: 'https://roark-model-migration.s3.amazonaws.com/replay-sets/5f0e2a7c/file.ndjson?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=900&X-Amz-Signature=abc123',
      method: 'PUT',
      headers: { 'Content-Type': 'application/x-ndjson', 'Content-Length': '482113' },
      expiresAt: '2026-12-17T09:15:00.000Z',
    },
  },
};

export const modelOptions = {
  data: {
    maxSettingCount: 13,
    models: [
      {
        model: 'gpt-4.1',
        name: 'GPT 4.1',
        apiFamilies: ['CHAT_COMPLETIONS', 'RESPONSES'],
        reasoningEfforts: [],
        defaultReasoningEffort: null,
        chatCompletionsTools: 'ANY',
        canBeCurrent: true,
        canBeTested: true,
        deprecated: false,
        blockedReason: null,
      },
      {
        model: 'gpt-5.1',
        name: 'GPT 5.1',
        apiFamilies: ['CHAT_COMPLETIONS', 'RESPONSES'],
        reasoningEfforts: [
          { reasoningEffort: 'none', needsResponsesApi: false },
          { reasoningEffort: 'low', needsResponsesApi: false },
        ],
        defaultReasoningEffort: 'none',
        chatCompletionsTools: 'ONLY_WITHOUT_REASONING',
        canBeCurrent: true,
        canBeTested: true,
        deprecated: false,
        blockedReason: null,
      },
      {
        model: 'gpt-4o-mini',
        name: 'GPT 4o mini',
        apiFamilies: ['CHAT_COMPLETIONS'],
        reasoningEfforts: [],
        defaultReasoningEffort: null,
        chatCompletionsTools: 'ANY',
        canBeCurrent: true,
        canBeTested: false,
        deprecated: true,
        blockedReason: 'NO_PRICE',
      },
    ],
  },
};

const money = (low: number, high: number) => ({
  modelCostLowUsdMicros: low,
  modelCostHighUsdMicros: high,
  lowUsdMicros: Math.round(low * 1.3),
  highUsdMicros: Math.round(high * 1.3),
});

export const estimate = {
  data: {
    chargeSet: true,
    chargeBps: 3000,
    passes: { controlRunCount: 2, settingRunCount: 1, speedRequestCount: 20 },
    stages: [
      {
        stage: 'CONTROL',
        included: true,
        callCount: 3624,
        callCountIsUpperBound: false,
        modelCostLowUsdMicros: 18_000_000,
        modelCostHighUsdMicros: 24_000_000,
        lowUsdMicros: 23_400_000,
        highUsdMicros: 31_200_000,
      },
    ],
    totalCallCount: 5436,
    modelCostLowUsdMicros: 30_000_000,
    modelCostHighUsdMicros: 40_000_000,
    chargeLowUsdMicros: 9_000_000,
    chargeHighUsdMicros: 12_000_000,
    totalLowUsdMicros: 39_000_000,
    totalHighUsdMicros: 52_000_000,
    modelInUse: { requestCount: 1812, callCount: 3624, notRun: [], ...money(18_000_000, 24_000_000) },
    settings: [
      {
        model: 'gpt-5.1',
        reasoningEffort: 'low',
        apiFamily: 'CHAT_COMPLETIONS',
        apiFamilyNotConfirmed: false,
        apiFamilyMixed: false,
        problem: null,
        requestCount: 1812,
        callCount: 1812,
        notRun: [],
        ...money(12_000_000, 16_000_000),
      },
    ],
    promptsOnOtherModel: [],
    unpricedRecordedModels: [],
    unknownRecordedNames: [],
    unnamedRecordedNames: [],
    recordedModels: [{ model: 'gpt-4.1', requestCount: 1840 }],
    problems: [],
    simulationQuestions: [],
    handoverToSelfPromptKeys: [],
    creditBalanceUsdMicros: null,
    replaySetCheckOutOfDate: false,
    creditCoversCap: true,
  },
};

const migrationBase = {
  id: MIGRATION_ID,
  name: 'Move the payments agent',
  source: 'ROARK',
  verdictBasis: 'RESULT',
  evidence: null,
  currentModel: 'gpt-4.1',
  currentModelLabel: 'GPT 4.1',
  recommendedModelLabel: null,
  comparedSettings: [{ model: 'gpt-5.1', reasoningEffort: 'low' }],
  requestCount: 1840,
  conversationCount: 212,
  createdAt: '2026-12-17T09:10:00.000Z',
  updatedAt: '2026-12-17T09:30:00.000Z',
};

const calls = (callCount: number, endedCallCount: number, spentUsdMicros: number) => ({
  callCount,
  endedCallCount,
  failedCallCount: 0,
  spentUsdMicros,
  estimatedSpentUsdMicros: 0,
});

const runningRun = {
  stage: 'CONTROL_AND_SWEEP',
  catchingUpTo: null,
  lastMovedAt: '2026-12-17T09:20:00.000Z',
  waiting: false,
  replaySetId: REPLAY_SET_ID,
  candidates: [],
  prompts: [],
  platformAnswers: null,
  noCallerDetailsConfirmedAt: '2026-12-17T09:10:00.000Z',
  noCallerDetailsConfirmedBy: { id: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f', name: null },
  spendCapUsdMicros: 52_000_000,
  spendCapChangedAt: null,
  spentUsdMicros: 14_300_000,
  estimatedSpentUsdMicros: 0,
  estimateAtStart: null,
  canContinue: false,
  canFinish: false,
  cannotFinishReason: null,
  resultOnlyFrom: null,
  finishRequestedAt: '2026-12-17T10:02:00.000Z',
  failure: null,
  stages: [{ stage: 'CONTROL', ...calls(3624, 1900, 9_100_000) }],
  sides: [
    {
      model: 'gpt-4.1',
      apiFamily: 'CHAT_COMPLETIONS',
      reasoningEffort: null,
      rejectedCallCount: 0,
      ...calls(3624, 1900, 9_100_000),
    },
    {
      model: 'gpt-5.1',
      apiFamily: 'CHAT_COMPLETIONS',
      reasoningEffort: 'low',
      rejectedCallCount: 0,
      ...calls(1812, 800, 5_200_000),
    },
  ],
  plannedCalls: [
    { candidateIndex: null, callCount: 3624 },
    { candidateIndex: 0, callCount: 1812 },
  ],
  stops: [{ candidateIndex: 0, promptIndex: 1, promptKey: 'ROUTER', reason: 'REJECTED_BY_MODEL' }],
  stageResults: [],
};

export const runningMigration = {
  ...migrationBase,
  status: 'RUNNING',
  verdict: null,
  headline: null,
  finishedAt: null,
  run: runningRun,
  result: null,
};

export const stoppedMigration = {
  ...runningMigration,
  status: 'STOPPED_AT_SPEND_CAP',
  run: { ...runningRun, canContinue: true, canFinish: true, finishRequestedAt: null },
};

export const resultNotWrittenMigration = {
  ...runningMigration,
  status: 'FAILED',
  run: {
    ...runningRun,
    stage: null,
    canContinue: true,
    finishRequestedAt: null,
    failure: {
      code: 'RESULT_NOT_WRITTEN',
      canContinue: true,
      resultCause: {
        stage: 'WRITING_RESULT',
        cause: 'RESULT_CHECK_FAILED',
        issueCount: 1,
        issues: [{ file: 'result.json', path: 'parts.0.checks' }],
      },
    },
  },
};

export const completedMigration = {
  ...migrationBase,
  status: 'COMPLETED',
  verdict: 'SAFE',
  headline: 'Move to GPT 5.1 at low effort.',
  evidence: 'RECORDED_REQUESTS_ONLY',
  finishedAt: '2026-12-17T10:40:00.000Z',
  run: { ...runningRun, stage: null, spentUsdMicros: 41_600_000 },
  result: {
    resultVersion: 'v1',
    evidence: 'RECORDED_REQUESTS_ONLY',
    verdict: {
      outcome: 'SAFE',
      headline: 'Move to GPT 5.1 at low effort.',
      summary: 'Every check did the same as GPT 4.1 on the settled requests.',
      recommendedCandidateId: null,
      indicative: false,
    },
    currentModel: { model: 'gpt-4.1', label: 'GPT 4.1' },
    candidates: [],
    parts: [],
    comparison: null,
    levelRule: null,
    openQuestions: [],
    downloads: [
      {
        kind: 'CHANGE_LIST',
        label: 'Prompt changes',
        description: null,
        fileName: 'changes.md',
        url: `https://api.roark.ai/v1/model-migration/${MIGRATION_ID}/download/CHANGE_LIST`,
      },
    ],
  },
};

const { run: _run, result: _result, ...importedListRow } = { ...completedMigration, source: 'IMPORTED' };
const { run: _running, result: _none, ...runningListRow } = runningMigration;

export const migrationList = {
  data: [runningListRow, importedListRow],
  pagination: { total: 7, hasMore: true, nextCursor: '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9' },
};

/** Keyed by tool name, as directory-metadata.test.ts keys its own. */
export const modelMigrationResponses: Record<string, unknown> = {
  list_migration_models: modelOptions,
  list_replay_sets: { data: [readySet, refusedSet] },
  get_replay_set: { data: readySet },
  estimate_model_migration: estimate,
  list_model_migrations: migrationList,
  get_model_migration: { data: completedMigration },
  get_model_migration_download: {
    data: {
      url: 'https://roark-bundles.s3.amazonaws.com/downloads/changes.md?X-Amz-Signature=abc',
      fileName: 'changes.md',
      expiresAt: '2026-12-17T10:45:00.000Z',
    },
  },
  create_replay_set: createdReplaySet,
  submit_replay_set: { data: checkingSet },
  start_model_migration: {
    data: { ...runningMigration, status: 'PENDING', run: { ...runningRun, stage: null } },
  },
  stop_model_migration: { data: { ...runningMigration, status: 'CANCELLED' } },
  set_model_migration_spend_cap: { data: runningMigration },
  continue_model_migration: { data: runningMigration },
  finish_model_migration: { data: completedMigration },
  answer_model_migration_question: { data: { ...completedMigration, status: 'PENDING' } },
  clear_model_migration_answer: { data: completedMigration },
};

const choices = {
  replaySetId: REPLAY_SET_ID,
  currentModel: 'gpt-4.1',
  candidates: [{ model: 'gpt-5.1', reasoningEffort: 'low' }],
  platformAnswers: { apiFamilyMayChange: 'NO', reasoningEffortPerPrompt: 'NOT_KNOWN' },
};

/** Inputs that pass each handler's own validation. */
export const modelMigrationInputs: Record<string, Record<string, unknown>> = {
  get_replay_set: { replaySetId: REPLAY_SET_ID },
  estimate_model_migration: choices,
  get_model_migration: { migrationId: MIGRATION_ID },
  get_model_migration_download: { migrationId: MIGRATION_ID, kind: 'CHANGE_LIST' },
  create_replay_set: { name: 'payments-agent-december.ndjson', byteCount: 482113 },
  submit_replay_set: { replaySetId: REPLAY_SET_ID },
  start_model_migration: {
    name: 'Move the payments agent',
    ...choices,
    noCallerDetailsConfirmed: true,
    spendCapUsdMicros: 52_000_000,
  },
  stop_model_migration: { migrationId: MIGRATION_ID },
  set_model_migration_spend_cap: { migrationId: MIGRATION_ID, spendCapUsdMicros: 60_000_000 },
  continue_model_migration: { migrationId: MIGRATION_ID, spendCapUsdMicros: 60_000_000 },
  finish_model_migration: { migrationId: MIGRATION_ID },
  answer_model_migration_question: {
    migrationId: MIGRATION_ID,
    questionId: 'handover-to-self',
    answerId: 'refused',
    resultVersion: 'rev-3',
    confirmedRerunUsdMicros: 840_000,
  },
  clear_model_migration_answer: { migrationId: MIGRATION_ID, questionId: 'handover-to-self' },
};
