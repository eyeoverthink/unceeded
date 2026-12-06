import assert from 'node:assert/strict';
import { once } from 'node:events';
import { describe, test } from 'node:test';
import { loadPersonas } from '../server/personas.js';
import { loadArRoles, loadCatalog } from '../server/agents/ar-roles.js';
import { parseCritique, runArDesk } from '../server/agents/ar-desk.js';
import { start } from '../server/index.js';

process.env.LLM_BACKEND = 'mock';
process.env.MOCK_STREAM_MS = '0';

const personas = loadPersonas();
const lavender = personas.find((persona) => persona.id === 'lavender-loop');
const moon = loadCatalog().find((album) => album.id === 'moon-tapes');

test('A&R roles name the five desks and the cover prompt is for ComfyUI', () => {
  const roles = loadArRoles();
  assert.deepEqual(roles.map((role) => role.id), ['planner', 'bio', 'cover-concept', 'promo-copy', 'critic']);
  const cover = roles.find((role) => role.id === 'cover-concept');
  assert.match(cover.prompt, /ComfyUI/);
  assert.match(cover.prompt, /SDXL/);
});

test('a critic that keeps asking is capped at one revision loop', async () => {
  const receipts = [];
  const events = [];
  for await (const event of runArDesk({
    persona: lavender,
    album: moon,
    track: 'Crescent Nap',
    brief: 'late-night single',
    llm: scripted((ctx) => {
      if (ctx.agent === 'critic') {
        return [
          'SCORES',
          'bio: 3',
          'cover-concept: 3',
          'promo-copy: 3',
          'REVISE',
          'bio: again',
          'cover-concept: again',
          'promo-copy: again',
          'SIGN-OFF',
          'hold',
        ].join('\n');
      }
      return `${ctx.agent} rev ${ctx.revision}`;
    }),
    receipts: collecting(receipts),
  })) events.push(event);

  const criticStarts = events.filter((event) => event.type === 'step-start' && event.agent === 'critic');
  assert.equal(criticStarts.length, 2);
  assert.deepEqual(criticStarts.map((event) => event.revision), [0, 1]);
  const revised = events.filter((event) => event.type === 'step-start' && event.revision === 1 && event.agent !== 'critic');
  assert.deepEqual(revised.map((event) => event.agent), ['bio', 'cover-concept', 'promo-copy']);
  assert.equal(events.some((event) => event.revision === 2), false);
  const done = events.at(-1);
  assert.equal(done.type, 'done');
  assert.equal(done.approved, true);
  assert.equal(done.revisionLoops, 1);
  assert.equal(done.capped, true);
  assert.equal(receipts.length, 9);
  assert.ok(receipts.every((entry) => entry.kind === 'ar.output' && entry.stage === 2));
});

test('parseCritique reads scores and refuses a second round', () => {
  const first = parseCritique('SCORES\nbio: 8\ncover-concept: 9\npromo-copy: 4\nREVISE\npromo-copy: say the title\nSIGN-OFF\nhold\n', { revision: 0 });
  assert.equal(first.approved, false);
  assert.deepEqual(first.revise, [{ agent: 'promo-copy', notes: 'say the title' }]);
  assert.equal(first.scores['promo-copy'], 4);
  const second = parseCritique('REVISE\nbio: more\nSIGN-OFF\nhold\n', { revision: 1 });
  assert.equal(second.approved, true);
  assert.equal(second.capped, true);
  assert.deepEqual(second.revise, []);
});

