// «Yangi yil osmoni» yeri: qorli tog'lar panoramasi, archa (chiroqlari pastdan tepaga yonadi), chirog'i yoniq uy,
// yog'ayotgan qor va salyut. Osmonning o'zi (yulduzlar, Oy, ismlar) — templates/osmon/sky/scene.js.
// Hammasi kod bilan chiziladi — rasm fayllari yo'q.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export const YER = '#1a2647';
export const RANGLAR = {
  dusk: { zenith: [18, 28, 72], mid: [62, 66, 132], low: [156, 108, 142], horizon: [250, 178, 140] },
  night: { zenith: [3, 6, 20], mid: [8, 16, 44], low: [20, 34, 78], horizon: [58, 74, 124] },
};

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1e6) / 1e6;
  };
}

// Gorizontal davriy qiymat shovqini (panorama 360° da uzilmasin)
function noise(seed) {
  const h = (x, y) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y, per) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = ((x0 % per) + per) % per;
    const b = (a + 1) % per;
    return lerp(lerp(h(a, y0), h(b, y0), u), lerp(h(a, y0 + 1), h(b, y0 + 1), u), v);
  };
}

/* ------------------------------ Archa (yon daraxtlar ham) ------------------------------ */
/** Qorli archa: qavat-qavat osilgan shoxlar, tepasi qorli, pasti soyada. (x, y) — tanasining osti. */
function archaChiz(c, x, y, h, rand, { qor = 1, ichki = '#0b1d2b', tashqi = '#17384a', w = 0.44 } = {}) {
  const tiers = Math.max(5, Math.round(6 + h / 60));
  c.fillStyle = '#120f18';
  c.fillRect(x - h * 0.018, y - h * 0.09, h * 0.036, h * 0.09);
  for (let t = 0; t < tiers; t++) {
    const k0 = t / tiers; // pastdan tepaga
    const yb = y - h * (0.06 + k0 * 0.9);
    const yt = y - h * Math.min(1, 0.06 + k0 * 0.9 + 0.24 - k0 * 0.08);
    const ww = h * w * 0.5 * Math.pow(1 - k0, 0.82) + h * 0.012;
    const n = Math.max(4, Math.round(ww / (h * 0.03)));
    const tish = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const tushish = h * 0.03 * (1 - u * u) + (i % 2 ? h * 0.022 : 0) + rand() * h * 0.008;
      tish.push([x + ww * u, yb - h * 0.035 * u * u + tushish]);
    }
    const p = new Path2D();
    p.moveTo(x, yt);
    p.quadraticCurveTo(x - ww * 0.36, lerp(yt, yb, 0.62), tish[0][0], tish[0][1]);
    for (let i = 1; i < tish.length; i++) p.lineTo(tish[i][0], tish[i][1]);
    p.quadraticCurveTo(x + ww * 0.36, lerp(yt, yb, 0.62), x, yt);
    const g = c.createLinearGradient(x - ww, yt, x + ww * 0.7, yb);
    g.addColorStop(0, tashqi);
    g.addColorStop(1, ichki);
    c.fillStyle = g;
    c.fill(p);
    if (!qor) continue;
    // Shox uchlaridagi qor — tishlar ustida yumshoq dog'lar
    c.save();
    c.clip(p);
    for (let i = 0; i < tish.length; i++) {
      const [tx, ty] = tish[i];
      const s = h * (0.018 + rand() * 0.014) * (1 - k0 * 0.4);
      const yor = tx < x ? 1 : 0.62;
      c.fillStyle = `rgba(${Math.round(190 * yor + 20)},${Math.round(208 * yor + 24)},${Math.round(240 * yor + 14)},${(0.55 + rand() * 0.35) * qor})`;
      c.beginPath();
      c.ellipse(tx + (x - tx) * 0.12, ty - s * 1.1, s * 1.5, s * 0.5, (tx < x ? -1 : 1) * 0.42, 0, TAU);
      c.fill();
    }
    c.restore();
  }
}

