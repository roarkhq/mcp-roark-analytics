// Output schemas for the model migration directory tools. Not generated.
//
// The same rules as directory-output-schemas.ts: each schema describes the customer-api response
// body (`data`, plus `pagination` on the list), names the fields a caller acts on rather than every
// field, declares no enums, and never closes an object. A client that validates structuredContent
// fails the call on a mismatch, so a new status or field must not turn a working call into an error.
//
// They are kept apart from directoryOutputSchemas because that file is checked against the SDK's
// response types, and no published @roarkanalytics/sdk has model migrations yet. These follow the
// routes of app-roark-analytics#4912 (src/services/customer-api/src/modules/model-migration/schema.ts)
// and are checked against recorded response bodies in tests/model-migration-tools.test.ts.

import { Tool } from '@modelcontextprotocol/sdk/types.js';

type OutputSchema = NonNullable<Tool['outputSchema']>;
type Field = Record<string, unknown>;

const string = (description: string): Field => ({ type: 'string', description });
const nullableString = (description: string): Field => ({ type: ['string', 'null'], description });
const number = (description: string): Field => ({ type: 'number', description });
const nullableNumber = (description: string): Field => ({ type: ['number', 'null'], description });
const boolean = (description: string): Field => ({ type: 'boolean', description });
const nullableBoolean = (description: string): Field => ({ type: ['boolean', 'null'], description });
const object = (description: string, properties: Record<string, Field> = {}): Field => ({
  type: 'object',
  description,
  properties,
});
const nullableObject = (description: string, properties: Record<string, Field> = {}): Field => ({
  type: ['object', 'null'],
  description,
  properties,
});
const array = (description: string, items: Field): Field => ({ type: 'array', description, items });

const single = (item: Field, extra: Record<string, Field> = {}): OutputSchema => ({
  type: 'object',
  properties: { data: item, ...extra },
  required: ['data'],
});

const usd = (description: string) => number(`${description} In millionths of a dollar: 1000000 is $1.`);
const nullableUsd = (description: string) =>
  nullableNumber(`${description} In millionths of a dollar: 1000000 is $1.`);

const setting = object('A model and, where it takes one, a reasoning effort.', {
  model: string("The provider's name for the model."),
  reasoningEffort: nullableString('The reasoning effort. null for the default, or a model that takes none.'),
});

const replaySet = object('A set of recorded requests and what the check of its file found.', {
  id: string('Replay set id. estimate_model_migration and start_model_migration take it as replaySetId.'),
  name: string('Set name.'),
  status: string(
    'AWAITING_UPLOAD: waiting for the file and submit_replay_set; awaitingUpload says which. CHECKING: being read; ask again. READY: a migration can use it. REFUSED: it cannot; see refusedReason and issues.',
  ),
  awaitingUpload: nullableObject(
    'Set while AWAITING_UPLOAD. The set is checked only once submit_replay_set is called, even after its file has arrived. null for any other status.',
    {
      fileReceived: nullableBoolean(
        'Whether a file of the declared size has reached the upload link. null in list_replay_sets, which does not look, and when storage could not be checked.',
      ),
      nextStep: string('What the set still needs, in words.'),
    },
  ),
  byteCount: number('File size in bytes.'),
  requestCount: nullableNumber('Requests in the file. null until checked.'),
  usableRequestCount: nullableNumber('Requests that can be replayed and compared. null until checked.'),
  conversationCount: nullableNumber('Conversations the requests come from. null until checked.'),
  models: array('Models the requests were recorded on.', string('A model name.')),
  warnings: array('What the file does not cover well. A warning never refuses a set.', object('A warning.')),
  refusedReason: nullableString('Why the set was refused. null unless REFUSED.'),
  issues: array('Up to 50 reasons lines were refused: the line, where in it, and why.', object('An issue.')),
  createdAt: string('When the set was made, ISO 8601.'),
  submittedAt: nullableString('When the file was submitted, ISO 8601.'),
  checkedAt: nullableString('When the check ended, ISO 8601.'),
  checkOutOfDate: boolean(
    'A READY set checked by an earlier version of the check: what it found may differ from what the check finds today. An estimate or a start checks it again from the same file while that file is kept and no migration has used it (the set is then CHECKING for a minute or so). Otherwise, upload it again for a current check.',
  ),
});

