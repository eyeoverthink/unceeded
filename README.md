# DueLittle Records

An AI record label by Vaughn Scott (EyeOverThink®). The artists are the **Dough-Bots**.

- Store: records, CDs, MP3s (checkout is a preview; no payments yet)
- First single: *Rising Up (DueLittle Theme)*, made with ACE-Step 1.5 (MIT) on our studio Mac; art by Z-Image Turbo (Apache 2.0)
- Hand-drawn kit + CSS robots by Vaughn Scott

The HTML pages still open on their own. Chat is an extra booth on the Dough-Bots page. If that booth is down, the shop, the player, and the artist pages keep working and the green room says it is offline.

## Run the site

You need Node 18 or newer. There are no npm dependencies. The server is Node's built-in HTTP server: it serves these static files and streams chat as server-sent events. One process, nothing to install beyond Node.

```bash
npm start
```

Then open <http://localhost:5317>. The Dough-Bot booth is on [Artists](http://localhost:5317/artists.html). Default port is **5317**.

### With Ollama (local model, no API key)

[Ollama](https://ollama.com) has to be running on this machine.

```bash
ollama pull llama3.2
cp .env.example .env
npm start
```

`OLLAMA_BASE_URL` defaults to `http://localhost:11434` and `OLLAMA_MODEL` defaults to `llama3.2`. Change either in `.env`. Do not commit `.env`. There is no paid API and no key to paste.

If Ollama is not running, the pages still load. The green room says the studio brain is asleep.

### With the mock booth (no model)

Deterministic replies, so you can demo and test with nothing else installed:

```bash
npm run start:mock
```

That is `LLM_BACKEND=mock`. Set `MOCK_STREAM_MS=40` in the environment if you want the tokens to arrive slowly enough to see.

### Useful environment variables

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `5317` | |
| `LLM_BACKEND` | `ollama` | `ollama` or `mock` |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | |
| `OLLAMA_MODEL` | `llama3.2` | |
| `MEMORY_TURNS` | `8` | how many exchanges a booth session keeps |
| `COMFYUI_URL` | `http://127.0.0.1:8188` | stage 3, unused for now |
| `PIPER_BIN` | `piper` | stage 3, unused for now |

Copy `.env.example` to `.env`. Real environment variables win over the file.

### Tests

```bash
npm test
```

## Architecture

```
agents/personas.json     Dough-Bot name, voice, backstory. Add a character by adding an object.
server/index.js          one command: static files + /api
server/llm/              ollama | mock, same stream() interface
server/agents/character  stage 1 chat
server/agents/ar-desk    stage 2 stub
server/agents/studio     stage 3 stub
server/receipts.js       stage 4 stub (every reply already calls append)
server/memory.js         short-term transcript, per artist and session
chat.js                  green room on artists.html
```

Stage 1 is the only live stage. `GET /api/stages` describes all four. `POST /api/ar`, `POST /api/studio`, and `GET /api/receipts` answer **501** until those stages are filled in. They share the LLM stream, the SSE framing, and the receipt hook, so later work does not have to rewire the page.

1. **Characters (this stage).** `POST /api/chat` with `{ artistId, message, sessionId }` streams `session`, `delta`, and `done` events. Memory is the last few turns for that session, in the server process. The browser also keeps the visible transcript in `localStorage`. Clearing the chat deletes both.
2. **A&R desk.** A planner, then bio / cover concept / promo copy in parallel, then a critic who signs off. The stub in `server/agents/ar-desk.js` is the event shape those steps will stream.
3. **Studio.** Cover art from local ComfyUI SDXL (`COMFYUI_URL`), a short video teaser, and a Piper TTS intro. No network calls yet.
4. **Verified receipts.** `append()` already runs after each reply and returns an empty signature. The real log will be an Ed25519-signed hash chain, viewable from `GET /api/receipts`. The signing key stays on the machine and is never committed.

Chat API, short version:

```bash
curl -N -X POST http://localhost:5317/api/chat \
  -H 'content-type: application/json' \
  -d '{"artistId":"ink-cloud","message":"is it raining?","sessionId":"demo"}'
```
