// Model migration tools for the directory surface (the hosted OAuth connector). Not generated.
//
// A model migration checks whether an agent can move to other LLMs: Roark replays a set of the
// agent's recorded model requests on the model in use and on each candidate, compares what they
// do, and writes a result. These tools call the /v1/model-migration routes of customer-api
// (app-roark-analytics#4912) one route each, through the SDK client's own get, post and put, so
// they need no SDK release with model migration methods and run the same on every line.
//
// Every route needs two flags on the project, reads included. Uploading, starting, changing the cap
// and continuing need a credential that acts as a person: a personal API key, or the project key
// this connector received at consent, which acts as the person who consented while they may still
// update agents in the project (app-roark-analytics#4921). Every write also needs WRITE access and
// agent:update. The consent page starts from full access, which has both, so a key lacks them only
// when they were taken off at consent. Consent itself needs a project admin. The connector lists
// these tools whatever the flags and the consent, so each of those refusals is turned into a
// sentence an agent can pass on, rather than a bare 403.

import { APIConnectionError, APIError, type Roark } from '@roarkanalytics/sdk';
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { McpRequestContext, McpTool, Metadata } from './types';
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
  requireEnum,
  requireString,
  scopedClient,
  writeAnnotations,
} from './directory-tools';
import { modelMigrationOutputSchemas as schemas } from './model-migration-output-schemas';

const BASE = '/v1/model-migration';
const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const PLATFORM_ANSWERS = ['YES', 'NO', 'NOT_KNOWN'] as const;
const HANDOVER_TO_SELF_ANSWERS = ['CARRIES_ON', 'REFUSED', 'NOT_KNOWN'] as const;
/** The API's limit, which list_migration_models returns as maxSettingCount. */
const MAX_CANDIDATES = 13;
/** The API's limit on namedModels. */
const MAX_NAMED_MODELS = 50;
const SIMULATION_ANSWERS = ['YES', 'NO'] as const;
/** The files a result can offer, as result.downloads names them. */
const DOWNLOAD_KINDS = ['PROMPTS', 'CHANGE_LIST', 'RERUN_KIT', 'TRANSCRIPTS'] as const;
const MAX_LIST_LIMIT = 50;
/** The API's own limits: a whole number of millionths of a dollar above zero, at most $10,000. */
const MAX_SPEND_CAP_USD_MICROS = 10_000_000_000;
/** The API refuses a file over 250 MB before it signs a link. */
const MAX_BYTE_COUNT = 250 * 1024 * 1024;
const DEFAULT_FILE_PATH = './recorded-requests.ndjson';

type JsonSchema = Tool['inputSchema'];
type Operation = 'read' | 'write';
type Handler = (reqContext: McpRequestContext, args: Record<string, unknown>) => Promise<unknown>;

// ── Refusals ────────────────────────────────────────────────────────────────────────────────────

/**
 * What to tell the agent for a refusal it can act on. customer-api sends `{ type, code, message }`,
 * with `details` for a few codes once #4912's error details land, so each line also says where to
 * look for what the refusal leaves out.
 */
const PLAIN_REFUSALS: Record<string, string> = {
  model_migration_not_enabled:
    'Model migrations are not switched on for this project, so none of the model migration tools can be used in it. Roark switches them on per project or organization; the customer can ask Roark to turn them on.',
  model_migration_run_not_enabled:
    'This project may not run model migrations itself, so the model migration tools cannot be used in it, reads included. Roark switches this on per project or organization; the customer can ask Roark to turn it on.',
  model_migration_personal_credential_required:
    'Uploading recorded requests, starting a migration, changing its cap and continuing it are recorded as done by a person, so they need a credential that acts as one: a personal API key with write access, or the credential this connector received when someone signed it in. This connection holds neither, or the person who signed it in may no longer update agents in this project: they left it or its organization, are now a viewer, or lost the agent update permission. A project admin who may update agents signs the connector in again.',
  model_migration_billing_not_enforced:
    'Runs cannot be charged to this organization yet, so a migration cannot start, continue or raise its cap. Roark has to set up billing for model migrations first; the customer can ask Roark.',
  model_migration_charge_not_set:
    "Roark's charge for model migrations is not set for this organization yet, so a migration cannot start. The customer can ask Roark.",
  model_migration_insufficient_credits:
    "The organization's Roark credit does not cover the cap. Lower spendCapUsdMicros, or the customer adds credit. estimate_model_migration says in creditCoversCap whether the credit holds the top of the estimate, and shows creditBalanceUsdMicros to a credential with billing:read.",
  model_migration_already_running:
    'Another migration of this project has not ended, and a project runs one at a time. list_model_migrations shows it; wait for it to end, or stop it with stop_model_migration.',
};

/**
 * A key without WRITE access or without the permission the route checks. The API's message says
 * which, so it is kept. The consent page starts from full access, so on a connector this means
 * the grant was narrowed when it was signed in, or the person's role does not allow it.
 */
const INSUFFICIENT_PERMISSIONS = 'insufficient_permissions';

const INSUFFICIENT_PERMISSIONS_TEXT: Record<Operation, string> = {
  read: 'This connection may not read model migrations in this project: that needs the agent read permission (agent:read). A project admin signs the connector in again and, on the consent page, grants the agent read permission. The model migration writes also need WRITE access with the agent update permission (agent:update).',
  write:
    'This connection may not change model migrations in this project. Every model migration write needs WRITE access and the agent update permission (agent:update), and this connection has them only if they were granted when it was signed in. A project admin signs the connector in again and, on the consent page, grants WRITE with the agent update permission. If they were granted, the role in the project of the person who signed it in may not allow updating agents, which a project admin can change.',
};

const refusalCode = (error: APIError): string | undefined => {
  const body = error.error;
  return isRecord(body) && typeof body['code'] === 'string' ? body['code'] : undefined;
};

/** What the refusal names to act on, such as the migration holding the project, when it sends any. */
const detailsOf = (error: APIError): Record<string, unknown> | undefined => {
  const body = error.error;
  return isRecord(body) && isRecord(body['details']) ? body['details'] : undefined;
};

const apiMessageOf = (error: APIError): string => {
  const body = error.error;
  return isRecord(body) && typeof body['message'] === 'string' ? ` The API said: ${body['message']}` : '';
};

/**
 * No answer came back from the API, after the SDK's own retries: it could not be reached, or did
 * not answer in time. Said with a code, as a refusal is, never as the SDK's bare text.
 */
const CONNECTION_ERROR = 'CONNECTION_ERROR';

