import { deflateSync, crc32 } from 'node:zlib';

const SLEEVES = {
  'lavender-loop': ['#d8d3f5', '#6a5cff'],
  'pixel-puddle': ['#eaff8a', '#2f7d32'],
  'bolt-bloop': ['#ffd0e4', '#e0479e'],
  'ink-cloud': ['#cfe9ff', '#3a7ca5'],
  'the-doodles': ['#fff3b0', '#111111'],
  'rust-riff': ['#ffc9b5', '#c4522a'],
};

/** 5×7 glyphs, rows of 0/1. Enough for sleeve titles. */
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
};

export function sleeveColors(artistId) {
  return SLEEVES[artistId] || ['#f4f1ff', '#111111'];
}

/** Square paper sleeve. Deterministic pixels, no external font. */
export function coverPng({ title, subtitle, artistId, size = 480 }) {
  const [top, bottom] = sleeveColors(artistId).map(hex);
  const pixels = Buffer.alloc(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    pixels[row] = 0;
    const t = y / (size - 1);
    const r = Math.round(top.r + (bottom.r - top.r) * t);
    const g = Math.round(top.g + (bottom.g - top.g) * t);
    const b = Math.round(top.b + (bottom.b - top.b) * t);
    for (let x = 0; x < size; x++) {
      const edge = x < 10 || y < 10 || x >= size - 10 || y >= size - 10;
      const i = row + 1 + x * 3;
      pixels[i] = edge ? 0x11 : r;
      pixels[i + 1] = edge ? 0x11 : g;
      pixels[i + 2] = edge ? 0x11 : b;
    }
  }
  const line = fit(title, 16);
  const sub = fit(subtitle, 18);
  blit(pixels, size, line, size / 2, size * 0.58, 6);
  blit(pixels, size, sub, size / 2, size * 0.74, 4);
  return encodePng(size, size, pixels);
}

/** Short sine tone so the audio element has something to play. Not a voice. */
export function toneWav({ seconds = 2, freq = 440, sampleRate = 22050 } = {}) {
  const n = Math.max(1, Math.floor(seconds * sampleRate));
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const env = Math.min(1, i / 400, (n - i) / 400);
    const sample = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.25 * env;
    data.writeInt16LE(Math.round(sample * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function hex(value) {
  const n = value.replace('#', '');
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16),
  };
}

function fit(text, max) {
  const clean = String(text || '').toUpperCase().replace(/[^A-Z .\-]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.slice(0, max) || 'DUE LITTLE';
}

function blit(pixels, size, text, centerX, centerY, scale) {
  const glyphW = 5 * scale + scale;
  const width = text.length * glyphW;
  let x0 = Math.round(centerX - width / 2);
  const y0 = Math.round(centerY);
  for (const ch of text) {
    const glyph = FONT[ch] || FONT[' '];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const x = x0 + gx * scale + sx;
            const y = y0 + gy * scale + sy;
            if (x < 12 || y < 12 || x >= size - 12 || y >= size - 12) continue;
            const i = y * (1 + size * 3) + 1 + x * 3;
            pixels[i] = 0x11;
            pixels[i + 1] = 0x11;
            pixels[i + 2] = 0x11;
          }
        }
      }
    }
    x0 += glyphW;
  }
}

function encodePng(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}
