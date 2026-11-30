import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { systemPrompt } from '../server/agents/character.js';
import { createMemory } from '../server/memory.js';
import { loadPersonas, validatePersona } from '../server/personas.js';

const IDS = ['lavender-loop', 'pixel-puddle', 'bolt-bloop', 'ink-cloud', 'the-doodles', 'rust-riff'];

test('loads the six Dough-Bots with a voice and a backstory', () => {
  const personas = loadPersonas();
  assert.deepEqual(personas.map((persona) => persona.id), IDS);
  for (const persona of personas) {
    assert.equal(typeof persona.name, 'string');
    assert.ok(persona.voice.length > 20);
    assert.ok(persona.backstory.length > 20);
    assert.ok(persona.greeting.length > 0);
    assert.ok(persona.role.length > 0);
  }
});

test('rejects a persona that has no voice', () => {
  assert.throws(() => validatePersona({ id: 'quiet-bot', name: 'Quiet', role: 'none', voice: ' ', backstory: 'x', greeting: 'hi' }));
});

test('rejects a duplicate id in the data file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'duelittle-'));
  const path = join(dir, 'personas.json');
  const one = {
    id: 'quiet-bot',
    name: 'Quiet',
    role: 'hums',
    voice: 'soft and short, like a library',
    backstory: 'A dough robot who only hums in the stacks.',
    greeting: 'shh',
  };
  writeFileSync(path, JSON.stringify([one, { ...one }]));
  assert.throws(() => loadPersonas(path), /Duplicate persona id quiet-bot/);
});

test('system prompt stays in character and names a labelmate', () => {
  const personas = loadPersonas();
  const lavender = personas[0];
  const prompt = systemPrompt(lavender, personas.slice(1));
  assert.match(prompt, /Lavender Loop/);
  assert.match(prompt, /Moon Tapes/);
  assert.match(prompt, /Pixel Puddle/);
  assert.match(prompt, /cannot take payment/);
  assert.doesNotMatch(prompt, /api[_-]?key/i);
});

test('memory keeps only the last N turns and isolates sessions', () => {
  const memory = createMemory({ maxTurns: 2 });
  memory.append('ink-cloud', 'a', 'user', 'one');
  memory.append('ink-cloud', 'a', 'assistant', 'two');
  memory.append('ink-cloud', 'a', 'user', 'three');
  memory.append('ink-cloud', 'a', 'assistant', 'four');
  memory.append('ink-cloud', 'a', 'user', 'five');
  memory.append('ink-cloud', 'a', 'assistant', 'six');
  assert.deepEqual(memory.get('ink-cloud', 'a').map((message) => message.content), ['three', 'four', 'five', 'six']);
  memory.append('ink-cloud', 'b', 'user', 'other');
  assert.deepEqual(memory.get('ink-cloud', 'b').map((message) => message.content), ['other']);
  memory.clear('ink-cloud', 'a');
  assert.deepEqual(memory.get('ink-cloud', 'a'), []);
});
