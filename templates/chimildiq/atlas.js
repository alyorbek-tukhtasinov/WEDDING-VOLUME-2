// Xonatlas naqshi: avval gullar tekis ranglarda chiziladi, keyin har bir tanda ipi (ustun)
// tik yo'nalishda biroz suriladi. Haqiqiy abrbandi matosidagi "abr" (bulutsimon chet) shundan chiqadi.

export const DYE = {
  white: '#f8f4f0',
  anor: '#c2103c', // anor qizili
  zafar: '#f7ad14', // za'faron
  yashil: '#0b7a5b',
  nil: '#1d2b86', // nil bo'yog'i
  siyoh: '#17102e',
  pushti: '#f0628c',
};

/** Ranglar tartibi: zamin, katta bodom, ikkinchi halqa, uchinchi halqa, o'zak, taroq */
export const PALETTES = {
  shohi: ['anor', 'white', 'nil', 'zafar', 'anor', 'yashil', 'siyoh'],
  tun: ['nil', 'white', 'anor', 'zafar', 'siyoh', 'pushti', 'siyoh'],
  bahor: ['yashil', 'white', 'siyoh', 'zafar', 'anor', 'pushti', 'siyoh'],
  quyosh: ['zafar', 'white', 'anor', 'siyoh', 'pushti', 'nil', 'siyoh'],
  oq: ['white', 'anor', 'zafar', 'white', 'nil', 'yashil', 'siyoh'],
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Iplarning surilishi: 6–14 ipdan iborat bog'lamlar birga, har bir ip esa yana ozgina alohida suriladi. */
export function threadShift(n, amp, seed = 7) {
  const r = rng(seed);
  const out = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; ) {
    const len = 5 + Math.floor(r() * 9);
    const next = (r() - 0.5) * 1.3;
    for (let k = 0; k < len && i < n; k++, i++) {
      const u = k / len;
      out[i] = (prev + (next - prev) * u + (r() - 0.5) * 0.75) * amp;
    }
    prev = next;
  }
  return out;
}

const lens = (g, x, y, w, h) => {
  g.beginPath();
  g.moveTo(x, y - h);
  g.bezierCurveTo(x + w * 1.25, y - h * 0.42, x + w * 1.25, y + h * 0.42, x, y + h);
  g.bezierCurveTo(x - w * 1.25, y + h * 0.42, x - w * 1.25, y - h * 0.42, x, y - h);
  g.fill();
};

function comb(g, x, y, dir, len, teeth, step, w) {
  g.fillRect(x - w, y - (teeth * step) / 2, w * 2, teeth * step);
  for (let i = 0; i < teeth; i++) {
    const l = len * (0.62 + 0.38 * Math.sin((Math.PI * (i + 0.5)) / teeth));
    g.beginPath();
    const yy = y - (teeth * step) / 2 + i * step;
    g.moveTo(x, yy);
    g.lineTo(x + dir * l, yy + step * 0.28);
    g.lineTo(x, yy + step * 0.6);
    g.fill();
  }
}

function motif(g, W, H, p) {
  const c = p.map((k) => DYE[k]);
  g.fillStyle = c[0];
  g.fillRect(0, 0, W, H);
  const medal = (x, y) => {
    g.fillStyle = c[6]; lens(g, x, y, W * 0.268, H * 0.352);
    g.fillStyle = c[1]; lens(g, x, y, W * 0.232, H * 0.318);
    g.fillStyle = c[2]; lens(g, x, y, W * 0.176, H * 0.252);
    g.fillStyle = c[3]; lens(g, x, y, W * 0.122, H * 0.184);
    g.fillStyle = c[1]; lens(g, x, y, W * 0.078, H * 0.118);
    g.fillStyle = c[4]; lens(g, x, y, W * 0.046, H * 0.074);
    // shoxchalar
    for (const s of [-1, 1]) {
      g.fillStyle = c[5];
      comb(g, x + s * W * 0.012, y + s * 0, s, 0, 0, 1, 0);
      for (const q of [-1, 1]) {
        g.fillStyle = c[3];
        lens(g, x + s * W * 0.17, y + q * H * 0.3, W * 0.03, H * 0.07);
        g.fillStyle = c[1];
        lens(g, x + s * W * 0.17, y + q * H * 0.3, W * 0.012, H * 0.036);
      }
    }
  };
  // Katta bodomlar: yarim qadam surilgan holda takrorlanadi
  for (const oy of [-H, 0, H]) {
    medal(W * 0.5, H * 0.5 + oy);
    medal(0, oy);
    medal(W, oy);
    medal(0, H + oy);
    medal(W, H + oy);
  }
  // Oraliqdagi taroqlar va anorchalar
  for (const oy of [-H, 0, H])
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const X = x * W;
      const Y = y * H + oy;
      g.fillStyle = c[5];
      comb(g, X, Y, 1, W * 0.062, 7, H * 0.021, W * 0.007);
      comb(g, X, Y, -1, W * 0.062, 7, H * 0.021, W * 0.007);
      g.fillStyle = c[3];
      lens(g, X, Y, W * 0.018, H * 0.05);
    }
}

/** Chetlari takrorlanadigan atlas parchasi (canvas). */
export function atlasTile({ w = 512, h = 1024, palette = 'shohi', amp = 26, seed = 7, thread = 2 } = {}) {
  const make = () => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const src = make();
  motif(src.getContext('2d'), w, h, PALETTES[palette] || palette);
  const out = make();
  const g = out.getContext('2d');
  const n = Math.ceil(w / thread);
  const k = h / 1024;
  for (const [pass, alpha] of [[0, 1], [1, 0.5], [2, 0.34]]) {
    g.globalAlpha = alpha;
    const sh = threadShift(n, amp * k * (1 + pass * 0.5), seed + pass * 31);
    for (let i = 0; i < n; i++) {
      const d = ((Math.round(sh[i]) % h) + h) % h;
      const x = i * thread;
      g.drawImage(src, x, 0, thread, h, x, d, thread, h);
      if (d) g.drawImage(src, x, 0, thread, h, x, d - h, thread, h);
    }
  }
  // Ip to'qimasi: har ustun yorug'ligi biroz boshqacha
  const r = rng(seed + 99);
  for (let x = 0; x < w; x += thread) {
    g.globalAlpha = 0.02 + r() * 0.085;
    g.fillStyle = r() > 0.5 ? '#fff' : '#12001a';
    g.fillRect(x, 0, thread, h);
  }
  g.globalAlpha = 1;
  return out;
}
