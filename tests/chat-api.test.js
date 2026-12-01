import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, describe, test } from 'node:test';
import { LlmOfflineError } from '../server/llm/ollama.js';
import { start } from '../server/index.js';

process.env.LLM_BACKEND = 'mock';
process.env.MOCK_STREAM_MS = '0';

let server;
let base;

before(async () => {
  server = await start({ port: 0, host: '127.0.0.1', log: false });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections?.();
  server.close();
  await once(server, 'close');
});

describe('mock chat API', () => {
  test('health says the mock booth is ready', async () => {
    const body = await get('/api/health');
    assert.equal(body.ok, true);
    assert.equal(body.backend, 'mock');
    assert.equal(body.model, 'mock-dough-bot');
    assert.equal(body.llm, 'ready');
  });

  test('lists personas and one artist', async () => {
    const all = await get('/api/artists');
    assert.equal(all.artists.length, 6);
    assert.equal(all.artists[0].id, 'lavender-loop');
    const one = await get('/api/artists/rust-riff');
    assert.equal(one.artist.name, 'Rust Riff');
    assert.match(one.artist.backstory, /squeaky/i);
    const missing = await fetch(`${base}/api/artists/not-a-bot`);
    assert.equal(missing.status, 404);
  });

  test('streams a reply and remembers the next note in the same session', async () => {
    const sessionId = 'test-session-1';
    const first = await chat({ artistId: 'lavender-loop', message: 'what do you play?', sessionId });
    assert.equal(first.status, 200);
    assert.equal(first.events[0].type, 'session');
    assert.equal(first.events[0].sessionId, sessionId);
    const deltas = first.events.filter((event) => event.type === 'delta');
    assert.ok(deltas.length > 1);
    const done = first.events.at(-1);
    assert.equal(done.type, 'done');
    assert.equal(deltas.map((event) => event.text).join(''), done.text);
    assert.equal(done.text, 'Lavender Loop: Keys & lo-fi beats. Put on Moon Tapes (2026), track one is Crescent Nap.');
    assert.doesNotMatch(done.text, /SFSU/);

    const second = await chat({ artistId: 'lavender-loop', message: 'play it slower', sessionId });
    const secondDone = second.events.at(-1);
    assert.equal(secondDone.text, 'Lavender Loop: We can take Crescent Nap slower. I have not forgotten the rest of Moon Tapes (2026). I\'ve still got 1 earlier note from you.');

    const other = await chat({ artistId: 'lavender-loop', message: 'who are you?', sessionId: 'test-session-2' });
    assert.equal(other.events.at(-1).text, 'Lavender Loop: Plays late-night piano through a cassette deck.');

    const otherArtist = await chat({ artistId: 'rust-riff', message: 'tune down', sessionId });
    assert.equal(otherArtist.events.at(-1).text, 'Rust Riff: Yeah, the squeak is on purpose. You here for the loud one? You wrote "tune down".');
  });

  test('clear drops the memory for that session', async () => {
    const sessionId = 'test-session-clear';
    await chat({ artistId: 'ink-cloud', message: 'hello rain', sessionId });
    const cleared = await fetch(`${base}/api/chat?artistId=ink-cloud&sessionId=${sessionId}`, { method: 'DELETE' });
    assert.equal(cleared.status, 200);
    const again = await chat({ artistId: 'ink-cloud', message: 'hello rain', sessionId });
    assert.equal(again.events.at(-1).text, 'Ink Cloud: It\'s raining on the paper again. Sit with me. We don\'t have to talk loudly. You wrote "hello rain".');
  });

  test('rejects a missing message, a novel, and an unknown artist', async () => {
    assert.equal((await chat({ artistId: 'ink-cloud', message: '   ' })).status, 400);
    assert.equal((await chat({ artistId: 'nope', message: 'hi' })).status, 404);
    assert.equal((await chat({ artistId: 'ink-cloud', message: 'x'.repeat(2001) })).status, 400);
  });

  test('stage 4 stays a stub; the studio answers instead of 501', async () => {
    const stages = await get('/api/stages');
    assert.equal(stages.activeStage, 3);
    assert.deepEqual(stages.stages.map((stage) => stage.status), ['active', 'active', 'active', 'stub']);
    assert.equal((await fetch(`${base}/api/ar`, { method: 'POST' })).status, 404);
    assert.equal((await fetch(`${base}/api/studio`, { method: 'POST' })).status, 404);
    const receipts = await fetch(`${base}/api/receipts`);
    assert.equal(receipts.status, 501);
    const body = await receipts.json();
    assert.equal(body.stage, 4);
  });
});

describe('static site stays a static site', () => {
  test('pages and the single still serve, private paths do not', async () => {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Music you can hold/);
    for (const page of ['/shop.html', '/artists.html', '/product.html', '/cart.html', '/desk.html', '/studio.html', '/chat.js', '/desk.js', '/studio.js', '/app.js']) {
      const res = await fetch(`${base}${page}`);
      assert.equal(res.status, 200, page);
    }
    const artists = await fetch(`${base}/artists.html`);
    assert.match(await artists.text(), /chat\.js/);
    const audio = await fetch(`${base}/assets/single-dough-bots.mp3`, { headers: { Range: 'bytes=0-3' } });
    assert.equal(audio.status, 206);
    assert.equal(audio.headers.get('content-type'), 'audio/mpeg');
    for (const hidden of ['/.env', '/.env.example', '/server/index.js', '/agents/personas.json', '/tests/chat-api.test.js']) {
      const res = await fetch(`${base}${hidden}`);
      assert.equal(res.status, 404, hidden);
    }
  });
});

describe('ollama offline', () => {
  test('chat returns 503 and the page still serves', async () => {
    const offline = await start({
      port: 0,
      host: '127.0.0.1',
      log: false,
      llm: {
        id: 'ollama',
        model: 'llama3.2',
        async ready() { return false; },
        async *stream() { throw new LlmOfflineError(); },
      },
    });
    try {
      const url = `http://127.0.0.1:${offline.address().port}`;
      const health = await fetch(`${url}/api/health`).then((res) => res.json());
      assert.equal(health.llm, 'unreachable');
      const chatRes = await fetch(`${url}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistId: 'the-doodles', message: 'sing', sessionId: 'off' }),
      });
      assert.equal(chatRes.status, 503);
      const page = await fetch(`${url}/index.html`);
      assert.equal(page.status, 200);
    } finally {
      offline.closeAllConnections?.();
      offline.close();
      await once(offline, 'close');
    }
  });
});

async function get(path) {
  const res = await fetch(`${base}${path}`);
  assert.equal(res.status, 200, path);
  return res.json();
}

async function chat(body) {
  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const status = res.status;
  if (status !== 200) return { status, events: [], json: await res.json() };
  const events = parseSse(await res.text());
  return { status, events };
}

function parseSse(text) {
  return text.split('\n\n').filter((block) => block.trim()).map((block) => {
    const line = block.split('\n').find((item) => item.startsWith('data:'));
    if (!line) throw new Error(`SSE block had no data: ${block}`);
    return JSON.parse(line.slice(5).trim());
  });
}
