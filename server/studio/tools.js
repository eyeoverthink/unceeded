import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const FONTS = [
  process.env.STUDIO_FONT,
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
].filter(Boolean);

export function findFont() {
  return FONTS.find((path) => existsSync(path)) || '';
}

export function runPiper({ bin, model, text, outPath, timeoutMs = 60000 }) {
  if (!bin || !model) return Promise.resolve({ ok: false, reason: 'Piper model is not set.' });
  return runProcess(bin, ['--model', model, '--output_file', outPath], { input: text, timeoutMs, outPath });
}

export function runTeaser({ bin, coverPath, audioPath, outPath, title, seconds = 4, timeoutMs = 60000 }) {
  const font = findFont();
  const filters = [
    'scale=720:720:force_original_aspect_ratio=increase',
    'crop=720:720',
    "zoompan=z='min(zoom+0.002,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=90:s=720x720:fps=25",
  ];
  if (font && title) {
    filters.push(`drawtext=fontfile=${font}:text='${escapeDrawtext(title)}':fontsize=40:fontcolor=0x111111:borderw=3:bordercolor=0xfefefe:x=(w-text_w)/2:y=h-100`);
  }
  const args = [
    '-y',
    '-loop', '1',
    '-i', coverPath,
    '-i', audioPath,
    '-t', String(seconds),
    '-vf', filters.join(','),
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-shortest',
    '-movflags', '+faststart',
    outPath,
  ];
  return runProcess(bin || 'ffmpeg', args, { timeoutMs, outPath });
}

function escapeDrawtext(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, '').replace(/%/g, '').slice(0, 48);
}

function runProcess(bin, args, { input, timeoutMs, outPath }) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(bin, args, { stdio: [input == null ? 'ignore' : 'pipe', 'ignore', 'pipe'] });
    } catch {
      return resolve({ ok: false, reason: 'missing' });
    }
    let err = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolve({ ok: false, reason: 'timeout' });
    }, timeoutMs);
    child.on('error', () => {
      clearTimeout(timer);
      resolve({ ok: false, reason: 'missing' });
    });
    child.stderr?.on('data', (chunk) => {
      err = (err + chunk.toString()).slice(-500);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const ok = code === 0 && (!outPath || existsSync(outPath));
      resolve(ok ? { ok: true } : { ok: false, reason: err || `exit ${code}` });
    });
    if (input != null && child.stdin) child.stdin.end(input);
  });
}