const NOTHING_CAME_BACK =
  'The Roark API could not be reached, or did not answer in time, so nothing came back.';

/**
 * The read that shows whether a write went through, for a write that get_model_migration cannot
 * check: one that makes or changes a replay set, or starts a migration whose id the caller does not have yet.
 */
const WRITE_CHECKS: Record<string, string> = {
  create_replay_set: 'list_replay_sets',
  submit_replay_set: 'get_replay_set',
  start_model_migration: 'list_model_migrations',
};

/** What to do next when it is not known what the request did. */
const tryAgainText = (operation: Operation, name: string): string =>
  operation === 'read' ? 'Try again.' : (
    `The change may still have been made: check with ${WRITE_CHECKS[name] ?? 'get_model_migration'}, then try again if it was not.`
  );

const connectionErrorText = (operation: Operation, name: string): string =>
  `${NOTHING_CAME_BACK} ${tryAgainText(operation, name)}`;

/** customer-api's answer to an error it did not expect, which names no cause. */
const INTERNAL = 'internal';

const internalErrorText = (operation: Operation, name: string): string =>
  `Roark hit an unexpected error on its side, and the API names no cause for it. ${tryAgainText(operation, name)} If it keeps happening, tell Roark.`;

/**
 * A write answered by another server error, such as a gateway's 502 or 504: the request may have
 * been done before it was cut, so it says where to check. A 503 the API sends is said as it is.
 */
const SERVICE_UNAVAILABLE = 'service_unavailable';

const writeServerErrorText = (status: number, name: string, error: APIError): string =>
  `The Roark API answered with status ${status}, so it is not known whether the request was done. ${tryAgainText('write', name)}${apiMessageOf(error)}`;

/** Runs a handler and words the refusals listed above; any other error keeps the API's message. */
const plainRefusals =
  (operation: Operation, name: string, fn: Handler): Handler =>
  async (reqContext, args) => {
    try {
      return await fn(reqContext, args);
    } catch (error) {
      if (error instanceof APIConnectionError) {
        throw new ToolError(connectionErrorText(operation, name), { code: CONNECTION_ERROR, status: null });
      }
      if (error instanceof APIError) {
        const code = refusalCode(error);
        const status = error.status ?? null;
        if (code === INSUFFICIENT_PERMISSIONS) {
          throw new ToolError(`${INSUFFICIENT_PERMISSIONS_TEXT[operation]}${apiMessageOf(error)}`, {
            code,
            status,
          });
        }
        if (code === INTERNAL && status !== null && status >= 500) {
          throw new ToolError(internalErrorText(operation, name), { code, status });
        }
        const plain = code ? PLAIN_REFUSALS[code] : undefined;
        if (code && plain) throw new ToolError(plain, { code, status, details: detailsOf(error) });
        if (operation === 'write' && status !== null && status >= 500 && code !== SERVICE_UNAVAILABLE) {
          throw new ToolError(writeServerErrorText(status, name, error), {
            code: code ?? 'error',
            status,
            details: detailsOf(error),
          });
        }
      }
      throw error;
    }
  };

// ── Inputs ──────────────────────────────────────────────────────────────────────────────────────

const requireUuid = (args: Record<string, unknown>, key: string): string => {
  const value = requireString(args, key);
  if (!UUID_PATTERN.test(value)) throw new ToolInputError(`${key} must be a UUID.`);
  return value;
};

const requireWholeNumber = (
  args: Record<string, unknown>,
  key: string,
  { min, max }: { min: number; max: number },
): number => {
  const value = args[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ToolInputError(`${key} is required and must be a whole number from ${min} to ${max}.`);
  }
  return value;
};

const requireSpendCap = (args: Record<string, unknown>): number =>
  requireWholeNumber(args, 'spendCapUsdMicros', { min: 1, max: MAX_SPEND_CAP_USD_MICROS });

const optionalListLimit = (args: Record<string, unknown>): number | undefined =>
  args['limit'] === undefined ?
    undefined
  : requireWholeNumber(args, 'limit', { min: 1, max: MAX_LIST_LIMIT });

type Candidate = { model: string; reasoningEffort?: string | null; helperReasoningEffort?: string | null };

/** An optional effort: left out, null, or a non-empty string. */
const optionalEffort = (
  entry: Record<string, unknown>,
  key: 'reasoningEffort' | 'helperReasoningEffort',
  index: number,
): string | null | undefined => {
  const effort = entry[key];
  if (effort === undefined || effort === null) return effort;
  if (typeof effort !== 'string' || effort.length === 0) {
    throw new ToolInputError(`candidates[${index}].${key} must be a non-empty string or null.`);
  }
  return effort;
};

const requireCandidates = (args: Record<string, unknown>): Candidate[] => {
  const value = args['candidates'];
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CANDIDATES) {
    throw new ToolInputError(
      `candidates is required: 1 to ${MAX_CANDIDATES} objects of { model, reasoningEffort, helperReasoningEffort }.`,
    );
  }
  return value.map((entry, index) => {
    if (!isRecord(entry)) throw new ToolInputError(`candidates[${index}] must be an object.`);
    const model = entry['model'];
    if (typeof model !== 'string' || model.length === 0) {
      throw new ToolInputError(`candidates[${index}].model is required and must be a non-empty string.`);
    }
    const reasoningEffort = optionalEffort(entry, 'reasoningEffort', index);
    const helperReasoningEffort = optionalEffort(entry, 'helperReasoningEffort', index);
    return {
      model,
      ...(reasoningEffort !== undefined && { reasoningEffort }),
      ...(helperReasoningEffort !== undefined && { helperReasoningEffort }),
    };
  });
};

/** Each entry an object of non-empty strings under `keys`, and `unique` given once across them. */
const optionalObjects = <K extends string>(
  args: Record<string, unknown>,
  key: string,
  { keys, unique, max }: { keys: readonly K[]; unique: K; max: number },
): Record<K, string>[] | undefined => {
  const value = args[key];
  if (value === undefined) return undefined;
  const shape = `{ ${keys.join(', ')} }`;
  if (!Array.isArray(value) || value.length > max) {
    throw new ToolInputError(`${key} must be an array of at most ${max} objects of ${shape}.`);
  }
  const seen = new Set<string>();
  return value.map((entry, index) => {
    if (!isRecord(entry)) throw new ToolInputError(`${key}[${index}] must be an object of ${shape}.`);
    const out = {} as Record<K, string>;
    for (const name of keys) {
      const field = entry[name];
      if (typeof field !== 'string' || field.length === 0) {
        throw new ToolInputError(`${key}[${index}].${name} is required and must be a non-empty string.`);
      }
      out[name] = field;
    }
    if (seen.has(out[unique])) {
      throw new ToolInputError(`${key} gives ${unique} ${out[unique]} more than once; give each once.`);
    }
    seen.add(out[unique]);
    return out;
  });
};