/* ------------------------------ Panorama ------------------------------ */
export function qishPanorama({ px, portrait }) {
  px = clamp(px, 3, 18);
  const rand = rng(29);
  const above = 19;
  const below = 12;
  const W = Math.round(360 * px);
  const H = Math.round((above + below) * px);
  const baseY = Math.round(above * px);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const k = portrait ? 1.25 : 1;

  // 1) Tog'lar: har cho'qqi — yorug' (chap) va soyali (o'ng) yon, qirradan tarmoqlangan qor izlari
  const mz = noise(5);
  const togChiz = (cx, h, wl, wr, { och, soya, tuman, id }) => {
    const top = baseY - h * k * px;
    const yot = (q, s) => (mz(q * 9, id * 7 + s, 999) - 0.5) * 2;
    const chet = (sgn, w) => {
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const q = i / 22;
        pts.push([cx + sgn * w * px * (q ** 1.12 + yot(q * 1.4, sgn + 3) * 0.045 * Math.min(1, q * 6)), top + (baseY + px - top) * (q + yot(q * 1.9, sgn + 5) * 0.03 * Math.min(1, q * 6))]);
      }
      return pts;
    };
    const chap = chet(-1, wl);
    const ong = chet(1, wr);
    // Asosiy qirra: cho'qqidan pastga ilonizi
    const qirra = [];
    for (let i = 0; i <= 22; i++) {
      const q = i / 22;
      qirra.push([cx + px * k * (yot(q * 1.1, 11) * 1.5 * q + yot(q * 3.4, 13) * 0.5 * Math.min(1, q * 5) + q * wr * 0.12), top + (baseY + px - top) * q]);
    }
    const yuz = (kont, rang) => {
      const g = c.createLinearGradient(0, top, 0, baseY);
      g.addColorStop(0, rgba(rang, 1));
      g.addColorStop(1, rgba(rang.map((v, i) => lerp(v, [70, 84, 136][i], tuman)), 1));
      c.fillStyle = g;
      c.beginPath();
      kont.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
      c.closePath();
      c.fill();
    };
    yuz([...chap, ...ong.slice().reverse()], soya);
    yuz([...chap, ...qirra.slice().reverse()], och);
    // Yon qirralar: yorug' tomonda soya, soyali tomonda yorug' uchburchaklar
    for (let i = 2; i < 19; i++) {
      for (const sgn of [-1, 1]) {
        if (mz(i * 3.1, id * 3 + sgn + 20, 999) < 0.3) continue;
        const [x0, y0] = qirra[i];
        const lim = Math.abs((sgn < 0 ? chap : ong)[i][0] - x0);
        const uz = lim * (0.3 + mz(i * 1.7, id + sgn * 4 + 40, 999) * 0.5);
        const pas = uz * (0.62 + mz(i * 2.3, id + 60, 999) * 0.4);
        const rang = sgn < 0 ? soya : och;
        const g = c.createLinearGradient(x0, y0, x0 + sgn * uz, y0 + pas);
        g.addColorStop(0, rgba(rang, sgn < 0 ? 0.62 : 0.5));
        g.addColorStop(1, rgba(rang, 0));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x0 + sgn * uz * 0.55, y0 + pas * 0.42);
        c.lineTo(x0 + sgn * uz, y0 + pas);
        c.lineTo(x0 + sgn * uz * 0.42, y0 + pas * 0.78);
        c.closePath();
        c.fill();
      }
    }
  };
  const qator = (qadam, past, baland, o) => {
    const list = [];
    for (let d = 4; d < 356; d += qadam * (0.65 + rand() * 0.7)) list.push([d, past + rand() * (baland - past), 1.05 + rand() * 0.5, 1.05 + rand() * 0.5]);
    list.sort((x, y) => y[1] - x[1]);
    list.forEach(([d, h, l, r], i) => {
      for (const sur of [0, -360, 360]) if (d + sur > -30 && d + sur < 390) togChiz((d + sur) * px, h, h * l * k, h * r * k, { ...o, id: i + o.id });
    });
  };
  qator(11, 7.5, 13.5, { och: [150, 170, 218], soya: [62, 78, 132], tuman: 0.8, id: 3 });
  qator(10, 3.6, 7, { och: [176, 194, 234], soya: [48, 62, 112], tuman: 0.6, id: 90 });
  // Etakdagi tuman
  const tm = c.createLinearGradient(0, baseY - px * 4, 0, baseY);
  tm.addColorStop(0, 'rgba(96,112,168,0)');
  tm.addColorStop(1, 'rgba(96,112,168,0.55)');
  c.fillStyle = tm;
  c.fillRect(0, baseY - px * 4, W, px * 4);

  // 2) Yer: qorli dala, yumshoq uyumlar
  const g = c.createLinearGradient(0, baseY - px * 1.4, 0, H);
  g.addColorStop(0, '#5a6da8');
  g.addColorStop(0.25, '#3a4b82');
  g.addColorStop(1, YER);
  const tepalik = (amp, off, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 3) {
      const t = (x / W) * TAU;
      c.lineTo(x, baseY + off * px - amp * px * (0.5 + 0.28 * Math.sin(t * 9 + off * 7) + 0.22 * Math.sin(t * 21 + 1.3 + off * 3)));
    }
    c.lineTo(W, H);
    c.fill();
  };
  tepalik(1.5, 0.1, '#4a5c96');

  // 3) Uzoqdagi archazor va uylar
  const uy = (x, y, s) => {
    c.fillStyle = '#171a33';
    c.fillRect(x - s, y - s * 0.8, s * 2, s * 0.8);
    c.fillStyle = '#c3d0ee';
    c.beginPath();
    c.moveTo(x - s * 1.3, y - s * 0.74);
    c.lineTo(x - s * 0.1, y - s * 1.6);
    c.lineTo(x + s * 0.1, y - s * 1.6);
    c.lineTo(x + s * 1.3, y - s * 0.74);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,190,104,0.95)';
    c.fillRect(x - s * 0.55, y - s * 0.56, s * 0.34, s * 0.34);
    c.fillRect(x + s * 0.22, y - s * 0.56, s * 0.34, s * 0.34);
    const h = c.createRadialGradient(x, y - s * 0.3, 0, x, y - s * 0.3, s * 3);
    h.addColorStop(0, 'rgba(255,184,104,0.34)');
    h.addColorStop(1, 'rgba(255,184,104,0)');
    c.fillStyle = h;
    c.fillRect(x - s * 3, y - s * 3.3, s * 6, s * 6);
  };
  const daraxt = [];
  for (let d = 1; d < 359; d += 0.8 + rand() * 2.4) {
    const dc = Math.abs(d - 180);
    if (dc < 9 || rand() < 0.22) continue;
    daraxt.push([d, (dc < 40 ? 2.6 : 2) + rand() * 2.8]);
  }
  for (const [d, h] of daraxt) archaChiz(c, d * px, baseY + 0.35 * px, h * k * px, rand, { qor: 0.75, tashqi: '#22395c', ichki: '#131f3d', w: 0.42 });
  for (const d of [148, 154.5, 160, 199, 34, 41, 88, 262, 300, 306]) uy(d * px, baseY + (0.7 + rand() * 0.5) * px, (0.85 + rand() * 0.35) * k * px);

  tepalik(1.1, 1.5, g);
  // Qor uchqunlari
  for (let i = 0; i < 900; i++) {
    const y = baseY + (1.4 + rand() * 9) * px;
    c.fillStyle = `rgba(214,226,255,${0.05 + rand() * 0.22})`;
    c.fillRect(rand() * W, y, 1 + rand() * 1.4, 1);
  }
  // Pastki chet umumiy yer rangiga silliq o'tadi
  const e = c.createLinearGradient(0, H - px * 5, 0, H);
  e.addColorStop(0, 'rgba(26,38,71,0)');
  e.addColorStop(1, YER);
  c.fillStyle = e;
  c.fillRect(0, H - px * 5, W, px * 5);
  return { canvas, px, baseY, W, H, above, below };
}

