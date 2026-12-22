// «Milliy qish» naqshlari: girih (sakkiz qirrali yulduz va xoch), islimiy novdalar, peshtoq, eshik, atlas, sopol.
// Hammasi kanvasda chiziladi; `rel: true` — xuddi shu naqshning relyefi (bump) uchun kulrang nusxa.
import { tasodif } from '../_ny3d/sahna.js';

const yulduz8 = (x, cx, cy, R, b = 0) => {
  x.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + b;
    const r = i % 2 ? R * 0.765 : R;
    x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  x.closePath();
};

/** To'rtburchak ichiga girih: S — yulduzlar oralig'i */
export function girih(x, x0, y0, w, h, S, { fon, yulduz, chiziq, ichi, oltin }, qalin = 0.05) {
  const nx = Math.max(1, Math.round(w / S));
  const ny = Math.max(1, Math.round(h / S));
  const sx = w / nx;
  const sy = h / ny;
  x.save();
  x.beginPath();
  x.rect(x0, y0, w, h);
  x.clip();
  x.fillStyle = fon;
  x.fillRect(x0, y0, w, h);
  x.lineJoin = 'round';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const cx = x0 + (i + 0.5) * sx;
    const cy = y0 + (j + 0.5) * sy;
    const R = Math.min(sx, sy) / 2;
    yulduz8(x, cx, cy, R);
    x.fillStyle = yulduz;
    x.fill();
    x.lineWidth = S * qalin;
    x.strokeStyle = chiziq;
    x.stroke();
    yulduz8(x, cx, cy, R * 0.6, Math.PI / 8);
    x.fillStyle = ichi;
    x.fill();
    x.lineWidth = S * qalin * 0.6;
    x.stroke();
    yulduz8(x, cx, cy, R * 0.26);
    x.fillStyle = oltin;
    x.fill();
    // Xochlar o'rtasidagi gulcha
    x.fillStyle = oltin;
    yulduz8(x, cx + sx / 2, cy + sy / 2, R * 0.17, Math.PI / 8);
    x.fill();
  }
  x.restore();
}

/** Islimiy: buralgan novda, barg va gullar (markazdan ikki yonga simmetrik) */
function islimiy(x, px, { novda, barg, gul, oltin }, nuqtalar) {
  const burama = (cx, cy, r, b, y, chuqur) => {
    x.strokeStyle = novda;
    x.lineWidth = r * 0.13;
    x.lineCap = 'round';
    x.beginPath();
    const n = 60;
    const pt = (t) => {
      const a = b + y * t * Math.PI * 3.2;
      const q = r * (1 - t * 0.86);
      return [cx + Math.cos(a) * q, cy + Math.sin(a) * q, a];
    };
    for (let i = 0; i <= n; i++) x.lineTo(...pt(i / n).slice(0, 2));
    x.stroke();
    for (let i = 1; i < 9; i++) {
      const [ax, ay, a] = pt(i / 10);
      x.fillStyle = i % 3 ? barg : oltin;
      for (const s of [1, -1]) {
        x.save();
        x.translate(ax, ay);
        x.rotate(a + s * 0.55 + (s < 0 ? Math.PI : 0));
        x.beginPath();
        x.ellipse(r * 0.18, 0, r * 0.17, r * 0.085, 0, 0, 7);
        x.fill();
        x.restore();
      }
    }
    // Markaziy gul
    for (let i = 0; i < 6; i++) {
      x.fillStyle = gul;
      x.beginPath();
      x.arc(cx + Math.cos(i * 1.047) * r * 0.13, cy + Math.sin(i * 1.047) * r * 0.13, r * 0.095, 0, 7);
      x.fill();
    }
    x.fillStyle = oltin;
    x.beginPath();
    x.arc(cx, cy, r * 0.08, 0, 7);
    x.fill();
    if (chuqur) burama(cx + Math.cos(b) * r * 1.05, cy + Math.sin(b) * r * 1.05, r * 0.52, b + Math.PI + 0.4, -y, chuqur - 1);
  };
  for (const [cx, cy, r, b, y, c] of nuqtalar) burama(cx * px, cy * px, r * px, b, y, c);
}