const optionalNamedModels = (args: Record<string, unknown>) =>
  optionalObjects(args, 'namedModels', {
    keys: ['recordedName', 'model'],
    unique: 'recordedName',
    max: MAX_NAMED_MODELS,
  });

const optionalSimulationAnswers = (args: Record<string, unknown>) => {
  const answers = optionalObjects(args, 'simulationAnswers', {
    keys: ['questionId', 'answer'],
    unique: 'questionId',
    max: Number.MAX_SAFE_INTEGER,
  });
  answers?.forEach((entry, index) => {
    if (!(SIMULATION_ANSWERS as readonly string[]).includes(entry.answer)) {
      throw new ToolInputError(
        `simulationAnswers[${index}].answer must be one of: ${SIMULATION_ANSWERS.join(', ')}.`,
      );
    }
  });
  return answers;
};

const requirePlatformAnswers = (args: Record<string, unknown>) => {
  const value = args['platformAnswers'];
  if (!isRecord(value)) {
    throw new ToolInputError(
      'platformAnswers is required: { apiFamilyMayChange, reasoningEffortPerPrompt }.',
    );
  }
  return {
    apiFamilyMayChange: requireEnum(value, 'apiFamilyMayChange', PLATFORM_ANSWERS),
    reasoningEffortPerPrompt: requireEnum(value, 'reasoningEffortPerPrompt', PLATFORM_ANSWERS),
    ...(value['handoverToSelf'] !== undefined && {
      handoverToSelf: requireEnum(value, 'handoverToSelf', HANDOVER_TO_SELF_ANSWERS),
    }),
  };
};

/** The choices an estimate and a start share. */
const choicesBody = (args: Record<string, unknown>) => {
  const namedModels = optionalNamedModels(args);
  return {
    replaySetId: requireUuid(args, 'replaySetId'),
    currentModel: requireString(args, 'currentModel'),
    ...(namedModels && { namedModels }),
    candidates: requireCandidates(args),
    platformAnswers: requirePlatformAnswers(args),
  };
};

// ── Upload ──────────────────────────────────────────────────────────────────────────────────────

/** Single-quotes a value for a POSIX shell. */
const shellQuote = (value: string): string => `'${value.replace(/'/g, `'\\''`)}'`;

/**
 * The PUT the upload link was signed for, as one command a person or an agent with a shell can run.
 *
 * Content-Length is left out on purpose: `--upload-file` sends the file's real size. The link is
 * signed for exactly `byteCount` bytes, so a file of any other size is refused by the link. Sending
 * the header as given would make curl announce `byteCount` and the store keep only that many bytes,
 * so a wrong count would cut the file instead of failing.
 */
export const uploadCurlCommand = (
  upload: { url: string; method: string; headers: Record<string, unknown> },
  filePath: string,
): string =>
  [
    'curl --fail-with-body',
    `--request ${shellQuote(upload.method)}`,
    ...Object.entries(upload.headers)
      .filter(([name]) => name.toLowerCase() !== 'content-length')
      .map(([name, value]) => `--header ${shellQuote(`${name}: ${String(value)}`)}`),
    `--upload-file ${shellQuote(filePath)}`,
    shellQuote(upload.url),
  ].join(' ');

/** The created set as the API returns it, with the command and the steps that follow. */
const withUploadSteps = (response: unknown, filePath: string): unknown => {
  if (!isRecord(response) || !isRecord(response['data'])) return response;
  const { replaySet, upload } = response['data'];
  // The link is signed for one PUT. Anything else is not a link this command can use, so the body
  // goes back as the API sent it, without a command.
  if (
    !isRecord(upload) ||
    typeof upload['url'] !== 'string' ||
    upload['method'] !== 'PUT' ||
    !isRecord(upload['headers'])
  ) {
    return response;
  }
  const method = 'PUT';
  const replaySetId =
    isRecord(replaySet) && typeof replaySet['id'] === 'string' ? replaySet['id'] : undefined;
  return {
    ...response,
    curlCommand: uploadCurlCommand({ url: upload['url'], method, headers: upload['headers'] }, filePath),
    nextSteps: [
      `Send the whole file in one ${method} to upload.url with exactly upload.headers, before upload.expiresAt (15 minutes). curlCommand does that from a shell; curl sets Content-Length from the file, and a file that is not exactly byteCount bytes is refused. A client without a shell cannot send the file: give the command to the user to run.`,
      `Then call submit_replay_set with replaySetId ${replaySetId ?? 'replaySet.id'}: a successful PUT does not check the set, and it stays AWAITING_UPLOAD until it is submitted. Then call get_replay_set until its status is READY or REFUSED.`,
      'Instead of this link, the file can be uploaded in the Roark app on the Model migrations page. A set uploaded there is in the same project, and list_replay_sets shows it here.',
      'A set whose file is not submitted within an hour is removed. If upload.expiresAt passes before the file is sent, make a new set: a set gets no second link.',
    ],
  };
};

// ── Estimate ────────────────────────────────────────────────────────────────────────────────────

const recordsOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

// Every start needs it, and start_model_migration refuses one without it.
const CALLER_DETAILS_QUESTION =
  'Ask the customer to confirm that the recordings hold no caller details, such as names, phone numbers or account numbers: the requests go to the model providers exactly as uploaded. Send noCallerDetailsConfirmed: true on start_model_migration only once they confirm it. Do not confirm it for them. Without it, the start is refused.';

/**
 * What only the customer can say before a start, one question each, in words an agent can put to
 * them: the guesses a run simulates on only once confirmed, what their platform does when an agent
 * hands over to itself, when the recordings can and the estimate was not sent an answer, the
 * recorded names Roark does not know that namedModels does not name yet, with Roark's own guess
 * where it has one, and last, every time, that the recordings hold no caller details.
 */
export const customerQuestionsOf = (
  estimate: Record<string, unknown>,
  answered: { handoverToSelf?: unknown } = {},
): string[] => {
  const guessOf = new Map(
    recordsOf(estimate['suggestedNamedModels'])
      .filter((entry) => isText(entry['recordedName']) && isText(entry['model']))
      .map((entry) => [entry['recordedName'] as string, entry['model'] as string]),
  );
  const unnamed = (
    Array.isArray(estimate['unnamedRecordedNames']) ?
      estimate['unnamedRecordedNames']
    : []).filter(isText);
  const handoverToSelf =
    answered.handoverToSelf === undefined ?
      (Array.isArray(estimate['handoverToSelfPromptKeys']) ?
        estimate['handoverToSelfPromptKeys']
      : []
      ).filter(isText)
    : [];
  return [
    ...recordsOf(estimate['simulationQuestions'])
      .filter((question) => isText(question['id']) && isText(question['question']))
      .map(
        (question) =>
          `${question['question']} Ask the customer. Do not answer it from the recordings, which are what the guess came from, and do not answer it for them. Send what they say on start_model_migration in simulationAnswers as { questionId: '${question['id']}', answer }, with answer 'YES' or 'NO'. YES: the run simulates conversations on this guess. NO: it does not take the guess, and a run that needs it compares the recorded requests only. If you cannot ask the customer, send no answer, which works as NO.`,
      ),
    ...(handoverToSelf.length > 0 ?
      [
        `In the recordings, ${handoverToSelf.map((key) => `'${key}'`).join(', ')} can hand the conversation over to the agent already speaking. Ask the customer what their platform does then, and send what they say on start_model_migration as platformAnswers.handoverToSelf: CARRIES_ON if the agent is told and carries on, REFUSED if the hand-over is refused, NOT_KNOWN if they do not know. Do not answer it for them. Left out, simulated conversations that hand over to the same agent hold their setting back, and the result asks them.`,
      ]
    : []),
    ...unnamed.map((name) => {
      const guess = guessOf.get(name);
      return (
        `The recordings name a model '${name}' that Roark does not know, so its requests run as currentModel.` +
        (guess ? ` Roark's guess is that it is ${guess}.` : '') +
        ` Ask the customer which model it is. Send it only once they say, in namedModels as { recordedName: '${name}', model }, on estimate_model_migration again to see the cost and then on start_model_migration.`
      );
    }),
    CALLER_DETAILS_QUESTION,
  ];
};

