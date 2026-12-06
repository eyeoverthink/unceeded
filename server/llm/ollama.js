import { readOpenAIStream } from './openai-stream.js';

export class LlmOfflineError extends Error {
  constructor(message = 'The studio model is unreachable.') {
    super(message);
    this.code = 'offline';
    this.name = 'LlmOfflineError';
  }
}

/**
 * Local Ollama through its OpenAI-compatible chat endpoint.
 * No API key. Base URL and model come from the environment.
 */
export function createOllamaBackend({ baseUrl, model, fetchImpl = fetch } = {}) {
  let cached = { at: 0, ok: false };

  return {
    id: 'ollama',
    model,
    async ready() {
      if (Date.now() - cached.at < 5000) return cached.ok;
      cached = { at: Date.now(), ok: await ping(baseUrl, fetchImpl) };
      return cached.ok;
    },
    async *stream(messages, { signal } = {}) {
      const timeout = AbortSignal.timeout(120000);
      const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
      let res;
      try {
        res = await fetchImpl(`${baseUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages,
            stream: true,
            temperature: 0.7,
          }),
          signal: combined,
        });
      } catch {
        throw new LlmOfflineError();
      }
      if (!res.ok) {
        if (res.status >= 500 || res.status === 404) throw new LlmOfflineError();
        throw new Error(`Ollama responded ${res.status}`);
      }
      if (!res.body) throw new LlmOfflineError();
      yield* readOpenAIStream(res.body);
    },
  };
}

async function ping(baseUrl, fetchImpl) {
  try {
    const res = await fetchImpl(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}
