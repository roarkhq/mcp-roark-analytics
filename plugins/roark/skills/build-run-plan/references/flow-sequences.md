# Flow sequences: fields, a worked example, and limits

A flow sequence runs flows **in order for one simulated customer**: book, then
move, then cancel. Read `../../roark-concepts/flow-sequences.md` first for what
it is and the rules it follows. This file is the API shape.

**SDK version.** `flowSequences` is typed from `@roarkanalytics/sdk` 9.29.0. If
the installed SDK is older and rejects the field, send the same body with
`client.post('/v1/simulation/plan', { body })` (create) or
`client.put(`/v1/simulation/plan/${planId}`, { body })` (update).

## Fields

`flowSequences` is an array on `simulationRunPlan.create`, `simulationRunPlan.update`
and the inline `plan` of `simulation.run`. A plan needs `flows` or
`flowSequences` (or both).

| field | required | default | notes |
| --- | --- | --- | --- |
| `name` | yes | | shown on the run and in results |
| `steps` | yes | | 2-10, in the order they dial |
| `steps[].id` / `steps[].slug` | one of | | the flow (your own by `id`, a Roark-curated one by `slug`) |
| `steps[].edgeCase` | no | happy path | `{ id }` or `{ slug }` of one of that flow's edge cases |
| `steps[].variables` | no | | `{{variable}}` values for this step |
| `customers` | no | first step's persona | up to 50: `{ personaId, label?, variables? }` |
| `waitBetweenStepsSeconds` | no | `0` | 0-900, from one step's call ending to the next dialling |
| `onStepFailure` | no | `STOP` | `STOP` skips the rest when a step does not complete; `CONTINUE` runs them |
| `iterationCount` | no | the plan's | runs per customer, for this sequence only |

A plan holds up to 20 sequences. A sequence can't be combined with a property
comparison. Variable values layer: customer over step, both over the plan, and
`simulation.run({ variables })` over all of them.

## Worked example: book, move, cancel for two customers

The agent under test is a dental front desk. Each customer books a cleaning, calls
back to move it, then calls back to cancel it. The steps' flows use
`{{accountNumber}}`, so each customer brings their own.

```ts
const { data: created } = await client.simulationRunPlan.create({
  name: 'Booking lifecycle',
  direction: 'INBOUND',
  agentEndpoints: [{ id: endpointId }],
  maxSimulationDurationSeconds: 300,
  metrics: [{ slug: 'agent_expectations_check' }],
  iterationCount: 2,
  maxConcurrentJobs: 2, // counts sequence runs, not calls
  flowSequences: [
    {
      name: 'Book, move, cancel',
      steps: [
        { id: bookFlowId },
        { id: moveFlowId },
        { id: cancelFlowId, edgeCase: { id: cancelLateEdgeCaseId } }, // an edge case of the cancel flow
      ],
      waitBetweenStepsSeconds: 30,
      onStepFailure: 'STOP', // the default: a step that doesn't complete skips the rest
      customers: [
        { personaId: emmaPersonaId, label: 'Emma Johnson', variables: { accountNumber: '10042' } },
        { personaId: jamesPersonaId, variables: { accountNumber: '10077' } },
      ],
    },
  ],
})
const plan = created.runPlan
// 2 customers x 3 steps x 2 iterations x 1 endpoint = 12 test cases
console.log(`This run has ${plan.testCaseCount} test cases.`)
```

Then confirm the count and start it by `planId`, as in the main skill. Say
"test cases", not "calls": steps skipped after a stop place no call, and
no-response retries, if the plan has them on, can place more.

What happens: Emma's and James's runs go in parallel (concurrency 2). Within
each, the move call starts 30 seconds after the booking call ends, from the same
caller number. If James's move call isn't answered, his cancel step is skipped
and never dials; his other iteration still runs. A failed check on Emma's
booking call doesn't stop her sequence.

Use `onStepFailure: 'CONTINUE'` only when the later steps make sense on their
own, for example a cancel call that should be handled gracefully even when no
booking exists.

## Reading a plan back

`simulationRunPlan.getByID(planId)` (and the list) always carries
`flowSequences`, `[]` when there are none. Each step comes back as
`{ id, edgeCase: { id } | null, variables? }` (slugs resolved to ids), each
customer as `{ personaId, label, variables? }`, and `iterationCount: null`
means the plan's.

## Updating

`flowSequences` on `simulationRunPlan.update` **replaces the whole list**:

- omit it to leave the sequences as they are;
- send `[]` to remove them all;
- send each sequence you keep back **with its `id`**. One sent without an `id`
  is created as a new sequence, so results stop lining up with the old one.

## Errors

- `400`: fewer than 2 or more than 10 steps, more than 50 customers or 20
  sequences, a wait over 900 s, a step naming its flow by both `id` and `slug`,
  a plan with nothing to run, `flow_sequence_with_sweep_unsupported` (a sequence
  with a property comparison), `flow_sequence_step_unresolved` (a step that does
  not resolve to exactly one conversation).
- `404`: an unknown flow or edge case slug.

## Config as code

The same sequence as YAML on `kind: simulationPlan` is in
`../../manage-config-as-code/references/resource-kinds.md`.
