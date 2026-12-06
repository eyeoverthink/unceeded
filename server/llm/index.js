import { createMockBackend } from './mock.js';
import { createOllamaBackend } from './ollama.js';

export function createBackend(config) {
  if (config.backend === 'mock') return createMockBackend({ streamMs: config.mockStreamMs });
  return createOllamaBackend({ baseUrl: config.ollamaBaseUrl, model: config.ollamaModel });
}
