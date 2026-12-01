import { AR_AGENTS } from './agents/ar-desk.js';
import { STUDIO_JOBS } from './agents/studio.js';

/** Public description of the four-stage booth. Stages 1 and 2 answer for real. */
export function describeStages(config) {
  return {
    activeStage: 2,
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
        status: 'stub',
        summary: 'Cover art from local ComfyUI SDXL, a short video teaser, and a Piper TTS intro.',
        jobs: STUDIO_JOBS,
        config: {
          comfyUrl: config.studio.comfyUrl,
          piperBin: config.studio.piperBin,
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