describe('mock A&R desk over SSE', () => {
  test('order, parallel specialists, one promo revision, and timings', async () => {
    const server = await start({ port: 0, host: '127.0.0.1', log: false });
    try {
      const base = `http://127.0.0.1:${server.address().port}`;
      const roles = await fetch(`${base}/api/ar`).then((res) => res.json());
      assert.equal(roles.roles.length, 5);

      const missing = await post(base, { artistId: 'lavender-loop' });
      assert.equal(missing.status, 400);
      const wrong = await post(base, { artistId: 'lavender-loop', albumId: 'paper-rain', brief: 'rain' });
      assert.equal(wrong.status, 400);

      const res = await post(base, {
        artistId: 'lavender-loop',
        albumId: 'moon-tapes',
        track: 'Crescent Nap',
        brief: 'late-night single for the cassette crowd',
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type'), /text\/event-stream/);
      const events = parseSse(await res.text());

      const starts = events.filter((event) => event.type === 'step-start').map((event) => `${event.agent}:${event.revision}`);
      assert.deepEqual(starts, [
        'planner:0',
        'bio:0',
        'cover-concept:0',
        'promo-copy:0',
        'critic:0',
        'promo-copy:1',
        'critic:1',
      ]);

      const draftStarts = indexes(events, (event) => event.type === 'step-start' && event.revision === 0 && event.agent !== 'planner' && event.agent !== 'critic');
      const draftDones = indexes(events, (event) => event.type === 'step-done' && event.revision === 0 && ['bio', 'cover-concept', 'promo-copy'].includes(event.agent));
      assert.equal(draftStarts.length, 3);
      assert.equal(draftDones.length, 3);
      assert.ok(Math.max(...draftStarts) < Math.min(...draftDones));

      const plannerDone = events.find((event) => event.type === 'step-done' && event.agent === 'planner');
      const plannerDeltas = events.filter((event) => event.type === 'delta' && event.agent === 'planner').map((event) => event.text).join('');
      assert.equal(plannerDeltas, plannerDone.text);
      assert.match(plannerDone.text, /Lavender Loop/);
      assert.match(plannerDone.text, /late-night single for the cassette crowd/);
      assert.equal(typeof plannerDone.ms, 'number');
      assert.equal(plannerDone.role, 'Release planner');
      assert.ok(events.filter((event) => event.type === 'step-done').every((event) => typeof event.ms === 'number' && event.name && event.role));

      const promoDraft = events.find((event) => event.type === 'step-done' && event.agent === 'promo-copy' && event.revision === 0);
      const promoRewrite = events.find((event) => event.type === 'step-done' && event.agent === 'promo-copy' && event.revision === 1);
      assert.doesNotMatch(promoDraft.text, /Crescent Nap/);
      assert.match(promoRewrite.text, /Crescent Nap/);
      assert.match(promoRewrite.text, /Revised so the title leads/);

      const revise = events.find((event) => event.type === 'revise');
      assert.deepEqual(revise.agents, ['promo-copy']);
      assert.match(revise.notes['promo-copy'], /Crescent Nap/);

      const cover = events.find((event) => event.type === 'step-done' && event.agent === 'cover-concept');
      assert.match(cover.text, /SDXL prompt/);
      assert.equal(events.filter((event) => event.type === 'step-start' && event.agent === 'cover-concept').length, 1);

      const done = events.at(-1);
      assert.equal(done.type, 'done');
      assert.equal(done.approved, true);
      assert.equal(done.revisionLoops, 1);
      assert.equal(done.packet.scores['promo-copy'], 8);
      assert.match(done.packet.critique, /approved/);
      const desk = await fetch(`${base}/desk.html`).then((page) => page.text());
      assert.match(desk, /desk\.js/);
    } finally {
      server.closeAllConnections?.();
      server.close();
      await once(server, 'close');
    }
  });
});

function scripted(fn) {
  return {
    id: 'script',
    model: 'script',
    async ready() { return true; },
    async *stream(_messages, ctx) { yield fn(ctx); },
  };
}

function collecting(list) {
  return {
    async append(event) { list.push(event); },
    async list() { return list; },
  };
}

function post(base, body) {
  return fetch(`${base}/api/ar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function parseSse(text) {
  return text.split('\n\n').filter((block) => block.trim()).map((block) => {
    const line = block.split('\n').find((item) => item.startsWith('data:'));
    if (!line) throw new Error(`SSE block had no data: ${block}`);
    return JSON.parse(line.slice(5).trim());
  });
}

function indexes(events, pred) {
  return events.map((event, index) => (pred(event) ? index : -1)).filter((index) => index >= 0);
}
