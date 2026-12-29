// Input schemas for the agent tools on the directory surface. Not generated.
//
// create_agent and update_agent take the API's own field names, so what get_agent returns can be
// sent back. Every `satisfies` below checks the names against the SDK's request types: a field the
// installed SDK does not know fails the typecheck, and so does an SDK floor too old to have it.
//
// The model, transcriber and voice vendors are described, not listed as enums: Roark adds to them,
// and a stale enum here would refuse a value the API takes. Closed sets, such as who runs the agent,
// are enums.

import type { Roark } from '@roarkanalytics/sdk';
import type { AgentOptionKind } from './agent-options';

export type AgentCreateParams = Parameters<Roark['agent']['create']>[0];
export type AgentUpdateParams = NonNullable<Parameters<Roark['agent']['update']>[1]>;

type ParameterSchema = { type: string | readonly string[]; description?: string; [key: string]: unknown };
type FieldsOf<Params> = { [Key in keyof Params]?: ParameterSchema };
type SettingsParams = NonNullable<AgentUpdateParams['settings']>;

const INDUSTRIES = [
  'HEALTHCARE',
  'FINANCIAL_SERVICES',
  'INSURANCE',
  'DEBT_COLLECTION',
  'RETAIL',
  'TRAVEL_AND_HOSPITALITY',
  'TELECOMMUNICATIONS',
  'TECHNOLOGY',
  'PUBLIC_SECTOR',
  'UTILITIES',
  'LOGISTICS',
  'AUTOMOTIVE',
  'HOME_SERVICES',
  'RESTAURANTS',
  'EDUCATION',
  'RECRUITING_AND_STAFFING',
  'OTHER',
] as const satisfies readonly NonNullable<AgentUpdateParams['industry']>[];

const CAPABILITIES = [
  'APPOINTMENT_BOOKING',
  'FAQ',
  'IDENTITY_VERIFICATION',
  'ACCOUNT_MANAGEMENT',
  'BILLING_AND_PAYMENTS',
  'ORDER_MANAGEMENT',
  'TROUBLESHOOTING',
  'CALL_ROUTING',
  'LEAD_QUALIFICATION',
  'COLLECTIONS',
  'OUTBOUND_CALLING',
] as const satisfies readonly NonNullable<AgentUpdateParams['capabilities']>[number][];

/** Names the tool that lists the values, and the kind it lists them under. */
const fromOptions = (kind: AgentOptionKind) => `From list_agent_options with kind ${kind}.`;

const string = (description: string) => ({ type: 'string', description });
const nullableString = (description: string) => ({ type: ['string', 'null'], description });
const nullableNumber = (description: string) => ({ type: ['number', 'null'], description });
const nullableBoolean = (description: string) => ({ type: ['boolean', 'null'], description });
const strings = (description: string) => ({ type: 'array', description, items: { type: 'string' } });
const nullableEnum = (values: readonly string[], description: string) => ({
  type: ['string', 'null'],
  enum: [...values, null],
  description,
});
const object = (
  description: string,
  properties: Record<string, ParameterSchema>,
  required: readonly string[],
) => ({ type: 'object', description, properties, required: [...required] });
const list = (description: string, items: ParameterSchema) => ({ type: 'array', description, items });

const llmProvider = string('Text model provider, such as OPENAI or ANTHROPIC.');
const sttProvider = string('Transcriber provider, such as DEEPGRAM.');
const ttsProvider = string('Voice provider, such as ELEVENLABS or CARTESIA.');
const voiceId = string("The provider's id for the voice.");