const migrationFields = {
  id: string('Model migration id. get_model_migration and the run tools take it as migrationId.'),
  name: string('Migration name.'),
  status: string(
    'PENDING or RUNNING: under way, ask again. A run goes on by itself after each 9-hour stretch, with the same cap. STOPPED_AT_SPEND_CAP or STOPPED_AT_TIME_LIMIT: stopped with what it has; continue or finish it. For STOPPED_AT_TIME_LIMIT, run.timeLimitStop says why it stopped, what is done and what continuing costs at most. CANCELLED: stopped by a person. COMPLETED: it has a result. FAILED: see run.failure.',
  ),
  source: string('ROARK for a run Roark made, IMPORTED for a result brought in from elsewhere.'),
  verdict: nullableString('The verdict. null while there is no result.'),
  headline: nullableString('The verdict in one sentence. null while there is no result.'),
  currentModel: string("The provider's name for the model in use."),
  recommendedModelLabel: nullableString('The model the result points to. null when it names none.'),
  comparedSettings: array('The settings compared with the model in use.', setting),
  createdAt: string('When it was started or imported, ISO 8601.'),
  finishedAt: nullableString('When it ended, ISO 8601. null while it has not.'),
};

const migration = object('A model migration.', migrationFields);

const callCounts = {
  callCount: number('Calls started so far.'),
  endedCallCount: number('Calls that have ended, answered or not.'),
  failedCallCount: number('Calls that still had an error after their retries.'),
  spentUsdMicros: usd('What these calls cost.'),
  estimatedSpentUsdMicros: usd(
    'The part of spentUsdMicros charged at what was held for a call, because the provider returned no usage or price for it: its answer broke off or went silent, or came back without them. 0 when every call reported its usage, which is the usual case. spentUsdMicros already includes it.',
  ),
};

