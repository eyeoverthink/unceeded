# DueLittle Records

## Unceded (AIS 460 final project)

The label's current release is **Unceded: Six Tracks on Land, Law, and LandBack**, Vaughn Scott's final project for AIS 460-01: Power and Politics in American Indian History (Dr. Baligh Ben Taleb, San Francisco State University, Fall 2026). Start at [`unceded/index.html`](unceded/index.html), which the home page features at the top.

- `unceded/` holds the album page, one page per track (liner notes, player, period images), `sources.html`, and `credits.html`. Plain HTML and CSS with one small script; it does not use the store's `app.js`, and every page also opens straight from the file.
- `audio/01-discovery.mp3` … `audio/06-shuumi.mp3` are the tracks. If a file is missing, its player says "Audio coming Dec 15."
- `images/illustrations/` holds the illustrations made for this project. `images/archival/` holds public-domain and openly licensed historical images. `images/manifest.json` (mirrored in `images/manifest.js` so the pages work offline) lists each file's title, creator, date, source, archive ID, and license, and `images/CREDITS.md` has the same list as text.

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
| `COMFYUI_URL` | `http://127.0.0.1:8188` | local ComfyUI |
| `COMFYUI_CKPT` | `sd_xl_base_1.0.safetensors` | SDXL checkpoint name inside ComfyUI |
| `PIPER_BIN` | `piper` | Piper executable |
| `PIPER_MODEL` | empty | path to a Piper `.onnx` voice |
| `FFMPEG_BIN` | `ffmpeg` | teaser cutter |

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
server/agents/studio     stage 3 cover, voice, teaser
server/receipts.js       stage 4 stub (every model output already calls append)
server/memory.js         short-term transcript, per artist and session
chat.js                  green room on artists.html
desk.js                  A&R desk on desk.html
```

Stages 1–3 are live. `GET /api/stages` describes all four. `GET /api/receipts` still answers **501**. Chat, the desk, and the studio share the LLM stream, the SSE framing, and the receipt hook. Generated sleeves, tones, and teasers land in `generated-assets/`, which is gitignored.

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
3. **Studio.** Cover, Piper intro, and an ffmpeg teaser. See below. Each output calls `receipts.append()`.
4. **Verified receipts.** `append()` already runs after each chat reply, desk output, and studio output, and returns an empty signature. The real log will be an Ed25519-signed hash chain, viewable from `GET /api/receipts`. The signing key stays on the machine and is never committed.

### Studio

After the critic signs a packet, **Send to Studio** opens [the studio](http://localhost:5317/studio.html) with that artist, record, track, and cover prompt. You can also open the page and pick a record yourself.

`POST /api/studio` streams `step-start`, `delta`, and `step-done` for cover, voice, then teaser.

With your own tools (no keys, nothing leaves the machine):

```bash
# ComfyUI running, SDXL checkpoint installed under that name
# Piper installed, PIPER_MODEL pointing at a local .onnx voice
cp .env.example .env
# then set COMFYUI_URL, COMFYUI_CKPT, PIPER_BIN, PIPER_MODEL, FFMPEG_BIN
npm start
```

`LLM_BACKEND=mock` does not call ComfyUI or Piper. The sleeve is a paper PNG, the intro is the Dough-Bot's line plus a tone, and ffmpeg cuts a teaser from those if `ffmpeg` is on the PATH. Every fallback is labeled on the card. If ffmpeg is missing, the teaser card says so and the other two previews still work.

```bash
npm run start:mock
```

Chat API, short version:

```bash
curl -N -X POST http://localhost:5317/api/chat \
  -H 'content-type: application/json' \
  -d '{"artistId":"ink-cloud","message":"is it raining?","sessionId":"demo"}'
```
