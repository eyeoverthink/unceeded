# DueLittle Records

An AI record label by Vaughn Scott (EyeOverThink®). The artists are the **Dough-Bots**.

- Store: records, CDs, MP3s (checkout is a preview; no payments yet)
- First single: *Rising Up (DueLittle Theme)*, made with ACE-Step 1.5 (MIT) on our studio Mac; art by Z-Image Turbo (Apache 2.0)
- Hand-drawn kit + CSS robots by Vaughn Scott

The HTML pages still open on their own. Chat is a booth on the Dough-Bots page, and the A&R desk is a live multi-agent release plan. If that booth is down, the shop, the player, and the artist pages keep working and the desk says it is offline.

## Run the site

You need Node 18 or newer. There are no npm dependencies. The server is Node's built-in HTTP server: it serves these static files and streams chat as server-sent events. One process, nothing to install beyond Node.

```bash
npm start
```

Then open <http://localhost:5317>. Talk to a Dough-Bot on [Artists](http://localhost:5317/artists.html). Watch a release get planned on the [A&R desk](http://localhost:5317/desk.html). Default port is **5317**.

### With Ollama (local model, no API key)

[Ollama](https://ollama.com) has to be running on this machine.

```bash
ollama pull llama3.2
cp .env.example .env
npm start
```

`OLLAMA_BASE_URL` defaults to `http://localhost:11434` and `OLLAMA_MODEL` defaults to `llama3.2`. Change either in `.env`. Do not commit `.env`. There is no paid API and no key to paste.

If Ollama is not running, the pages still load. The green room and the A&R desk say the studio brain is asleep.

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
agents/ar-roles.json     Planner, bio, cover concept, promo, critic. Prompts live here.
agents/catalog.json      Records and tracks the desk can plan.
server/index.js          one command: static files + /api
server/llm/              ollama | mock, same stream() interface
server/agents/character  stage 1 chat
server/agents/ar-desk    stage 2 release desk
server/agents/studio     stage 3 stub
server/receipts.js       stage 4 stub (every model output already calls append)
server/memory.js         short-term transcript, per artist and session
chat.js                  green room on artists.html
desk.js                  A&R desk on desk.html
```

Stages 1 and 2 are live. `GET /api/stages` describes all four. `POST /api/studio` and `GET /api/receipts` answer **501** until those stages are filled in. They share the LLM stream, the SSE framing, and the receipt hook.

### A&R desk

`POST /api/ar` with `{ artistId, albumId, track, brief }` streams the packet:

1. **Planner** writes the plan and assigns the three tasks.
2. **Bio, cover concept, and promo** run in parallel. The cover concept is an SDXL prompt for the later ComfyUI job.
3. **Critic** scores them. It can send revision notes back once. The next critic pass signs off. There is no second loop.

Events are `step-start`, `delta`, `step-done` (agent name, role, and `ms`), then `revise` if needed, then `done`. On the mock booth the promo one-liner leaves the track title out, the critic sends it back, and the rewrite leads with the title. `MOCK_STREAM_MS=40` makes that easy to watch.

```bash
curl -N -X POST http://localhost:5317/api/ar \
  -H 'content-type: application/json' \
  -d '{"artistId":"lavender-loop","albumId":"moon-tapes","track":"Crescent Nap","brief":"late-night single for the cassette crowd"}'
```

1. **Characters.** `POST /api/chat` with `{ artistId, message, sessionId }` streams `session`, `delta`, and `done` events. Memory is the last few turns for that session, in the server process. The browser also keeps the visible transcript in `localStorage`. Clearing the chat deletes both.
2. **A&R desk.** Planner, then bio / cover concept / promo copy in parallel, then a critic with one revision cap. Each output calls `receipts.append()`.
3. **Studio.** Cover art from local ComfyUI SDXL (`COMFYUI_URL`), a short video teaser, and a Piper TTS intro. No network calls yet. The cover card on the desk is the prompt that job will use.
4. **Verified receipts.** `append()` already runs after each chat reply and each desk output, and returns an empty signature. The real log will be an Ed25519-signed hash chain, viewable from `GET /api/receipts`. The signing key stays on the machine and is never committed.

Chat API, short version:

```bash
curl -N -X POST http://localhost:5317/api/chat \
  -H 'content-type: application/json' \
  -d '{"artistId":"ink-cloud","message":"is it raining?","sessionId":"demo"}'
```
