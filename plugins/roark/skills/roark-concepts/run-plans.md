---
name: "run-plans"
description: "The simulation run plan - what it binds together, how variant selection and iteration multiply into real calls, and what a run snapshots when it starts."
---

<!-- Synced from https://github.com/roarkhq/app-roark-analytics/tree/main/src/packages/roark-concepts. Do not edit here: edits are overwritten by the next sync. -->

# Simulation run plans

The run plan is the central object: a reusable test suite binding _who_ is
called, _what_ conversations happen, and _how the result is graded_. Running one
produces a job, which expands into many real calls.

## What a plan must bind

- **At least one agent endpoint.** This is what gets called; a plan without one
  has nothing to dial.
- **Conversations**: flow selections (the modern path), flow sequences, or
  scenarios (legacy). At least one of them. A flow sequence runs flows in order
  for one customer (book, then move, then cancel); see the flow-sequences
  concept.
- **Grading**: metrics, evaluators, or the metrics the selected flows already
  own. A plan that grades nothing runs calls and tells you nothing.

Personas are optional on a flow-based plan, because flows carry their own
personas per variant.

## Configuration that shapes the run

`direction` (inbound or outbound) decides who places the call. `iterationCount`
repeats the whole matrix. `maxConcurrentJobs` governs how many calls are in
flight at once, capped by the account quota. `executionMode` chooses between
running in parallel, serialising within the plan, or serialising across the whole
project. `maxSimulationDurationSeconds` and `silenceTimeoutSeconds` bound a
single call, and `endCallPhrases` / `endCallReasons` decide when a call is
finished.

Iterations lengthen the queue; they do not raise peak load. Concurrency governs
load, which is why a long soak test is a legitimate configuration rather than an
accident.

`callsPerSecond` (0.01-10, optional) sets the arrival rate instead: the most
conversations the run starts per second, fractional allowed (0.2 is one every
5 seconds). `rampUpSeconds` (0-3600, optional) climbs the rate linearly from 0
over that many seconds. Without a rate, calls start as fast as concurrency
allows. With one, `maxConcurrentJobs` still applies on top, so the run achieves
the lower of the two: the rate holds only while calls last under
`maxConcurrentJobs / callsPerSecond` seconds. Phone calls past the run's opening
ones start only as fast as new capacity warms, about 25 a minute, so a phone
run above that rate can fall below it. A finished run reports the rate it
achieved as `dialRate.achievedCallsPerSecond`, beside the target.

A rate the project's concurrency limit could only hold with calls under 30
seconds is refused when the plan is saved: `callsPerSecond` may not exceed
that limit (the project's quota, never above the fleet's 250) divided by 30.
At a limit of 25, the fastest accepted rate is 0.83 calls per second.

## Retrying invalidated calls

`maxInvalidatedRetries` (0-3, default 0) is opt-in. A conversation is invalidated
when it cannot be scored: the agent under test never responded (it answered a
call and never said a word, or never replied in a chat), a strict flow went off
script at a step that invalidates the call, the call ended before a stage its
flow requires, or an issue on Roark's side affected it. With retries on, its test
case runs again, up to that many more times. Failed checks are never retried.

A retry after the agent never responded waits `noResponseRetryBackoffSeconds`
(30-600, default 90): the agent may still be starting up, and silences come in
bursts (a callee out of capacity), so redialling at once mostly lands in the same
burst. Every other retry starts straight away.

`maxNoResponseRetries` is the retired name of the setting. It is still accepted
(0-10) and read as `maxInvalidatedRetries` capped at 3; responses return both.

- **Each retry is a new call.** A plan retrying N times can place up to N + 1
  calls per test case, so the cap bounds the spend at 4x the planned calls. A
  retry is billed like any call, except that calls invalidated because nobody
  spoke, or by an issue on Roark's side, are never charged.
- **One budget per test case.** Retries for every reason count against the same
  setting.
- **Invalidated attempts stay visible.** Every attempt is its own simulation job
  with its own call; a retry links back to the attempt it replaced and carries its
  attempt number. Nothing is overwritten.
- **A flow sequence step is retried only when the agent never spoke.** The
  sequence decides a step as soon as its call ends, so a step invalidated for
  any other reason counts as a step that did not complete, under the sequence's
  `onStepFailure`.
- **The run waits for its retries.** A retry not yet dialled is a
  `RETRY_SCHEDULED` job, and the run does not settle until every test case has a final
  attempt. A run with scheduled retries is waiting, not stuck.
- **The never-spoke verdict is judged on each test case's last attempt.** A
  silent call a retry later got through on does not count against the agent's
  availability; the verdict still reports every silent attempt alongside.

## Variant selection, and why it is never defaulted

Each flow attached to a plan says which of its variants should run: every
variant, only the default, every non-default variant, or a named set.

**This is deliberately not defaulted.** Each variant it resolves to is a real
phone call that costs real money, so treating a forgotten field as "all variants"
would let an omission spend, and spend more every time somebody adds a variant
later. An unstated selection is an error, not an assumption.

An attachment can override the persona a variant runs as, pin `{{variable}}`
values, and override the iteration count - each at the attachment level (applying
to every variant it resolves) or per variant. This is how one flow fans out
across languages, and how a run weights volume toward the flows that matter
instead of splitting iterations evenly.

The iteration override is the one piece of that the public API does not carry.
`iterationCountOverride` is reachable from the dashboard and the internal GraphQL
API; the customer API's flow entries expose only the persona override and
variables. Over the SDK, `iterationCount` is plan-level and multiplies every
selected variant equally, so weighting volume toward particular flows means a
second plan rather than a heavier count on one attachment.

## The multiplication

A run expands **persona x source or variant x endpoint x iteration** into
individual simulation jobs, each placing one real call through a provider.

Compute and state that product _before_ starting a run. Two variants, three
personas and five iterations is thirty calls, and nothing in the plan makes that
number visible unless someone works it out.

A flow sequence adds **customer x step x endpoint x iteration** on top. Its
iterations and the plan's concurrency count whole sequence runs, not calls.

## Runs snapshot the plan

Starting a run freezes what it used: personas, endpoints, flows and metrics are
snapshotted at that moment. Editing any of them afterwards does not change a run
that has already started or retroactively alter results. This is what makes two
runs of the same plan comparable, and why re-running is how you pick up a change.

A run carries a human-readable number rendered like `SR-42`.

## Templates

A plan can be seeded from a run template, which pre-attaches the metrics, the
pass/fail checks and the flows that suit a testing goal. See the templates
concept.