/**
 * Whether the credit covers the top of the estimate, in words: a yes or no for a credential that
 * may start a migration, and what to do for one that cannot tell. Never an amount.
 */
export const creditNoteOf = (estimate: Record<string, unknown>): string | null => {
  if (estimate['chargeSet'] === false) return null;
  if (estimate['creditCoversCap'] === true)
    return "The organization's credit covers totalHighUsdMicros now, so a start with that cap or a lower one should not be refused for credit.";
  if (estimate['creditCoversCap'] === false)
    return "The organization's credit does not cover totalHighUsdMicros. start_model_migration refuses a cap the credit does not cover, and says so: try a lower cap, or the customer adds credit under Billing in the Roark app.";
  // Null without a reason: the estimate has no top to hold, and its problems say why.
  if (estimate['creditNotShownReason'] !== 'BILLING_READ_REQUIRED') return null;
  return "This credential cannot tell whether the credit covers the cap. start_model_migration refuses a cap the credit does not cover, and says so. To check first, the organization's Owners and Admins, and members given billing access, see the balance on the Billing page of the organization's settings in the Roark app.";
};

/**
 * The estimate as the API returns it, with what to ask the customer and the credit in words. A
 * question the estimate was sent an answer to is not asked again.
 */
const withCustomerQuestions = (response: unknown, platformAnswers: unknown): unknown => {
  if (!isRecord(response) || !isRecord(response['data'])) return response;
  return {
    ...response,
    askTheCustomer: customerQuestionsOf(
      response['data'],
      isRecord(platformAnswers) ? { handoverToSelf: platformAnswers['handoverToSelf'] } : {},
    ),
    creditNote: creditNoteOf(response['data']),
  };
};

// ── Metadata ────────────────────────────────────────────────────────────────────────────────────

const meta = (
  operation: Operation,
  httpMethod: 'get' | 'post' | 'put' | 'delete',
  path: string,
): Metadata => ({
  resource: 'modelMigration',
  operation,
  tags: [],
  httpMethod,
  httpPath: `${BASE}${path}`,
});

const tool = (
  name: string,
  title: string,
  description: string,
  inputSchema: JsonSchema,
  outputSchema: NonNullable<Tool['outputSchema']>,
  annotations: Tool['annotations'],
  metadata: Metadata,
  fn: Handler,
): McpTool =>
  defineTool(
    name,
    title,
    description,
    inputSchema,
    outputSchema,
    annotations,
    metadata,
    plainRefusals(metadata.operation, name, fn),
  );

const client = (reqContext: McpRequestContext, args: Record<string, unknown>): Roark =>
  scopedClient(reqContext, args);

// ── Shared descriptions ─────────────────────────────────────────────────────────────────────────

const FLAGS_NOTE =
  ' Model migrations are switched on per project; in a project without them every model migration tool is refused, and the refusal says so.';

const WRITE_NOTE =
  ' Needs WRITE access and the agent update permission (agent:update), granted when the connector was signed in; the consent page grants both unless they are taken off.';

const PERSON_NOTE =
  WRITE_NOTE +
  ' Roark records it as done by the person who signed the connector in, or who owns the personal API key, and refuses it once that person may no longer update agents in the project.';

const MONEY_NOTE =
  " Amounts are in millionths of a dollar: 1000000 is $1, 120000000 is $120. It costs the organization's Roark credit: model cost plus Roark's charge, never more than the cap.";

const migrationIdProperty = {
  type: 'string' as const,
  description: 'Model migration id (a UUID), from list_model_migrations or start_model_migration.',
};

const replaySetIdProperty = {
  type: 'string' as const,
  description:
    'Replay set id (a UUID), from list_replay_sets or create_replay_set. Its status must be READY.',
};

const spendCapProperty = (description: string) => ({
  type: 'integer' as const,
  minimum: 1,
  maximum: MAX_SPEND_CAP_USD_MICROS,
  description: `${description} In millionths of a dollar (120000000 is $120), above zero and at most 10000000000 ($10,000).`,
});

