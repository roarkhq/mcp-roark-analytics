---
name: "flow-sequences"
description: "Flow sequences - ordered flows one simulated customer goes through, one conversation after another - when to use one, the rules that hold within a sequence run, and how a run reports sequences that stopped."
---

<!-- Synced from https://github.com/roarkhq/app-roark-analytics/tree/main/src/packages/roark-concepts. Do not edit here: edits are overwritten by the next sync. -->

# Flow sequences

A flow sequence is an ordered list of flows that one simulated customer goes
through, one conversation after another: book an appointment, then move it, then
cancel it. It lives on a run plan next to the plan's plain flows, and a plan can
hold both.

## When to use one

Plain flows on a plan are independent test cases. The queue starts them in any
order, and with iterations and concurrency the "move my appointment" call can
dial before that customer's booking exists, which makes the test worthless. Use
a sequence whenever a later conversation depends on what an earlier one left
behind in the agent's systems: a booking, a ticket, an order, an account change.

Use plain flows when the conversations stand alone. A sequence of one step is a
plain flow, so a sequence needs at least two.

## What a sequence holds

- **Steps**, 2 to 10. Each step runs one flow, either its happy path or one
  named edge case, and may set variables of its own. The same flow may appear
  in more than one step.
- **Customers**, up to 50. A customer is a persona, an optional label for the
  results, and variable values (an account number, a name). Every step of that
  customer's run is played by that persona with those values. With no customers
  listed, the sequence runs as the first step's persona.
- **`waitBetweenStepsSeconds`** (0 to 900, default 0): the pause between one
  step's conversation ending and the next one starting.
- **`onStepFailure`**: `STOP` (the default) or `CONTINUE`.
- Optionally an iteration count of its own, instead of the plan's.

A plan holds up to 20 sequences. Variable values layer: a customer's value
wins over the step's, both win over the plan's, and values supplied when the run
starts win over all of them. A sequence cannot be combined with a property
comparison (a sweep).

## The rules within one sequence run

A **sequence run** is one customer going through one sequence once (one
iteration, against one agent endpoint). Every rule below holds per sequence run.

- **Strict order.** Step 2 never starts before step 1's conversation has ended,
  plus the wait. Nothing overtakes: not another step, not a retry, not a later
  iteration of the same customer.
- **One caller number.** Every step of a sequence run calls from the same
  number. A persona with a pinned number uses the pin; otherwise the first step
  takes a number from the pool and the run holds it for its remaining steps. If
  that number is busy, the step waits for it rather than switching numbers.
  Across iterations the number may change; reusing the previous iteration's
  number is best effort, not a guarantee.
- **One customer at a time.** Runs of the same customer never overlap.
  Different customers run in parallel.
- **Concurrency and iterations count sequence runs**, not calls. With
  `maxConcurrentJobs` at 2, at most two sequence runs are in flight, whatever
  step each is on. A run waiting between steps keeps its slot.
- **A failed check never stops a sequence.** Checks grade a conversation after
  it ends; a booking can succeed on a call that fails a tone check. Only whether
  the conversation happened decides what comes next.
- **A step that does not complete stops the sequence by default.** "Did not
  complete" means the conversation did not properly happen: no answer, busy,
  declined, the agent never spoke, the call hit its maximum duration, it was
  invalidated, timed out or cancelled. Under `STOP` the remaining steps of that
  sequence run are skipped and never dial. Under `CONTINUE` they run anyway. A
  step is retried only when the agent never spoke: that retry is the same step,
  so the sequence waits for its last attempt before deciding. A step invalidated
  for any other reason is decided when its call ends, and is not retried.

## Counting calls

A sequence has customers x steps x iterations test cases per agent endpoint.
Three customers through three steps with four iterations is 36 test cases.
Steps skipped after a stop place no call, so a run can place fewer calls than it
has test cases. Retries can place more: with `maxInvalidatedRetries` on, a step
where the agent never spoke is called again, up to that many extra calls per
test case (see the run-plans concept).

