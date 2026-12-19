// Istalgan ismdan tutun oqish tartibi: matn niqobi ichida boshlanish nuqtasidan har bir pikselgacha bo'lgan
// masofa hisoblanadi (Dial algoritmi), shunda tutun harflar shakli bo'ylab oqib yozadi.

export interface NameData {
  /** Dunyo birligidagi quti: x, y, en, bo'y */
  box: [number, number, number, number];
  mask: Uint8Array;
  maskW: number;
  maskH: number;
  /** Har katakda 2 bayt: oqish vaqti va porlash */
  flow: Uint8Array;
  flowW: number;
  flowH: number;
  /** Tutun yo'li ulanadigan nuqta */
  entry: [number, number];
  /** Harflarning eng pastki chegarasi (dunyo birligida) */
  bottom: number;
}

const NB: readonly (readonly [number, number, number])[] = [
  [1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10],
  [1, 1, 14], [-1, 1, 14], [1, -1, 14], [-1, -1, 14],
];
const FAR = 1e9;

function blur(a: Float32Array, w: number, h: number, r: number): Float32Array {
  const b = new Float32Array(a.length);
  const n = 2 * r + 1;
  for (let k = 0; k < 2; k++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = -r; x < w; x++) {
        if (x + r < w) s += a[y * w + x + r];
        if (x - r - 1 >= 0) s -= a[y * w + x - r - 1];
        if (x >= 0) b[y * w + x] = s / n;
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y < h; y++) {
        if (y + r < h) s += b[(y + r) * w + x];
        if (y - r - 1 >= 0) s -= b[(y - r - 1) * w + x];
        if (y >= 0) a[y * w + x] = s / n;
      }
    }
  }
  return a;
}

const byte = (v: number): number => Math.min(255, Math.max(0, v * 255));

/** Kirill harflari: Great Vibes; unda yo'q harf (Қ, Ғ, Ҳ) bo'lsa — Cormorant Italic */
export function nameFont(text: string): string {
  if (!/[\u0400-\u04FF]/.test(text)) return "'Tutun Ism'";
  return /[\u0490-\u04FF]/.test(text) ? "'Tutun Kiril 2'" : "'Tutun Kiril'";
}

/** Imperial Script'da ʻ yo'q; ko'rinishi bir xil bo'lgan ‘ ishlatiladi */
export const nameGlyphs = (text: string): string => text.replace(/ʻ/g, '‘').replace(/ʼ/g, '’');

/** Uzun ikki so'zli ism ikki qatorga bo'linadi */
function splitLines(g: CanvasRenderingContext2D, text: string, font: string): string[] {
  g.font = `400px ${font}`;
  const one = (400 * 900) / g.measureText(text).width;
  const words = text.split(' ');
  if (one >= 215 || words.length < 2) return [text];
  let best: string[] = [text];
  let bestW = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const w = Math.max(...pair.map((l) => g.measureText(l).width));
    if (w < bestW) {
      bestW = w;
      best = pair;
    }
  }
  return best;
}