const choicesProperties = {
  replaySetId: replaySetIdProperty,
  currentModel: {
    type: 'string' as const,
    description:
      "The provider's name for the model the agent uses now, one list_migration_models marks canBeCurrent. Send model, never name.",
  },
  candidates: {
    type: 'array' as const,
    minItems: 1,
    maxItems: MAX_CANDIDATES,
    description: `The settings to compare with the model in use: 1 to ${MAX_CANDIDATES} (list_migration_models gives the limit as maxSettingCount), each a different model or a different reasoning effort, from the models list_migration_models marks canBeTested.`,
    items: {
      type: 'object' as const,
      properties: {
        model: { type: 'string' as const, description: "The provider's name for the model." },
        reasoningEffort: {
          type: ['string', 'null'] as const,
          description:
            "One of the model's reasoningEfforts, as the provider spells it, such as low. When omitted, the model's own default.",
        },
        helperReasoningEffort: {
          type: ['string', 'null'] as const,
          description:
            'The effort for router, guard, signal and filler prompts, from the same reasoningEfforts, such as none. Only when platformAnswers.reasoningEffortPerPrompt is YES; the API refuses it otherwise. When omitted, those prompts take reasoningEffort too.',
        },
      },
      required: ['model'],
    },
  },
  namedModels: {
    type: 'array' as const,
    maxItems: MAX_NAMED_MODELS,
    description:
      "The model each recorded name Roark does not know stands for, such as a deployment name: each name once. The estimate's askTheCustomer asks about each such name, with Roark's guess where it has one; send a name only once the customer says which model it is, never Roark's guess unasked. A name left out runs as currentModel.",
    items: {
      type: 'object' as const,
      properties: {
        recordedName: {
          type: 'string' as const,
          description: "The name as the recordings spell it, from the estimate's unnamedRecordedNames.",
        },
        model: {
          type: 'string' as const,
          description:
            "The provider's name for the model it stands for, one list_migration_models marks canBeCurrent.",
        },
      },
      required: ['recordedName', 'model'],
    },
  },
  platformAnswers: {
    type: 'object' as const,
    description:
      'What the customer knows about the platform the agent runs on. Ask them; NOT_KNOWN is an answer, and a finding that rests on it becomes an open question of the result.',
    properties: {
      apiFamilyMayChange: {
        type: 'string' as const,
        enum: [...PLATFORM_ANSWERS],
        description: 'May requests move between the Chat Completions and Responses APIs?',
      },
      reasoningEffortPerPrompt: {
        type: 'string' as const,
        enum: [...PLATFORM_ANSWERS],
        description:
          'Can reasoning effort be set for each prompt on its own? YES lets a candidate give router, guard, signal and filler prompts their own helperReasoningEffort.',
      },
      handoverToSelf: {
        type: 'string' as const,
        enum: [...HANDOVER_TO_SELF_ANSWERS],
        description:
          'Optional. What the platform does when an agent hands the conversation over to the agent already speaking. CARRIES_ON: the agent is told and carries on. REFUSED: the hand-over is refused. Only simulated conversations use it, and only as sent on start_model_migration: the estimate does not use it. askTheCustomer asks it when the recordings have such a hand-over, unless it was sent on estimate_model_migration. Left out or NOT_KNOWN: a setting whose simulated conversations had one is held back, and the result asks the customer. Ask them only if they know; do not guess.',
      },
    },
    required: ['apiFamilyMayChange', 'reasoningEffortPerPrompt'],
  },
};

const CHOICES_REQUIRED = ['replaySetId', 'currentModel', 'candidates', 'platformAnswers'];

/**
 * The model migration tools, in the order a customer meets them: what can be compared, the
 * recorded requests, the estimate, the migrations, then the writes that start and steer a run.
 */
