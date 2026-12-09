import { createReadStream, existsSync, statSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { extname, normalize, resolve, sep } from 'node:path';
import { personaById } from './personas.js';
import { characterReply } from './agents/character.js';
import { runArDesk } from './agents/ar-desk.js';
import { loadArRoles, loadCatalog } from './agents/ar-roles.js';
import { runStudio } from './agents/studio.js';
import { describeStages } from './stages.js';
import { LlmOfflineError } from './llm/ollama.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const BLOCKED_DIRS = new Set(['server', 'tests', 'node_modules', 'agents', '.git']);

const OFFLINE = 'The studio brain is offline. You can still browse the records.';
const SESSION_RE = /^[A-Za-z0-9_-]{1,80}$/;

export function createApp(deps) {
  return async function app(req, res) {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        await routeApi(req, res, url, deps);
        return;
      }
      await serveStatic(req, res, url, deps.config.root);
    } catch (error) {
      console.error(error);
      if (!res.headersSent) sendJson(res, 500, { error: 'server', message: 'Something went wrong in the booth.' });
      else res.end();
    }
  };
}

async function routeApi(req, res, url, deps) {
  const path = url.pathname;
  if (req.method === 'GET' && path === '/api/health') {
    const llm = (await deps.llm.ready()) ? 'ready' : 'unreachable';
    return sendJson(res, 200, {
      ok: true,
      service: 'duelittle-records',
      backend: deps.llm.id,
      model: deps.llm.model,
      llm,
    });
  }
  if (req.method === 'GET' && path === '/api/stages') {
    return sendJson(res, 200, describeStages(deps.config));
  }
  if (req.method === 'GET' && path === '/api/artists') {
    return sendJson(res, 200, { artists: deps.personas.map(publicPersona) });
  }
  const artistMatch = path.match(/^\/api\/artists\/([a-z0-9-]+)$/);
  if (req.method === 'GET' && artistMatch) {
    const persona = personaById(deps.personas, artistMatch[1]);
    if (!persona) return sendJson(res, 404, { error: 'unknown_artist', message: 'No Dough-Bot with that id.' });
    return sendJson(res, 200, { artist: publicPersona(persona) });
  }
  if (path === '/api/chat') return handleChat(req, res, deps);
  if (path === '/api/ar') return handleAr(req, res, deps);
  if (path === '/api/studio') return handleStudio(req, res, deps);
  if (path === '/api/receipts') return notReady(req, res, 'GET', () => deps.receipts.list());
  return sendJson(res, 404, { error: 'not_found', message: 'No booth route there.' });
}

async function notReady(req, res, method, call) {
  if (req.method !== method) {
    res.setHeader('Allow', method);
    return sendJson(res, 405, { error: 'method', message: `Use ${method}.` });
  }
  try {
    await call();
  } catch (error) {
    if (error.code === 'not_implemented') {
      return sendJson(res, 501, {
        error: 'not_implemented',
        stage: error.stage,
        message: error.message,
      });
    }
    throw error;
  }
  return sendJson(res, 501, { error: 'not_implemented', message: 'Not built yet.' });
}

async function handleStudio(req, res, deps) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'method', message: 'Use POST.' });
  }
  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    return sendJson(res, error.status || 400, { error: 'bad_request', message: error.message });
  }
  const release = resolveStudio(deps.personas, body);
  if (release.error) return sendJson(res, release.error, { error: release.code, message: release.message });

  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
  try {
    for await (const event of runStudio({
      persona: release.persona,
      album: release.album,
      track: release.track,
      brief: release.brief,
      coverPrompt: release.coverPrompt,
      llm: deps.llm,
      config: deps.config,
      signal: abort.signal,
      receipts: deps.receipts,
    })) {
      if (abort.signal.aborted) return res.end();
      send(event);
    }
  } catch (error) {
    if (abort.signal.aborted) return res.end();
    console.error(error);
    send({ type: 'error', message: 'The studio stopped mid-take. The page is still here.' });
  }
  res.end();
}

