import assert from 'node:assert/strict';
import test from 'node:test';
import { composeMockReply, chunkText } from '../server/llm/mock.js';
import { readOpenAIStream } from '../server/llm/openai-stream.js';

test('mock reply is deterministic and mentions earlier notes', () => {
  const persona = {
    name: 'Ink Cloud',
    role: 'Ambient guitar',
    greeting: 'Sit with me.',
    backstory: 'Slow guitar loops for rainy days. Recorded on paper-thin reverb.',
    discography: ['Paper Rain (2024)'],
    songs: ['Drizzle'],
  };
  const first = composeMockReply(persona, [
    { role: 'system', content: 'secret instructions' },
    { role: 'user', content: 'play a song' },
  ]);
  assert.equal(first, 'Ink Cloud: Ambient guitar. Put on Paper Rain (2024), track one is Drizzle.');
  const second = composeMockReply(persona, [
    { role: 'user', content: 'play a song' },
    { role: 'assistant', content: first },
    { role: 'user', content: 'and slower' },
  ]);
  assert.equal(second, 'Ink Cloud: We can take Drizzle slower. I have not forgotten the rest of Paper Rain (2024). I\'ve still got 1 earlier note from you.');
  assert.equal([...chunkText(first)].join(''), first);
  assert.doesNotMatch(first, /secret instructions/);
});

test('OpenAI stream reader joins deltas split across packets', async () => {
  const packets = [
    'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":" there"}}]}\n',
    '\ndata: [DONE]\n\n',
  ];
  const body = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      for (const packet of packets) controller.enqueue(encoder.encode(packet));
      controller.close();
    },
  });
  let text = '';
  for await (const delta of readOpenAIStream(body)) text += delta;
  assert.equal(text, 'Hi there');
});
