import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { composeArMock } from '../llm/ar-mock.js';
import { comfyReachable, renderCover, splitCoverPrompt } from '../studio/comfy.js';
import { coverPng, toneWav } from '../studio/fallback.js';
import { composeStudioIntro, studioVoiceMessages } from '../studio/script.js';
import { runPiper, runTeaser } from '../studio/tools.js';

/**
 * Stage 3 — studio.
 * Cover (ComfyUI SDXL), voice (Piper), teaser (ffmpeg), in that order.
 * Mock mode, or a missing tool, still finishes: paper sleeve, a tone, and a
 * teaser only when ffmpeg can cut one. The page is never the thing that fails.
 */
export const STUDIO_JOBS = ['cover', 'voice', 'teaser'];

const STEPS = [
  { id: 'cover', name: 'Cover', role: 'Cover art' },
  { id: 'voice', name: 'Voice', role: 'Voice intro' },
  { id: 'teaser', name: 'Teaser', role: 'Video teaser' },
];

export async function* runStudio({
  persona,
  album = null,
  track = '',
  brief = '',
  coverPrompt = '',
  llm,
  config,
  signal,
  receipts,
  jobId = randomUUID().slice(0, 8),
}) {
  const studio = config.studio;
  const forceFallback = config.backend === 'mock';
  const dir = join(studio.assetsDir, jobId);
  await mkdir(dir, { recursive: true });
  const base = `/generated-assets/${jobId}`;
  const title = track || album?.title || persona.name;
  const promptText = (coverPrompt || composeArMock({
    agent: 'cover-concept',
    persona,
    album,
    track,
    brief: brief || 'a new release',
    revision: 0,
  })).slice(0, 4000);
  const { positive, negative } = splitCoverPrompt(promptText);
  const packet = { artistId: persona.id, albumId: album?.id || null, track: track || null, jobId, prompt: promptText };

  const cover = yield* collect(stepCover({
    persona, title, dir, base, positive, negative, promptText, forceFallback, studio, signal,
  }));
  packet.cover = cover;
  await record(receipts, persona, 'cover', cover);

  const voice = yield* collect(stepVoice({
    persona, album, track, brief, dir, base, forceFallback, studio, llm, signal,
  }));
  packet.voice = voice;
  await record(receipts, persona, 'voice', voice);

  const teaser = yield* collect(stepTeaser({
    title: `${persona.name} — ${title}`,
    dir,
    base,
    coverPath: cover.path,
    audioPath: voice.path,
    seconds: studio.teaserSeconds,
    bin: studio.ffmpegBin,
    inputsFallback: cover.fallback || voice.fallback,
    signal,
  }));
  packet.teaser = teaser;
  await record(receipts, persona, 'teaser', teaser);

  yield { type: 'done', packet };
}

async function* stepCover({ persona, title, dir, base, positive, negative, promptText, forceFallback, studio, signal }) {
  const meta = STEPS[0];
  const started = Date.now();
  yield start(meta);
  const path = join(dir, 'cover.png');
  let fallback = forceFallback;
  let note = '';
  if (!fallback) {
    yield delta(meta, 'Checking ComfyUI.');
    const up = await comfyReachable(studio.comfyUrl);
    if (!up) {
      fallback = true;
      note = 'ComfyUI is not running.';
    } else {
      try {
        yield delta(meta, 'Sending the sleeve prompt to ComfyUI.');
        const bytes = await renderCover({
          baseUrl: studio.comfyUrl,
          positive,
          negative,
          ckpt: studio.comfyCkpt,
          seed: hashSeed(positive),
          pollMs: studio.comfyPollMs,
          timeoutMs: studio.comfyTimeoutMs,
          signal,
        });
        await writeFile(path, bytes);
        note = 'Sleeve painted by local ComfyUI.';
      } catch (error) {
        if (error.code === 'aborted') throw error;
        fallback = true;
        note = 'ComfyUI did not return a sleeve.';
      }
    }
  }
  if (fallback) {
    yield delta(meta, note ? `${note} Painting a paper sleeve instead.` : 'Mock booth. Painting a paper sleeve instead of calling ComfyUI.');
    await writeFile(path, coverPng({ title, subtitle: persona.name, artistId: persona.id }));
    if (!note) note = 'Fallback sleeve. ComfyUI was not used.';
    else if (!note.includes('paper')) note = `${note} Fallback paper sleeve.`;
  }
  const text = `${note}\n\n${promptText}`;
  yield done(meta, started, { text, fallback, url: `${base}/cover.png`, path, kind: 'image' });
}

