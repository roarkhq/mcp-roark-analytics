# Config-as-code resource kinds

Every resource is one object in `bundle.resources` with a `kind` and a `name`
(the identity: `configKey = <kind>/<name>`). Cross-references are by name. Field
shapes below are the essentials; confirm the full set with docs search or the
Roark config DSL docs, and prefer omitting optional behavioral fields (they
default to complete, sensible values).

Every `name` must match `/^[a-z0-9][a-z0-9-_.]*$/` - lowercase, starting
alphanumeric. `Frontdesk` and `front desk` are both invalid.

## agent

Agents declare their **endpoints** here; this is the only way config-as-code
creates the phone endpoints simulations target.

```ts
{ kind: 'agent', name: 'frontdesk', description: 'Inbound reception line',
  customId: 'crm-42',
  endpoints: [
    { name: 'main-line', value: '+15551234567',
      direction: 'INCOMING', // INCOMING | OUTGOING | INCOMING_AND_OUTGOING
      environment: 'production' },
  ] }
```

## persona

Required: `name`, `language`, `accent`, `gender`. Everything else (speech and
behavioral knobs, `displayName`, idle handling) defaults just like the imperative
create (see `author-personas-flows/references/personas.md`).

```ts
{ kind: 'persona', name: 'frustrated-caller', language: 'EN', accent: 'US', gender: 'FEMALE',
  backstoryPrompt: 'Has been on hold twice already and wants a refund' }
```

## flow (improv)

References agents, personas, and environments **by name**. `agents` (min 1) and
`happyPath` are both **required**, and the happy path's `persona` and `environment`
are required within it.

```ts
{
  kind: 'flow', type: 'improv', name: 'frustrated-rebooking',
  title: 'Frustrated rebooking',
  agents: ['frontdesk'],                 // required, at least one
  expectations: ['confirms the new time'],
  happyPath: {                           // required
    persona: 'frustrated-caller',         // required
    environment: 'quiet-office',          // required, must already exist
    title: 'Standard rebooking',
    prompt: 'Caller wants to move an existing booking',
  },
  edgeCases: [
    { name: 'wrong-number', prompt: 'Caller has the wrong business',
      persona: 'confused-caller' },       // omit to inherit the happy path's
  ],
}
```

## flow (scripted)

Sends a **`graph`** (required, min 1 step) instead of a happy path and edge cases;
`agents` is **optional** here (the opposite of improv).

```ts
{
  kind: 'flow', type: 'scripted', name: 'billing-ivr',
  branchingMode: 'DETERMINISTIC',        // or ADAPTIVE
  graph: [
    // the next step nests inside the previous one; siblings are branches
    { type: 'CUSTOMER_FIRST_MESSAGE', content: 'Hi',
      steps: [
        { type: 'AGENT_TURN', content: 'Press 1 for billing.',
          steps: [{ type: 'CUSTOMER_DTMF', dtmfDigits: '1', ref: 'after-1' }] },
      ] },
  ],
}
```

Step `type` is one of `AGENT_TURN`, `AGENT_DTMF`, `CUSTOMER_TURN`,
`CUSTOMER_FIRST_MESSAGE`, `CUSTOMER_SILENCE`, `CUSTOMER_DTMF`, `VOICEMAIL`,
`SCENARIO_LINK`, carrying
`content`, `silenceDurationSeconds`, `dtmfDigits`, or `flow` as appropriate. Steps
nest via `steps` (more than one = a branch) and rejoin via `mergeInto` naming a
`ref`. There are **no UUIDs** in config: each apply replaces the whole graph. Roles
must alternate agent <-> customer along every edge. See `author-scripted-flows` for
the semantics, which are the same as the imperative graph.

## metric (custom, LLM-judged only)

Only `LLM_JUDGE` metrics are authored in config. Derived metrics
(threshold/formula/pattern) reference other metrics by id and are out of scope
here; author those with `configure-metrics`. System metrics are never defined
here, only referenced by slug in a collector.

```ts
{ kind: 'metric', name: 'refund-policy-accuracy', // == the slug, immutable
  displayName: 'Refund policy accuracy',
  type: 'BOOLEAN',                  // BOOLEAN | SCALE | NUMERIC | TEXT | CLASSIFICATION
  prompt: 'Did the agent state the 30-day refund window correctly? {{transcript}}',
  scope: 'GLOBAL',                  // or PER_PARTICIPANT (+ participantRole)
  contexts: ['CALL'] }              // CALL | SEGMENT | TURN, default ['CALL']
```

- `prompt` is **required** and should reference the `{{transcript}}` and
  `{{world_context}}` template variables.
- `scope: 'PER_PARTICIPANT'` requires `participantRole` (`AGENT` | `CUSTOMER`).
- `SCALE` **requires** both `scaleMin` and `scaleMax` (optional `scaleLabels` bands);
  `CLASSIFICATION` **requires** `options` (optional `maxSelections`). These are not
  optional extras.
- `name` (the slug), `type`, and `scope` are immutable: changing one fails the apply.
- `contexts` here is `CALL | SEGMENT | TURN` - do not confuse it with the
  `CALL | SEGMENT | SEGMENT_RANGE` enum on collected metric *values*.

### The field names differ from `client.metric.createDefinition`

This is deliberate, not a typo: the config bundle uses shorter names because a
config metric is always an LLM judge, so it has no `calculationType` to
disambiguate. Sending the imperative names to `config.apply` fails validation, and
vice versa. Translate:

