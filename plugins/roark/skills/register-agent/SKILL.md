---
name: register-agent
description: >-
  Use when the voice agent you want to test is not in Roark yet, or has no phone
  number Roark can call: find or create the agent, then add a phone endpoint
  with the right call direction, and get the endpoint id a run plan needs. Also
  use it to create an agent that Roark runs, or to change one: its prompt, voice,
  model, turn taking, tools or knowledge bases, live or as a draft. Explains
  WebSocket, LiveKit, ElevenLabs and other non-phone endpoints, which are set up
  in the product.
---

# Connect your agent to Roark

Roark tests an **agent** by calling one of its **endpoints** (usually a phone
number). A run plan points at endpoint ids, so this is the step that produces
them.

## Use this when

- The agent under test does not exist in the Roark project yet.
- The agent exists but has no endpoint for the direction you want to test
  (inbound calls need `INCOMING`, outbound need `OUTGOING`).
- Roark runs the agent and something about it should change: go to
  [Change an agent Roark runs](#change-an-agent-roark-runs).

## Use a different skill when

- The agent and endpoint already exist: skip this, list them, and go to
  `build-run-plan` (or `simulate-quickstart`).
- Roark must call your platform's API to make the agent dial out:
  `configure-outbound-dial` defines that request; come back here to attach it.
- You want agents declared in a repo: `manage-config-as-code`.

## You will have

An `agent.id` and an `endpoint.id` with the right `direction`, ready for a run
plan's `agentEndpoints: [{ id }]`.

## 1. Find the agent, or create it

`create` never deduplicates, so look first:

```ts
const { data: existing } = await client.agent.list({ searchText: 'Support Bot' })
let agent = existing.find((a) => a.name === 'Support Bot')

if (!agent) {
  const { data: created } = await client.agent.create({
    name: 'Support Bot',
    description: 'Inbound customer support line', // optional
    customId: 'support-bot-prod', // optional: your own stable id, unique per project
  })
  agent = created
}
```

For an agent you run, those fields are usually enough. `create` also takes
`prompt` (kept for reference), `websiteUrl`, `industry` and `capabilities`. An
agent Roark runs takes many more: see
[Create an agent Roark runs](#create-an-agent-roark-runs).

- `searchText` matches `name` or `description`, not `customId`.
- Names are not unique; a search can return several.
- `customId` is unique in the project: a duplicate is refused with **409**
  `duplicate_resource`.
- `update` changes only the fields you send, `customId` included.
- `delete` hides the agent and keeps its history. It is refused with **409**
  while a saved run plan still uses the agent.

## 2. Find or add a phone endpoint

```ts
const { data: endpoints } = await client.agentEndpoint.list({ agentId: agent.id })
let endpoint = endpoints.find((e) => e.value === '+15555551234')

if (!endpoint) {
  const { data: created } = await client.agentEndpoint.create({
    agentId: agent.id,
    value: '+15555551234', // E.164, rejected otherwise
    direction: 'INCOMING', // required: INCOMING | OUTGOING | INCOMING_AND_OUTGOING
    environment: 'production', // default 'production'
  })
  endpoint = created
}
```

- **`direction` is required** and must match the test. Endpoints use
  `INCOMING`/`OUTGOING`; a run plan's `direction` is spelled `INBOUND`/`OUTBOUND`.
- The endpoint created here is always `PHONE`; there is no `type` field.
- `update` can change only `environment`, `outboundDialType`, and
  `outboundDialHttpRequestDefinitionId`. To change `value` or `direction`, create
  a new endpoint.
- `agentEndpoint.list` filters: `agentId`, `limit`, `after`, `searchText` (matches
  `environment` or `value`, not the agent name).

For outbound runs where Roark triggers the dial through your API, set
`outboundDialType: 'HTTP_REQUEST'` and `outboundDialHttpRequestDefinitionId` on
the endpoint. The definition comes from `configure-outbound-dial`.

## Non-phone endpoints (set up in the product)

Roark supports `PHONE`, `WEBSOCKET`, `LIVEKIT`, `SMALL_WEBRTC`, `ELEVENLABS_WS`,
`KORE`, `GOOGLE_CES`, and `DAILY`. **Only `PHONE` can be created through the
API.** For the rest, connect the agent's platform with `connect-agent`
(LiveKit, Pipecat, Kore and Google CES connections create their endpoints), or
the user creates the endpoint in the Roark product; you then look it up:

```ts
const { data: endpoints } = await client.agentEndpoint.list({ agentId })
const ws = endpoints.find((e) => e.type === 'ELEVENLABS_WS')
```

What `value` holds per type: `WEBSOCKET` a `ws://`/`wss://` URL; `LIVEKIT` and
`SMALL_WEBRTC` server or signaling URLs; `ELEVENLABS_WS` an ElevenLabs agent id;
`KORE` and `GOOGLE_CES` app-id labels backed by an integration; `DAILY` a Pipecat
Cloud session-start URL.

Two things to tell the user:

- `WEBSOCKET`, `ELEVENLABS_WS`, `KORE`, and `GOOGLE_CES` are chat-modality
  endpoints: their sessions land as chats, and a voicemail flow pointed at one is
  rejected ("Voicemail flows can only run against voice endpoints").
- `KORE`, `GOOGLE_CES`, and `DAILY` need their platform connected
  (`connect-agent`), or the simulation fails partway through.

Do not guess a create payload for these.

## Create an agent Roark runs

`provider: 'roark'` means Roark runs the agent. Its first version is live when
the call returns:

```ts
const { data: agent } = await client.agent.create({
  name: 'Front Desk',
  provider: 'roark',
  prompt: 'You are the front desk for Bright Smiles Dental. Be brief and warm.',
  greeting: 'Thanks for calling Bright Smiles, how can I help?',
})
```

- Send `prompt`, or `jobDescription` for Roark to write the prompt and greeting.
- Models and voice left out are picked for you. `client.agent.listOptions()`
  lists the `llm`, `stt` and `tts` values the project can use. Tool and knowledge
  base ids come from `client.tool.list()` and `client.knowledgeBase.list()`.
- Nobody can reach the agent until it has a phone number or someone starts a
  conversation with it.

## Change an agent Roark runs

One call. Send only what should change; the rest stays as it is:

```ts
const { data: agent } = await client.agent.update(agentId, {
  prompt: 'You are the front desk for Bright Smiles Dental. Keep answers short.',
  summary: 'Shorter answers',
  saveAsDraft: true, // leave out, or false, to go live
})
agent.update.outcome // SAVED_AS_DRAFT
```

**Without `saveAsDraft: true` the change is live for real callers within
seconds.** Ask which one the person wants if they have not said. Conversations in
progress finish on the version they started on.

| To change | Send |
| --- | --- |
| prompt, opening line, language | `prompt`, `greeting`, `language` |
| voice, model, transcriber | `tts`, `llm`, `stt` |
| turn taking | `settings: { vadStopSecs, vadMaxSilenceSecs, interruptionMode }` |
| one tool | `addTools: [id]` or `removeTools: [id]` |
| one knowledge base | `addKnowledgeBases: [id]` or `removeKnowledgeBases: [id]` |
| limits, idle messages, sub-agents | `settings` |

- `prompt` replaces the whole prompt. Read it first with
  `client.agent.getByID(agentId)`, edit it, and send all of it back.
- `tools`, `knowledgeBases` and `settings.subAgents` replace the whole list. Use
  the add and remove fields for one item.
- A knowledge base can be added once its `indexed` is true, which can take a
  minute after it is created. Until then the update is refused; try again.
- `update.outcome` says what happened: `PUBLISHED`, `SAVED_AS_DRAFT`, `UPDATED`
  (only fields without versions, such as the name) or `UNCHANGED`. Repeating a
  request is safe.
- The name, description and other fields without versions are saved at once, also
  with `saveAsDraft: true`.
- `update.draft.outcome` `NEEDS_REVIEW` means an open draft holds other values
  for the settings in `update.draft.review`. The draft was left as it was.
- Send `expectedLiveVersionId` (the `liveVersion.id` you read) to be refused with
  409 if someone else published in between.
- Do not use `client.agentPrompt.update` here: it is refused with 400 on an agent
  Roark runs.
- On an agent you run yourself, the settings above are refused with 400, except
  `prompt`, which is kept for reference.

**MCP note:** the plugin's named tools `create_agent`, `get_agent`,
`update_agent`, `create_agent_endpoint`, `list_agents`, and
`list_agent_endpoints` do the same as the calls above. `update_agent` always
needs `saveAsDraft`. `list_agent_options` lists the voices, models, transcribers,
tools and knowledge bases to choose from; send the `value` of a row as it is. There is no named tool to delete an agent.

## Next

- `author-personas-flows` or a `flows-*` playbook if there is nothing to test yet.
- `build-run-plan` to attach the endpoint id to a plan.
- `configure-outbound-dial` if outbound calls must be triggered through your API.