export function buildName(raw: string, dy: number): NameData {
  const text = nameGlyphs(raw);
  const font = nameFont(text);
  const Q = 1.3;
  const P = 130;
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('2D kanvas ochilmadi');
  const lines = splitLines(g, text, font);
  g.font = `400px ${font}`;
  const ink = (s: string): { l: number; w: number; a: number; d: number } => {
    const m = g.measureText(s);
    return { l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
  };
  const widest = Math.max(...lines.map((l) => ink(l).w));
  const fs = Math.min(lines.length > 1 ? 250 : 430, (400 * 900) / widest);
  g.font = `${fs}px ${font}`;
  const ms = lines.map(ink);
  const lead = fs * 0.82;
  const base = 742 + dy + (lines.length > 1 ? 40 : 0);
  const baseline = (i: number): number => base - (lines.length - 1 - i) * lead;
  const W = Math.max(...ms.map((m) => m.w));
  const top = Math.min(...ms.map((m, i) => baseline(i) - m.a));
  const bottom = Math.max(...ms.map((m, i) => baseline(i) + m.d));
  const left = 545 - W / 2;
  const box: [number, number, number, number] = [left - P, top - P, W + 2 * P, bottom - top + 2 * P];
  c.width = Math.ceil(box[2] * Q);
  c.height = Math.ceil(box[3] * Q);
  g.setTransform(Q, 0, 0, Q, 0, 0);
  g.font = `${fs}px ${font}`;
  g.lineJoin = 'round';
  g.lineWidth = lines.length > 1 ? 3.5 : 5;
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  lines.forEach((l, i) => {
    const x = P + (W - ms[i].w) / 2 + ms[i].l;
    const y = baseline(i) - box[1];
    g.fillText(l, x, y);
    g.strokeText(l, x, y);
  });
  const im = g.getImageData(0, 0, c.width, c.height).data;
  const mask = new Uint8Array(c.width * c.height);
  for (let i = 0; i < mask.length; i++) mask[i] = im[i * 4 + 3];

  // Kichik to'r: bitta katak 3x3 piksel
  const S = 3;
  const w = Math.ceil(c.width / S);
  const h = Math.ceil(c.height / S);
  const solid = new Uint8Array(w * h);
  const glow = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      let q = 0;
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const X = x * S + i;
          const Y = y * S + j;
          if (X >= c.width || Y >= c.height) continue;
          const v = mask[Y * c.width + X];
          s += v;
          q = Math.max(q, v);
        }
      }
      solid[y * w + x] = q > 110 ? 1 : 0;
      glow[y * w + x] = s / S / S / 255;
    }
  }
  // Boshlanish nuqtasi: birinchi qatorning chap cheti, o'rta balandlikda
  let seed = 0;
  let best = Infinity;
  const ty = ((baseline(0) - box[1] - fs * 0.23) * Q) / S;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid[y * w + x]) continue;
      const v = x + Math.abs(y - ty) * 0.75;
      if (v < best) {
        best = v;
        seed = y * w + x;
      }
    }
  }
  // Harf ichidan masofa; bo'sh joydan o'tish 7 barobar sekin (alohida harflar va nuqtalarga sakrash)
  const dist = new Int32Array(w * h).fill(FAR);
  const buckets: (number[] | undefined)[] = [];
  const push = (i: number, d: number): void => {
    if (d >= dist[i]) return;
    dist[i] = d;
    (buckets[d] ??= []).push(i);
  };
  push(seed, 0);
  let remain = solid.reduce((a, b) => a + b, 0);
  let maxD = 1;
  for (let d = 0; d < buckets.length && remain > 0; d++) {
    const b = buckets[d];
    if (!b) continue;
    for (const i of b) {
      if (dist[i] !== d) continue;
      if (solid[i]) {
        remain--;
        maxD = Math.max(1, d);
      }
      const x = i % w;
      const y = (i / w) | 0;
      for (const [a, e, cost] of NB) {
        const X = x + a;
        const Y = y + e;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = Y * w + X;
        push(j, d + cost * (solid[j] ? 1 : 7));
      }
    }
    buckets[d] = undefined;
  }
  // Tashqi kataklar eng yaqin harfning vaqtini oladi (to'zg'igan tutun shu vaqtda ko'rinadi)
  const tm = new Float32Array(w * h).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < solid.length; i++) {
    if (!solid[i]) continue;
    tm[i] = dist[i] / maxD;
    queue.push(i);
  }
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    const x = i % w;
    const y = (i / w) | 0;
    for (const [a, e] of NB) {
      const X = x + a;
      const Y = y + e;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X;
      if (tm[j] >= 0) continue;
      tm[j] = tm[i];
      queue.push(j);
    }
  }
  blur(tm, w, h, 1);
  const near = blur(Float32Array.from(glow), w, h, 3);
  const far = blur(glow, w, h, 11);
  const flow = new Uint8Array(w * h * 2);
  for (let i = 0; i < w * h; i++) {
    flow[i * 2] = byte(tm[i]);
    flow[i * 2 + 1] = byte(near[i] * 0.75 + far[i] * 1.5);
  }
  return {
    box, mask, maskW: c.width, maskH: c.height, flow, flowW: w, flowH: h, bottom,
    entry: [box[0] + (((seed % w) + 0.5) * S) / Q, box[1] + ((((seed / w) | 0) + 0.5) * S) / Q],
  };
}
