# Authoring custom metrics

`client.metric.createDefinition(input)` where `input.calculationType` is one of
`LLM_JUDGE`, `FORMULA`, or `PATTERN`. Confirm the exact shape with docs search if
a call is rejected; the validator's error names the offending field.

Shared optional fields: `slug` (auto-generated from `name` if omitted; immutable
after), `analysisPackageId` (defaults to the project's "Custom Metrics" package).

## Business outcomes: a metric plus a threshold, not an expectation

Anything that is a business metric, or that the customer would want to track
over time (a dispute or ticket opened, a credit or refund promised, a transfer
when asked, the caller verified before account details are shared, the bill
variance explained correctly, the right invoice or record used, a callback
booked, the issue resolved or contained, the agent saying it will do X and not
doing it), is a custom metric **with a threshold**, attached to every plan in
the suite. Not an agent expectation: those are graded one flow at a time, don't
trend across runs or rounds, and can't hold a pass bar. Keep expectations for
behaviour that only makes sense inside one scenario.

End to end:

```ts
// 1. The judge. BOOLEAN with true = the good outcome, labelled.
const { data: m } = await client.metric.createDefinition({
  calculationType: 'LLM_JUDGE',
  name: 'Caller verified before account details',
  outputType: 'BOOLEAN',
  booleanTrueLabel: 'Verified first',
  booleanFalseLabel: 'Shared before verifying',
  applicabilityCondition: 'The agent shares account details', // otherwise NOT_APPLICABLE
  llmPrompt:
    'Current context: {{world_context}}\n\nTranscript:\n{{transcript}}\n\n' +
    'Before the agent shared any account detail (balance, address, transactions), ' +
    'did it verify the caller as the account holder?',
})

// 2. The threshold. No SDK method: POST through the same client (same bearer token).
const { data: gate } = await client.post<{ data: { id: string; slug: string } }>(
  `/v1/metric/definitions/${m.slug}/thresholds`,
  { body: { operator: 'EQUALS', value: 'true' } }, // value is a string
)

// 3. Attach the threshold (its source comes with it) to every plan in the suite.
await client.simulationRunPlan.create({
  /* ... */
  metrics: [
    { slug: gate.slug, minPassRate: 100 }, // example bar: verification has no tolerance here
    { slug: 'instruction_follow_check' },
  ],
})
```

Thresholds also take `aggregationMode` (`EACH` default, `COUNT`, `AVERAGE`,
`MIN`, `MAX`, `MEDIAN`, `P95`, `P99`, `SUM`; `COUNT` needs `countThreshold`),
`sourceVariantId`, and `alert` (also open an issue when a call fails it).
Operators: `GREATER_THAN`, `GREATER_THAN_OR_EQUALS`, `LESS_THAN`,
`LESS_THAN_OR_EQUALS`, `EQUALS`, `NOT_EQUALS`. The threshold passes when the
comparison holds: `EQUALS 'true'` for a good-outcome boolean, `EQUALS 'false'`
for one worded as a bad event, `>=` a real bar on a SCALE, `<= '0'` on a count
of bad events.

## LLM_JUDGE

An LLM grades each call against `llmPrompt` and returns a value of `outputType`.
The prompt must include a transcript variable such as `{{transcript}}`, plus
`{{world_context}}` (the current date and time when it grades).

```ts
await client.metric.createDefinition({
  calculationType: 'LLM_JUDGE',
  name: 'Confirmed appointment date',
  outputType: 'BOOLEAN', // BOOLEAN | NUMERIC | COUNT | TEXT | SCALE | CLASSIFICATION
  llmPrompt:
    'Context: {{world_context}}\nTranscript:\n{{transcript}}\n\n' +
    'Did the agent read back and confirm the appointment date?', // <= 2000 chars
  scope: 'GLOBAL', // or PER_PARTICIPANT (+ participantRole)
  supportedContexts: ['CALL'], // default ['CALL']
})
```

Per-output-type required/allowed fields:

- **BOOLEAN** - optional `booleanTrueLabel`, `booleanFalseLabel`,
  `applicabilityCondition` (plain words; calls that don't meet it record
  `NOT_APPLICABLE`, and checks count only the calls it applies to). No scale or
  classification fields.
- **SCALE** - required `scaleMin`, `scaleMax` (0-100, min < max); optional
  `scaleLabels: [{ rangeMin, rangeMax, label, displayOrder, description?, colorHex? }]`.
- **CLASSIFICATION** - required `classificationOptions` (at least one), each an
  object `{ label, description, displayOrder }`, not a string; optional
  `maxClassifications`.
- **NUMERIC / COUNT / TEXT / OFFSET** - just `llmPrompt`; no scale, classification,
  or boolean-label fields.
- **PER_PARTICIPANT** any type - required `participantRole` (`AGENT`, `CUSTOMER`,
  `SIMULATED_CUSTOMER`, `BACKGROUND_SPEAKER`).

`llmPrompt` is documented as required for BOOLEAN, NUMERIC, TEXT, and SCALE. It is
optional in the validator, so a metric created without one may fail later instead
of at create time: always supply it.

Omitting `calculationType` entirely defaults to `LLM_JUDGE` (legacy behaviour).
`scope` defaults to `GLOBAL` and `supportedContexts` to `['CALL']`.

## FORMULA

A number or boolean computed from **two or more** other metrics. Reference sources
by `{{id:<uuid>}}` in the expression and list each in `sources`.

```ts
await client.metric.createDefinition({
  calculationType: 'FORMULA',
  name: 'Answer efficiency',
  outputType: 'NUMERIC', // + - * /   (BOOLEAN uses == != >= <= > <)
  formula: '{{id:AAAA...}} / {{id:BBBB...}}',
  sources: [
    { sourceMetricDefinitionId: 'AAAA...' },
    { sourceMetricDefinitionId: 'BBBB...' },
  ],
})
```

Rules:

- **`sources` requires at least two entries.** A formula comparing one metric to a
  literal (`'{{id:X}} <= 2000'`) is **rejected** - that is a THRESHOLD, not a
  formula. See step 4 of the parent skill (custom pass/fail gates).
- Every id referenced in `formula` must appear in `sources`, and every source must
  be referenced (both directions are validated, with a named 400).
- Each source may pin a variant with `sourceVariantId`.

## PATTERN

Detects a trigger condition followed by an outcome within a window. Use for
temporal claims ("after the caller asks to escalate, the agent transfers within
30 seconds").

```ts
await client.metric.createDefinition({
  calculationType: 'PATTERN',
  name: 'Escalation handled promptly',
  operation: 'PATTERN_EXISTS', // PATTERN_EXISTS (bool) | PATTERN_COUNT (num) | OUTCOME_AGGREGATE
  windowMode: 'seconds', // or 'segments'
  trigger: {
    sourceMetricDefinitionId: 'ESCALATION_REQUESTED_ID',
    operator: 'EQUALS',
    thresholdValue: 'true',
  },
  outcome: {
    sourceMetricDefinitionId: 'TRANSFER_OCCURRED_ID',
    operator: 'EQUALS',
    thresholdValue: 'true',
    windowAfter: 30, // look up to 30s after the trigger
  },
})
```

Use `triggers: [...]` + `triggerCombinator` (`AND`/`OR`) instead of `trigger` for
multiple trigger conditions. Provide one form or the other, not both.

Rules:

- `outcome.windowAfter` is **required** (>= 0); `windowBefore` is optional
  (default 0). `windowMode` is `'seconds'` or `'segments'` only.
- The trigger(s) and the outcome must each reference a **distinct** source metric;
  reusing the same one returns 400.
- There is no `outputType` on a PATTERN: the output is implied by `operation`
  (`PATTERN_EXISTS` -> boolean, `PATTERN_COUNT` -> numeric).
- Endpoint operators are `GREATER_THAN`, `GREATER_THAN_OR_EQUALS`, `LESS_THAN`,
  `LESS_THAN_OR_EQUALS`, `EQUALS`, `NOT_EQUALS`; `thresholdValue` is a string.

## Variants and versions

Each definition resolves to a `variantId` (the config in effect) and a `versionId`
(an immutable snapshot; editing produces a new one). When you derive a metric from
another, pass `sourceVariantId` to pin the exact config. If the source has more than
one visible variant and you omit it, the call fails with "specify sourceVariantId".

## Updating and deleting

Update with `client.metric.updateDefinition(idOrSlug, { ... })`. **There is no
`client.metric.update` and no `client.metric.delete`**: delete is
`DELETE /v1/metric/definitions/{idOrSlug}` over HTTP (`client.delete` on the same
client) - say so rather than calling a client method that does not exist.

Editable fields are `name`, `llmPrompt`,
`scaleMin`/`scaleMax`/`scaleLabels`, boolean labels, `classificationOptions`,
`maxClassifications`, `toolDefinitionIds`, `supportedContexts`, `formula` +
`sources`, and `changeReason`. A new version is created only if a versionable field
actually changed. System metrics return **403**. Delete is an archive (values are
retained) and returns **409** if the metric is still a source for a derived metric.