const migrationDetail = object('A model migration with its run and its result.', {
  ...migrationFields,
  run: nullableObject(
    'For a run Roark makes: what was asked for, where it is, and what it has spent. null for an imported result.',
    {
      stage: nullableString(
        'Where the run is. After a continue, while it goes back through the stages it had already done, the stage it was in when it was continued, which catchingUpTo also names. null until it has begun its first stage.',
      ),
      catchingUpTo: nullableString(
        'Set after a continue while the run goes back through the stages it had already done, up to the stage it was in when it was continued: the stage named here, which stage reads too. Those stages send again only the calls that had not answered, so the run is catching up on finished work for some minutes, not starting over: tell the customer so. null otherwise.',
      ),
      lastMovedAt: nullableString(
        'When the run last moved (ISO 8601): one of its calls ended, its status or stage changed, or a stage saved what it had done. null for a run from before this was kept.',
      ),
      waiting: boolean(
        "True while RUNNING when the run has not moved for 20 minutes or more (see lastMovedAt): it is waiting, on Roark's database or the machine running it, or on a model that is slow to answer. Roark tries the stuck work again by itself, so the run goes on, or fails with a code, with nothing to send. Tell the customer so, with since when it has not moved, and keep asking. False otherwise.",
      ),
      platformAnswers: nullableObject(
        'What is known about the platform, as the start took it. silenceFallback is not asked and is always NOT_KNOWN: nothing in a run uses it.',
      ),
      replaySetId: nullableString('The replay set the run replays.'),
      spendCapUsdMicros: nullableUsd('The cap. The run stops at it with what it has.'),
      spentUsdMicros: usd('What the run has cost so far.'),
      estimatedSpentUsdMicros: usd(
        'The part of spentUsdMicros charged at what was held for a call, because the provider returned no usage or price for it: its answer broke off or went silent, or came back without them. 0 when every call reported its usage, which is the usual case. It is not a forecast of the spend, which is estimateAtStart, and spentUsdMicros already includes it.',
      ),
      estimateAtStart: nullableObject('The totals of the estimate the run was started on.'),
      canContinue: boolean('Whether continue_model_migration carries the run on.'),
      canFinish: boolean(
        'Whether finish_model_migration writes a result from what the run has done, with no more calls.',
      ),
      cannotFinishReason: nullableString('Why a stopped run cannot be finished yet. Continue it instead.'),
      timeLimitStop: nullableObject(
        'Set while the status is STOPPED_AT_TIME_LIMIT. A run goes on by itself after each 9-hour stretch, with the same cap; reason says why this one stopped instead. Show message to the customer, then continue or finish it as they choose.',
        {
          reason: nullableString(
            'Why it did not go on by itself. CONTINUED_MOST_TIMES: it had already gone on by itself automaticContinuesMax times. FINISH_REQUESTED: a member asked it to finish. RUNS_PAUSED: Roark paused runs for maintenance. CREDIT_NOT_HELD: the credit for the rest of its cap could not be held. BILLING_NOT_SETTLED: what it had spent could not be charged yet. null when no reason was kept: a run from before runs went on by themselves, a re-run, a run with nothing left under its cap, or one whose carry-on did not complete.',
          ),
          segmentHours: number('How long one stretch of a run lasts: 9 hours.'),
          automaticContinueCount: number('How many times the run has gone on by itself after a stretch.'),
          automaticContinuesMax: number('The most times a run goes on by itself before it stops.'),
          stoppedIn: nullableString('The stage it stopped in.'),
          doneStages: array(
            'The stages it finished, in the order it ran them. What they found is kept.',
            string('A stage, such as CONTROL_AND_SWEEP or SIMULATION.'),
          ),
          continueAtMostUsdMicros: nullableUsd(
            'The most continuing with the same cap costs: the cap less what the run has spent. null for a run with no cap.',
          ),
          message: string(
            'All of this in plain words, to show as it is: where and why it stopped, what is done, what continuing costs at most, and what finishing now gives.',
          ),
        },
      ),
      resultOnlyFrom: nullableString(
        'Set when continue_model_migration and finish_model_migration only write the result from the answers the run has: no call, no charge, the cap kept, and continue needs no spendCapUsdMicros.',
      ),
      finishRequestedAt: nullableString(
        'Set while RUNNING when finish_model_migration was asked before the model in use had answered every request: the run writes its result as soon as that stage ends, ISO 8601.',
      ),
      failure: nullableObject('Set while the status is FAILED.', {
        code: string('Why it failed, such as MODEL_ACCESS_REFUSED or PROVIDER_UNAVAILABLE.'),
        canContinue: boolean('Whether it can be continued.'),
        resultCause: nullableObject(
          'For RESULT_NOT_WRITTEN: why scoring the answers or writing the result failed. null for any other code, and when it is not known.',
          {
            stage: string('SCORING or WRITING_RESULT.'),
            cause: string(
              'RESULT_CHECK_FAILED (issues say where), SCORES_MISSING, RUN_FILES_MISSING, STORAGE_UNAVAILABLE (continuing it usually writes the result) or OTHER.',
            ),
            issueCount: number('RESULT_CHECK_FAILED: how many problems the check found.'),
            issues: array(
              'RESULT_CHECK_FAILED: the first 20 problems, as the file and the place in it.',
              object('One problem.'),
            ),
          },
        ),
      }),
      stages: array('Calls and spend per kind of call so far.', object('One stage.', callCounts)),
      sides: array(
        'The same calls per model and settings.',
        object('One model and setting.', {
          model: string("The provider's name for the model."),
          reasoningEffort: nullableString('The reasoning effort, if any.'),
          ...callCounts,
        }),
      ),
      stops: array(
        'Settings that send no more requests of a prompt, and why. Their other prompts carry on.',
        object('One stop.', {
          promptKey: string('The prompt, by its key.'),
          promptIndex: number("The prompt's place in run.prompts."),
          reason: string('Why it stopped, such as REJECTED_BY_MODEL.'),
        }),
      ),
      stageResults: array(
        'Per stage that has ended, what it found, as figures. Scenario generation also lists drops: per agent prompt, the scenarios Roark wrote and dropped, by reason.',
        object('One stage.'),
      ),
      answerRerunAnswers: array(
        'The answers whose re-run a confirmed cost starts now, with answer_model_migration_question and confirmedRerunUsdMicros.',
        object('One answer to one open question.', {
          questionId: string('The question.'),
          answerId: string('The answer.'),
        }),
      ),
    },
  ),
  result: nullableObject('The result. null while there is none.', {
    phase: string(
      'MEASURED: the settings were compared as they are. REWRITTEN: prompt changes were also written and tested, and at least one was kept. Roark tries them on every run of a project where they are on, without being asked.',
    ),
    statusNote: nullableString(
      'How a run that stopped short stopped, and whether it went on past a stop: carried itself on at its time limit, or was continued by a member. null when it did neither.',
    ),
    evidence: nullableString(
      'What the verdict rests on, which is not always all that ran. RECORDED_REQUESTS_ONLY: replayed recorded requests, and no model is recommended; simulated conversations may still have been played and graded, and verdict.summary then says why none counted. RECORDED_REQUESTS_AND_SIMULATION: they count too. null for an imported result.',
    ),
    verdict: object('The verdict, its headline and its paragraph.'),
    currentModel: object('The model in use.'),
    candidates: array('Each setting compared, with its outcome.', object('One setting.')),
    parts: array('Each part of the pipeline with its verdict and per-check figures.', object('One part.')),
    comparison: nullableObject('The model in use against itself and each setting, in total and per prompt.'),
    resultVersion: string('Names this result. answer_model_migration_question takes it as resultVersion.'),
    openQuestions: array(
      'What only the customer can decide, each with its possible answers. Answered with answer_model_migration_question, or on the result page in the Roark app. An answer that needs new runs has rerun: its estimate, and lowUsdMicros to highUsdMicros it may cost.',
      object('One question.'),
    ),
    downloads: array(
      'The files the result page offers to download. get_model_migration_download gives a link to one.',
      object('One file.', {
        kind: string('Which file. get_model_migration_download takes it as kind.'),
        label: string('What the page calls it.'),
        description: nullableString(
          'What the file holds, as the page says it. null when the page says nothing.',
        ),
        fileName: string('The file name.'),
        url: string(
          'The API route that gives a link to the file. It needs the API key, so it is not one to give the customer: get_model_migration_download returns the link to give them.',
        ),
      }),
    ),
  }),
  decisions: nullableObject(
    "The answers given to the result's open questions. null while there is no result.",
    {
      questions: array(
        'One per open question: the current answer (null while open), with its state and any re-run, and its history. answer.rerun.notKeptReason is set when a re-run it started ended without a result to keep: the earlier result stands.',
        object('One question.'),
      ),
      effectiveVerdict: object(
        'The verdict for the answers given so far. basis RESULT: the result itself. ANSWERS: the outcome they match. WAITING_ON_RERUN: an answer waits on a re-run.',
      ),
      progress: object('How many are answered, of how many, and how many wait on a re-run.'),
    },
  ),
});