/* ------------------------------ Sprite'lar ------------------------------ */
function nur(color, n = 48) {
  const s = document.createElement('canvas');
  s.width = s.height = n;
  const x = s.getContext('2d');
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, rgba(color, 0.95));
  g.addColorStop(0.34, rgba(color, 0.28));
  g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, n, n);
  return s;
}

/** Markazi yorqin bo'lmagan yumshoq dog' (tutun) */
function yumshoq(color, n = 48) {
  const s = document.createElement('canvas');
  s.width = s.height = n;
  const x = s.getContext('2d');
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, rgba(color, 0.75));
  g.addColorStop(0.5, rgba(color, 0.3));
  g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, n, n);
  return s;
}

const CHIROQ = [[255, 206, 128], [255, 206, 128], [255, 112, 96], [255, 206, 128], [150, 204, 255], [255, 206, 128], [140, 230, 170]];

/**
 * Bayram qatlami. paintSky — tog'lar ortida (salyut), paintFront — oldinda (archa, uy, qor).
 *   yoq(cb) — archa chiroqlari pastdan tepaga yonadi, oxirida cho'qqidagi yulduz; cb — hammasi yongach
 *   uchir(nuqta, cb) — cho'qqidagi yulduz ism yoziladigan joyga uchadi
 *   otash(n) — n ta salyut
 */
