---
name: "metric-setup"
description: "What some metrics need to be told before they score (a pronunciation list, the tools to check, the documents to check against, a short text list), which of them score nothing without it, and what a good one looks like."
---

<!-- Synced from https://github.com/roarkhq/app-roark-analytics/tree/main/src/packages/roark-concepts. Do not edit here: edits are overwritten by the next sync. -->

# Metric setup

Most metrics judge a conversation as it is. A few need to be told something
about the agent first: which words it must say right, which of its tools to
check, which documents its answers must come from. That is the metric's setup.

A setup is saved once in the project and reused: a run, a collector on live
conversations, and a later run can all score with the same one. Changing what a
run or a collector uses never changes the setup another one picked.

## Required or optional

Modelled wrong, this fails silently: the run finishes, every other metric has a
score, and the one that needed a setup has none.

- **Required.** Without its setup the metric has nothing to score against, so it
  scores nothing at all. A run that includes one should not start until it is set
  up or left out.
- **Optional.** Without a setup the metric scores against a sensible default
  (every tool call, the whole knowledge base, every agent line). A setup narrows
  it.

## The kinds

| Kind                | Metrics                                       | Required | Without a setup                                 |
| ------------------- | --------------------------------------------- | -------- | ----------------------------------------------- |
| Pronunciation list  | pronunciation correctness                     | yes      | scores nothing                                  |
| Tools to check      | tool call correctness, order, inputs, results | yes      | scores nothing                                  |
| Tools to check      | tool call count, made-up tool calls           | no       | checks every tool call                          |
| Knowledge documents | knowledge grounding                           | no       | checks against every ready document             |
| Phrases to skip     | voice consistency                             | no       | judges every agent line                         |
| Properties to check | property verification                         | no       | checks every custom conversation property       |
| Voicemail script    | voicemail metrics                             | no       | judges any voicemail on its own merits          |
| Screener brief      | call screening metrics                        | no       | judges the answer to a call screener in general |

## When no setup makes it score

- **Pronunciation on a chat.** The metric listens to the agent's voice. A chat
  has none, so it cannot score there whatever list it is given. Leave it out of
  a chat run rather than build a list for it.
- **Tool checks for an agent with no tools in Roark.** The per-tool checks
  score the tools they are given; an agent whose tools Roark does not know has
  none to give. Add the agent's tools first, or leave the check out.

## What a good one looks like

- **Pronunciation list.** The words a voice is likely to get wrong and a caller
  would notice: people's names, place and street names, brand and product names,
  drug names, unusual spellings. Not common words. Each word carries how it
  should sound; a suggested sound is a guess until someone who knows the word
  has checked it. Strictness says how close the agent must be: Normal suits most
  lists, Strict suits names that must be exact (drugs, legal terms), Lenient
  suits words with several accepted ways to say them.
- **Tools to check.** For a run, every tool the agent has is the useful default.
  Narrow it only to the tools a test is about.
- **Knowledge documents.** Only the documents the agent is meant to answer from;
  a document it should never quote makes the check pass answers it should fail.
- **Phrases to skip.** Lines the agent reads out that are not its own voice: a
  recorded disclaimer, hold messages.
- **Properties to check.** The values the conversation is expected to state,
  such as an amount or a date.
- **Voicemail script, screener brief.** The message the agent is meant to leave,
  or what it is meant to say to a call screener, in the words its instructions
  give.
