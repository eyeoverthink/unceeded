import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getConfig, loadDotEnv } from './config.js';
import { createMemory } from './memory.js';
import { loadPersonas } from './personas.js';
import { createBackend } from './llm/index.js';
import { createReceiptLog } from './receipts.js';
import { createApp } from './http.js';

export function start(overrides = {}) {
  loadDotEnv();
  const config = { ...getConfig(), ...overrides };
  if (overrides.studio) config.studio = { ...getConfig().studio, ...overrides.studio };
  const llm = overrides.llm || createBackend(config);
  const memory = overrides.memory || createMemory({ maxTurns: config.memoryTurns });
  const personas = overrides.personas || loadPersonas();
  const receipts = overrides.receipts || createReceiptLog();
  const server = createServer(createApp({ config, llm, memory, personas, receipts }));
  return new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, () => {
      server.off('error', reject);
      if (overrides.log !== false) {
        const addr = server.address();
        console.log(`DueLittle Records  http://localhost:${addr.port}  LLM_BACKEND=${config.backend}  model=${llm.model}`);
      }
      resolveListen(server);
    });
  });
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  start().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