const modelConfig = object(
  'One set of models. type CASCADE takes stt, llm and tts. type SPEECH_TO_SPEECH takes speechToSpeech.',
  {
    type: {
      type: 'string',
      enum: ['CASCADE', 'SPEECH_TO_SPEECH'],
      description: 'Which kind of set this is.',
    },
    stt: list(
      'One to three transcribers, in the order a call tries them.',
      object(
        'A transcriber.',
        {
          provider: sttProvider,
          model: string('Transcriber model id.'),
          endpointingMs: nullableNumber('How long the transcriber waits before it ends a turn.'),
          keyterms: strings('Words and phrases to listen for.'),
          smartFormat: nullableBoolean('Whether the transcriber formats numbers, dates and the like.'),
          turnDetection: nullableEnum(['pipeline', 'provider'], 'What decides that the caller has finished.'),
        },
        ['provider', 'model'],
      ),
    ),
    llm: list(
      'One to three text models, in the order a call tries them.',
      object(
        'A text model.',
        {
          provider: llmProvider,
          model: string('Text model id.'),
          maxTokens: nullableNumber('Longest reply, in tokens.'),
          temperature: nullableNumber('0 to 2.'),
        },
        ['provider', 'model'],
      ),
    ),
    tts: list(
      'One to three voices, in the order a call tries them.',
      object(
        'A voice.',
        {
          provider: ttsProvider,
          model: string('Voice model id.'),
          voiceId,
          speed: nullableNumber('0.5 to 2.'),
          stability: nullableNumber('0 to 1, ElevenLabs only.'),
          similarityBoost: nullableNumber('0 to 1, ElevenLabs only.'),
        },
        ['provider', 'model', 'voiceId'],
      ),
    ),
    speechToSpeech: object(
      'One model that hears the caller and speaks with its own voice.',
      {
        provider: llmProvider,
        model: string('Speech-to-speech model id.'),
        voice: nullableString("The model's own voice."),
        temperature: nullableNumber('0 to 2.'),
        maxOutputTokens: nullableNumber('Longest reply, in tokens.'),
        backendModel: nullableString('OpenAI Live models only: the text model they delegate to.'),
        backendReasoningEffort: nullableEnum(
          ['low', 'medium', 'high'],
          'OpenAI Live models only: how hard that text model reasons.',
        ),
      },
      ['provider', 'model'],
    ),
  },
  ['type'],
);

type SubAgentParams = NonNullable<SettingsParams['subAgents']>[number];

const subAgent = object(
  'One speaker. The main agent has the key main.',
  {
    key: string('main for the main agent, otherwise letters, digits, _ or -.'),
    name: nullableString('How the agent refers to this speaker.'),
    isInitial: { type: 'boolean', description: 'true when the call opens as this speaker.' },
    systemPrompt: nullableString("The speaker's whole prompt."),
    modelConfigs: list(
      "Up to three, in the order a call tries them. Empty on a sub-agent that runs on the main agent's models.",
      modelConfig,
    ),
    tools: list(
      'Tools the speaker can call.',
      object(
        'A tool.',
        {
          toolDefinitionId: string('Tool id.'),
          pinnedVersion: nullableNumber("The tool version to run. null is the tool's latest."),
        },
        ['toolDefinitionId', 'pinnedVersion'],
      ),
    ),
    handoffs: list(
      'Speakers this one can hand the conversation to.',
      object(
        'A handoff.',
        {
          to: string('Key of the speaker that takes over.'),
          description: string('When to hand off, in the words the model is given.'),
          history: {
            type: 'string',
            enum: ['SHARED', 'NONE'],
            description: 'SHARED: the new speaker hears the conversation so far. NONE: it starts fresh.',
          },
          note: nullableString("Added to the new speaker's prompt at the handoff."),
          once: { type: 'boolean', description: 'true allows it at most once per call.' },
        },
        ['to', 'description', 'history', 'note', 'once'],
      ),
    ),
  } satisfies FieldsOf<SubAgentParams>,
  ['key', 'name', 'isInitial', 'systemPrompt', 'modelConfigs', 'tools', 'handoffs'],
);

