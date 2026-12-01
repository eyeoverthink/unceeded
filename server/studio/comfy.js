/**
 * Local ComfyUI SDXL. Standard queue: POST /prompt, poll GET /history/:id, GET /view.
 * No API key. The checkpoint name comes from COMFYUI_CKPT.
 */
export function buildSdxlPrompt({ positive, negative, ckpt, seed, prefix = 'duelittle' }) {
  return {
    4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: ckpt } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: positive, clip: ['4', 1] } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: negative, clip: ['4', 1] } },
    3: {
      class_type: 'KSampler',
      inputs: {
        seed: seed >>> 0,
        steps: 20,
        cfg: 7,
        sampler_name: 'euler',
        scheduler: 'normal',
        denoise: 1,
        model: ['4', 0],
        positive: ['6', 0],
        negative: ['7', 0],
        latent_image: ['5', 0],
      },
    },
    8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: prefix, images: ['8', 0] } },
  };
}

export function splitCoverPrompt(text) {
  const raw = String(text || '').trim();
  const parts = raw.split(/\nNegative:\s*/i);
  const positive = parts[0].replace(/^SDXL prompt:\s*/i, '').trim();
  const negative = (parts[1] || 'photograph, 3d render, extra limbs, watermark, text').trim();
  return { positive: positive || 'hand-drawn dough robot, ink on paper, square album sleeve', negative };
}

export async function comfyReachable(baseUrl, fetchImpl = fetch, timeoutMs = 1500) {
  try {
    const res = await fetchImpl(`${baseUrl}/system_stats`, { signal: AbortSignal.timeout(timeoutMs) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function renderCover({
  baseUrl,
  positive,
  negative,
  ckpt,
  seed,
  fetchImpl = fetch,
  pollMs = 1000,
  timeoutMs = 120000,
  signal,
  onProgress,
}) {
  const prompt = buildSdxlPrompt({ positive, negative, ckpt, seed });
  let queued;
  try {
    queued = await fetchImpl(`${baseUrl}/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal,
    });
  } catch (error) {
    throw Object.assign(new Error('ComfyUI is unreachable.'), { code: 'unreachable', cause: error });
  }
  if (!queued.ok) {
    throw Object.assign(new Error(`ComfyUI rejected the prompt (${queued.status}).`), { code: 'unreachable' });
  }
  const body = await queued.json();
  const promptId = body.prompt_id;
  if (!promptId) throw Object.assign(new Error('ComfyUI did not return a prompt id.'), { code: 'unreachable' });

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'aborted' });
    if (onProgress) await onProgress('ComfyUI is painting the sleeve.');
    await delay(pollMs, signal);
    let historyRes;
    try {
      historyRes = await fetchImpl(`${baseUrl}/history/${promptId}`, { signal });
    } catch (error) {
      throw Object.assign(new Error('ComfyUI dropped the history poll.'), { code: 'unreachable', cause: error });
    }
    if (!historyRes.ok) continue;
    const history = await historyRes.json();
    const job = history[promptId];
    if (!job) continue;
    if (job.status?.status_str === 'error') {
      throw Object.assign(new Error('ComfyUI reported an error on this sleeve.'), { code: 'failed' });
    }
    const image = job.outputs?.['9']?.images?.[0];
    if (!image) continue;
    const view = new URL(`${baseUrl}/view`);
    view.searchParams.set('filename', image.filename);
    view.searchParams.set('subfolder', image.subfolder || '');
    view.searchParams.set('type', image.type || 'output');
    const file = await fetchImpl(view, { signal });
    if (!file.ok) throw Object.assign(new Error('ComfyUI would not hand back the image.'), { code: 'failed' });
    return Buffer.from(await file.arrayBuffer());
  }
  throw Object.assign(new Error('ComfyUI did not finish in time.'), { code: 'timeout' });
}

function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    if (!signal) return;
    const onAbort = () => {
      clearTimeout(timer);
      reject(Object.assign(new Error('aborted'), { code: 'aborted' }));
    };
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  });
}