function resolveStudio(personas, body) {
  const artistId = typeof body.artistId === 'string' ? body.artistId.trim() : '';
  const persona = personaById(personas, artistId);
  if (!persona) return { error: 404, code: 'unknown_artist', message: 'No Dough-Bot with that id.' };
  const brief = typeof body.brief === 'string' ? body.brief.replace(/\0/g, '').trim() : '';
  if (brief.length > 800) return { error: 400, code: 'brief', message: 'Keep the brief under 800 characters.' };
  const coverPrompt = typeof body.coverPrompt === 'string' ? body.coverPrompt.replace(/\0/g, '').trim() : '';
  if (coverPrompt.length > 4000) return { error: 400, code: 'prompt', message: 'That cover prompt is too long.' };
  const albumId = typeof body.albumId === 'string' ? body.albumId.trim() : '';
  let album = null;
  if (albumId) {
    album = loadCatalog().find((item) => item.id === albumId) || null;
    if (!album || album.artist !== persona.id) {
      return { error: 400, code: 'album', message: 'That record is not by this Dough-Bot.' };
    }
  }
  const track = typeof body.track === 'string' ? body.track.replace(/\0/g, '').trim() : '';
  if (track.length > 80) return { error: 400, code: 'track', message: 'That track name is too long.' };
  if (track && album && !album.songs.includes(track)) {
    return { error: 400, code: 'track', message: 'That song is not on this record.' };
  }
  return { persona, album, track, brief, coverPrompt };
}

async function handleAr(req, res, deps) {
  if (req.method === 'GET') {
    const roles = loadArRoles().map((role) => ({
      id: role.id,
      name: role.name,
      role: role.role,
      desk: role.desk,
    }));
    return sendJson(res, 200, { roles });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: 'method', message: 'Use POST.' });
  }
  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    return sendJson(res, error.status || 400, { error: 'bad_request', message: error.message });
  }
  const release = resolveRelease(deps.personas, body);
  if (release.error) return sendJson(res, release.error, { error: release.code, message: release.message });
  if (!(await deps.llm.ready())) return sendJson(res, 503, { error: 'offline', message: OFFLINE });

  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
  try {
    for await (const event of runArDesk({
      persona: release.persona,
      album: release.album,
      track: release.track,
      brief: release.brief,
      llm: deps.llm,
      signal: abort.signal,
      receipts: deps.receipts,
    })) {
      if (abort.signal.aborted) return res.end();
      send(event);
    }
  } catch (error) {
    if (abort.signal.aborted) return res.end();
    console.error(error);
    const offline = error instanceof LlmOfflineError || error.code === 'offline';
    send({ type: 'error', message: offline ? OFFLINE : 'The desk lost the model mid-packet. Try again.' });
  }
  res.end();
}

function resolveRelease(personas, body) {
  const artistId = typeof body.artistId === 'string' ? body.artistId.trim() : '';
  const persona = personaById(personas, artistId);
  if (!persona) return { error: 404, code: 'unknown_artist', message: 'No Dough-Bot with that id.' };
  const brief = typeof body.brief === 'string' ? body.brief.replace(/\0/g, '').trim() : '';
  if (!brief) return { error: 400, code: 'brief', message: 'Write a short brief.' };
  if (brief.length > 800) return { error: 400, code: 'brief', message: 'Keep the brief under 800 characters.' };
  const albumId = typeof body.albumId === 'string' ? body.albumId.trim() : '';
  let album = null;
  if (albumId) {
    album = loadCatalog().find((item) => item.id === albumId) || null;
    if (!album || album.artist !== persona.id) {
      return { error: 400, code: 'album', message: 'That record is not by this Dough-Bot.' };
    }
  }
  const track = typeof body.track === 'string' ? body.track.replace(/\0/g, '').trim() : '';
  if (track.length > 80) return { error: 400, code: 'track', message: 'That track name is too long.' };
  if (track && album && !album.songs.includes(track)) {
    return { error: 400, code: 'track', message: 'That song is not on this record.' };
  }
  return { persona, album, track, brief };
}