export function createBayram({ reduced = false, onBoom = null } = {}) {
  const sprites = CHIROQ.map((c) => nur(c));
  const oltin = nur([255, 220, 150], 96);
  const oq = nur([226, 236, 255], 24);
  const tutunSp = yumshoq([188, 200, 234]);
  const rand = rng(77);
  let ranglar = [[255, 206, 120]];
  let archa = null; // { canvas, chiroqlar, H, W, px }
  let uy = null;
  let yonish = 0; // 0..1
  let yonmoqda = false;
  let yondi = null;
  let ucharYulduz = null;
  let kadr = null;
  const raketa = [];
  const uchqun = [];
  let navbat = [];
  let yoruglik = 0;
  let yorugX = 0;
  const qor = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() ** 2 * 0.75, f: Math.random() * TAU }));

  function archaTayyorla(hpx) {
    const h = clamp(Math.round(hpx), 160, 900);
    const w = Math.round(h * 0.62);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = Math.round(h * 1.08);
    const c = canvas.getContext('2d');
    archaChiz(c, w / 2, h * 1.04, h, rng(5), { qor: 1, tashqi: '#1d4a55', ichki: '#0b2230', w: 0.52 });
    // Gulchiroq: archani aylanib chiqqan spiral — har o'ramning ko'rinadigan yarmi
    const chiroqlar = [];
    const oram = 7;
    for (let o = 0; o < oram; o++) {
      const k0 = 0.1 + (o / oram) * 0.8;
      const soni = Math.round(13 * (1 - k0) + 3);
      for (let i = 0; i < soni; i++) {
        const u = (i + 0.5) / soni;
        const kk = k0 + u * 0.075 - Math.sin(u * Math.PI) * 0.035;
        const yarim = 0.235 * Math.pow(1 - kk, 0.86);
        chiroqlar.push({ x: (u * 2 - 1) * yarim, y: kk, t: k0 + u * 0.09, c: (o * 3 + i) % CHIROQ.length, f: rand() * TAU });
      }
    }
    archa = { canvas, h, chiroqlar };
  }

  function uyTayyorla(spx) {
    const s = clamp(Math.round(spx), 60, 420); // uy kengligi
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(s * 1.5);
    canvas.height = Math.round(s * 1.15);
    const c = canvas.getContext('2d');
    const x0 = s * 0.25;
    const y = canvas.height - s * 0.06;
    const hd = s * 0.4;
    // Devor — yog'och
    c.fillStyle = '#2a2036';
    c.fillRect(x0, y - hd, s, hd);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = i % 2 ? 'rgba(120,86,84,0.32)' : 'rgba(96,66,76,0.32)';
      c.fillRect(x0, y - hd + (i * hd) / 7, s, hd / 7 - Math.max(1, s * 0.006));
    }
    // Mo'ri
    c.fillStyle = '#3a2c40';
    c.fillRect(x0 + s * 0.72, y - hd - s * 0.47, s * 0.12, s * 0.3);
    c.fillStyle = '#dfe8fb';
    c.beginPath();
    c.ellipse(x0 + s * 0.78, y - hd - s * 0.47, s * 0.08, s * 0.03, 0, 0, TAU);
    c.fill();
    // Qorli tom
    const tg = c.createLinearGradient(x0, y - hd - s * 0.45, x0 + s, y - hd);
    tg.addColorStop(0, '#e6eefe');
    tg.addColorStop(1, '#8496c8');
    c.fillStyle = tg;
    c.beginPath();
    c.moveTo(x0 - s * 0.13, y - hd + s * 0.05);
    c.quadraticCurveTo(x0 + s * 0.18, y - hd - s * 0.24, x0 + s * 0.46, y - hd - s * 0.42);
    c.quadraticCurveTo(x0 + s * 0.5, y - hd - s * 0.45, x0 + s * 0.54, y - hd - s * 0.42);
    c.quadraticCurveTo(x0 + s * 0.82, y - hd - s * 0.24, x0 + s * 1.13, y - hd + s * 0.05);
    for (let i = 7; i >= 0; i--) c.quadraticCurveTo(x0 - s * 0.13 + ((i + 0.5) / 8) * s * 1.26, y - hd + s * (i % 2 ? 0.1 : 0.06), x0 - s * 0.13 + (i / 8) * s * 1.26, y - hd + s * 0.05);
    c.fill();
    // Derazalar va eshik
    const deraza = (wx, ww, wh) => {
      const wy = y - hd * 0.7;
      const g = c.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, '#ffe3a6');
      g.addColorStop(1, '#ff9f4d');
      c.fillStyle = g;
      c.fillRect(wx, wy, ww, wh);
      c.strokeStyle = '#1c1428';
      c.lineWidth = Math.max(1, s * 0.014);
      c.strokeRect(wx, wy, ww, wh);
      c.beginPath();
      c.moveTo(wx + ww / 2, wy);
      c.lineTo(wx + ww / 2, wy + wh);
      c.moveTo(wx, wy + wh / 2);
      c.lineTo(wx + ww, wy + wh / 2);
      c.stroke();
      c.fillStyle = '#dfe8fb';
      c.fillRect(wx - s * 0.015, wy + wh, ww + s * 0.03, s * 0.022);
    };
    deraza(x0 + s * 0.1, s * 0.2, hd * 0.42);
    deraza(x0 + s * 0.7, s * 0.2, hd * 0.42);
    c.fillStyle = '#5b2f34';
    c.fillRect(x0 + s * 0.41, y - hd * 0.76, s * 0.18, hd * 0.76);
    c.fillStyle = 'rgba(255,196,112,0.9)';
    c.fillRect(x0 + s * 0.455, y - hd * 0.66, s * 0.09, hd * 0.18);
    // Poydevordagi qor
    c.fillStyle = '#8b9dcd';
    c.beginPath();
    c.ellipse(x0 + s * 0.5, y + s * 0.02, s * 0.68, s * 0.05, 0, 0, TAU);
    c.fill();
    uy = { canvas, s, oy: y, ox: x0 + s * 0.5, mori: [s * 0.28, -(hd + s * 0.5)], tutun: [] };
  }

  /** Yerdagi narsa uchun affin joy: 1° o'ng va 1° tepa → piksel. Kamera ortida bo'lsa — null. */
  function joy(k, daz, alt = -0.8) {
    const D = Math.PI / 180;
    const v = (al, az) => [Math.cos(al * D) * Math.sin(az * D), Math.cos(al * D) * Math.cos(az * D), Math.sin(al * D)];
    const P = (q) => {
      const z = q[0] * k.cam.f[0] + q[1] * k.cam.f[1] + q[2] * k.cam.f[2];
      if (z < 0.05) return null;
      const s = (2 / (1 + z)) * k.cam.scale;
      return [k.cam.cx + (q[0] * k.cam.r[0] + q[1] * k.cam.r[1] + q[2] * k.cam.r[2]) * s, k.cam.cy - (q[0] * k.cam.u[0] + q[1] * k.cam.u[1] + q[2] * k.cam.u[2]) * s];
    };
    const o = P(v(alt, k.az0 + daz));
    const a = P(v(alt, k.az0 + daz + 1));
    if (!o || !a) return null;
    const ux = a[0] - o[0];
    const uy_ = a[1] - o[1];
    return { x: o[0], y: o[1], a: ux, b: uy_, d: Math.hypot(ux, uy_) };
  }

  const cho = { x: 0, y: 0, bor: false };

  function paintSky(fx, k) {
    kadr = k;
    const { dt, W, H } = k;
    if (navbat.length) {
      navbat = navbat.filter((r) => {
        r.kut -= dt;
        if (r.kut > 0) return true;
        const x = W * r.x;
        const y0 = H * 0.8;
        raketa.push({ x, y0, y: y0, y1: H * r.y, t: 0, dur: 0.95 + Math.random() * 0.3, c: r.c, tur: r.tur, og: (Math.random() - 0.5) * W * 0.06 });
        return false;
      });
    }
    fx.save();
    fx.globalCompositeOperation = 'lighter';
    for (let i = raketa.length - 1; i >= 0; i--) {
      const r = raketa[i];
      r.t += dt / r.dur;
      const e = 1 - (1 - Math.min(1, r.t)) ** 2;
      const y = lerp(r.y0, r.y1, e);
      const x = r.x + r.og * e;
      const g = fx.createLinearGradient(x, y, x - r.og * 0.12, y + 46);
      g.addColorStop(0, 'rgba(255,232,190,0.85)');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      fx.strokeStyle = g;
      fx.lineWidth = 1.6;
      fx.beginPath();
      fx.moveTo(x, y);
      fx.lineTo(x - r.og * 0.12, y + 46);
      fx.stroke();
      if (r.t >= 1) {
        raketa.splice(i, 1);
        portla(x, y, r, Math.min(W, H));
      }
    }
    for (let i = uchqun.length - 1; i >= 0; i--) {
      const p = uchqun[i];
      p.t += dt;
      if (p.t >= p.umr) {
        uchqun.splice(i, 1);
        continue;
      }
      const s = Math.exp(-p.qarsh * dt);
      p.vx *= s;
      p.vy = p.vy * s + p.og * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const q = p.t / p.umr;
      const a = (1 - q) ** 1.4 * (p.milt && q > 0.45 ? 0.45 + 0.55 * Math.sin(p.t * 34 + p.f) : 1);
      if (a <= 0.01) continue;
      // Iz: tezlik bo'ylab cho'zilgan chiziq
      fx.strokeStyle = rgba(p.c, a * lerp(0.3, 0.85, sm(0.01, 0.12, q)));
      fx.lineWidth = p.w * (1 - q * 0.5);
      fx.beginPath();
      fx.moveTo(p.x, p.y);
      fx.lineTo(p.x - p.vx * p.iz, p.y - p.vy * p.iz);
      fx.stroke();
      const sz = p.w * 5 * (1 - q * 0.4);
      fx.globalAlpha = a * sm(0.02, 0.16, q);
      fx.drawImage(p.sp, p.x - sz / 2, p.y - sz / 2, sz, sz);
      fx.globalAlpha = 1;
    }
    if (yoruglik > 0.01) {
      yoruglik *= Math.exp(-dt * 2.6);
      const g = fx.createRadialGradient(yorugX, H * 0.3, 0, yorugX, H * 0.3, Math.max(W, H) * 0.7);
      g.addColorStop(0, rgba(ranglar[0], 0.12 * yoruglik));
      g.addColorStop(1, rgba(ranglar[0], 0));
      fx.fillStyle = g;
      fx.fillRect(0, 0, W, H);
    }
    fx.restore();
  }

  const spKesh = new Map();
  const spOf = (c) => {
    const key = c.join();
    if (!spKesh.has(key)) spKesh.set(key, nur(c, 24));
    return spKesh.get(key);
  };
  function portla(x, y, r, R) {
    yoruglik = 1;
    yorugX = x;
    onBoom?.(kadr ? x / kadr.W : 0.5);
    const { c, tur } = r;
    const n = tur === 'majnuntol' ? 64 : 78;
    const kuch = R * (tur === 'majnuntol' ? 0.62 : 0.86) * (0.85 + Math.random() * 0.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.06;
      // Sharsimon portlash: tezlik sfera proyeksiyasidan; halqa — bir xil tezlik
      const s = tur === 'halqa' ? 0.92 + Math.random() * 0.06 : Math.sqrt(1 - (Math.random() * 0.96) ** 2) * (0.92 + Math.random() * 0.1);
      const cc = tur === 'halqa' && i % 2 ? ranglar[1] || c : c;
      uchqun.push({
        x, y, vx: Math.cos(a) * kuch * s, vy: Math.sin(a) * kuch * s, t: 0, f: a * 7, c: cc, sp: spOf(cc),
        umr: (tur === 'majnuntol' ? 2.3 : 1.5) + Math.random() * 0.6, qarsh: tur === 'majnuntol' ? 2.1 : 2.6, og: tur === 'majnuntol' ? R * 0.15 : R * 0.1,
        w: tur === 'majnuntol' ? 1.3 : 1.6, iz: tur === 'majnuntol' ? 0.17 : 0.1, milt: tur !== 'majnuntol',
      });
    }
  }

  function paintFront(fx, k) {
    const { dt, time, W, H, dpr, night, portrait } = k;
    if (yonmoqda) {
      yonish = Math.min(1, yonish + dt / (reduced ? 0.01 : 2.9));
      if (yonish >= 1) {
        yonmoqda = false;
        yondi?.();
        yondi = null;
      }
    }
    cho.bor = false;

    // Uy: archadan o'ngroqda
    const ju = joy(k, portrait ? 19 : 19, -1.4);
    const us = portrait ? 15 : 12;
    if (ju && ju.x > -W * 0.5 && ju.x < W * 1.5 && ju.y < H * 1.6) {
      if (!uy || Math.abs(uy.s - ju.d * us * dpr) > uy.s * 0.4) uyTayyorla(ju.d * us * dpr);
      const q = (ju.d * us) / uy.s;
      fx.save();
      fx.translate(ju.x, ju.y);
      fx.rotate(Math.atan2(ju.b, ju.a) * 0.3);
      // Mo'ridan tutun
      if (!reduced) {
        for (let i = 0; i < 9; i++) {
          const t = (time * 0.07 + i / 9) % 1;
          const r = ju.d * (1 + t * 4.4);
          fx.globalAlpha = 0.3 * Math.sin(t * Math.PI) ** 0.8;
          fx.drawImage(tutunSp, uy.mori[0] * q + Math.sin(t * 5 + 1) * ju.d * 0.4 + t * ju.d * 3 - r, uy.mori[1] * q - t * ju.d * 9 - r, r * 2, r * 2);
        }
      }
      fx.globalAlpha = 1;
      fx.drawImage(uy.canvas, -uy.ox * q, -uy.oy * q, uy.canvas.width * q, uy.canvas.height * q);
      // Derazadan qorga tushgan yorug'lik
      fx.globalCompositeOperation = 'lighter';
      const R = ju.d * us * 0.9;
      const g = fx.createRadialGradient(0, -R * 0.16, 0, 0, -R * 0.16, R);
      g.addColorStop(0, 'rgba(255,170,84,0.30)');
      g.addColorStop(1, 'rgba(255,170,84,0)');
      fx.fillStyle = g;
      fx.fillRect(-R, -R, R * 2, R * 2);
      fx.restore();
    }

    // Archa: kompozitsiya markazida
    const ja = joy(k, portrait ? -4 : -3, -3.2);
    const ah = portrait ? 34 : 18; // gradusda
    if (ja && ja.x > -W && ja.x < W * 2 && ja.y < H * 2) {
      const hh = Math.min(ja.d * ah, H * 0.34);
      if (!archa || Math.abs(archa.h - hh * dpr) > archa.h * 0.4) archaTayyorla(hh * dpr);
      const q = hh / archa.h;
      fx.save();
      fx.translate(ja.x, ja.y);
      fx.rotate(Math.atan2(ja.b, ja.a) * 0.3);
      // Ostidagi soya va chiroqlar nuri qorda
      fx.fillStyle = 'rgba(12,18,42,0.45)';
      fx.beginPath();
      fx.ellipse(0, -hh * 0.01, hh * 0.27, hh * 0.035, 0, 0, TAU);
      fx.fill();
      fx.drawImage(archa.canvas, (-archa.canvas.width / 2) * q, -archa.h * 1.04 * q, archa.canvas.width * q, archa.canvas.height * q);
      fx.globalCompositeOperation = 'lighter';
      if (yonish > 0) {
        const n = yonish * (0.92 + (reduced ? 0 : 0.08 * Math.sin(time * 1.7)));
        const g = fx.createRadialGradient(0, -hh * 0.32, 0, 0, -hh * 0.32, hh * 0.95);
        g.addColorStop(0, `rgba(255,190,104,${0.34 * n})`);
        g.addColorStop(0.45, `rgba(255,170,96,${0.12 * n})`);
        g.addColorStop(1, 'rgba(255,170,96,0)');
        fx.fillStyle = g;
        fx.fillRect(-hh, -hh * 1.3, hh * 2, hh * 2);
        fx.save();
        fx.scale(1, 0.24);
        const gg = fx.createRadialGradient(0, 0, 0, 0, 0, hh * 0.8);
        gg.addColorStop(0, `rgba(255,196,120,${0.4 * n})`);
        gg.addColorStop(1, 'rgba(255,196,120,0)');
        fx.fillStyle = gg;
        fx.beginPath();
        fx.arc(0, 0, hh * 0.8, 0, TAU);
        fx.fill();
        fx.restore();
      }
      for (const c of archa.chiroqlar) {
        const on = sm(c.t - 0.02, c.t + 0.03, yonish * 1.06);
        const chaq = on * (1 - sm(c.t + 0.03, c.t + 0.16, yonish * 1.06));
        const a = 0.16 + on * (reduced ? 0.8 : 0.66 + 0.24 * Math.sin(time * 2.1 + c.f)) + chaq * 0.6;
        const sz = hh * (0.05 + on * 0.034 + chaq * 0.06);
        fx.globalAlpha = Math.min(1, a);
        fx.drawImage(sprites[c.c], c.x * hh - sz / 2, -c.y * hh * 1.02 - sz / 2, sz, sz);
      }
      // Cho'qqidagi yulduz
      const ys = sm(0.94, 1, yonish);
      const m = fx.getTransform();
      cho.x = (m.c * -hh * 1.03 + m.e) / dpr;
      cho.y = (m.d * -hh * 1.03 + m.f) / dpr;
      cho.bor = true;
      if (ys > 0) yulduz(fx, 0, -hh * 1.03, hh * 0.2 * ys * (1 + (reduced ? 0 : 0.06 * Math.sin(time * 2.4))), ys);
      fx.restore();
    }

    // Cho'qqidan ismga uchayotgan yulduz
    if (ucharYulduz) {
      const u = ucharYulduz;
      u.t = Math.min(1, u.t + dt / 1.5);
      const e = u.t * u.t * (3 - 2 * u.t);
      const to = u.to() || { x: W / 2, y: H * 0.35 };
      const cx = lerp(u.x, to.x, 0.5) + W * 0.2;
      const cy = Math.min(u.y, to.y) - H * 0.02;
      const at = (q) => [(1 - q) ** 2 * u.x + 2 * (1 - q) * q * cx + q * q * to.x, (1 - q) ** 2 * u.y + 2 * (1 - q) * q * cy + q * q * to.y];
      fx.save();
      fx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) {
        const q = e - i * 0.013;
        if (q < 0) break;
        const [x, y] = at(q);
        const s = 15 * (1 - i / 26) + 2;
        fx.globalAlpha = (1 - i / 26) * 0.6;
        fx.drawImage(oltin, x - s / 2, y - s / 2, s, s);
      }
      fx.globalAlpha = 1;
      const [x, y] = at(e);
      yulduz(fx, x, y, 38 * (1 - 0.4 * e), 1);
      fx.restore();
      if (u.t >= 1) {
        ucharYulduz = null;
        u.cb?.();
      }
    }

    // Qor
    fx.save();
    for (const f of qor) {
      if (!reduced) {
        f.y += (dt * (0.022 + f.z * 0.052));
        f.x += dt * (Math.sin(time * 0.5 + f.f) * 0.008 + 0.004);
        if (f.y > 1.02) {
          f.y = -0.02;
          f.x = Math.random();
        }
        if (f.x > 1.02) f.x = -0.02;
      }
      const s = 2.4 + f.z * 7;
      fx.globalAlpha = (0.2 + 0.55 * f.z) * (0.6 + 0.4 * night);
      fx.drawImage(oq, f.x * W - s / 2, f.y * H - s / 2, s, s);
    }
    fx.restore();
  }

  function yulduz(fx, x, y, s, a) {
    fx.save();
    fx.globalAlpha = a;
    fx.translate(x, y);
    fx.drawImage(oltin, -s * 1.3, -s * 1.3, s * 2.6, s * 2.6);
    fx.fillStyle = '#fff3d2';
    for (const [n, r, w] of [[4, 0.95, 0.09], [4, 0.52, 0.12]]) {
      fx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const q = (i / (n * 2)) * TAU + (r < 0.9 ? Math.PI / 4 : 0);
        const rr = s * (i % 2 ? w : r);
        fx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * rr, Math.sin(q) * rr);
      }
      fx.closePath();
      fx.fill();
    }
    fx.restore();
  }

  return {
    paintSky,
    paintFront,
    setRanglar(r) {
      ranglar = r;
    },
    yoq(cb, darhol = false) {
      if (darhol) {
        yonish = 1;
        cb?.();
        return;
      }
      yonmoqda = true;
      yondi = cb;
    },
    ochir() {
      yonish = 0;
      yonmoqda = false;
      yondi = null;
      ucharYulduz = null;
      navbat = [];
    },
    uchir(to, cb) {
      if (reduced || !cho.bor) return cb?.();
      ucharYulduz = { x: cho.x, y: cho.y, t: 0, to, cb };
    },
    /** n ta salyut; joy — [x, y] (0..1) berilsa, birinchisi shu yerda */
    otash(n = 5, joyi = null) {
      if (reduced) return;
      const turlar = ['shar', 'majnuntol', 'shar', 'halqa'];
      const bosh = Math.floor(Math.random() * 4);
      let kut = 0;
      for (let i = 0; i < n && navbat.length < 14; i++) {
        const chap = (i + bosh) % 2;
        navbat.push({
          kut, x: i === 0 && joyi ? joyi[0] : chap ? 0.14 + Math.random() * 0.28 : 0.58 + Math.random() * 0.28,
          y: i === 0 && joyi ? joyi[1] : 0.18 + Math.random() * 0.2, c: ranglar[(i + bosh) % ranglar.length], tur: turlar[(i + bosh) % 4],
        });
        kut += 0.35 + Math.random() * 0.55;
      }
    },
  };
}
