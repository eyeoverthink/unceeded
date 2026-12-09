# DueLittle Records presents *Unceded*

**Unceded: Six Tracks on Land, Law, and LandBack** is the final project of Vaughn D. Scott (eyeoverthink® Productions) for **AIS 460-01: Power and Politics in American Indian History**, taught by **Dr. Baligh Ben Taleb** at **San Francisco State University**, Fall 2026. It's a six-track audio project with a liner-notes booklet, a website, and a recorded class presentation. It's released here on DueLittle Records, Vaughn's AI record label, whose original store and Dough-Bots pages are documented [further down](#the-label-site).

- **Start here:** [`unceded/index.html`](unceded/index.html) (the album page). The label home page, `index.html`, features it at the top.
- **Presentation video:** [`docs/unceded/presentation/unceded-presentation-720p.mp4`](docs/unceded/presentation/unceded-presentation-720p.mp4) (5:07, with captions)
- **Liner-notes booklet:** [`docs/unceded/booklet/unceded-liner-notes.pdf`](docs/unceded/booklet/unceded-liner-notes.pdf) ([Markdown](docs/unceded/booklet/unceded-liner-notes.md))
- **Image credits:** [`images/CREDITS.md`](images/CREDITS.md)

## Research question and thesis

**Research question.** How did U.S. law turn Native homelands into property only the United States could take, and can the same legal tools bring land back?

**Thesis.** Land return is the correction of a legal fiction, and it works when Native nations lead it.

Land was not only taken by soldiers and settlers. It was taken on paper. In *Johnson v. M'Intosh* (1823), Chief Justice Marshall wrote discovery into American property law: tribes could keep living on their land, but they could only sell it to the United States. Removal, allotment, and termination were all built on that idea. LandBack uses the same paperwork in reverse, through deeds, trusts, treaties, and court rulings, and those tools only work when Native nations are the ones directing them.

## The six tracks

| # | Track | Era | Length | What it covers | Page |
|---|---|---|---|---|---|
| 1 | Discovery | 1452–1823 | 3:20 | Papal bulls, then *Johnson v. M'Intosh* makes discovery U.S. law; tribes are left a "right of occupancy" | [`01-discovery.html`](unceded/01-discovery.html) |
| 2 | Removal Road | 1830s | 3:00 | The Indian Removal Act (1830); Muscogee (Creek) and Cherokee removal; the Creek treaty promises | [`02-removal-road.html`](unceded/02-removal-road.html) |
| 3 | Allotment | 1887–1934 | 2:26 | The Dawes Act breaks up reservations; tribal land falls from about 138 million acres to about 48 million by 1934 | [`03-allotment.html`](unceded/03-allotment.html) |
| 4 | We Hold the Rock | 1969–1971 | 3:20 | Termination and relocation; Indians of All Tribes occupy Alcatraz; Richard Oakes and SF State students | [`04-we-hold-the-rock.html`](unceded/04-we-hold-the-rock.html) |
| 5 | Hold Them to Their Word | 2020 | 3:20 | *McGirt v. Oklahoma*: the Creek reservation was never disestablished | [`05-hold-them-to-their-word.html`](unceded/05-hold-them-to-their-word.html) |
| 6 | Shuumi | 2011–now | 3:20 | The Sogorea Te' encampment (2011), the land trust and Shuumi Land Tax (2015); Eureka returns Tuluwat Island to the Wiyot by deed (2019) | [`06-shuumi.html`](unceded/06-shuumi.html) |

Total running time: 18:46. Track 3 may be replaced with a new take later; dropping a new `audio/03-allotment.mp3` in with the same name is enough.

## Ethics statement

From the liner notes:

1. **No Native songs or ceremonial sounds.** The tracks do not borrow, sample, or imitate Native songs, drums, flutes, chants, or ceremonial sounds.
2. **Native words only with citation.** When Native people's words appear, in the audio or in the notes, they come from a public, cited source.
3. **Credit every source.** Every source is in the bibliography ([`unceded/sources.html`](unceded/sources.html)).
4. **Interviews only with permission.** No new interviews were recorded for this project.