async function handleChat(req, res, deps) {
  if (req.method === 'DELETE') return clearChat(req, res, deps);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, DELETE');
    return sendJson(res, 405, { error: 'method', message: 'Use POST.' });
  }

  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    const status = error.status || 400;
    return sendJson(res, status, { error: 'bad_request', message: error.message });
  }

  const artistId = typeof body.artistId === 'string' ? body.artistId.trim() : '';
  const message = typeof body.message === 'string' ? body.message.replace(/\0/g, '').trim() : '';
  let sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const persona = personaById(deps.personas, artistId);
  if (!persona) return sendJson(res, 404, { error: 'unknown_artist', message: 'No Dough-Bot with that id.' });
  if (!message) return sendJson(res, 400, { error: 'message', message: 'Say something first.' });
  if (message.length > 2000) return sendJson(res, 400, { error: 'message', message: 'That note is too long (2000 characters max).' });
  if (sessionId && !SESSION_RE.test(sessionId)) {
    return sendJson(res, 400, { error: 'session', message: 'sessionId must be 1–80 letters, numbers, dashes, or underscores.' });
  }
  if (!sessionId) sessionId = newSessionId();

  const ready = await deps.llm.ready();
  if (!ready) return sendJson(res, 503, { error: 'offline', message: OFFLINE });

  const history = deps.memory.get(artistId, sessionId);
  const labelmates = deps.personas.filter((item) => item.id !== persona.id);
  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });

  const iterator = characterReply({
    persona,
    labelmates,
    history,
    message,
    llm: deps.llm,
    signal: abort.signal,
  })[Symbol.asyncIterator]();

  let first;
  try {
    first = await iterator.next();
  } catch (error) {
    if (abort.signal.aborted) {
      if (!res.headersSent) res.end();
      return;
    }
    if (error instanceof LlmOfflineError || error.code === 'offline') {
      return sendJson(res, 503, { error: 'offline', message: OFFLINE });
    }
    console.error(error);
    return sendJson(res, 502, { error: 'model', message: 'The studio model could not answer.' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  send({ type: 'session', sessionId });

  let full = '';
  try {
    if (!first.done && first.value) {
      full += first.value;
      send({ type: 'delta', text: first.value });
    }
    while (true) {
      const next = await iterator.next();
      if (next.done) break;
      if (!next.value) continue;
      full += next.value;
      send({ type: 'delta', text: next.value });
    }
  } catch (error) {
    if (abort.signal.aborted) return res.end();
    console.error(error);
    send({ type: 'error', message: 'The booth lost the model mid-sentence. Try again.' });
    return res.end();
  }

  if (!full.trim()) {
    send({ type: 'error', message: 'The mic caught silence. Try that again.' });
    return res.end();
  }

  deps.memory.append(artistId, sessionId, 'user', message);
  deps.memory.append(artistId, sessionId, 'assistant', full);
  try {
    await deps.receipts.append({
      kind: 'character.reply',
      stage: 1,
      artistId,
      sessionId,
      model: deps.llm.model,
      output: full,
    });
  } catch (error) {
    console.error(error);
  }
  send({ type: 'done', text: full });
  res.end();
}

function clearChat(req, res, deps) {
  const url = new URL(req.url || '/', 'http://localhost');
  const artistId = url.searchParams.get('artistId') || '';
  const sessionId = url.searchParams.get('sessionId') || '';
  if (!personaById(deps.personas, artistId)) {
    return sendJson(res, 404, { error: 'unknown_artist', message: 'No Dough-Bot with that id.' });
  }
  if (!SESSION_RE.test(sessionId)) {
    return sendJson(res, 400, { error: 'session', message: 'sessionId is required.' });
  }
  deps.memory.clear(artistId, sessionId);
  return sendJson(res, 200, { ok: true });
}

function publicPersona(persona) {
  return {
    id: persona.id,
    name: persona.name,
    role: persona.role,
    instrument: persona.instrument,
    voice: persona.voice,
    backstory: persona.backstory,
    greeting: persona.greeting,
    discography: persona.discography || [],
    songs: persona.songs || [],
  };
}

function newSessionId() {
  return randomUUID();
}

function readJson(req, limit = 32_000) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const error = new Error('That request is too big.');
        error.status = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolveBody({});
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const error = new Error('Send JSON.');
        error.status = 400;
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

export function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(data);
}

async function serveStatic(req, res, url, root) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendJson(res, 405, { error: 'method', message: 'Use GET.' });
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return sendJson(res, 400, { error: 'bad_request', message: 'Bad path.' });
  }
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = safeFile(root, rel);
  if (!file) return sendJson(res, 404, { error: 'not_found', message: 'Not on this shelf.' });
  if (!existsSync(file) || !statSync(file).isFile()) {
    return sendJson(res, 404, { error: 'not_found', message: 'Not on this shelf.' });
  }
  const stat = statSync(file);
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;
  if (range && req.method === 'GET') {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      return res.end();
    }
    let start = match[1] ? Number(match[1]) : 0;
    let end = match[2] ? Number(match[2]) : stat.size - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      return res.end();
    }
    end = Math.min(end, stat.size - 1);
    res.writeHead(206, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache',
    });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

function safeFile(root, rel) {
  if (!rel || rel.includes('\0')) return null;
  const normalized = normalize(rel);
  if (normalized.startsWith('..') || normalized.includes(`..${sep}`)) return null;
  const parts = normalized.split(/[\\/]/).filter(Boolean);
  if (parts.some((part) => part.startsWith('.'))) return null;
  if (BLOCKED_DIRS.has(parts[0])) return null;
  const rootResolved = resolve(root);
  const file = resolve(root, normalized);
  if (file !== rootResolved && !file.startsWith(rootResolved + sep)) return null;
  return file;
}
