import { composeArMock } from './ar-mock.js';
import { composeStudioIntro } from '../studio/script.js';

/** Word-and-space chunks so concatenation equals the full reply. */
export function* chunkText(text) {
  const parts = text.match(/\s+|\S+/g) || [];
  for (const part of parts) yield part;
}

/**
 * Deterministic booth reply in the Dough-Bot's own catalog voice.
 * The memory clause is stable, so tests can prove the session remembered.
 */
export function composeMockReply(persona, messages) {
  const users = messages.filter((message) => message.role === 'user');
  const last = (users.at(-1)?.content ?? '').replace(/\s+/g, ' ').trim();
  const prior = Math.max(0, users.length - 1);
  const memory = prior === 0
    ? ''
    : ` I've still got ${prior} earlier note${prior === 1 ? '' : 's'} from you.`;
  return `${topicLine(persona, last)}${memory}`;
}

function topicLine(persona, last) {
  const q = last.toLowerCase();
  const record = persona.discography?.[0] || 'the new record';
  const song = persona.songs?.[0] || 'the first track';
  if (/\b(slow|slower|soft|quiet)\b/.test(q)) {
    return `${persona.name}: We can take ${song} slower. I have not forgotten the rest of ${record}.`;
  }
  if (/\b(play|song|music|record|album|listen|hear)\b/.test(q)) {
    return `${persona.name}: ${persona.role}. Put on ${record}, track one is ${song}.`;
  }
  if (/\b(who|your name|about you)\b/.test(q)) {
    return `${persona.name}: ${firstSentence(persona.backstory || persona.role)}`;
  }
  const clip = last.slice(0, 60);
  const greeting = persona.greeting || 'Hey.';
  return `${persona.name}: ${greeting} You wrote "${clip}".`;
}

function firstSentence(text) {
  const idx = text.indexOf('. ');
  const line = (idx === -1 ? text : text.slice(0, idx)).trim();
  return line.endsWith('.') ? line : `${line}.`;
}

export function createMockBackend({ streamMs = 0 } = {}) {
  return {
    id: 'mock',
    model: 'mock-dough-bot',
    async ready() {
      return true;
    },
    async *stream(messages, ctx = {}) {
      const text = ctx.agent === 'studio-voice'
        ? composeStudioIntro(ctx)
        : ctx.agent
          ? composeArMock(ctx)
          : composeMockReply(ctx.persona, messages);
      for (const part of chunkText(text)) {
        if (streamMs > 0) await delay(streamMs);
        yield part;
      }
    },
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
