---
name: roark-concepts
description: >-
  Canonical definitions of the Roark domain objects: personas, customer flows,
  scripted flows, run plans, flow sequences, templates and metrics. Read a
  concept when you need to know what a Roark object IS, which fields it has, or
  how it relates to the others, rather than how to call the API for it. The
  other Roark skills reference these files instead of restating them.
---

<!-- Synced from https://github.com/roarkhq/app-roark-analytics/tree/main/src/packages/roark-concepts. Do not edit here: edits are overwritten by the next sync. -->

# Roark concepts

Shared with the in-product assistant, so the two cannot describe the product
differently. Read the concept you need; do not read all of them up front.

| Concept | Covers |
| --- | --- |
| [`config-as-code`](./config-as-code.md) | The declarative config bundle - resources identified by name, what reconciliation does, what config cannot express, and why its field vocabulary differs from the imperative API. |
| [`flow-sequences`](./flow-sequences.md) | Flow sequences - ordered flows one simulated customer goes through, one conversation after another - when to use one, the rules that hold within a sequence run, and how a run reports sequences that stopped. |
| [`flows`](./flows.md) | Customer flows - the conversation a simulated caller has with the agent under test, in improv or scripted form, and the variants and expectations hanging off it. |
| [`metric-config-mapping`](./metric-config-mapping.md) | How a config-as-code metric maps onto the imperative metric API, checked against the translation function that performs it. |
| [`metric-setup`](./metric-setup.md) | What some metrics need to be told before they score (a pronunciation list, the tools to check, the documents to check against, a short text list), which of them score nothing without it, and what a good one looks like. |
| [`metrics`](./metrics.md) | How conversations get graded - metric definitions, pass/fail checks, collectors that run metrics on live conversations, and the chain from an abstract question to a chart. |
| [`personas`](./personas.md) | Who is calling - the reusable identity, voice and temperament of a simulated caller, and how it differs from the brief describing a single call. |
| [`run-plans`](./run-plans.md) | The simulation run plan - what it binds together, how variant selection and iteration multiply into real calls, and what a run snapshots when it starts. |
| [`scripted-flows`](./scripted-flows.md) | The step graph behind a scripted flow - node types, the DAG and role-alternation rules, branching modes, and how paths become variants. |
| [`templates-catalogue`](./templates-catalogue.md) | The run templates that ship with Roark - what each one tests, checked against the system data catalogue. |
| [`templates`](./templates.md) | Run templates - curated blueprints that map a testing goal onto a ready bundle of metrics, pass/fail checks and flows. |

A concept says what a thing is. The workflow and the SDK calls belong to the
skill that referenced it.