| config bundle   | `client.metric.createDefinition` | note                                            |
| --------------- | -------------------------------- | ----------------------------------------------- |
| `name`          | `slug`                           | config's identity IS the slug; imperative instead derives its slug from `name` |
| `displayName`   | `name`                           | the label shown in the product; falls back to `name` when omitted |
| `type`          | `outputType`                     | same values                                     |
| `prompt`        | `llmPrompt`                      | same 2000-char cap                              |
| `contexts`      | `supportedContexts`              | same values                                     |
| `trueLabel`     | `booleanTrueLabel`               | BOOLEAN only                                    |
| `falseLabel`    | `booleanFalseLabel`              | BOOLEAN only                                    |
| `options`       | `classificationOptions`          | CLASSIFICATION only                             |
| `maxSelections` | `maxClassifications`             | CLASSIFICATION only                             |
| (implied)       | `calculationType: 'LLM_JUDGE'`   | config has no such field: it is always a judge  |

Only `scope`, `participantRole`, `scaleMin`, `scaleMax`, and `scaleLabels` are
spelled the same in both. Two asymmetries to watch:

- `participantRole` in config accepts only `AGENT` | `CUSTOMER`, while the
  imperative API also takes `SIMULATED_CUSTOMER` and `BACKGROUND_SPEAKER`. A metric
  that must be scoped to a simulated caller has to be created imperatively.
- A `classificationOptions` entry requires a `description` imperatively; in config
  it is optional and defaults to the option's `label`.

Every config-authored metric is filed under a single auto-created **"Config as
Code"** analysis package, which is where they appear in the product.

## collector (live-call metric policy)

Which metrics get collected on real calls/chats, and on which conversations.

- **`modality`** (`'call'` | `'chat'`) - required and **immutable** (changing it is
  rejected up front; make a new collector). The field is `modality`, **not**
  `conversationType`.
- `status` - `ACTIVE` (default) | `INACTIVE`. Use `INACTIVE` to park a collector.
- `metrics` - at least one metric **slug**. System and custom slugs both allowed,
  but every metric must support this collector's `modality` (a `chat` collector
  cannot reference a call-only metric).
- `filters` - optional; omit to match every conversation. A filter is an OR of
  groups; conditions within a group are AND. Each condition's discriminator field
  is **`type`**, **not** `target`: `AGENT` (a config-managed agent name),
  `CALL_SOURCE` (e.g. `VAPI`), `CALL_PROPERTY` (needs `operator` + `value`), or
  `INTEGRATION` (integration id). Operators: `EQUALS`, `NOT_EQUALS`, `CONTAINS`,
  `STARTS_WITH`, `GREATER_THAN`, `LESS_THAN`, `GREATER_THAN_OR_EQUALS`,
  `LESS_THAN_OR_EQUALS`. This is the **config-sync DSL**, translated
  server-side, and it is not the imperative SDK shape (`conditions` with
  `conditionType` / `conditionKey` / `conditionOperator` / `conditionValue`,
  metrics by id) documented in `monitor-live-calls`.

```ts
{ kind: 'collector', name: 'quality-on-frontdesk', modality: 'call', status: 'ACTIVE',
  metrics: ['call_outcome', 'sentiment_score', 'refund-policy-accuracy'],
  filters: [{ conditions: [{ type: 'AGENT', key: 'frontdesk' }] }] }
```

Because chat conversations cannot be simulated, a `modality: 'chat'` collector is
the only way to grade chat.

## simulationPlan (saved run plan)

A saved, re-runnable plan. Applying it reconciles the definition and never
starts a run. Everything is referenced by name: agents, flows, personas, metric
slugs.

- Required: `direction` (`INBOUND` | `OUTBOUND`), `agentEndpoints`
  (`[{ agent, value?, direction? }]`: a config agent's name, and its number when
  it has more than one endpoint), `maxDurationSeconds`, `metrics` (slugs), and
  `flows` or `flowSequences` (or both).
- `flows`: `[{ flow }]` for your own flow by name, or `[{ system }]` for a Roark
  flow by slug, each with `happyPath` / `edgeCases` to narrow it.
- Settings: `iterations` (not `iterationCount`), `maxConcurrentJobs`,
  `executionMode`, `endCallPhrases`, and the rest of the plan fields; `schedule`
  and `notify` are optional blocks.

### flowSequences

Ordered flows one simulated customer goes through, one call after another (see
`../../roark-concepts/flow-sequences.md`). The config vocabulary differs from the
API's: steps name flows by `flow` / `system`, customers name personas by
`persona`, `onStepFailure` is lowercase, and the per-sequence count is
`iterations`.

```yaml
kind: simulationPlan
name: booking-lifecycle
direction: INBOUND
agentEndpoints:
  - agent: frontdesk
    value: '+15551234567'
maxDurationSeconds: 300
metrics: [agent_expectations_check]
iterations: 2
maxConcurrentJobs: 2 # counts sequence runs, not calls
flowSequences:
  - name: Book, move, cancel
    steps: # 2-10, in the order they dial
      - flow: book-cleaning
      - flow: move-cleaning
      - flow: cancel-cleaning
        edgeCase: cancels-late # the edge case's name in that flow's config
    waitBetweenStepsSeconds: 30 # 0-900, after each call ends
    onStepFailure: stop # stop (default) or continue
    customers: # up to 50; omitted runs as the first step's persona
      - persona: emma-johnson
        label: Emma Johnson
        variables: { accountNumber: '10042' }
      - persona: james-ortiz
        variables: { accountNumber: '10077' }
```

In a `config.apply` bundle it is the same object under `resources`. Removing
the `flowSequences` block removes the sequences on the next apply. Pruning a
flow that a sequence step still names fails: apply refuses that delete and names
the sequence.
