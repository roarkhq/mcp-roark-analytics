import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv-provider.js';
import type { AgentOptionsPage } from '../src/agent-options';
import { directoryTools } from '../src/directory-tools';
import type { McpRequestContext } from '../src/types';

const voice = (id: string, label: string, rest: Record<string, unknown> = {}) => ({
  id,
  label,
  gender: 'female',
  age: 'adult',
  accent: null,
  languages: ['en'],
  description: null,
  previewUrl: null,
  ...rest,
});
const model = (id: string, label: string, cascade: boolean, chat: boolean) => ({
  id,
  label,
  cascade,
  chat,
  realtime: !cascade,
  voices: [],
});

const options = {
  llm: [
    {
      provider: 'OPENAI',
      label: 'OpenAI',
      models: [
        model('gpt-4.1', 'GPT-4.1', true, true),
        model('gpt-realtime-2', 'GPT Realtime 2', false, false),
      ],
    },
    { provider: 'AZURE', label: 'Azure', models: [model('gpt-4.1', 'GPT-4.1', true, false)] },
  ],
  stt: [
    {
      provider: 'DEEPGRAM',
      label: 'Deepgram',
      defaultModel: 'nova-3',
      models: [{ id: 'nova-3', label: 'Nova 3' }],
    },
  ],
  tts: [
    {
      provider: 'ELEVENLABS',
      label: 'ElevenLabs',
      defaultModel: 'm',
      defaultVoice: 'v1',
      models: [],
      voices: [
        voice('v1', 'Lucía', { languages: ['es'], accent: 'Mexican' }),
        voice('v2', 'Esteban', { languages: ['es'], gender: 'male' }),
        voice('v3', 'Esther', { accent: 'British' }),
      ],
    },
    {
      provider: 'OPENAI',
      label: 'OpenAI',
      defaultModel: 'm',
      defaultVoice: 'alloy',
      models: [],
      voices: [voice('alloy', 'Alloy', { languages: [], gender: null })],
    },
  ],
};
const tool = (id: string, name: string, rest: Record<string, unknown> = {}) => ({
  id,
  name,
  description: null,
  agentId: null,
  source: 'CUSTOM',
  systemKey: null,
  version: 1,
  runtime: null,
  calendar: null,
  mcp: null,
  transfer: null,
  device: null,
  ...rest,
});
const tools = [
  tool('t1', 'getOpenSlots', { description: 'Finds open slots.' }),
  tool('t2', 'book_appointment', { description: 'Books a slot.', runtime: { request: {} } }),
  tool('t3', 'no_description', { runtime: { request: {} } }),
  tool('t4', 'transfer_call', { transfer: {}, agentId: 'a1' }),
];
const knowledgeBase = {
  id: 'kb1',
  name: 'Opening hours',
  description: null,
  status: 'READY',
  indexed: false,
  contentHash: 'h',
  byteSize: 10,
};

const optionsTool = directoryTools().find(({ tool }) => tool.name === 'list_agent_options')!;
const validate = new AjvJsonSchemaValidator().getValidator(
  optionsTool.tool.outputSchema as Parameters<AjvJsonSchemaValidator['getValidator']>[0],
);

const list = async (
  args: Record<string, unknown>,
  knowledgeBases: { data: unknown[]; pagination: Record<string, unknown> } = {
    data: [knowledgeBase],
    pagination: { hasMore: false, nextCursor: null, total: 1 },
  },
  projectTools = tools,
) => {
  const calls: [string, unknown?][] = [];
  const answer =
    (name: string, response: unknown) =>
    (...given: unknown[]) => {
      calls.push([name, ...given] as [string, unknown?]);
      return Promise.resolve(response);
    };
  const client = {
    agent: { listOptions: answer('agent.listOptions', { data: options }) },
    tool: { list: answer('tool.list', { data: projectTools }) },
    knowledgeBase: { list: answer('knowledgeBase.list', knowledgeBases) },
  } as unknown as McpRequestContext['client'];
  const result = await optionsTool.handler({ reqContext: { client, project: 'p1' }, args });
  if (!result.isError) {
    const check = validate(result.structuredContent);
    expect([check.valid, check.errorMessage]).toEqual([true, undefined]);
  }
  return {
    calls,
    error: result.isError ? JSON.parse((result.content[0] as { text: string }).text).error.message : null,
    page: result.structuredContent as AgentOptionsPage,
  };
};
const names = (page: AgentOptionsPage) => page.data.map(({ name }) => name);

