// «Tutun yozgan ism» sahnasi: guashda chizilgan qatlamlar (art/), ustida WebGL2 tutun, ism, qor va yulduzlar.
// Dunyo birliklari: x 0..1080, y -440..1920 (pastga). Har qatlam o'z chuqurligi (DEPTH) bilan kattalashadi,
// kamera orqaga chekinganda shu chuqurlik ko'rinadi. Hamma holat `story` (soniya) dan hisoblanadi.
import skyUrl from './assets/sky.webp';
import m1Url from './assets/m1.webp';
import m2Url from './assets/m2.webp';
import midUrl from './assets/mid.webp';
import darkUrl from './assets/dark.webp';
import litUrl from './assets/lit.webp';
import foxBodyUrl from './assets/foxb.webp';
import foxHeadUrl from './assets/foxh.webp';
import fgUrl from './assets/fg.webp';
import { buildName, nameFont, nameGlyphs } from './ism';
import * as S from './shaders';

type Box = readonly [number, number, number, number];
const ART = {
  sky: { url: skyUrl, box: [0, -440, 1080, 1740] },
  m1: { url: m1Url, box: [0, 858, 1080, 564.67] },
  m2: { url: m2Url, box: [0, 1002.67, 1080, 420] },
  mid: { url: midUrl, box: [0, 1104, 1080, 658.67] },
  dark: { url: darkUrl, box: [0, 1221.33, 1080, 698.67] },
  lit: { url: litUrl, box: [330, 1150, 640, 600] },
  foxBody: { url: foxBodyUrl, box: [324.67, 1616.67, 395.33, 248.67] },
  foxHead: { url: foxHeadUrl, box: [346, 1564.67, 91.33, 74] },
  fg: { url: fgUrl, box: [0, 1082.67, 1080, 837.33] },
} as const satisfies Record<string, { url: string; box: Box }>;
type Art = keyof typeof ART;

const DEPTH = { sky: 1.05, m1: 1.1, m2: 1.17, mid: 1.28, main: 1.5, fg: 2.1, text: 1.03 };
type Depth = keyof typeof DEPTH;
/** Kamera markazi (uy yonida) */
const FX = 845;
const FY = 1500;
/** Derazalar: x, y, yonish vaqti */
const LAMPS: readonly Box[] = [
  [606, 1465, 0.35, 0],
  [647, 1386, 0.58, 0],
  [666, 1489, 0.72, 0],
  [778, 1473, 0.86, 0],
  [846, 1468, 1.0, 0],
];
export const LAMP_TIMES = LAMPS.map((l) => l[2]);
/** Ism va sarlavha to'liq chiqib bo'ladigan vaqt */
export const STORY_END = 5.6;
/** Osmonga ko'tarilganda sahna shuncha pastga tushadi (dunyo birligi) */
const TILT = 950;
const SNOW = 260;
const STARS = 90;
const RIB = 190;

export interface State {
  /** Sahna vaqti, soniya (0 — qorong'i uy, 5.6 — ism yozilgan) */
  story: number;
  /** Uzluksiz vaqt: qor, yulduz */
  clock: number;
  /** 0 — vodiy, 1 — yulduzli osmon */
  tilt: number;
  /** 0 — ism va tutun joyida, 1 — tarqab ketgan */
  gone: number;
  /** OG rasm foni uchun ism va sarlavha chizilmaydi */
  noText?: boolean;
}
/** Osmondagi sarlavha: qatorlar va shrift */
export interface Heading {
  lines: readonly (readonly string[])[];
  font: string;
}
export interface TutunScene {
  render(s: State): void;
  resize(w: number, h: number, dpr: number): void;
  /** Sahna egallagan kenglik (css px) */
  stageWidth(w: number, h: number): number;
  drawCalls(): number;
  dispose(): void;
}

const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ss = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const smoother = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a));
  return k * k * k * (k * (6 * k - 15) + 10);
};
/** Takrorlanadigan tasodif (har ochilganda bir xil qor) */
const seeded = (s: number) => (): number => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Prog {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}
interface PathPoint {
  x: number;
  y: number;
  w: number;
  l: number;
}

