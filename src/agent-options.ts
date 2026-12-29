// What list_agent_options answers with. Not generated.
//
// The API lists these in three places, in three shapes. Each row here carries `value`: exactly what
// create_agent and update_agent take, so a caller copies it instead of putting it together.
// Everything in this file works on plain data; the requests are made in directory-tools.ts.

import type { Roark } from '@roarkanalytics/sdk';

export const AGENT_OPTION_KINDS = ['voices', 'models', 'transcribers', 'tools', 'knowledge_bases'] as const;
export type AgentOptionKind = (typeof AGENT_OPTION_KINDS)[number];

export type VoiceOption = {
  id: string;
  name: string;
  value: { provider: string; voiceId: string };
  provider: string;
  languages: string[];
  gender: string | null;
  accent: string | null;
  age: string;
  description: string | null;
  previewUrl: string | null;
};
export type ModelOption = {
  id: string;
  name: string;
  value: { provider: string; model: string };
  provider: string;
  chat: boolean;
};
export type TranscriberOption = Omit<ModelOption, 'chat'>;
export type ToolOption = {
  id: string;
  name: string;
  value: string;
  description: string | null;
  status: 'READY' | 'NEEDS_SETUP';
  agentId: string | null;
};
export type KnowledgeBaseOption = {
  id: string;
  name: string;
  value: string;
  description: string | null;
  status: string;
  indexed: boolean;
};
export type AgentOption = VoiceOption | ModelOption | TranscriberOption | ToolOption | KnowledgeBaseOption;

export type AgentOptionsPage = {
  data: AgentOption[];
  pagination: { hasMore: boolean; nextCursor: string | null; total: number };
  /** Said when there are more rows than shown, or none. */
  note?: string;
};

type Options = Awaited<ReturnType<Roark['agent']['listOptions']>>['data'];
type ProjectTool = Awaited<ReturnType<Roark['tool']['list']>>['data'][number];
type KnowledgeBases = Awaited<ReturnType<Roark['knowledgeBase']['list']>>;

/** A row and the text a search looks through. */
type Searchable = { row: AgentOption; text: (string | null)[] };

const languageNames = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
/** `es` is Spanish to the person asking. A code Intl cannot read adds nothing to search. */
const languageName = (code: string): string | null => {
  try {
    return languageNames.of(code) ?? null;
  } catch {
    return null;
  }
};

export const voiceRows = (options: Pick<Options, 'tts'>): Searchable[] =>
  options.tts.flatMap(({ provider, label, voices }) =>
    voices.map((voice) => ({
      row: {
        id: voice.id,
        name: voice.label,
        value: { provider, voiceId: voice.id },
        provider,
        languages: voice.languages,
        gender: voice.gender,
        accent: voice.accent,
        age: voice.age,
        description: voice.description,
        previewUrl: voice.previewUrl,
      },
      text: [
        voice.id,
        voice.label,
        provider,
        label,
        voice.gender,
        voice.accent,
        voice.age,
        voice.description,
        ...voice.languages,
        ...voice.languages.map(languageName),
      ],
    })),
  );

/** Only models that can be sent as `llm`: one that hears and speaks by itself is refused there. */
export const modelRows = (options: Pick<Options, 'llm'>): Searchable[] =>
  options.llm.flatMap(({ provider, label, models }) =>
    models
      .filter((model) => model.cascade)
      .map((model) => ({
        row: {
          id: model.id,
          name: model.label,
          value: { provider, model: model.id },
          provider,
          chat: model.chat,
        },
        text: [model.id, model.label, provider, label],
      })),
  );

export const transcriberRows = (options: Pick<Options, 'stt'>): Searchable[] =>
  options.stt.flatMap(({ provider, label, models }) =>
    models.map((model) => ({
      row: { id: model.id, name: model.label, value: { provider, model: model.id }, provider },
      text: [model.id, model.label, provider, label],
    })),
  );

/**
 * Whether an agent can go live with the tool. Roark also lists tools it only saw called, by name;
 * those have nothing to run, and the API refuses a version that carries one.
 */
const isToolReady = (tool: ProjectTool): boolean =>
  Boolean(tool.calendar || tool.mcp || tool.transfer || ((tool.runtime || tool.device) && tool.description));

/**
 * Ready tools first, then by name. The API promises no order for them, and a page that starts at an
 * offset needs the same one every time.
 */
const byReadinessAndName = (a: ProjectTool, b: ProjectTool): number =>
  Number(isToolReady(b)) - Number(isToolReady(a)) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

export const toolRows = (tools: ProjectTool[]): Searchable[] =>
  [...tools].sort(byReadinessAndName).map((tool) => ({
    row: {
      id: tool.id,
      name: tool.name,
      value: tool.id,
      description: tool.description,
      status: isToolReady(tool) ? 'READY' : 'NEEDS_SETUP',
      agentId: tool.agentId,
    },
    text: [tool.id, tool.name, tool.description],
  }));

/** The words of a text, with a name like `getOpenSlots` or `ElevenLabs` found whole and by its parts. */
const wordsOf = (text: string): string[] => {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '');
  return `${plain} ${plain.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')}`
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
};

/**
 * Every word searched for has to start a word of the row, so `male` does not find `female`. One or
 * two letters have to be the whole word, so `es` is Spanish and not everything that starts with es.
 */
const matches = (search: string, text: (string | null)[]): boolean => {
  const words = wordsOf(text.filter((part) => part !== null).join(' '));
  return search
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .every((wanted) =>
      words.some((word) => word === wanted || (wanted.length > 2 && word.startsWith(wanted))),
    );
};

const noteOf = (shown: number, total: number, hasMore: boolean, searchText: string | undefined) => {
  if (hasMore) {
    return `Showing ${shown} of ${total}. Narrow the list with searchText, or pass pagination.nextCursor as after for the next page.`;
  }
  if (total === 0 && searchText) {
    return `Nothing matches ${JSON.stringify(searchText)}. Every word has to match, so try fewer words, or omit searchText for the whole list.`;
  }
  return undefined;
};

/** One page of a list the API returns whole. The cursor is how many rows came before. */
export const pageOf = (
  rows: Searchable[],
  { searchText, offset, limit }: { searchText?: string | undefined; offset: number; limit: number },
): AgentOptionsPage => {
  const found = searchText ? rows.filter(({ text }) => matches(searchText, text)) : rows;
  const data = found.slice(offset, offset + limit).map(({ row }) => row);
  const end = offset + data.length;
  const hasMore = end < found.length;
  const note = noteOf(data.length, found.length, hasMore, searchText);
  return {
    data,
    pagination: { hasMore, nextCursor: hasMore ? String(end) : null, total: found.length },
    ...(note ? { note } : {}),
  };
};

/** Knowledge bases are searched and paged by the API. */
export const knowledgeBasePage = (
  { data, pagination }: KnowledgeBases,
  searchText: string | undefined,
): AgentOptionsPage => {
  const note = noteOf(data.length, pagination.total, pagination.hasMore, searchText);
  return {
    data: data.map(({ id, name, description, status, indexed }) => ({
      id,
      name,
      value: id,
      description,
      status,
      indexed,
    })),
    pagination,
    ...(note ? { note } : {}),
  };
};
