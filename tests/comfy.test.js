import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { buildSdxlPrompt, renderCover, splitCoverPrompt } from '../server/studio/comfy.js';

test('SDXL prompt names the checkpoint and the sleeve text', () => {
  const prompt = buildSdxlPrompt({
    positive: 'dough robot, ink',
    negative: 'photo',
    ckpt: 'sd_xl_base_1.0.safetensors',
    seed: 7,
    prefix: 'duelittle',
  });
  assert.equal(prompt[4].inputs.ckpt_name, 'sd_xl_base_1.0.safetensors');
  assert.equal(prompt[6].inputs.text, 'dough robot, ink');
  assert.equal(prompt[7].inputs.text, 'photo');
  assert.equal(prompt[3].inputs.seed, 7);
  assert.equal(prompt[5].inputs.width, 1024);
});

test('cover prompt splits a Negative line', () => {
  const parts = splitCoverPrompt('SDXL prompt: a dough robot\nNegative: photograph, text');
  assert.equal(parts.positive, 'a dough robot');
  assert.equal(parts.negative, 'photograph, text');
});

test('ComfyUI client queues, polls history, and downloads the view', async () => {
  let polls = 0;
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'POST' && url.pathname === '/prompt') {
      let raw = '';
      req.on('data', (chunk) => { raw += chunk; });
      req.on('end', () => {
        const body = JSON.parse(raw);
        assert.equal(body.prompt[4].inputs.ckpt_name, 'sd_xl_base_1.0.safetensors');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ prompt_id: 'job-1' }));
      });
      return;
    }
    if (url.pathname === '/history/job-1') {
      polls += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (polls < 2) return res.end('{}');
      res.end(JSON.stringify({
        'job-1': {
          outputs: { 9: { images: [{ filename: 'sleeve.png', subfolder: '', type: 'output' }] } },
        },
      }));
      return;
    }
    if (url.pathname === '/view') {
      assert.equal(url.searchParams.get('filename'), 'sleeve.png');
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(png);
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const bytes = await renderCover({
      baseUrl: `http://127.0.0.1:${server.address().port}`,
      positive: 'dough robot',
      negative: 'photo',
      ckpt: 'sd_xl_base_1.0.safetensors',
      seed: 3,
      pollMs: 10,
      timeoutMs: 2000,
    });
    assert.deepEqual(bytes, png);
    assert.ok(polls >= 2);
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('ComfyUI client reports a down server instead of hanging', async () => {
  await assert.rejects(
    () => renderCover({
      baseUrl: 'http://127.0.0.1:9',
      positive: 'x',
      negative: 'y',
      ckpt: 'sd_xl_base_1.0.safetensors',
      seed: 1,
      timeoutMs: 500,
    }),
    (error) => error.code === 'unreachable',
  );
});