/** Peshtoq: en × boy birlik, pastki o'rta — (0, 0). Yuqoriga musbat y. */
export function peshtoq(P, en, boy, rel) {
  return (x, W, H) => {
    const px = W / en;
    const q = tasodif(3);
    const X = (v) => W / 2 + v * px;
    const Y = (v) => H - v * px;
    const c = rel
      ? { gisht: '#8a8a8a', chok: '#4a4a4a', asos: '#6c6c6c', feruza: '#9a9a9a', oq: '#e8e8e8', oltin: '#cfcfcf', yorug: '#b5b5b5', gul: '#d5d5d5' }
      : { gisht: '#d9b98d', chok: '#a9855a', ...P };
    const G = (a, b) => ({ fon: c[a], yulduz: c[b], chiziq: c.oq, ichi: c.yorug, oltin: c.oltin });
    // G'isht zamin
    x.fillStyle = c.chok;
    x.fillRect(0, 0, W, H);
    const gh = 0.11 * px;
    const gw = 0.34 * px;
    for (let j = 0; j * gh < H; j++) for (let i = -1; i * gw < W; i++) {
      const t = rel ? 1 : 0.9 + q() * 0.18;
      x.fillStyle = rel ? c.gisht : `rgb(${217 * t},${185 * t},${141 * t})`;
      x.fillRect(i * gw + (j % 2) * gw * 0.5 + 1.5, j * gh + 1.5, gw - 3, gh - 3);
    }
    const tasma = (x0, y0, x1, y1, S, g) => {
      girih(x, X(x0), Y(y1), (x1 - x0) * px, (y1 - y0) * px, S * px, g);
    };
    const ramka = (x0, y0, x1, y1, k, rang) => {
      x.strokeStyle = rang;
      x.lineWidth = k * px;
      x.strokeRect(X(x0), Y(y1), (x1 - x0) * px, (y1 - y0) * px);
    };
    const eX = en / 2 - 0.1;
    const eY = boy - 0.12;
    const B = 0.5;
    // Tashqi hoshiya
    tasma(-eX, 0, -eX + B, eY, B, G('asos', 'feruza'));
    tasma(eX - B, 0, eX, eY, B, G('asos', 'feruza'));
    tasma(-eX + B, eY - B, eX - B, eY, B, G('asos', 'feruza'));
    ramka(-eX, -0.2, eX, eY, 0.055, c.feruza);
    ramka(-eX + B, -0.2, eX - B, eY - B, 0.055, c.feruza);
    ramka(-eX + B + 0.07, -0.2, eX - B - 0.07, eY - B - 0.07, 0.03, c.oq);
    // Yuqori taxtasi
    const iX = eX - B - 0.2;
    const iY = eY - B - 0.2;
    tasma(-iX, iY - 1.12, iX, iY, 0.56, G('feruza', 'asos'));
    ramka(-iX, iY - 1.12, iX, iY, 0.045, c.oq);
    // Ravoq yelkalari — islimiy
    const sY = iY - 1.32;
    x.save();
    x.beginPath();
    x.rect(X(-iX), Y(sY), 2 * iX * px, (sY - 1.9) * px);
    x.clip();
    x.fillStyle = c.asos;
    x.fillRect(X(-iX), Y(sY), 2 * iX * px, (sY - 1.9) * px);
    x.translate(X(0), Y(0));
    x.scale(1, -1);
    const nv = { novda: c.feruza, barg: c.oq, gul: c.gul, oltin: c.oltin };
    const n = [[1.4, sY - 0.5, 0.45, 2.9, 1, 1], [0.38, sY - 0.27, 0.24, 0.2, -1, 0], [1.53, sY - 1.45, 0.34, 1.7, -1, 1], [1.36, sY - 2.2, 0.17, 1.2, 1, 0], [1.72, sY - 0.98, 0.13, 0, 1, 0]];
    for (let i = 0; i < 150; i++) {
      x.fillStyle = i % 3 ? c.feruza : c.oltin;
      yulduz8(x, (q() * 2 - 1) * iX * px, (sY - q() * 2.6) * px, (0.018 + q() * 0.02) * px);
      x.fill();
    }
    islimiy(x, px, nv, n);
    x.scale(-1, 1);
    islimiy(x, px, nv, n);
    x.restore();
    ramka(-iX, 1.9, iX, sY, 0.045, c.oq);
    // Yon ustunlar
    for (const s of [-1, 1]) {
      const a = Math.min(s * 1.3, s * iX);
      const b = Math.max(s * 1.3, s * iX);
      tasma(a, 0.55, b, 1.72, (b - a) / 1, G('feruza', 'asos'));
      ramka(a, 0.55, b, 1.72, 0.04, c.oq);
      ramka(a, 0.1, b, 0.45, 0.035, c.feruza);
    }
  };
}

/** O'yma yog'och eshik (ikki tavaqa birga) */
export function eshik(en, boy, rel) {
  return (x, W, H) => {
    const px = W / en;
    const q = tasodif(7);
    x.fillStyle = rel ? '#8c8c8c' : '#7a4524';
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) {
      x.fillStyle = rel ? `rgba(0,0,0,${q() * 0.12})` : q() > 0.5 ? `rgba(40,16,4,${q() * 0.28})` : `rgba(200,130,74,${q() * 0.16})`;
      x.fillRect(q() * W, q() * H, 1 + q() * 2, 40 + q() * 260);
    }
    const g = rel
      ? { fon: '#3a3a3a', yulduz: '#b8b8b8', chiziq: '#f0f0f0', ichi: '#777', oltin: '#e6e6e6' }
      : { fon: '#3b1c0b', yulduz: '#8f5429', chiziq: '#b9773f', ichi: '#5c2f14', oltin: '#c98a4a' };
    const l = W / 2;
    for (const x0 of [0, l]) {
      const m = 0.13 * px;
      for (const [a, b, S] of [[0.14, 0.72, 0.29], [0.86, 2.06, 0.42], [2.2, 3.55, 0.29]]) {
        girih(x, x0 + m, H - b * px, l - 2 * m, (b - a) * px, S * px, g, 0.07);
        x.strokeStyle = rel ? '#f4f4f4' : '#a5652f';
        x.lineWidth = 0.035 * px;
        x.strokeRect(x0 + m, H - b * px, l - 2 * m, (b - a) * px);
        x.strokeStyle = rel ? '#222' : '#2c1306';
        x.lineWidth = 0.012 * px;
        x.strokeRect(x0 + m - 0.03 * px, H - b * px - 0.03 * px, l - 2 * m + 0.06 * px, (b - a) * px + 0.06 * px);
      }
    }
    x.fillStyle = rel ? '#000' : '#1c0a02';
    x.fillRect(l - 2, 0, 4, H);
  };
}