> I am not Native, and this project is not a claim to speak for any Native nation. It is my attempt, as a student and a musician, to show what I learned about how land was taken by law and how Native nations are using law to bring it back.

**Images:** there are no AI-generated images of Native people. The seven project illustrations show no people. The archival images are real historical documents, maps, portraits, and photographs that are public domain or openly licensed, and their captions name people only as the source names them. No image shows a ceremony, a sacred object, a burial, or victims of violence.

## AI credits

From the liner notes: music and vocals on all six tracks were generated with ElevenLabs Music (model `eleven_music_v2_5`). Every voice on the recordings is AI-generated; no human performer is on them. Every generation prompt told the model to use no Native music or ceremonial sounds of any kind. The lyrics and spoken-word text were drafted with AI assistance from the project report and public sources, then edited by Vaughn. In Track 4 the narrator reads one line from the 1969 Indians of All Tribes proclamation; those are their words, cited in the bibliography. The illustrations were made for this project with AI image tools. They are not archival photos.

The presentation narration is AI-generated (ElevenLabs). Per-track prompts and running times are in [`docs/unceded/audio-notes/tracklist.md`](docs/unceded/audio-notes/tracklist.md), and the lyrics are in [`lyrics.md`](docs/unceded/audio-notes/lyrics.md).

## Image credits

- 7 **illustrations made for this project** (`images/illustrations/`, web size; full resolution in `docs/unceded/illustrations/` with [`captions.md`](docs/unceded/illustrations/captions.md)).
- 19 **archival images** (`images/archival/`) from the Library of Congress, the National Archives, the National Park Service, the Metropolitan Museum of Art, the Bureau of American Ethnology, and Wikimedia Commons, all public domain, CC0, CC BY, or CC BY-SA.

Each file's title, creator, date, source URL, archive ID, and license are in [`images/CREDITS.md`](images/CREDITS.md) and [`images/manifest.json`](images/manifest.json), and the [credits page](unceded/credits.html) shows them. CC BY-SA images are shared under the same license.

## View or run it

- **With the server** (Node 18+, no npm dependencies): `npm start`, then open <http://localhost:5317/unceded/index.html>. `npm run start:mock` also works and needs no local model.
- **Without a server:** open `unceded/index.html` in a browser. Every Unceded page, including the players, the video, and the credits table, works from the file. (Chrome blocks caption files on `file:` pages, so the video plays without captions that way; use the server, or the MP4, which carries them.)

## Folder map

```
unceded/                    the Unceded site
  index.html                album page: question, thesis, tracks, statement, ethics, presentation, booklet
  01-discovery.html … 06-shuumi.html   one page per track: illustration, liner notes, player, archival images
  sources.html              annotated bibliography and additional sources
  credits.html              audio/AI credits and the image table (rendered from images/manifest.js)
  unceded.css, unceded.js   styles; audio fallback and credits table
  feature.css               the Unceded banner on the label home page
audio/                      01-discovery.mp3 … 06-shuumi.mp3
images/
  illustrations/            7 project illustrations (web size)
  archival/                 19 public-domain / openly licensed images
  manifest.json, manifest.js, CREDITS.md
docs/unceded/
  presentation/             unceded-presentation-720p.mp4 and .webm, captions.vtt/.srt, script.md, poster.jpg
    slides/                 slide-01.png … slide-12.png (the 12 slides in the video)
    deck/                   AIS460_Presentation.pptx and .pdf (the 11-slide class deck)
  cue-cards/                unceded-cue-cards-phone.pdf and .md (match the 11-slide deck)
  booklet/                  unceded-liner-notes.pdf and .md
  audio-notes/              lyrics.md, tracklist.md
  illustrations/            the 7 illustrations at full resolution, plus captions.md
docs/unceded-site-shots/    screenshots of the site
```

The presentation MP4 is a 720p re-encode of the 1080p original (about 64 MB), kept smaller for the repository. It carries the captions as a subtitle track too. A WebM copy (VP9/Opus) sits next to it for browsers without H.264.

---

# The label site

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
