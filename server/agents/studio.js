/**
 * Stage 3 — studio. Not built yet.
 *
 * run({ trackId, kind, signal }) with kind one of:
 *   cover  — local ComfyUI SDXL at config.studio.comfyUrl
 *   teaser — short video
 *   voice  — Piper TTS intro (config.studio.piperBin / piperModel)
 * Resolves to { kind, url } pointing at a file the static server can play.
 */
export const STUDIO_JOBS = ['cover', 'teaser', 'voice'];

export async function runStudio() {
  const error = new Error('Studio is stage 3 and is not built yet.');
  error.code = 'not_implemented';
  error.stage = 3;
  throw error;
}