/** decode() ishlatilmaydi: xotirasi kam telefonda hamma rasm birdan ochilsa rad etadi. Bir marta qayta uriniladi. */
async function loadImage(url: string, retry = true): Promise<HTMLImageElement> {
  try {
    return await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error(`rasm yuklanmadi: ${url}`));
      i.src = url;
    });
  } catch (err) {
    if (!retry) throw err;
    await new Promise((r) => setTimeout(r, 600));
    return loadImage(url, false);
  }
}

export async function createTutun(canvas: HTMLCanvasElement, name: string, heading: Heading): Promise<TutunScene> {
  const ctx = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!ctx) throw new Error('WebGL2 yoʻq');
  const gl = ctx;
  const glyphs = nameGlyphs(name);
  const [images] = await Promise.all([
    Promise.all((Object.keys(ART) as Art[]).map(async (k) => [k, await loadImage(ART[k].url)] as const)),
    // Shrift yuklanmasa tizim shrifti bilan davom etadi
    Promise.allSettled([document.fonts.load(`100px ${nameFont(glyphs)}`, glyphs), document.fonts.load(`92px ${heading.font}`, heading.lines.flat().join(' '))]),
  ]);

  /* ---------- GL yordamchilari ---------- */
  function program(vs: string, fs: string): Prog {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type);
      if (!sh) throw new Error('shader yaratilmadi');
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh) || 'shader xatosi');
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    const u: Prog['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const nm = gl.getActiveUniform(p, i)?.name;
      if (nm) u[nm.replace('[0]', '')] = gl.getUniformLocation(p, nm);
    }
    return { p, u };
  }
  function setup(mip: boolean, repeat: boolean): void {
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  function imageTex(src: TexImageSource): WebGLTexture {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    setup(true, false);
    return t;
  }
  function dataTex(data: Uint8Array, w: number, h: number, internal: number, format: number, mip: boolean, repeat = false): WebGLTexture {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.UNSIGNED_BYTE, data);
    setup(mip, repeat);
    return t;
  }
  /** Choksiz 256x256 shovqin, 4 mustaqil kanal */
  function noise(): WebGLTexture {
    const N = 256;
    const sum = new Float32Array(N * N * 4);
    const rnd = seeded(11);
    for (let c = 0; c < 4; c++) {
      for (const [f, a] of [[4, 0.5], [8, 0.27], [16, 0.14], [32, 0.09]]) {
        const g = Array.from({ length: f * f }, rnd);
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            const X = (x / N) * f;
            const Y = (y / N) * f;
            const i = X | 0;
            const j = Y | 0;
            const u = (X - i) ** 2 * (3 - 2 * (X - i));
            const v = (Y - j) ** 2 * (3 - 2 * (Y - j));
            const i1 = (i + 1) % f;
            const j1 = (j + 1) % f;
            sum[(y * N + x) * 4 + c] += a * lerp(lerp(g[j * f + i], g[j * f + i1], u), lerp(g[j1 * f + i], g[j1 * f + i1], u), v);
          }
        }
      }
    }
    const b = new Uint8Array(sum.length);
    for (let i = 0; i < b.length; i++) b[i] = clamp((sum[i] - 0.5) * 1.55 + 0.5) * 255;
    return dataTex(b, N, N, gl.RGBA8, gl.RGBA, true, true);
  }

  const tex = Object.fromEntries(images.map(([k, i]) => [k, imageTex(i)])) as Record<Art, WebGLTexture>;
  const nz = noise();
  const P = {
    img: program(S.QUAD_VS, S.IMG_FS),
    sky: program(S.QUAD_VS, S.SKY_FS),
    lit: program(S.QUAD_VS, S.LIT_FS),
    name: program(S.QUAD_VS, S.NAME_FS),
    word: program(S.QUAD_VS, S.WORD_FS),
    paper: program(S.QUAD_VS, S.PAPER_FS),
    ribbon: program(S.RIBBON_VS, S.RIBBON_FS),
    snow: program(S.SNOW_VS, S.SNOW_FS),
    star: program(S.STAR_VS, S.STAR_FS),
  };

  function attribs(data: Float32Array | number, layout: readonly number[], usage: number): { vao: WebGLVertexArrayObject; buf: WebGLBuffer } {
    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (typeof data === 'number') gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    else gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const stride = layout.reduce((a, b) => a + b, 0) * 4;
    let off = 0;
    layout.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off);
      off += n * 4;
    });
    return { vao, buf };
  }
  const quadGeo = attribs(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), [2], gl.STATIC_DRAW);
  const ribArr = new Float32Array(RIB * 14);
  const ribGeo = attribs(ribArr.byteLength, [4, 3], gl.DYNAMIC_DRAW);
  const snowGeo = attribs(new Float32Array(SNOW * 4).map(seeded(5)), [4], gl.STATIC_DRAW);
  const starGeo = attribs(new Float32Array(STARS * 4).map(seeded(23)), [4], gl.STATIC_DRAW);

  /* ---------- Ism, tutun yo'li, sarlavha ---------- */
  const view = { x: 20, y: 63, w: 1040, h: 1849, dy: 0 };
  let nameBox: Box = [0, 0, 1, 1];
  let nameTex: [WebGLTexture, WebGLTexture] | null = null;
  let path: PathPoint[] = [];
  let pathLen = 1;

  function makeName(): void {
    const n = buildName(name, view.dy);
    nameTex?.forEach((t) => gl.deleteTexture(t));
    nameTex = [dataTex(n.mask, n.maskW, n.maskH, gl.R8, gl.RED, true), dataTex(n.flow, n.flowW, n.flowH, gl.RG8, gl.RG, false)];
    nameBox = n.box;
    makePath(n.entry, n.bottom);
  }
  /** Mo'ridan ismning birinchi nuqtasigacha: uchta Beze, silliqlangan va bir tekis masofaga bo'lingan */
  function makePath([ex, ey]: [number, number], inkBottom: number): void {
    const d = view.dy;
    const low = Math.max(ey + 165, inkBottom + 46);
    const c = [
      [[809, 1252], [846, 1120], [985, 1095], [985, 965 + d * 0.3]],
      [[985, 965 + d * 0.3], [985, 812 + d * 0.7], [560, low + 70], [ex + 30, low]],
      [[ex + 30, low], [ex - 110, low - 35], [ex - 112, ey + 16], [ex + 6, ey]],
    ];
    const p: PathPoint[] = [];
    c.forEach((b, s) => {
      for (let i = s ? 1 : 0; i <= 60; i++) {
        const t = i / 60;
        const u = 1 - t;
        const at = (k: 0 | 1): number => u * u * u * b[0][k] + 3 * u * u * t * b[1][k] + 3 * u * t * t * b[2][k] + t * t * t * b[3][k];
        p.push({ x: at(0), y: at(1), w: s === 0 ? 10 + 30 * t : s === 1 ? 40 - 17 * t : 23 - 16 * t, l: 0 });
      }
    });
    for (let k = 0; k < 90; k++) {
      const o = p.map((q) => [q.x, q.y]);
      for (let i = 1; i < p.length - 1; i++) {
        p[i].x = (o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4;
        p[i].y = (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4;
      }
    }
    let len = 0;
    p.forEach((q, i) => {
      if (i) len += Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y);
      q.l = len;
    });
    pathLen = len;
    path = [];
    for (let i = 0, j = 0; i < RIB; i++) {
      const l = (len * i) / (RIB - 1);
      while (j < p.length - 2 && p[j + 1].l < l) j++;
      const f = clamp((l - p[j].l) / (p[j + 1].l - p[j].l || 1));
      path.push({ x: lerp(p[j].x, p[j + 1].x, f), y: lerp(p[j].y, p[j + 1].y, f), w: lerp(p[j].w, p[j + 1].w, f), l });
    }
  }
  const title = ((): { tex: WebGLTexture; words: Box[] } => {
    const Q = 1.5;
    const c = document.createElement('canvas');
    c.width = 700 * Q;
    c.height = 250 * Q;
    const g = c.getContext('2d');
    const words: Box[] = [];
    if (g) {
      g.scale(Q, Q);
      g.font = `${/Matn/.test(heading.font) ? 78 : 92}px ${heading.font}, Georgia, serif`;
      g.fillStyle = '#ffe7cb';
      heading.lines.forEach((line, row) => {
        const y = 84 + row * 104;
        let x = 350 - g.measureText(line.join(' ')).width / 2;
        for (const wd of line) {
          g.fillText(wd, x, y);
          const w = g.measureText(wd).width;
          words.push([x - 12, y - 80, w + 24, 112]);
          x += w + g.measureText(' ').width;
        }
      });
    }
    return { tex: imageTex(c), words };
  })();

  /* ---------- Chizish ---------- */
  let draws = 0;
  let tiltPx = 0;
  let clock = 0;
  const bind = (t: WebGLTexture, unit: number, loc: WebGLUniformLocation | null): void => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(loc, unit);
  };
  const use = (p: Prog, z: number, sway: number, tilt = tiltPx): void => {
    gl.useProgram(p.p);
    gl.uniform4f(p.u.view, view.x, view.y, view.w, view.h);
    gl.uniform4f(p.u.cam, FX, FY, z, sway);
    gl.uniform3f(p.u.rot, 0, 0, 0);
    gl.uniform1f(p.u.tilt, tilt);
    gl.uniform1f(p.u.t, clock);
  };
  const quad = (p: Prog, b: Box): void => {
    gl.uniform4f(p.u.box, b[0], b[1], b[2], b[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    draws++;
  };

  function render(s: State): void {
    if (gl.isContextLost()) return;
    const t = s.story;
    clock = s.clock;
    draws = 0;
    const e = smoother(0.25, 3.7, t);
    const idle = ss(3.2, 6, t);
    const z = (k: Depth): number => 1 + (DEPTH[k] - 1) * (1 - e);
    const sw = (k: Depth): number => Math.sin((t - 3.2) * 0.42) * idle * 18 * (DEPTH[k] - 1.02);
    tiltPx = s.tilt * TILT;
    /** Yaqin qatlam ko'proq siljiydi */
    const lift = (k: Depth): number => tiltPx * (1 + (DEPTH[k] - 1.05) * 0.55);
    const seen = (b: Box, k: Depth): boolean => b[1] + lift(k) < view.y + view.h + 40;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindVertexArray(quadGeo.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const img = (n: Art, k: Depth): void => {
      if (!seen(ART[n].box, k)) return;
      use(P.img, z(k), sw(k), lift(k));
      gl.uniform1f(P.img.u.al, 1);
      bind(tex[n], 0, P.img.u.a);
      quad(P.img, ART[n].box);
    };

    img('sky', 'sky');
    if (tiltPx > 1 || view.y < -380) {
      const p = P.sky;
      use(p, z('sky'), sw('sky'));
      bind(tex.sky, 0, p.u.a);
      const top = 440 / 1740;
      gl.uniform4f(p.u.src, top, 0.001, 0.8, 1);
      quad(p, [0, -879, 1080, 440]);
      gl.uniform4f(p.u.src, 0.001, top, 0.62, 0.8);
      quad(p, [0, -1318, 1080, 440]);
    }
    if (s.tilt > 0.02) {
      const p = P.star;
      gl.useProgram(p.p);
      gl.uniform4f(p.u.view, view.x, view.y, view.w, view.h);
      gl.uniform1f(p.u.t, clock);
      gl.uniform1f(p.u.px, canvas.width / view.w);
      gl.uniform1f(p.u.tilt, tiltPx);
      gl.uniform1f(p.u.al, ss(0.15, 0.95, s.tilt));
      gl.bindVertexArray(starGeo.vao);
      gl.drawArrays(gl.POINTS, 0, STARS);
      draws++;
      gl.bindVertexArray(quadGeo.vao);
    }
    const textAlpha = 1 - ss(0, 0.6, s.gone);
    if (!s.noText && textAlpha > 0 && t > 4.15) {
      const p = P.word;
      use(p, z('text'), sw('text'));
      bind(title.tex, 0, p.u.a);
      gl.uniform1f(p.u.al, textAlpha);
      title.words.forEach((b, i) => {
        const k = clamp((t - (4.15 + i * 0.27)) / 0.75);
        if (k <= 0) return;
        const q = 1 - (1 - k) ** 3;
        gl.uniform1f(p.u.k, q * 1.02);
        gl.uniform4f(p.u.src, b[0] / 700, b[1] / 250, b[2] / 700, b[3] / 250);
        quad(p, [190 + b[0], 178 + view.dy + b[1] + (1 - q) * 26, b[2], b[3]]);
      });
    }
    img('m1', 'm1');
    img('m2', 'm2');
    img('mid', 'mid');
    img('dark', 'main');
    if (seen(ART.lit.box, 'main')) {
      const p = P.lit;
      use(p, z('main'), sw('main'), lift('main'));
      bind(tex.lit, 0, p.u.a);
      gl.uniform2fv(p.u.pos, LAMPS.flatMap((l) => [l[0], l[1]]));
      gl.uniform1fv(p.u.on, [...LAMPS.map((l) => ss(l[2], l[2] + 0.16, t)), ss(1.05, 1.75, t)]);
      quad(p, ART.lit.box);
    }
    img('foxBody', 'main');
    if (seen(ART.foxHead.box, 'main')) {
      // Tulki tutun ortidan boshini ko'taradi
      const p = P.img;
      use(p, z('main'), sw('main'), lift('main'));
      const a = -0.5 + 0.22 * ss(1.5, 2.2, t) + 0.33 * ss(2.9, 3.7, t) - 0.05 * ss(3.7, 4.2, t) + 0.018 * Math.sin(t * 1.3) * idle;
      gl.uniform3f(p.u.rot, 390.5, 1617, a);
      gl.uniform1f(p.u.al, 1);
      bind(tex.foxHead, 0, p.u.a);
      quad(p, ART.foxHead.box);
    }
    if (t > 1 && s.gone < 1) drawRibbon(t, z('main'), z('text'), sw('main'), sw('text'), lift('main'), 1 - ss(0.1, 0.9, s.gone), s.noText ? 260 : 24);
    if (t > 2.9 && s.gone < 1 && !s.noText && nameTex) {
      const p = P.name;
      use(p, z('text'), sw('text'));
      bind(nameTex[0], 0, p.u.a);
      bind(nameTex[1], 1, p.u.b);
      bind(nz, 2, p.u.nz);
      gl.uniform2f(p.u.sz, nameBox[2], nameBox[3]);
      gl.uniform1f(p.u.gone, s.gone);
      const u = clamp((t - 2.95) / 1.6);
      gl.uniform1f(p.u.h, lerp(u, ss(0, 1, u), 0.45) + Math.max(0, t - 4.55) * 0.55);
      quad(p, nameBox);
    }
    img('fg', 'fg');
    {
      const p = P.snow;
      gl.useProgram(p.p);
      gl.uniform4f(p.u.view, view.x, view.y, view.w, view.h);
      gl.uniform1f(p.u.t, clock + 40);
      gl.uniform1f(p.u.z, 1 + 0.5 * (1 - e));
      gl.uniform1f(p.u.px, canvas.width / view.w);
      gl.uniform1f(p.u.tilt, tiltPx);
      gl.bindVertexArray(snowGeo.vao);
      gl.drawArrays(gl.POINTS, 0, SNOW);
      draws++;
      gl.bindVertexArray(quadGeo.vao);
    }
    const p = P.paper;
    use(p, 1, 0, 0);
    bind(nz, 0, p.u.nz);
    gl.uniform2f(p.u.px, canvas.width, Math.max(1, Math.round(canvas.width / 760)));
    quad(p, [view.x, view.y, view.w, view.h]);
  }

  function drawRibbon(t: number, zm: number, zt: number, sm: number, st: number, liftMain: number, alpha: number, tail: number): void {
    const n = path.length;
    const head = pathLen * (ss(1.0, 3.15, t) * 0.55 + clamp((t - 1.0) / 2.15) * 0.45) + (t > 3.15 ? (t - 3.15) * 400 : 0);
    // Pasti mo'ri bilan, tepasi ism bilan birga harakatlanadi
    const tr = path.map((q) => {
      const f = ss(0, pathLen * 0.42, q.l);
      const zz = lerp(zm, zt, f);
      const sway = Math.sin(t * 0.9 - q.l / 210) * 9 * ss(0, 260, q.l) * (1 - ss(pathLen - 260, pathLen, q.l));
      return [q.x + (zz - 1) * (q.x - FX) + lerp(sm, st, f), q.y + (zz - 1) * (q.y - FY) + sway + lerp(liftMain - tiltPx, 0, f), zz];
    });
    const at = (i: number): number[] => tr[Math.min(n - 1, Math.max(0, i))];
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = at(i - 5);
      const b = at(i + 5);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      // Egrilik: ichki chet radiusdan oshib buklanmasin
      const p0 = at(i - 6);
      const p1 = tr[i];
      const p2 = at(i + 6);
      const x1 = p1[0] - p0[0];
      const y1 = p1[1] - p0[1];
      const x2 = p2[0] - p1[0];
      const y2 = p2[1] - p1[1];
      const bend = (2 * (x1 * y2 - y1 * x2)) / (Math.hypot(x1, y1) * Math.hypot(x2, y2) * Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) || 1) || 1e-6;
      const q = path[i];
      const ago = head - q.l;
      const w = q.w * p1[2] * (1 + 0.75 * Math.exp(-(((ago - 80) / 85) ** 2)) * (1 - ss(pathLen - 240, pathLen - 40, q.l)));
      const full = w * 2.7;
      for (const s of [-1, 1]) {
        const off = bend * s > 0 ? Math.min(full, 0.86 / Math.abs(bend)) : full;
        ribArr[k++] = p1[0] - (dy / len) * off * s;
        ribArr[k++] = p1[1] + (dx / len) * off * s;
        ribArr[k++] = q.l;
        ribArr[k++] = (s * off) / full;
        ribArr[k++] = w;
        ribArr[k++] = ago;
        ribArr[k++] = s;
      }
    }
    const p = P.ribbon;
    gl.useProgram(p.p);
    gl.uniform4f(p.u.view, view.x, view.y, view.w, view.h);
    gl.uniform1f(p.u.t, t);
    gl.uniform1f(p.u.al, alpha);
    gl.uniform2f(p.u.tail, pathLen - tail, pathLen);
    gl.uniform1f(p.u.tilt, tiltPx);
    bind(nz, 0, p.u.nz);
    gl.bindVertexArray(ribGeo.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, ribGeo.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribArr, 0, k);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
    draws++;
    gl.bindVertexArray(quadGeo.vao);
  }

  /** Kenglik bo'yicha moslanadi; baland ekranda osmon ko'proq ochiladi, juda keng ekranda sahna o'rtada turadi */
  const stageWidth = (w: number, h: number): number => Math.min(w, h * 0.605);
  function resize(w: number, h: number, dpr: number): void {
    const sw = stageWidth(w, h);
    const vh = (1040 * h) / sw;
    canvas.style.width = `${sw}px`;
    canvas.width = Math.round(Math.min(sw * dpr, 1290));
    canvas.height = Math.round((canvas.width * h) / sw);
    const dy = -Math.max(0, vh - 1849) * 0.5;
    view.y = 1912 - Math.max(0, 1849 - vh) * 0.9 - vh;
    view.h = vh;
    if (!nameTex || Math.abs(dy - view.dy) > 0.5) {
      view.dy = dy;
      makeName();
    }
  }

  return {
    render,
    resize,
    stageWidth,
    drawCalls: () => draws,
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