/** Atlas (ikat): chetlari titragan rangli romb va taroqlar */
export function atlas(R) {
  return (x, W, H) => {
    const q = tasodif(11);
    x.fillStyle = R[0];
    x.fillRect(0, 0, W, H);
    const shakl = (cx, cy, w, h, rang) => {
      x.fillStyle = rang;
      for (let i = -w; i <= w; i += 2) {
        const b = h * (1 - Math.abs(i) / w);
        const t = 5 + q() * 9;
        x.fillRect(cx + i, cy - b - t * q(), 2.4, 2 * b + t);
      }
    };
    const n = 4;
    const w = W / n;
    for (let i = 0; i <= n; i++) for (let j = -1; j < 4; j++) {
      const cx = i * w;
      const cy = (j + (i % 2) * 0.5) * (H / 3) + H / 6;
      shakl(cx, cy, w * 0.5, H * 0.17, R[1]);
      shakl(cx, cy, w * 0.36, H * 0.12, R[2]);
      shakl(cx, cy, w * 0.22, H * 0.075, R[3]);
      shakl(cx, cy, w * 0.1, H * 0.034, R[4]);
      shakl(cx + w / 2, cy, w * 0.07, H * 0.15, R[4]);
    }
  };
}

/** Ko'k sopol: paxta guli */
export function paxta(x, W, H) {
  x.fillStyle = '#123f9e';
  x.fillRect(0, 0, W, H);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const cx = ((i + 0.5) * W) / n;
    const cy = H * 0.52;
    const r = Math.min(W / n, H) * 0.36;
    x.fillStyle = '#f7f9ff';
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
      x.beginPath();
      x.ellipse(cx + Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52, r * 0.5, r * 0.34, a, 0, 7);
      x.fill();
    }
    x.strokeStyle = '#d9a441';
    x.lineWidth = r * 0.07;
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
      x.beginPath();
      x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
      x.stroke();
    }
    x.fillStyle = '#d9a441';
    x.beginPath();
    x.arc(cx, cy, r * 0.16, 0, 7);
    x.fill();
  }
  x.fillStyle = '#f7f9ff';
  x.fillRect(0, H * 0.04, W, H * 0.03);
  x.fillRect(0, H * 0.93, W, H * 0.03);
  x.fillStyle = '#d9a441';
  x.fillRect(0, H * 0.085, W, H * 0.018);
}

/** Orqadagi hovli devori: ravoqlar qatori */
export function devor(P) {
  return (x, W, H) => {
    const q = tasodif(2);
    x.fillStyle = '#b58f68';
    x.fillRect(0, 0, W, H);
    for (let j = 0; j < H / 9; j++) for (let i = -1; i < W / 28; i++) {
      const t = 0.88 + q() * 0.2;
      x.fillStyle = `rgb(${206 * t},${174 * t},${136 * t})`;
      x.fillRect(i * 28 + (j % 2) * 14, j * 9, 27, 8);
    }
    const n = 7;
    const w = W / n;
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * w;
      girih(x, cx - w * 0.42, H * 0.12, w * 0.84, H * 0.36, w * 0.2, { fon: P.asos, yulduz: P.feruza, chiziq: P.oq, ichi: P.yorug, oltin: P.oltin });
      const r = (b, k, s) => {
        x.beginPath();
        x.moveTo(cx - w * b, H);
        x.lineTo(cx - w * b, H * 0.52);
        x.bezierCurveTo(cx - w * b, H * 0.32, cx - w * b * 0.4, H * k, cx, H * (k - 0.05));
        x.bezierCurveTo(cx + w * b * 0.4, H * k, cx + w * b, H * 0.32, cx + w * b, H * 0.52);
        x.lineTo(cx + w * b, H);
        x.closePath();
        x.fillStyle = s;
        x.fill();
      };
      r(0.33, 0.23, P.feruza);
      r(0.3, 0.26, '#e6cda6');
      const g = x.createLinearGradient(0, H * 0.25, 0, H);
      g.addColorStop(0, '#4b3a3f');
      g.addColorStop(1, '#8b6a56');
      r(0.27, 0.29, g);
      x.fillStyle = 'rgba(255,190,104,.85)';
      x.beginPath();
      x.arc(cx, H * 0.6, w * 0.035, 0, 7);
      x.fill();
    }
  };
}