## How a run reports sequences

A run lists one entry per sequence run, with its status, its steps and each
step's outcome:

- **Sequence run status:** `PENDING` until its first step starts, `RUNNING`,
  `COMPLETED` when every step ran, `STOPPED` when a step did not complete and
  the rest were skipped (with the step it stopped at and a one-line reason such
  as "Step 2 did not complete: no answer."), `CANCELLED` with the run.
- **Step outcome:** `WAITING`, `IN_PROGRESS`, `COMPLETED`, `DID_NOT_COMPLETE`,
  `SKIPPED`.
- **A summary** counts sequence runs by status, plus the number of skipped
  steps.

Two things read differently from plain flows:

- **A skipped step is a cancelled simulation job marked as skipped.** It has no
  call and no caller number. Do not read every cancelled job in a run with
  sequences as "someone cancelled it": the skipped marker tells the two apart.
- **A stopped sequence shows in the run, not only in the verdict.** A plan with
  checks fails incomplete coverage when a sequence stops, because the skipped
  steps still count as expected calls with no values. A plan without checks has
  no verdict, so the sequence summary is where a stop shows. A run whose every
  sequence stopped, and which has no plain flows, reads as failed.

## Grading a sequence

Every step is an ordinary call, so every metric and check on the plan grades it
like any other call. A check passes a sequence run when every step it graded
passed it, and has no verdict on a sequence run where it graded no step. The
run results give that roll-up per sequence run, for every check of the run.

**Memory Accuracy** (`memory_accuracy`, with the check `memory_accuracy_check`)
asks what plain metrics cannot: did the agent remember this customer's earlier
calls correctly? It grades every call after the first, reading the earlier calls
of the same sequence run and grading only the current call, as Kept or Broken.
Each finding is labelled:

- **Forgot**: the agent did not use something it should already know. It asked
  again for something the customer gave in an earlier call, made them redo work
  an earlier call completed, or did not bring up or act on an earlier call's
  outcome when this call depended on it (a follow-up call that does not know
  what the previous call suggested).
- **Wrong record**: the agent acted on, or read back, a different or outdated
  booking, order or set of details than the earlier calls left.
- **Contradicted**: the agent said something that conflicts with an earlier
  call, with nothing in between explaining it.

It is one metric because contradicting an earlier call is a memory error too:
the agent remembered it wrongly. The label says which kind it was. A defect is
reported once: when the agent asserts or acts on something wrong, the finding
is Wrong record or Contradicted, not also Forgot. "Your appointment is Thursday"
when it was booked for Tuesday is one Contradicted finding; asking which day the
appointment is would be Forgot.

Not findings: asking for identity details again to verify the customer,
confirming a stored detail, a change the customer asked for, and anything the
simulated customer gets wrong. **The simulated customer remembers nothing from
one step to the next**, so it may repeat itself or give a different detail; only
the agent is graded.

It is not applicable, and not billed, on a first step, on a call outside a
sequence, on a step whose earlier steps all did not complete, and on a call
where nothing depended on the earlier calls. A step that did not complete under
`CONTINUE` is shown to the judge as a call that never took place, so the agent
is not blamed for what it would have established. Like any judged metric it is
billed per minute of each later call that gets Kept or Broken. It is
simulation-only, and is not attached automatically: add it, or its check, to the
plan, or start from the **Memory across conversations** template
(`memory-across-conversations`), which attaches it with its check, needs at
least one sequence and takes no plain flows (`plainFlows: NONE`): a flow outside a
sequence would have nothing to be graded against. The template creates no flows:
which conversation depends on which is for the author to say.

## Order across customers and iterations

The guarantee is within a sequence run. Different customers interleave freely,
and a customer's iterations need not run in iteration order: iteration 4 may
finish before iteration 2 starts. They never overlap.
