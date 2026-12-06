import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import test from 'node:test';
import { getConfig } from '../server/config.js';
import { loadPersonas } from '../server/personas.js';
import { loadCatalog } from '../server/agents/ar-roles.js';
import { runStudio } from '../server/agents/studio.js';
import { coverPng, toneWav } from '../server/studio/fallback.js';
import { start } from '../server/index.js';

process.env.LLM_BACKEND = 'mock';
process.env.MOCK_STREAM_MS = '0';

const lavender = loadPersonas().find((persona) => persona.id === 'lavender-loop');
const moon = loadCatalog().find((album) => album.id === 'moon-tapes');
const hasFfmpeg = existsSync('/usr/bin/ffmpeg');

test('fallback sleeve is a PNG and the tone is a WAV', () => {
  const png = coverPng({ title: 'Crescent Nap', subtitle: 'Lavender Loop', artistId: 'lavender-loop', size: 64 });
  assert.equal(png[0], 137);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  const wav = toneWav({ seconds: 0.1, sampleRate: 8000 });
  assert.equal(wav.subarray(0, 4).toString(), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString(), 'WAVE');
});

test('mock studio finishes when ffmpeg is missing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'studio-'));
  const receipts = [];
  const events = [];
  for await (const event of runStudio({
    persona: lavender,
    album: moon,
    track: 'Crescent Nap',
    brief: 'late-night single',
    coverPrompt: 'SDXL prompt: dough robot at a desk\nNegative: photograph',
    llm: (await import('../server/llm/index.js')).createBackend({ ...getConfig(), backend: 'mock', mockStreamMs: 0 }),
    config: {
      backend: 'mock',
      studio: { ...getConfig().studio, assetsDir: dir, ffmpegBin: 'ffmpeg-not-on-this-path', teaserSeconds: 1 },
    },
    receipts: { async append(entry) { receipts.push(entry); } },
    jobId: 'job1',
  })) events.push(event);

  assert.deepEqual(
    events.filter((event) => event.type === 'step-start').map((event) => event.agent),
    ['cover', 'voice', 'teaser'],
  );
  const cover = events.find((event) => event.type === 'step-done' && event.agent === 'cover');
  const voice = events.find((event) => event.type === 'step-done' && event.agent === 'voice');
  const teaser = events.find((event) => event.type === 'step-done' && event.agent === 'teaser');
  assert.equal(cover.fallback, true);
  assert.match(cover.text, /paper sleeve|Fallback sleeve/i);
  assert.equal(cover.url, '/generated-assets/job1/cover.png');
  assert.equal((await readFile(cover.path))[0], 137);
  assert.equal(voice.fallback, true);
  assert.match(voice.text, /Lavender Loop/);
  assert.match(voice.text, /Crescent Nap/);
  assert.match(voice.text, /tone/i);
  assert.equal((await readFile(voice.path)).subarray(0, 4).toString(), 'RIFF');
  assert.equal(teaser.url, null);
  assert.match(teaser.text, /ffmpeg/i);
  assert.equal(events.at(-1).type, 'done');
  assert.deepEqual(receipts.map((entry) => entry.agent), ['cover', 'voice', 'teaser']);
  assert.ok(receipts.every((entry) => entry.kind === 'studio.output' && entry.stage === 3));
});

test('ffmpeg cuts a teaser from the fallback sleeve and tone', { skip: !hasFfmpeg }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'studio-ff-'));
  const events = [];
  for await (const event of runStudio({
    persona: lavender,
    album: moon,
    track: 'Crescent Nap',
    brief: 'late-night single',
    llm: (await import('../server/llm/index.js')).createBackend({ ...getConfig(), backend: 'mock', mockStreamMs: 0 }),
    config: {
      backend: 'mock',
      studio: { ...getConfig().studio, assetsDir: dir, ffmpegBin: 'ffmpeg', teaserSeconds: 2 },
    },
    receipts: { async append() {} },
    jobId: 'cut',
  })) events.push(event);
  const teaser = events.find((event) => event.type === 'step-done' && event.agent === 'teaser');
  assert.equal(teaser.fallback, true);
  assert.ok(teaser.url.endsWith('/teaser.mp4'));
  const file = await readFile(teaser.path);
  assert.equal(file.subarray(4, 8).toString(), 'ftyp');
});

test('studio API validates the record and serves the fallback sleeve', async () => {
  const server = await start({
    port: 0,
    host: '127.0.0.1',
    log: false,
    studio: { ffmpegBin: 'ffmpeg-not-on-this-path', teaserSeconds: 1 },
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const missing = await post(base, { artistId: 'nope', brief: 'hi' });
    assert.equal(missing.status, 404);
    const wrong = await post(base, { artistId: 'lavender-loop', albumId: 'paper-rain', brief: 'rain' });
    assert.equal(wrong.status, 400);
    const longTrack = await post(base, { artistId: 'lavender-loop', albumId: 'moon-tapes', track: 'x'.repeat(81) });
    assert.equal(longTrack.status, 400);
    const offSong = await post(base, { artistId: 'lavender-loop', albumId: 'moon-tapes', track: 'Not A Song' });
    assert.equal(offSong.status, 400);

    const res = await post(base, {
      artistId: 'lavender-loop',
      albumId: 'moon-tapes',
      track: 'Crescent Nap',
      brief: 'late-night single',
    });
    assert.equal(res.status, 200);
    const events = parseSse(await res.text());
    const cover = events.find((event) => event.type === 'step-done' && event.agent === 'cover');
    assert.equal(cover.fallback, true);
    const file = await fetch(`${base}${cover.url}`);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'image/png');
    const bytes = Buffer.from(await file.arrayBuffer());
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    const page = await fetch(`${base}/studio.html`);
    assert.match(await page.text(), /studio\.js/);
  } finally {
    server.closeAllConnections?.();
    server.close();
    await once(server, 'close');
  }
});

function post(base, body) {
  return fetch(`${base}/api/studio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function parseSse(text) {
  return text.split('\n\n').filter((block) => block.trim()).map((block) => {
    const line = block.split('\n').find((item) => item.startsWith('data:'));
    return JSON.parse(line.slice(5).trim());
  });
}
