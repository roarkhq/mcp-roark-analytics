// Types for the test generation and auto-optimization tools. Not generated.
//
// The API bodies are declared here, with the fields the tools read, rather than taken from the SDK:
// the 4.44 line of this package pins an SDK that has none of these methods, and both lines share
// this file. Every field a tool reads is checked or defaulted where it is read.

export type ApiBody<T> = { data: T };

export type ApiPage<T> = {
  data: T[];
  pagination: { hasMore: boolean; nextCursor: string | null; total?: number };
};

export type ApiGenerationItem = {
  kind: string;
  action: string;
  resourceId: string | null;
  label: string;
  reason: string;
};

export type ApiActivity = { kind: string; text: string; createdAt: string };

export type ApiGeneration = {
  id: string;
  agentIds: string[];
  status: string;
  question: { question: string; options: string[]; defaultOption: string } | null;
  activity: ApiActivity[];
  runPlanId: string | null;
  draftRunPlanId: string | null;
  explore: { enabled: boolean; maxConversations: number; conversationsUsed: number };
  testDataNeeded: { label: string; reason: string }[];
  errorMessage: string | null;
  items: ApiGenerationItem[];
  createdAt: string;
  completedAt: string | null;
};

export type ApiAutoOptimizationRound = {
  number: number;
  status: string;
  aim: string;
  summary: string | null;
  conversationCount: number | null;
  passedConversationCount: number | null;
  simulationRunPlanJobIds: string[];
};

export type ApiAutoOptimizationQuestion = {
  id: string;
  text: string;
  options: string[];
  defaultOption: string;
  pausedUntil: string | null;
  answer: string | null;
  wasDefault: boolean | null;
  answeredAt: string | null;
};

export type ApiAutoOptimization = {
  id: string;
  status: string;
  endReason: string | null;
  statusLine: string | null;
  errorMessage: string | null;
  simulationRunPlanId: string | null;
  maxRounds: number;
  spendCapUsdMicros: number;
  spentUsdMicros: number | null;
  capabilities: string[];
  rounds: ApiAutoOptimizationRound[];
  questions: ApiAutoOptimizationQuestion[];
  createdAt: string;
  concludedAt: string | null;
};

export type ApiPlan = {
  id: string;
  name: string;
  description: string | null;
  direction: string;
  flows: unknown[];
  flowSequences?: unknown[];
  metrics: unknown[];
  agentEndpoints: { id: string }[];
  testCaseCount: number;
  createdAt: string;
};

export type ApiPlanRun = {
  simulationRunPlanJobId: string;
  status: string;
  createdAt: string;
  endedAt: string | null;
};

export type ApiEndpoint = { id: string; agentId: string; type: string };
export type ApiAgent = { id: string; name: string };

export type ApiEstimate = {
  conversationCount: number;
  chatConversationCount: number;
  firstRoundCostUsdMicros: number;
  suggestedSpendCapUsdMicros: number;
  suggestedMaxRounds: number;
  problems: { code: string; message: string }[];
};

/** What the lookups beside the list of plans found. null where a lookup failed. */
export type PlanLookups = {
  /** By endpoint id. */
  endpoints: Map<string, ApiEndpoint>;
  /** By agent id. */
  agentNames: Map<string, string>;
  /** By plan id: its newest run, or null when it has never run. */
  lastRuns: Map<string, ApiPlanRun | null>;
  /** By plan id: the auto-optimization under way on it. null when that could not be read. */
  liveAutoOptimizations: Map<string, string> | null;
};

export type StartReply<T> = {
  body: T;
  /** Whether this answer is the one a first call with the same requestKey got. */
  replayed: boolean;
};

/** How one tool words a refusal it cannot take from the API as it is. */
export type RefusalWords = {
  /** The permissions the tool needs, named as the sign-in page and the API name them. */
  needs: string;
  /** What to do when it is not known whether a write went through. */
  whenUnsure: string;
  /** What a 404 means for this tool. */
  notFound: string;
};
