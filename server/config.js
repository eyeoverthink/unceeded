import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.js';

const BACKENDS = new Set(['ollama', 'mock']);

function positive(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Fill process.env from .env without overriding variables that are already set. */
export function loadDotEnv(path = join(ROOT, '.env')) {
  if (!existsSync(path)) return;
  const text = readFileSync(path, 'utf8');
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function getConfig() {
  const backend = (process.env.LLM_BACKEND || 'ollama').toLowerCase();
  if (!BACKENDS.has(backend)) {
    throw new Error(`LLM_BACKEND must be "ollama" or "mock" (got ${backend})`);
  }
  const port = Number(process.env.PORT || 5317);
  const memoryTurns = Number(process.env.MEMORY_TURNS || 8);
  const mockStreamMs = Number(process.env.MOCK_STREAM_MS || 0);
  return {
    root: ROOT,
    port: Number.isFinite(port) && port >= 0 ? port : 5317,
    host: process.env.HOST || '0.0.0.0',
    backend,
    ollamaBaseUrl: (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, ''),
    ollamaModel: process.env.OLLAMA_MODEL || 'llama3.2',
    memoryTurns: Number.isFinite(memoryTurns) && memoryTurns > 0 ? memoryTurns : 8,
    mockStreamMs: Number.isFinite(mockStreamMs) && mockStreamMs > 0 ? mockStreamMs : 0,
    studio: {
      comfyUrl: (process.env.COMFYUI_URL || 'http://127.0.0.1:8188').replace(/\/$/, ''),
      comfyCkpt: process.env.COMFYUI_CKPT || 'sd_xl_base_1.0.safetensors',
      comfyPollMs: positive(process.env.COMFYUI_POLL_MS, 1000),
      comfyTimeoutMs: positive(process.env.COMFYUI_TIMEOUT_MS, 120000),
      piperBin: process.env.PIPER_BIN || 'piper',
      piperModel: process.env.PIPER_MODEL || '',
      ffmpegBin: process.env.FFMPEG_BIN || 'ffmpeg',
      teaserSeconds: positive(process.env.STUDIO_TEASER_SECONDS, 4),
      assetsDir: process.env.STUDIO_ASSETS_DIR || join(ROOT, 'generated-assets'),
    },
  };
}