const money = {
  lowUsdMicros: nullableUsd("What the customer pays, low. null while Roark's charge is not set."),
  highUsdMicros: nullableUsd("What the customer pays, high. null while Roark's charge is not set."),
};

export const modelMigrationOutputSchemas = {
  listModels: single(
    object('The models a migration can be started with.', {
      maxSettingCount: number('The most settings one migration can compare.'),
      models: array(
        'Every model, including ones that cannot be used, with blockedReason.',
        object('A model.', {
          model: string("The provider's name. Send this, never name."),
          name: string('Display name.'),
          reasoningEfforts: array(
            'Reasoning efforts it takes.',
            object('A reasoning effort.', {
              reasoningEffort: string('As the provider spells it, such as low.'),
              needsResponsesApi: boolean('Whether it can only be asked for on the Responses API.'),
            }),
          ),
          defaultReasoningEffort: nullableString('Its default reasoning effort, if any.'),
          canBeCurrent: boolean('Whether it can be named as the model in use.'),
          canBeTested: boolean('Whether it can be a candidate.'),
          deprecated: boolean('Whether the provider has deprecated it.'),
          blockedReason: nullableString('Why it cannot be used, such as NO_PRICE or NO_ACCESS.'),
        }),
      ),
    }),
  ),
  estimate: single(
    object('What the migration would cost with these choices, and what stops its start.', {
      chargeSet: boolean("false while Roark's charge is not set: a start is refused."),
      totalCallCount: number('Calls the run would make.'),
      modelCostLowUsdMicros: usd("Model cost of the whole run at the providers' prices, low."),
      modelCostHighUsdMicros: usd("Model cost of the whole run at the providers' prices, high."),
      totalLowUsdMicros: nullableUsd('What the customer pays for the run, low.'),
      totalHighUsdMicros: nullableUsd(
        'What the customer pays for the run, high: the most it can be charged, and the cap to start with.',
      ),
      settings: array(
        'Each candidate, in the order given.',
        object('One candidate.', {
          model: string("The provider's name for the model."),
          reasoningEffort: nullableString('The reasoning effort, if any.'),
          helperReasoningEffort: nullableString(
            'The effort for router, guard, signal and filler prompts. null: the same as reasoningEffort.',
          ),
          problem: nullableString('Set for a setting that cannot be run. It costs nothing.'),
          ...money,
        }),
      ),
      problems: array('What stops a start with these choices. Empty: it can start.', string('A problem.')),
      unnamedRecordedNames: array(
        'Recorded names Roark does not know that namedModels does not name. Their requests run as currentModel.',
        string('A recorded name.'),
      ),
      suggestedNamedModels: array(
        "Roark's guess for recorded names it does not know, in the shape namedModels takes. A guess until the customer confirms it.",
        object('One guess.', {
          recordedName: string('The name as the recordings spell it.'),
          model: string("The provider's name for the model Roark guesses it is."),
        }),
      ),
      simulationQuestions: array(
        'Guesses about the recordings that a run simulates on only once the customer confirms them, answered in simulationAnswers on start_model_migration.',
        object('One question.', {
          id: string('Send as simulationAnswers[].questionId.'),
          kind: string('What the guess is about, such as HANDOVER or SIGNAL_RECORD.'),
          question: string('The question in words, with what the recordings show.'),
        }),
      ),
      creditBalanceUsdMicros: nullableUsd(
        "The organization's spendable credit. null for a key without billing:read, the permission GET /v1/usage needs too.",
      ),
      creditCoversCap: nullableBoolean(
        "Whether the organization's spendable credit holds totalHighUsdMicros, the top of the estimate and the cap to start with: start_model_migration with a cap the credit does not hold is refused for credit. It does not answer for a lower cap: false means only that the top is more than the credit. A yes or no with no amount, for a credential that may start a migration; the balance itself (creditBalanceUsdMicros) needs billing:read. null for any other credential, and while chargeSet is false.",
      ),
      creditNotShownReason: nullableString(
        "Why creditBalanceUsdMicros and creditCap are null. BILLING_READ_REQUIRED: this credential does not have billing:read; creditCoversCap still answers for a credential that may start a migration. The balance itself is on the Billing page of the organization's settings in the Roark app, for the organization's Owners and Admins and members given billing access. null when they are not withheld.",
      ),
      handoverToSelfPromptKeys: array(
        'The agent prompts a simulation plays with a hand-over tool that can name the agent already speaking. Not empty: askTheCustomer asks what the platform does then, for platformAnswers.handoverToSelf on start_model_migration. Empty when the run would not simulate.',
        string('A prompt key.'),
      ),
      replaySetCheckOutOfDate: boolean(
        'The set was checked by an earlier version of the check and could not be checked again: its file is gone, or a migration has used it. What this estimate counts may be out of date. Upload the file again for a current check.',
      ),
      duration: nullableObject(
        'Roughly how long a run with these choices takes, from the calls each included stage makes. A guide, not a limit: simulation and the stages counted at their most vary from run to run. Tell the customer before a start. null when the estimate counts no call.',
        {
          lowSeconds: number('The shorter end of how long a run of this size takes.'),
          highSeconds: number('The longer end of how long a run of this size takes.'),
          segmentSeconds: number(
            'How long one stretch of a run lasts (9 hours). A longer run goes on by itself after each stretch, with the same cap, up to 3 times; see run.timeLimitStop on get_model_migration.',
          ),
        },
      ),
    }),
    {
      askTheCustomer: array(
        'What only the customer can say before a start, one question each. Put each to the customer and send their answers on start_model_migration in simulationAnswers, namedModels, platformAnswers.handoverToSelf and noCallerDetailsConfirmed, as each question says. The last one, every time, asks them to confirm that the recordings hold no caller details.',
        string('One question, with how to send its answer.'),
      ),
      creditNote: nullableString(
        "Whether the organization's credit covers the cap to start with, or what to do when this credential cannot tell, in words to pass on. null while chargeSet is false, and when the estimate has no top to check.",
      ),
    },
  ),
  createReplaySet: single(
    object('The new set, waiting for its file, and where to send it.', {
      replaySet,
      upload: object('Where and how to send the file: one PUT of the whole file as the body.', {
        url: string('The signed link to send the file to.'),
        method: string('PUT.'),
        headers: object('Send exactly these headers. Any other size or type is refused by the link.'),
        expiresAt: string('When the link stops working, 15 minutes after it was made, ISO 8601.'),
      }),
    }),
    {
      curlCommand: string(
        'A ready command that sends the file to the link. Replace the file path if it is not the one shown.',
      ),
      nextSteps: array('What to do after the upload, or instead of it.', string('One step.')),
    },
  ),
  replaySet: single(replaySet),
  listReplaySets: single(array('Submitted sets, newest first, whatever their status.', replaySet)),
  listMigrations: {
    type: 'object',
    properties: {
      data: array('Migrations on this page, newest first.', migration),
      pagination: object('Paging state for this list.', {
        hasMore: boolean('Whether more rows follow this page.'),
        nextCursor: nullableString('Pass as after to get the next page. null on the last page.'),
        total: number('Migrations in the project across all pages.'),
      }),
    },
    required: ['data'],
  } satisfies OutputSchema,
  migration: single(migrationDetail),
  downloadLink: single(
    object('A link to one of the files a result offers.', {
      url: string(
        'The file. Needs no credential, and works until expiresAt: give it to the customer as it is.',
      ),
      fileName: string('The file name.'),
      expiresAt: string('When the link stops working, five minutes after it was made, ISO 8601.'),
    }),
  ),
};