const settingsFields = {
  vadStartSecs: nullableNumber('Turn taking: seconds of speech before it counts as the caller talking.'),
  vadStopSecs: nullableNumber(
    'Turn taking: seconds of silence before the agent checks whether the caller has finished.',
  ),
  vadMaxSilenceSecs: nullableNumber(
    'Turn taking: longest silence the agent waits through when the caller sounds unfinished. Never shorter than vadStopSecs.',
  ),
  interruptionMode: nullableEnum(['ALLOW', 'BLOCK'], 'Turn taking: whether the caller can interrupt.'),
  firstMessageMode: nullableEnum(
    ['SPEAK_TEXT', 'PLAY_AUDIO', 'WAIT_FOR_CALLER'],
    'How a conversation opens: the agent says firstMessage, plays firstMessageAudioUrl, or waits for the caller.',
  ),
  firstMessage: nullableString('The opening line, the same setting as greeting.'),
  firstMessageAudioUrl: nullableString('The audio a call opens with, for PLAY_AUDIO.'),
  callMaxDurationSeconds: nullableNumber('Longest a call may last.'),
  callSilenceTimeoutSeconds: nullableNumber('Silence after which a call ends.'),
  chatMaxDurationSeconds: nullableNumber('Longest a chat may last.'),
  chatInactivityTimeoutSeconds: nullableNumber('Inactivity after which a chat ends.'),
  idleMessages: strings(
    'What the agent says when the caller goes quiet. Needs idleTimeoutSeconds and idleMaxCount.',
  ),
  idleTimeoutSeconds: nullableNumber('Quiet time before an idle message.'),
  idleMaxCount: nullableNumber('Most idle messages in a row.'),
  endDetectionPhrases: strings('Phrases that end the call when the caller says them.'),
  endDetectionReasons: strings('When the agent may end the call itself.'),
  endCallGoodbyeMessage: nullableString('What the agent says before it ends the call.'),
  backgroundNoise: nullableString('Background sound preset, such as OFFICE or COFFEE_SHOP.'),
  backgroundNoiseUrl: nullableString('A background recording of your own, instead of a preset.'),
  backgroundNoiseVolume: nullableNumber('0 to 1.'),
  deviceToolSource: nullableEnum(
    ['AGENT', 'DEVICE'],
    "Where a device conversation's tools come from: the agent's own, or those the device sends.",
  ),
  subAgents: list(
    'Every speaker, the main agent included. This replaces the whole list, so a speaker left out is removed, and each prompt is sent in full.',
    subAgent,
  ),
} satisfies FieldsOf<SettingsParams>;

const stt = object(
  `The transcriber the agent hears with. ${fromOptions('transcribers')}`,
  { provider: sttProvider, model: string('Transcriber model id, such as nova-3.') } satisfies FieldsOf<
    NonNullable<AgentUpdateParams['stt']>
  >,
  ['provider', 'model'],
);

const llm = object(
  `The text model the agent thinks with. ${fromOptions('models')}`,
  { provider: llmProvider, model: string('Text model id, such as gpt-4.1.') } satisfies FieldsOf<
    NonNullable<AgentUpdateParams['llm']>
  >,
  ['provider', 'model'],
);

const tts = object(
  `The voice the agent speaks with. ${fromOptions('voices')}`,
  {
    provider: ttsProvider,
    voiceId,
    model: nullableString(
      "Voice model id. When omitted, the agent's current one, or the provider's for a new provider or agent.",
    ),
  } satisfies FieldsOf<NonNullable<AgentUpdateParams['tts']>>,
  ['provider', 'voiceId'],
);

const modalities = {
  type: 'array',
  description: 'Whether the agent talks by voice, in chats, or both.',
  items: { type: 'string', enum: ['voice', 'chat'] },
};

/** Fields that have no versions, so a change to them is saved at once. The same on both tools. */
const recordFields = {
  description: nullableString('What the agent does.'),
  customId: nullableString(
    'Your own identifier for the agent, such as its id in your platform. Unique in the project.',
  ),
  websiteUrl: nullableString("The business's website."),
  industry: nullableEnum(INDUSTRIES, 'The industry the agent serves.'),
  industryDescription: nullableString('The industry in your own words, with industry OTHER.'),
  capabilities: {
    type: ['array', 'null'],
    description: 'What the agent handles.',
    items: { type: 'string', enum: [...CAPABILITIES] },
  },
} satisfies FieldsOf<AgentUpdateParams> & FieldsOf<AgentCreateParams>;