export function modelMigrationTools(): McpTool[] {
  return [
    tool(
      'list_migration_models',
      'List migration models',
      'Lists the models a model migration can compare, for a Roark project. A model migration checks whether an agent can move to other LLMs by replaying its recorded model requests. Returns each model with canBeCurrent (can be named as the model in use), canBeTested (can be a candidate), its reasoningEfforts, and maxSettingCount. Read this before estimate_model_migration or start_model_migration.' +
        FLAGS_NOTE,
      objectSchema({ project: projectProperty }),
      schemas.listModels,
      readAnnotations('List migration models'),
      meta('read', 'get', '/models'),
      async (reqContext, args) => client(reqContext, args).get(`${BASE}/models`),
    ),
    tool(
      'list_replay_sets',
      'List replay sets',
      "Lists a Roark project's sets of recorded model requests, newest first, whatever their status, including sets uploaded in the Roark app. A READY set can start any number of model migrations. Sets whose file was never submitted are left out." +
        FLAGS_NOTE,
      objectSchema({ project: projectProperty }),
      schemas.listReplaySets,
      readAnnotations('List replay sets'),
      meta('read', 'get', '/replay-set'),
      async (reqContext, args) => client(reqContext, args).get(`${BASE}/replay-set`),
    ),
    tool(
      'get_replay_set',
      'Get replay set',
      'Returns one set of recorded model requests and what the check of its file found. status is AWAITING_UPLOAD (waiting for the file and submit_replay_set; awaitingUpload says whether the file has arrived and what to do next, and a set is checked only once submitted), CHECKING (being read; it can wait its turn, so ask again in a minute or so), READY (a migration can use it), or REFUSED (refusedReason and issues say why; fix the file and upload it as a new set).' +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          replaySetId: {
            ...replaySetIdProperty,
            description: 'Replay set id (a UUID), from list_replay_sets or create_replay_set.',
          },
        },
        ['replaySetId'],
      ),
      schemas.replaySet,
      readAnnotations('Get replay set'),
      meta('read', 'get', '/replay-set/{replaySetId}'),
      async (reqContext, args) =>
        client(reqContext, args).get(`${BASE}/replay-set/${requireUuid(args, 'replaySetId')}`),
    ),
    tool(
      'estimate_model_migration',
      'Estimate model migration',
      'Works out what a model migration would cost with these choices, and what would stop it from starting. Takes the same choices as start_model_migration, minus the name, the confirmation, the cap and simulationAnswers. Calls no model, charges nothing and stores nothing. problems lists what stops a start; empty means it can start. totalHighUsdMicros is the most the run can be charged: use it as spendCapUsdMicros unless the customer wants it to stop sooner. Show the customer the cost before starting, and duration, roughly how long the run takes: a run goes on by itself after each 9-hour stretch, with the same cap.' +
        ' askTheCustomer lists what only the customer can say before a start: guesses about the recordings that the run simulates on only once confirmed, what their platform does when an agent hands over to itself, recorded model names Roark does not know, and, every time, that the recordings hold no caller details. Put each to the customer as it is written and wait for their answer; never answer them yourself. Send the answers on start_model_migration in simulationAnswers, platformAnswers.handoverToSelf, namedModels and noCallerDetailsConfirmed, and estimate again after changing namedModels. Once platformAnswers.handoverToSelf is sent here, askTheCustomer no longer asks it: send the same answer on start_model_migration, which is where the run takes it.' +
        ' creditNote says in words whether the credit covers the cap, without the balance.' +
        ' Amounts are in millionths of a dollar: 1000000 is $1.' +
        FLAGS_NOTE,
      objectSchema({ project: projectProperty, ...choicesProperties }, CHOICES_REQUIRED),
      schemas.estimate,
      readAnnotations('Estimate model migration'),
      // A POST only because it takes a body: it stores nothing, so it is a read.
      meta('read', 'post', '/estimate'),
      async (reqContext, args) => {
        const body = choicesBody(args);
        return withCustomerQuestions(
          await client(reqContext, args).post(`${BASE}/estimate`, { body }),
          body['platformAnswers'],
        );
      },
    ),
    tool(
      'list_model_migrations',
      'List model migrations',
      "Lists a Roark project's model migrations, newest first: runs Roark made and results it imported, each with its status, the models compared, and its verdict once it has one. get_model_migration returns one with its progress and result." +
        FLAGS_NOTE,
      objectSchema({
        project: projectProperty,
        after: {
          type: 'string',
          description:
            'Paging cursor: pass pagination.nextCursor from the previous response to get the next page. Omit for the first page.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_LIST_LIMIT,
          description: 'Page size, 1 to 50. When omitted, 20.',
        },
      }),
      schemas.listMigrations,
      readAnnotations('List model migrations'),
      meta('read', 'get', ''),
      async (reqContext, args) => {
        // The API's cursor is the id of the last migration on the page, and it refuses anything
        // but a UUID (ListModelMigrationsQuerySchema in #4912). If that ever changes, so does this.
        const after = args['after'] === undefined ? undefined : requireUuid(args, 'after');
        const query = omitUndefined({ after, limit: optionalListLimit(args) });
        return client(reqContext, args).get(BASE, { query });
      },
    ),
    tool(
      'get_model_migration',
      'Get model migration',
      "Returns one model migration in a Roark project. While status is PENDING or RUNNING, run says where it is: its stage (after a continue, while it goes back through stages already done without sending again calls that had answered, run.stage and run.catchingUpTo name the stage it was continued in: tell the customer it is catching up on finished work, not starting over), calls started and ended per stage and per model, and what it has spent against spendCapUsdMicros; ask again every minute or so until it ends. run.lastMovedAt says when the run last moved; while run.waiting is true it has not moved for 20 minutes or more: tell the customer it is waiting, on Roark's database or the machine running it, or on a model that is slow to answer, that Roark tries the stuck work again by itself, and since when it has not moved, and keep asking. Nothing needs to be sent for it. Once COMPLETED, result has the verdict, each part of the pipeline with its figures, and the open questions only the customer can answer, with answer_model_migration_question or in the Roark app; decisions has the answers given and the verdict they make, and run.answerRerunAnswers the answers whose re-run a confirmed cost starts now. result.downloads lists the files the result page offers; get_model_migration_download gives a link to one. After a re-run an answer started, the migration is COMPLETED again whether or not its result was kept: a new result.resultVersion means it was; an answer whose rerun.notKeptReason is set means it was not, and the earlier result stands. A run goes on by itself after each 9-hour stretch, with the same cap. A run that stopped at its cap or time limit, was stopped, or failed can be continued when run.canContinue is true, or finished with what it has when run.canFinish is true. For STOPPED_AT_TIME_LIMIT, show the customer run.timeLimitStop.message: it says why the run stopped, what is done, what continuing costs at most and what finishing now gives. An imported result has run null." +
        FLAGS_NOTE,
      objectSchema({ project: projectProperty, migrationId: migrationIdProperty }, ['migrationId']),
      schemas.migration,
      readAnnotations('Get model migration'),
      meta('read', 'get', '/{migrationId}'),
      async (reqContext, args) => client(reqContext, args).get(`${BASE}/${requireUuid(args, 'migrationId')}`),
    ),
    tool(
      'get_model_migration_download',
      'Get model migration download',
      'Returns a link to one of the files a model migration result offers, as get_model_migration lists them in result.downloads: the rewritten prompts (PROMPTS), the list of prompt changes (CHANGE_LIST), the kit to run it again (RERUN_KIT), or the simulated conversations (TRANSCRIPTS). The link needs no credential and works for five minutes, so ask for it when the customer wants the file, and give it to them as it is.' +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          migrationId: migrationIdProperty,
          kind: {
            type: 'string',
            enum: [...DOWNLOAD_KINDS],
            description: "The file's kind in result.downloads.",
          },
        },
        ['migrationId', 'kind'],
      ),
      schemas.downloadLink,
      readAnnotations('Get model migration download'),
      meta('read', 'get', '/{migrationId}/download/{kind}'),
      async (reqContext, args) =>
        client(reqContext, args).get(
          `${BASE}/${requireUuid(args, 'migrationId')}/download/${requireEnum(args, 'kind', DOWNLOAD_KINDS)}`,
        ),
    ),
    tool(
      'create_replay_set',
      'Create replay set',
      "Makes a set of recorded model requests in a Roark project and returns a signed link to upload its file to, with the method, the exact headers, and a ready curl command. It does not send the file: the file is the customer's, newline-delimited JSON with one recorded request per line, and has to be sent from where it is, with curl from a shell or by the user. Then submit_replay_set. Instead, the file can be uploaded in the Roark app on the Model migrations page, and a migration started here on that set. The requests are sent to the models exactly as uploaded, so the file must hold no caller details." +
        PERSON_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          name: {
            type: 'string',
            description: 'What to call the set, such as the file name. Up to 200 characters.',
          },
          byteCount: {
            type: 'integer',
            minimum: 1,
            maximum: MAX_BYTE_COUNT,
            description:
              'The exact size of the file in bytes, at most 250 MB (262144000). The link takes exactly this many bytes; wc -c gives it.',
          },
          filePath: {
            type: 'string',
            description: `Where the file is, used only to fill in curlCommand. Not sent to Roark. When omitted, ${DEFAULT_FILE_PATH}.`,
          },
        },
        ['name', 'byteCount'],
      ),
      schemas.createReplaySet,
      writeAnnotations('Create replay set'),
      meta('write', 'post', '/replay-set'),
      async (reqContext, args) => {
        const body = {
          name: requireString(args, 'name'),
          byteCount: requireWholeNumber(args, 'byteCount', { min: 1, max: MAX_BYTE_COUNT }),
        };
        const filePath = optionalString(args, 'filePath') ?? DEFAULT_FILE_PATH;
        const created = await client(reqContext, args).post(`${BASE}/replay-set`, { body });
        return withUploadSteps(created, filePath);
      },
    ),
    tool(
      'submit_replay_set',
      'Submit replay set',
      'Says the file of a replay set has been uploaded to its link, and asks Roark to check it, once. The set goes to CHECKING; read it with get_replay_set until it is READY or REFUSED. Refused when nothing of the declared size reached the link, or the set was already submitted.' +
        WRITE_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          replaySetId: {
            ...replaySetIdProperty,
            description: 'Replay set id (a UUID), from create_replay_set.',
          },
        },
        ['replaySetId'],
      ),
      schemas.replaySet,
      writeAnnotations('Submit replay set'),
      meta('write', 'post', '/replay-set/{replaySetId}/submit'),
      async (reqContext, args) =>
        client(reqContext, args).post(`${BASE}/replay-set/${requireUuid(args, 'replaySetId')}/submit`),
    ),
    tool(
      'start_model_migration',
      'Start model migration',
      'Starts a paid model migration in a Roark project: Roark replays a READY replay set on the model in use and on each candidate at the model providers, compares what they do, and writes a result. Before it: list_migration_models, a READY set, and estimate_model_migration with the same choices, whose problems must be empty. Show the customer the estimate and the cap, and ask them to confirm that the file holds no caller details (such as names, phone numbers or account numbers), since the requests go to the providers exactly as uploaded. Set noCallerDetailsConfirmed true only after they confirm it.' +
        " Put the estimate's askTheCustomer to the customer first, and send their answers in simulationAnswers and namedModels." +
        MONEY_NOTE +
        ' A project runs one migration at a time. Returns the migration; follow it with get_model_migration.' +
        PERSON_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          name: {
            type: 'string',
            description: 'Name for the migration, such as Move the payments agent. Up to 200 characters.',
          },
          ...choicesProperties,
          noCallerDetailsConfirmed: {
            type: 'boolean',
            const: true,
            description:
              'true when the customer has confirmed that the recorded requests hold no caller details. Must be true: the start is refused otherwise.',
          },
          spendCapUsdMicros: spendCapProperty(
            "The most the migration may cost the customer; it stops at it with what it has. Take it from the estimate's totalHighUsdMicros unless the customer wants a lower cap.",
          ),
          simulationAnswers: {
            type: 'array',
            description:
              "The customer's answers to the estimate's simulationQuestions, which its askTheCustomer puts in words: each question at most once. YES: the run simulates conversations on the guess. NO, or no answer: it does not take the guess, and a run that needs it compares the recorded requests only. Send only what the customer said, never an answer drawn from the recordings or given for them; an answer to a question the estimate does not ask is refused.",
            items: {
              type: 'object',
              properties: {
                questionId: {
                  type: 'string',
                  description: "The id of a question in the estimate's simulationQuestions.",
                },
                answer: { type: 'string', enum: [...SIMULATION_ANSWERS], description: 'YES or NO.' },
              },
              required: ['questionId', 'answer'],
            },
          },
        },
        ['name', ...CHOICES_REQUIRED, 'noCallerDetailsConfirmed', 'spendCapUsdMicros'],
      ),
      schemas.migration,
      writeAnnotations('Start model migration', { openWorld: true }),
      meta('write', 'post', ''),
      async (reqContext, args) => {
        if (args['noCallerDetailsConfirmed'] !== true) {
          throw new ToolInputError(
            'noCallerDetailsConfirmed must be true. Ask the customer to confirm that the recorded requests hold no caller details, and set it only once they have.',
          );
        }
        const simulationAnswers = optionalSimulationAnswers(args);
        const body = {
          name: requireString(args, 'name'),
          ...choicesBody(args),
          noCallerDetailsConfirmed: true,
          spendCapUsdMicros: requireSpendCap(args),
          ...(simulationAnswers && { simulationAnswers }),
        };
        return client(reqContext, args).post(BASE, { body });
      },
    ),
    tool(
      'stop_model_migration',
      'Stop model migration',
      'Stops a model migration Roark is running. No further call is paid for once this returns. Afterwards it can be continued (run.canContinue) or finished with what it has (run.canFinish). A migration that has already ended is returned as it is.' +
        WRITE_NOTE +
        FLAGS_NOTE,
      objectSchema({ project: projectProperty, migrationId: migrationIdProperty }, ['migrationId']),
      schemas.migration,
      writeAnnotations('Stop model migration'),
      meta('write', 'post', '/{migrationId}/cancel'),
      async (reqContext, args) =>
        client(reqContext, args).post(`${BASE}/${requireUuid(args, 'migrationId')}/cancel`),
    ),
    tool(
      'set_model_migration_spend_cap',
      'Set model migration spend cap',
      "Changes the spending cap of a model migration that has not ended, up or down. The next call it makes is held to the new cap. A higher cap lets it spend more of the organization's Roark credit, so confirm the new cap with the customer. To carry on a migration that already stopped at its cap, use continue_model_migration with a higher cap instead." +
        ' Amounts are in millionths of a dollar: 1000000 is $1.' +
        PERSON_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          migrationId: migrationIdProperty,
          spendCapUsdMicros: spendCapProperty(
            'The new cap. Refused when below what a running migration has spent and holds.',
          ),
        },
        ['migrationId', 'spendCapUsdMicros'],
      ),
      schemas.migration,
      // A higher cap lets a running migration make more calls at the providers, as continue does.
      writeAnnotations('Set model migration spend cap', { openWorld: true }),
      meta('write', 'put', '/{migrationId}/spend-cap'),
      async (reqContext, args) => {
        const id = requireUuid(args, 'migrationId');
        const body = { spendCapUsdMicros: requireSpendCap(args) };
        return client(reqContext, args).put(`${BASE}/${id}/spend-cap`, { body });
      },
    ),
    tool(
      'continue_model_migration',
      'Continue model migration',
      'Carries on a model migration that stopped at its spending cap or time limit, was stopped, or failed, when run.canContinue is true. What it has done is kept: calls that had answered are not sent again, only calls the provider had failed. It makes more paid calls at the model providers, so confirm the cap with the customer. For a run that stopped at its time limit, run.timeLimitStop.continueAtMostUsdMicros is the most continuing with the same cap costs. When run.resultOnlyFrom is set, it only writes the result from the answers it has: it makes no call, charges nothing and keeps its cap, so leave spendCapUsdMicros out.' +
        MONEY_NOTE +
        PERSON_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          migrationId: migrationIdProperty,
          spendCapUsdMicros: spendCapProperty(
            'The cap to carry on with: the same as before, or higher for a migration that stopped at its cap. Refused when below what it has spent. Required unless run.resultOnlyFrom is set.',
          ),
        },
        ['migrationId'],
      ),
      schemas.migration,
      writeAnnotations('Continue model migration', { openWorld: true }),
      meta('write', 'post', '/{migrationId}/continue'),
      async (reqContext, args) => {
        const id = requireUuid(args, 'migrationId');
        const body =
          args['spendCapUsdMicros'] === undefined ? {} : { spendCapUsdMicros: requireSpendCap(args) };
        return client(reqContext, args).post(`${BASE}/${id}/continue`, { body });
      },
    ),
    tool(
      'answer_model_migration_question',
      'Answer model migration question',
      "Saves the customer's answer to one of result.openQuestions as the current one; the one before it stays in decisions.questions[].history. Ask the customer: the question is theirs to decide, never answer it for them. Send one of the question's answers[].id as answerId, or leave answerId out and say what instead in note. Send result.resultVersion from get_model_migration. An answer the result has measured changes decisions.effectiveVerdict at once. One that needs new runs waits on a re-run, which Roark runs by hand at no cost to the customer, unless the answer is in run.answerRerunAnswers and the customer confirms its cost: then send its rerun.highUsdMicros as confirmedRerunUsdMicros and the re-run starts now, holding that much of the organization's Roark credit and charged like a run. Show the customer rerun.lowUsdMicros to rerun.highUsdMicros and rerun.estimate.minutes first, and send confirmedRerunUsdMicros only once they confirm. After a re-run starts, read the migration until its status is COMPLETED again, but COMPLETED alone does not mean the answer is in the result: compare result.resultVersion with the one you sent. A new version is the result of the re-run. If it is unchanged and the answer's rerun.notKeptReason (in decisions.questions[].answer) is set, the re-run's result was not kept, the earlier result stands, and Roark re-runs the answer by hand. STOPPED_BY_MEMBER and STOPPED_AT_SPEND_CAP are charged for what they used; STOPPED_AT_TIME_LIMIT, FEWER_REQUESTS, NOT_PLAYED_AGAIN and FAILED are not, and what they used goes back to the organization's credit." +
        ' Amounts are in millionths of a dollar: 1000000 is $1.' +
        PERSON_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          migrationId: migrationIdProperty,
          questionId: { type: 'string', description: "The question's id in result.openQuestions." },
          answerId: {
            type: 'string',
            description:
              "One of the question's answers[].id. Leave it out for none of them, and say what instead in note.",
          },
          note: {
            type: 'string',
            description:
              'Up to 2000 characters, read by a person at Roark and never run. Needed when answerId is left out.',
          },
          resultVersion: {
            type: 'string',
            description:
              'result.resultVersion from get_model_migration. Refused once the result has been replaced: read it again and ask again.',
          },
          confirmedRerunUsdMicros: {
            type: 'integer',
            minimum: 1,
            maximum: MAX_SPEND_CAP_USD_MICROS,
            description:
              "Only once the customer confirms the cost, for an answer in run.answerRerunAnswers: that answer's rerun.highUsdMicros. Starts the re-run now. Leave it out to save the answer for Roark to re-run by hand.",
          },
        },
        ['migrationId', 'questionId', 'resultVersion'],
      ),
      schemas.migration,
      // With a confirmed cost it starts paid calls at the model providers, as continue does.
      writeAnnotations('Answer model migration question', { openWorld: true }),
      meta('write', 'post', '/{migrationId}/question/{questionId}/answer'),
      async (reqContext, args) => {
        const id = requireUuid(args, 'migrationId');
        const questionId = encodeURIComponent(requireString(args, 'questionId'));
        const answerId = optionalString(args, 'answerId');
        const note = optionalString(args, 'note');
        if (answerId === undefined && note === undefined) {
          throw new ToolInputError(
            "answerId or note is required: one of the question's answers[].id, or what the customer would do instead.",
          );
        }
        const confirmed =
          args['confirmedRerunUsdMicros'] === undefined ?
            undefined
          : requireWholeNumber(args, 'confirmedRerunUsdMicros', { min: 1, max: MAX_SPEND_CAP_USD_MICROS });
        const body = omitUndefined({
          answerId,
          note,
          resultVersion: requireString(args, 'resultVersion'),
          confirmedRerunUsdMicros: confirmed,
        });
        return client(reqContext, args).post(`${BASE}/${id}/question/${questionId}/answer`, { body });
      },
    ),
    tool(
      'clear_model_migration_answer',
      'Clear model migration answer',
      'Takes back the current answer to one of result.openQuestions, so the question is open again. The answer stays in decisions.questions[].history. Changes nothing when the question has no current answer. A re-run already started with the answer carries on.' +
        PERSON_NOTE +
        FLAGS_NOTE,
      objectSchema(
        {
          project: projectProperty,
          migrationId: migrationIdProperty,
          questionId: { type: 'string', description: "The question's id in result.openQuestions." },
        },
        ['migrationId', 'questionId'],
      ),
      schemas.migration,
      writeAnnotations('Clear model migration answer'),
      meta('write', 'delete', '/{migrationId}/question/{questionId}/answer'),
      async (reqContext, args) => {
        const id = requireUuid(args, 'migrationId');
        const questionId = encodeURIComponent(requireString(args, 'questionId'));
        return client(reqContext, args).delete(`${BASE}/${id}/question/${questionId}/answer`);
      },
    ),
    tool(
      'finish_model_migration',
      'Finish model migration',
      'Writes the result of a stopped model migration from what it has done, when run.canFinish is true, and makes no more calls, so it charges nothing. The migration ends COMPLETED; a setting that did not answer every request is shown as not run. Read it with get_model_migration until its status is COMPLETED.' +
        ' A RUNNING migration is finished as soon as it can be: at once when the model in use has answered every request; before that, it keeps running (spending under its cap) until it has, with run.finishRequestedAt set, then writes its result, or stops as CANCELLED when no setting answered every request.' +
        WRITE_NOTE +
        FLAGS_NOTE,
      objectSchema({ project: projectProperty, migrationId: migrationIdProperty }, ['migrationId']),
      schemas.migration,
      writeAnnotations('Finish model migration'),
      meta('write', 'post', '/{migrationId}/finish'),
      async (reqContext, args) =>
        client(reqContext, args).post(`${BASE}/${requireUuid(args, 'migrationId')}/finish`),
    ),
  ];
}