describe('list_agent_options', () => {
  it('is a read that requires a kind', async () => {
    expect(optionsTool.tool.annotations?.readOnlyHint).toBe(true);
    expect(optionsTool.tool.inputSchema.required).toEqual(['kind']);
    expect(optionsTool.tool.inputSchema.properties!['limit']).toMatchObject({ maximum: 50, default: 20 });
    for (const args of [{}, { kind: 'colours' }]) {
      const { error, calls } = await list(args);
      expect(error).toMatch(/kind/);
      expect(calls).toEqual([]);
    }
  });

  it.each([
    ['voices', [['agent.listOptions']]],
    ['models', [['agent.listOptions']]],
    ['transcribers', [['agent.listOptions']]],
    ['tools', [['tool.list', { includeBuiltIn: 'false' }]]],
    ['knowledge_bases', [['knowledgeBase.list', { limit: 20 }]]],
  ])('asks the API once for %s', async (kind, expected) => {
    expect((await list({ kind })).calls).toEqual(expected);
  });

  it('gives each row in the form the agent tools take', async () => {
    const value = async (kind: string) => (await list({ kind })).page.data[0]!.value;
    expect(await value('voices')).toEqual({ provider: 'ELEVENLABS', voiceId: 'v1' });
    expect(await value('models')).toEqual({ provider: 'OPENAI', model: 'gpt-4.1' });
    expect(await value('transcribers')).toEqual({ provider: 'DEEPGRAM', model: 'nova-3' });
    expect(await value('tools')).toBe('t2');
    expect(await value('knowledge_bases')).toBe('kb1');
  });

  it('leaves out models that cannot be sent as llm, and says which can chat', async () => {
    const { page } = await list({ kind: 'models' });
    expect(page.data).toEqual([
      expect.objectContaining({ provider: 'OPENAI', id: 'gpt-4.1', chat: true }),
      expect.objectContaining({ provider: 'AZURE', id: 'gpt-4.1', chat: false }),
    ]);
  });

  it('puts tools an agent can go live with first, and says which need setting up', async () => {
    const { page } = await list({ kind: 'tools' });
    expect(page.data.map((row) => [row.id, (row as { status: string }).status])).toEqual([
      ['t2', 'READY'],
      ['t4', 'READY'],
      ['t1', 'NEEDS_SETUP'],
      ['t3', 'NEEDS_SETUP'],
    ]);
  });

  it('pages through tools the same way in whatever order the API sends them', async () => {
    const reversed = [...tools].reverse();
    const first = (await list({ kind: 'tools', limit: 2 })).page;
    const second = (
      await list({ kind: 'tools', limit: 2, after: first.pagination.nextCursor }, undefined, reversed)
    ).page;
    expect([...first.data, ...second.data].map(({ id }) => id)).toEqual(['t2', 't4', 't1', 't3']);
  });

  it.each([
    ['spanish', ['Lucía', 'Esteban']],
    ['es', ['Lucía', 'Esteban']],
    ['male', ['Esteban']],
    ['Spanish FEMALE', ['Lucía']],
    ['lucia', ['Lucía']],
    ['eleven labs british', ['Esther']],
    ['openai', ['Alloy']],
  ])('finds voices by %s', async (searchText, expected) => {
    expect(names((await list({ kind: 'voices', searchText })).page)).toEqual(expected);
  });

  it('finds a tool by a word inside its name', async () => {
    expect(names((await list({ kind: 'tools', searchText: 'slots' })).page)).toEqual(['getOpenSlots']);
    expect(names((await list({ kind: 'tools', searchText: 'appointment' })).page)).toEqual([
      'book_appointment',
    ]);
  });

  it('says when there are more, and pages through all of them', async () => {
    const first = (await list({ kind: 'voices', limit: 3 })).page;
    expect(first.pagination).toEqual({ hasMore: true, nextCursor: '3', total: 4 });
    expect(first.note).toMatch(/^Showing 3 of 4\./);

    const second = (await list({ kind: 'voices', limit: 3, after: first.pagination.nextCursor })).page;
    expect(names(second)).toEqual(['Alloy']);
    expect(second.pagination).toEqual({ hasMore: false, nextCursor: null, total: 4 });
    expect(second).not.toHaveProperty('note');
  });

  it('lists everything for a search with no words in it', async () => {
    expect((await list({ kind: 'voices', searchText: '?!' })).page.pagination.total).toBe(4);
  });

  it('finds text that is not in Latin letters', async () => {
    const { page } = await list({ kind: 'tools', searchText: '予約' }, undefined, [
      tool('t5', 'book', { description: '予約 を取る' }),
      ...tools,
    ]);
    expect(names(page)).toEqual(['book']);
  });

  it('says so when nothing matches', async () => {
    const { page } = await list({ kind: 'voices', searchText: 'klingon' });
    expect(page.data).toEqual([]);
    expect(page.note).toMatch(/Nothing matches "klingon"/);
  });

  it('leaves searching and paging knowledge bases to the API', async () => {
    const { calls, page } = await list(
      { kind: 'knowledge_bases', searchText: 'hours', after: 'cursor_1', limit: 1 },
      { data: [knowledgeBase], pagination: { hasMore: true, nextCursor: 'cursor_2', total: 5 } },
    );
    expect(calls).toEqual([['knowledgeBase.list', { searchText: 'hours', after: 'cursor_1', limit: 1 }]]);
    expect(page.pagination.nextCursor).toBe('cursor_2');
    expect(page.note).toMatch(/^Showing 1 of 5\./);
    expect(page.data[0]).toEqual({
      id: 'kb1',
      name: 'Opening hours',
      value: 'kb1',
      description: null,
      status: 'READY',
      indexed: false,
    });
  });

  it.each([
    [{ kind: 'voices', limit: 51 }, /at most 50/],
    [{ kind: 'voices', limit: 0 }, /at least 1/],
    [{ kind: 'voices', after: 'cursor_1' }, /nextCursor from a response for the same kind/],
  ])('refuses %j before any request', async (args, message) => {
    const { error, calls } = await list(args);
    expect(error).toMatch(message);
    expect(calls).toEqual([]);
  });

  it('is named by the tools that take what it lists', () => {
    for (const name of ['create_agent', 'update_agent']) {
      const { tool } = directoryTools().find((entry) => entry.tool.name === name)!;
      expect(tool.description).toContain('list_agent_options');
      const properties = tool.inputSchema.properties as Record<string, { description: string }>;
      expect(properties['tts']!.description).toContain('kind voices');
      expect(properties['llm']!.description).toContain('kind models');
      expect(properties['stt']!.description).toContain('kind transcribers');
    }
  });
});