export const agentCreateFields = {
  name: string('Display name for the agent, shown in Roark and returned by list_agents.'),
  ...recordFields,
  provider: {
    type: 'string',
    enum: ['roark', 'custom'],
    description:
      'Who runs the agent. roark: Roark runs it. custom: you run it, and Roark tests and monitors it. When omitted, custom.',
  },
  prompt: string(
    "The agent's system prompt. With provider roark, the prompt it runs, word for word. Otherwise kept for reference.",
  ),
  jobDescription: string(
    'With provider roark: what the agent should do, in plain sentences. When there is no prompt, Roark writes the prompt and the greeting from it, which can take up to a minute.',
  ),
  greeting: string('With provider roark: the line the agent opens a conversation with.'),
  modalities,
  language: string('With provider roark: the language the agent speaks, as ISO 639-1, such as en.'),
  stt,
  llm,
  tts,
  tools: strings(
    `With provider roark: ids of the project's tools the agent can call. ${fromOptions('tools')}`,
  ),
  knowledgeBases: strings(
    `With provider roark: ids of the project's knowledge bases the agent answers from. ${fromOptions('knowledge_bases')}`,
  ),
  settings: {
    type: 'object',
    description:
      'With provider roark: other settings, such as turn taking, limits and sub-agents. When omitted, the defaults.',
    properties: settingsFields,
  },
} satisfies FieldsOf<AgentCreateParams>;

const toolRefs = (description: string) =>
  list(description, {
    type: ['string', 'object'],
    description: 'A tool id, or an object that also says which version of the tool to run.',
    properties: {
      toolDefinitionId: string('Tool id.'),
      pinnedVersion: nullableNumber("The tool version to run. null is the tool's latest."),
    },
  });

const knowledgeBaseRefs = (description: string) =>
  list(description, {
    type: ['string', 'object'],
    description: 'A knowledge base id, or an object that also says which copy of its content to read.',
    properties: {
      knowledgeBaseId: string('Knowledge base id.'),
      pinnedContentHash: nullableString('The copy to read. null is the newest.'),
    },
  });

export const agentUpdateFields = {
  saveAsDraft: {
    type: 'boolean',
    description:
      "false puts the change live within seconds, for real callers. true saves it on the agent's draft and leaves the live version as it is; only an agent Roark runs has a draft.",
  },
  prompt: string(
    "The agent's whole system prompt, which replaces the current one. For an agent Roark runs, the main agent's. Otherwise kept for reference.",
  ),
  greeting: nullableString('The line the agent opens a conversation with. null uses the default opening.'),
  modalities,
  language: nullableString('The language the agent speaks, as ISO 639-1, such as en. null uses the default.'),
  stt,
  llm,
  tts,
  addTools: toolRefs(
    `Tools to give the main agent, keeping the ones it has. ${fromOptions('tools')} Not together with tools.`,
  ),
  removeTools: strings('Ids of tools to take from the main agent. Not together with tools.'),
  tools: toolRefs("Replaces the main agent's whole list of tools. An empty array removes them all."),
  addKnowledgeBases: knowledgeBaseRefs(
    `Knowledge bases to give the agent, keeping the ones it has. ${fromOptions('knowledge_bases')} Not together with knowledgeBases.`,
  ),
  removeKnowledgeBases: strings(
    'Ids of knowledge bases to take from the agent. Not together with knowledgeBases.',
  ),
  knowledgeBases: knowledgeBaseRefs(
    "Replaces the agent's whole list of knowledge bases. An empty array removes them all.",
  ),
  settings: {
    type: 'object',
    description:
      'Other settings, such as turn taking, limits and sub-agents. Each one sent is replaced and the others stay. null uses the default. To change only the main agent, use the fields above rather than subAgents.',
    properties: settingsFields,
  },
  name: string('Display name for the agent.'),
  ...recordFields,
  summary: string('What changed and why, kept on the new version.'),
  expectedLiveVersionId: string(
    'liveVersion.id from get_agent. The change is refused if another version went live since.',
  ),
} satisfies FieldsOf<AgentUpdateParams>;
