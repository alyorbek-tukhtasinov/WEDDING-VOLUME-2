// Yozuvni "to'qish": har bir tanda ipi (tik ustun) tepadan yoki pastdan sirg'alib kelib, o'z joyiga tushadi.
import { DYE, atlasTile, rng, threadShift } from './atlas.js';

let ink = null;
/** Oq fonda o'qiladigan, oqsiz atlas (yozuv ichi uchun). */
export const inkTile = () => (ink ||= atlasTile({ w: 512, h: 1024, palette: ['anor', 'nil', 'zafar', 'pushti', 'siyoh', 'yashil', 'siyoh'], seed: 21 }));

const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);

/** Berilgan kenglikka sig'adigan o'lchamda yozuvni canvas'ga tayyorlaydi. */
export function makeWord(text, { width, max, dpr = 2, fill = null, seed = 5, family = '"Yeseva One", serif' }) {
  const m = document.createElement('canvas').getContext('2d');
  m.font = `100px ${family}`;
  const box = m.measureText(text);
  const size = Math.min(max, (width / box.width) * 100);
  const k = size / 100;
  const up = box.actualBoundingBoxAscent * k;
  const down = box.actualBoundingBoxDescent * k;
  const pad = 4;
  const W = Math.ceil((box.width * k + pad * 2) * dpr);
  const H = Math.ceil((up + down + pad * 2) * dpr);
  const src = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = src.getContext('2d');
  g.scale(dpr, dpr);
  g.font = `${size}px ${family}`;
  g.fillText(text, pad, up + pad);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-in';
  if (fill) g.fillStyle = fill;
  else {
    const t = inkTile();
    const p = g.createPattern(t, 'repeat');
    const s = (H * 1.5) / t.height;
    p.setTransform(new DOMMatrix().translate(W * 0.5, H * 0.52).scale(s * 1.15, s));
    g.fillStyle = p;
  }
  g.fillRect(0, 0, W, H);
  const thread = Math.max(2, Math.round(1.6 * dpr));
  const n = Math.ceil(W / thread);
  const r = rng(seed);
  const shift = threadShift(n, 1, seed);
  const delay = Float32Array.from({ length: n }, (_, i) => (i / n) * 0.42 + r() * 0.2);
  return {
    src, W, H, n, thread, shift, delay, cssW: W / dpr, cssH: H / dpr, base: up + pad,
    /** g'ga (ox, oy) nuqtadan t (0..1) holatini chizadi; reach — iplar qancha uzoqdan keladi (px) */
    paint(ctx, t, ox = 0, oy = 0, reach = H * 1.6) {
      if (t >= 1) return void ctx.drawImage(src, ox, oy);
      for (let i = 0; i < n; i++) {
        const e = ease((t - delay[i]) / 0.38);
        if (e <= 0) continue;
        const x = i * thread;
        const dir = shift[i] > 0 ? 1 : -1;
        const dy = (1 - e) * (dir * reach * (0.55 + Math.abs(shift[i])));
        // Yo'lda kelayotgan ip cho'zilib turadi
        const st = 1 + (1 - e) * 2.4;
        ctx.globalAlpha = Math.min(1, e * 1.6);
        ctx.drawImage(src, x, 0, thread, H, ox + x, oy + dy - (H * (st - 1)) / 2, thread, H * st);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Bo'limlar chegarasi: iplari notekis tugagan rangli chet (data URL niqob). */
export function featherMask(seed = 3, w = 480, h = 120) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d');
  for (const [pass, a] of [[0, 1], [1, 0.5], [2, 0.3]]) {
    const s = threadShift(w / 2, h * 0.36, seed + pass);
    g.globalAlpha = a;
    for (let i = 0; i < w / 2; i++) {
      const y = h * (0.5 - pass * 0.1) + s[i];
      g.fillRect(i * 2, y, 2, h - y);
    }
  }
  return c.toDataURL();
}

export const wishStripe = (key) => {
  let h = 2166136261;
  for (const ch of String(key)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  const r = rng(h);
  const c = ['anor', 'zafar', 'nil', 'yashil', 'pushti'];
  const a = Math.floor(r() * 5);
  return { bg: DYE[c[a]], dot: DYE[c[(a + 1 + Math.floor(r() * 4)) % 5]], dark: c[a] !== 'zafar' && c[a] !== 'pushti', n: 3 + Math.floor(r() * 4) };
};
