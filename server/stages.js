import { AR_AGENTS } from './agents/ar-desk.js';
import { STUDIO_JOBS } from './agents/studio.js';

/** Public description of the four-stage booth. Stages 1–3 answer for real. */
export function describeStages(config) {
  return {
    activeStage: 3,
    stages: [
      {
        id: 1,
        key: 'characters',
        name: 'Dough-Bot character agents',
        status: 'active',
        summary: 'Each Dough-Bot chats in its own voice, with short-term session memory and streamed replies.',
        route: 'POST /api/chat',
      },
      {
        id: 2,
        key: 'ar-desk',
        name: 'A&R desk',
        status: 'active',
        summary: 'A planner fans a brief out to bio, cover-concept, and promo-copy specialists. A critic may send one revision, then signs off. Steps stream to the desk.',
        agents: AR_AGENTS,
        route: 'POST /api/ar',
      },
      {
        id: 3,
        key: 'studio',
        name: 'Studio',
        status: 'active',
        summary: 'Cover art from local ComfyUI SDXL, a Piper intro, and an ffmpeg teaser. Missing tools fall back to a paper sleeve, a tone, and a note on the card.',
        jobs: STUDIO_JOBS,
        config: {
          comfyUrl: config.studio.comfyUrl,
          comfyCkpt: config.studio.comfyCkpt,
          piperBin: config.studio.piperBin,
          ffmpegBin: config.studio.ffmpegBin,
        },
        route: 'POST /api/studio',
      },
      {
        id: 4,
        key: 'receipts',
        name: 'Verified receipts',
        status: 'stub',
        summary: 'Every AI output is appended to an Ed25519-signed hash chain you can read in the UI.',
        route: 'GET /api/receipts',
      },
    ],
  };
}