async function* stepVoice({ persona, album, track, brief, dir, base, forceFallback, studio, llm, signal }) {
  const meta = STEPS[1];
  const started = Date.now();
  yield start(meta);
  let script = '';
  try {
    for await (const piece of llm.stream(studioVoiceMessages({ persona, album, track, brief }), {
      signal,
      persona,
      album,
      track,
      brief,
      agent: 'studio-voice',
    })) {
      script += piece;
      yield delta(meta, piece);
    }
  } catch (error) {
    if (error.code === 'aborted' || signal?.aborted) throw error;
    script = '';
  }
  script = script.replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!script) {
    script = composeStudioIntro({ persona, album, track, brief });
    yield delta(meta, script);
  }
  await writeFile(join(dir, 'intro.txt'), script);
  const path = join(dir, 'intro.wav');
  let fallback = forceFallback || !studio.piperModel;
  let note = '';
  if (!fallback) {
    yield delta(meta, ' Handing the line to Piper.');
    const spoken = await runPiper({ bin: studio.piperBin, model: studio.piperModel, text: script, outPath: path });
    if (spoken.ok) note = 'Spoken by Piper.';
    else {
      fallback = true;
      note = 'Piper did not speak.';
    }
  }
  if (fallback) {
    await writeFile(path, toneWav({ seconds: studio.teaserSeconds }));
    const why = forceFallback ? 'Mock booth.' : (note || 'Piper is not configured.');
    note = `${why} Fallback tone, not a voice. The line is on the card.`;
    yield delta(meta, ` ${note}`);
  }
  yield done(meta, started, { text: `${note}\n\n${script}`, fallback, url: `${base}/intro.wav`, path, kind: 'audio', script });
}

async function* stepTeaser({ title, dir, base, coverPath, audioPath, seconds, bin, inputsFallback, signal }) {
  const meta = STEPS[2];
  const started = Date.now();
  yield start(meta);
  if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted' });
  const path = join(dir, 'teaser.mp4');
  yield delta(meta, 'Cutting a square teaser.');
  const cut = await runTeaser({ bin, coverPath, audioPath, outPath: path, title, seconds });
  if (cut.ok) {
    const note = inputsFallback
      ? 'Teaser cut by ffmpeg from the fallback sleeve and tone.'
      : 'Teaser cut by ffmpeg from the sleeve and the intro.';
    yield delta(meta, ` ${note}`);
    yield done(meta, started, { text: note, fallback: inputsFallback, url: `${base}/teaser.mp4`, path, kind: 'video' });
    return;
  }
  const note = 'ffmpeg did not produce a teaser. The sleeve and the intro are still here.';
  yield delta(meta, ` ${note}`);
  yield done(meta, started, { text: note, fallback: true, url: null, path: null, kind: 'video' });
}

async function* collect(generator) {
  let result = null;
  for await (const event of generator) {
    if (event.type === 'step-done') result = event;
    yield event;
  }
  return result;
}

function start(meta) {
  return { type: 'step-start', agent: meta.id, name: meta.name, role: meta.role };
}

function delta(meta, text) {
  return { type: 'delta', agent: meta.id, name: meta.name, role: meta.role, text };
}

function done(meta, started, extra) {
  return {
    type: 'step-done',
    agent: meta.id,
    name: meta.name,
    role: meta.role,
    ms: Date.now() - started,
    ...extra,
  };
}

async function record(receipts, persona, agent, output) {
  try {
    await receipts?.append({
      kind: 'studio.output',
      stage: 3,
      agent,
      artistId: persona.id,
      fallback: output.fallback,
      url: output.url,
      output: output.text,
    });
  } catch (error) {
    console.error(error);
  }
}

function hashSeed(text) {
  let h = 2166136261;
  for (const c of String(text)) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
