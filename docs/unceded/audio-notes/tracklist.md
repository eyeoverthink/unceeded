# Unceded: tracklist and AI credits

Vaughn Scott, AIS 460-01, Dr. Baligh Ben Taleb. Durations measured with ffprobe.

## How to credit the tooling

- **Music and vocals (all six tracks):** generated with ElevenLabs Music, model `eleven_music_v2_5`, through the ElevenLabs connector (ElevenCreative flow "Unceded - AIS 460"). All singing and speaking voices are AI-generated; no human performer is on the recordings.
- **Lyrics and spoken-word text:** drafted by Grok Bot (an AI assistant) from your project report and public sources, then sent to the model as custom lyrics. Say so in the booklet, and check every fact and quote against your own sources (see `lyrics.md`).
- **Listen-check tools (not part of the audio):** ElevenLabs Scribe v1 speech-to-text and a local Whisper model (faster-whisper `small.en`/`base.en`) were used only to transcribe the finished tracks and compare them with the lyrics.
- Every prompt ended with the same hard constraint (below). The model does not guarantee it, so a human listen is still needed before you submit.

**Constraint text appended to every prompt:** HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.

## 1. Discovery

- **File:** `01-discovery.mp3`
- **Duration:** 3:20
- **Tool / model:** ElevenLabs Music, `eleven_music_v2_5`, custom lyrics (see `lyrics.md`), generated Dec 9, 2026
- **Sound:** Sparse, archival: one low close-miked narrator over a lone felt piano, a bowed cello drone and tape hiss, no drums, long silences.
- **Generation prompt:**

> Sparse archival ambient spoken word. One low, close-miked male narrator speaks slowly and plainly, spoken not sung, over a lone felt piano playing a few widely spaced notes, a bowed cello drone, faint tape hiss and room tone, like a restored old recording. About 60 bpm feel, no drums, long silences between lines, solemn and austere, with reverb slowly widening and one low string swell near the end. HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.

## 2. Removal Road

- **File:** `02-removal-road.mp3`
- **Duration:** 3:00
- **Tool / model:** ElevenLabs Music, `eleven_music_v2_5`, custom lyrics (see `lyrics.md`), generated Dec 9, 2026
- **Sound:** Heavy marching cinematic hip-hop: stomping military snare, deep 808 sub, low brass and cellos in a grim minor key, gravelly rap with a low sung hook.
- **Generation prompt:**

> Heavy marching cinematic hip-hop. Slow 82 bpm stomping military snare cadence with a deep kick, rumbling 808 sub bass, low brass and cellos playing a grim minor-key ostinato, relentless and weighted like a long forced march. Gravelly male rap and spoken vocal in a measured cadence, with a sung low hook on the chorus. Builds in weight toward the bridge, then thins to a bare slow pulse and fades out. HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.
- **Note:** requested 200 s; the model returned 3:00.

## 3. Allotment

- **File:** `03-allotment.mp3`
- **Duration:** 2:26
- **Tool / model:** ElevenLabs Music, `eleven_music_v2_5`, custom lyrics (see `lyrics.md`), generated Dec 9, 2026
- **Sound:** Mechanical, bureaucratic electronic spoken-rap: typewriter, rubber-stamp and filing-cabinet percussion, dry drum machine, cold synth bass, deadpan delivery.
- **Generation prompt:**

> Mechanical, bureaucratic spoken-word electronic hip-hop. Typewriter clicks, rubber stamp thuds, a ticking clock and filing cabinet slams as percussion, a dry clipped drum machine, cold analog synth bass, thin metallic synth pulses, 100 bpm, rigid and rhythmic, cold office-machine feel. A flat precise male spoken-rap vocal, deadpan and clinical, with a plain repeated chorus about the numbers. Ends with a lone typewriter and a final stamp. HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.
- **Note:** first take of this track. The model stopped at about 2:25 and left about 15 s of silence; I trimmed the silent tail (original: `work/03-allotment-take1-full160s.mp3`). Two retakes did not work: one failed for insufficient credits, one ran with the lyrics reset to auto and produced unrelated lyrics (`work/03-allotment-take2-AUTOLYRICS.mp3`, not used).

## 4. We Hold the Rock

- **File:** `04-we-hold-the-rock.mp3`
- **Duration:** 3:20
- **Tool / model:** ElevenLabs Music, `eleven_music_v2_5`, custom lyrics (see `lyrics.md`), generated Dec 9, 2026
- **Sound:** 1969 Bay Area protest soul-funk: Hammond organ, wah guitar, tight live drums, horn stabs, raw tape grit, rapped verses and a gang-sung chorus.
- **Generation prompt:**

> 1969 San Francisco Bay Area protest soul and funk. Raw gritty late-1960s tape sound: Hammond organ, wah-wah guitar, tight live funk drums, punchy horn stabs, walking bass guitar, about 104 bpm, urgent, defiant and joyful. Male spoken-word and rapped verses with a gang-sung soul chorus, call-and-response shouts of the title line, a stripped bridge of just bass and drums, then a full-band finale. HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.

## 5. Hold Them to Their Word

- **File:** `05-hold-them-to-their-word.mp3`
- **Duration:** 3:20
- **Tool / model:** ElevenLabs Music, `eleven_music_v2_5`, custom lyrics (see `lyrics.md`), generated Dec 9, 2026
- **Sound:** Cinematic hip-hop soul turning to hope: solo piano and calm spoken opening, boom-bap drums, rising strings and horn, major-key uplift, sung hook.
- **Generation prompt:**

> Cinematic hip-hop soul, a turn toward hope and resolve. Opens with solo piano under a calm spoken voice, then steady boom-bap drums enter, warm strings and French horn swell into a major-key uplift, about 88 bpm, dignified and resolved, with a soulful sung hook and a grand but restrained finish that resolves on a held major chord. HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.

## 6. Shuumi

- **File:** `06-shuumi.mp3`
- **Duration:** 3:20
- **Tool / model:** ElevenLabs Music, `eleven_music_v2_5`, custom lyrics (see `lyrics.md`), generated Dec 9, 2026
- **Sound:** Warm, present-day East Bay neo-soul / acoustic hip-hop: Rhodes, round bass, fingerpicked guitar, laid-back boom-bap, layered sung chorus.
- **Generation prompt:**

> Warm, rooted, present-day neo-soul and acoustic hip-hop with an East Bay community feel. Rhodes electric piano, warm round bass guitar, gently fingerpicked acoustic guitar, laid-back boom-bap drums with soft hi-hats and finger snaps, light mellow horns, about 92 bpm, golden-hour and welcoming. Warm spoken-rap verses, a soulful sung chorus with layered harmonies, a quiet bridge, and a full, uplifting final chorus. HARD CONSTRAINT: strictly no Native American music of any kind. No chanting, no vocables, no powwow drum, no frame drums, no hand drums, no flutes, no rattles, no ceremonial or pan-tribal sounds, no faux-Indigenous melodies or scales.

---
Total running time: 18:46
