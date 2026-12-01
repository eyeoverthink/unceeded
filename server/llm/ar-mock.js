/**
 * Deterministic A&R packet. The first critic pass always sends promo back
 * once, because the draft one-liner leaves the track title out. The rewrite
 * puts the title first. The second critic pass signs off. No third loop.
 */
export function composeArMock(ctx) {
  const name = ctx.persona?.name || 'the Dough-Bot';
  const voice = ctx.persona?.role || 'songs';
  const record = ctx.album?.title || firstItem(ctx.persona?.discography) || 'the new record';
  const track = ctx.track || ctx.album?.songs?.[0] || firstItem(ctx.persona?.songs) || 'the single';
  const brief = clip(ctx.brief || 'a new release');
  switch (ctx.agent) {
    case 'planner':
      return [
        `Release plan for ${name} — ${record} — ${track}.`,
        `Brief: ${brief}.`,
        `1. Bio writer: a short bio in this voice (${voice}). Name ${track} and the one-take habit from the backstory.`,
        `2. Cover concept: an SDXL prompt for ComfyUI. Hand-drawn dough robot, ${voice}, square sleeve, ink outlines, no photorealism, no rendered letters.`,
        `3. Promo copy: one one-liner and two posts. The one-liner must contain the title ${track}. Checkout stays a preview.`,
        'Keep it warm, short, and on this desk.',
      ].join('\n');
    case 'bio':
      return `${name} (${voice}) works the way the backstory says: ${clip(ctx.persona?.backstory || 'a dough robot with a song in its head', 140)} ${track}, from ${record}, is the one this brief asked for — ${brief}.`;
    case 'cover-concept':
      return [
        `SDXL prompt: square album sleeve of ${name}, a hand-drawn dough robot, ${voice}, ink outlines on warm paper, holding the mood of ${track}.`,
        `Scene for ${record}: desk or stage that fits ${voice}, soft lamp light, pencil grain, sticker-thick black contour, no photorealism, no text, no watermark.`,
        'Negative: photograph, 3d render, extra limbs, glossy plastic, letters, logo.',
      ].join('\n');
    case 'promo-copy':
      return ctx.revision >= 1 ? promoRevised({ name, record, track }) : promoDraft({ name, record });
    case 'critic':
      return ctx.revision >= 1 ? criticSignOff(track) : criticHold(track);
    default:
      return `${name}: the desk has nothing for this chair.`;
  }
}

function promoDraft({ name, record }) {
  return [
    `One-liner: A new ${name} record for anyone still awake.`,
    `Post 1: Fresh dough on the desk. Press play when the room gets quiet.`,
    `Post 2: ${record} is up as vinyl, CD, and MP3. Checkout is still a preview.`,
  ].join('\n');
}

function promoRevised({ name, record, track }) {
  return [
    `One-liner: ${track} — a new ${name} record for anyone still awake.`,
    `Post 1: ${track} is on the desk. Press play when the room gets quiet.`,
    `Post 2: ${record} is up as vinyl, CD, and MP3. Checkout is still a preview.`,
    'Revised so the title leads.',
  ].join('\n');
}

function criticHold(track) {
  return [
    'SCORES',
    'bio: 8',
    'cover-concept: 9',
    'promo-copy: 4',
    'REVISE',
    `promo-copy: The one-liner never says ${track}. Put the title in the one-liner and in the first line of post 1.`,
    'SIGN-OFF',
    'hold',
  ].join('\n');
}

function criticSignOff(track) {
  return [
    'SCORES',
    'bio: 8',
    'cover-concept: 9',
    'promo-copy: 8',
    'REVISE',
    'none',
    'SIGN-OFF',
    'approved',
    `The one-liner now carries ${track}. Packet is signed.`,
  ].join('\n');
}

function firstItem(value) {
  if (Array.isArray(value)) return value[0] || '';
  if (typeof value === 'string') return value.split(',')[0].trim();
  return '';
}

function clip(text, max = 160) {
  return String(text).replace(/\s+/g, ' ').trim().slice(0, max);
}
