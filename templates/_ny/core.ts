// Yangi yil tabrik shablonlari uchun umumiy yadro: config turi, media manzillari, renderer (WebGPU → WebGL2),
// sifat darajasi, fps/draw call o'lchovi, musiqa, kirish ekrani, tabrik kartasi va sokin (reduced-motion) rejim.
// Foydalanuvchi matni faqat textContent orqali chiqadi — HTML sifatida hech qachon talqin qilinmaydi.
import { gsap } from 'gsap';

export interface NyConfig {
  kind?: 'newyear';
  template: string;
  recipient: { name: string; relation: string };
  from?: string;
  message: string;
  photos?: string[];
  music?: string;
  musicTrack?: string;
  watermark?: boolean;
  event?: { date?: string; timezone?: string };
}

export type Tier = 'high' | 'mid' | 'low';
export interface MountOptions {
  preview?: boolean;
}

export const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(typeof location === 'object' ? location.search : '');
export const DEBUG = params.get('debug') === '1';
/** Testlar uchun: ?tier=low|mid|high — sifatni majburlash */
const forcedTier = params.get('tier') as Tier | null;
export const forceWebGL = params.get('webgl') === '1';
/** ?shot=1 — OG fon rasmi uchun: kirish ekrani va kartasiz, darhol yakuniy holat */
export const SHOT = params.get('shot') === '1' || params.get('shot') === 'bg';
/** ?shot=bg — ismsiz fon (OG rasm shu fon ustiga serverda yoziladi) */
export const SHOT_BG = params.get('shot') === 'bg';

/** Media fayl manzili: sayt ichida /media/<nom>, panel/qoralama ko'rinishida — imzoli manzil */
export function mediaUrl(name: string): string {
  const g = globalThis as unknown as { __TAKLIFNOMA_MEDIA__?: (n: string) => string };
  return g.__TAKLIFNOMA_MEDIA__ ? g.__TAKLIFNOMA_MEDIA__(name) : `/media/${encodeURIComponent(name)}`;
}

/* ------------------------------------ DOM yordamchilari ------------------------------------ */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/* ------------------------------------ Sifat darajasi ------------------------------------ */
export function pickTier(isWebGPU: boolean): Tier {
  if (forcedTier === 'high' || forcedTier === 'mid' || forcedTier === 'low') return forcedTier;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency || 4;
  const small = Math.min(screen.width, screen.height) < 400;
  if (mem <= 2 || cores <= 4) return 'low';
  if (isWebGPU && mem >= 6 && cores >= 8 && !small) return 'high';
  return 'mid';
}
export const TIER_DPR: Record<Tier, number> = { high: 2, mid: 1.5, low: 1 };

/* ------------------------------------ Kadr o'lchovi (fps, draw call) ------------------------------------ */
export interface Stats {
  fps: number;
  drawCalls: number;
  backend: string;
  tier: Tier;
  frames: number;
  done: boolean;
  errors: string[];
}
export const stats: Stats = { fps: 0, drawCalls: 0, backend: '', tier: 'mid', frames: 0, done: false, errors: [] };
(globalThis as unknown as { __nyStats: Stats }).__nyStats = stats;

export class FrameMeter {
  private samples: number[] = [];
  private last = 0;
  private debugEl: HTMLElement | null = null;
  private lastDebug = 0;
  constructor() {
    if (DEBUG) {
      this.debugEl = el('div', 'ny-debug');
      document.body.append(this.debugEl);
    }
  }
  tick(now: number, drawCalls: number): void {
    if (this.last) this.samples.push(now - this.last);
    if (this.samples.length > 90) this.samples.shift();
    this.last = now;
    stats.frames++;
    stats.drawCalls = drawCalls;
    const avg = this.samples.reduce((a, b) => a + b, 0) / (this.samples.length || 1);
    stats.fps = avg ? Math.round(1000 / avg) : 0;
    if (this.debugEl && now - this.lastDebug > 400) {
      this.lastDebug = now;
      this.debugEl.textContent = `${stats.backend} · ${stats.tier}\nfps ${stats.fps}\ndraw ${drawCalls}\ndpr ${window.devicePixelRatio.toFixed(1)}`;
    }
  }
  /** Oxirgi ~1,5 s o'rtacha fps (sifatni pasaytirish qarori uchun) */
  avgFps(): number {
    const s = this.samples.slice(-45);
    if (s.length < 30) return 60;
    return 1000 / (s.reduce((a, b) => a + b, 0) / s.length);
  }
}

/* ------------------------------------ Musiqa ------------------------------------ */
export class Music {
  readonly audio: HTMLAudioElement | null;
  private btn: HTMLButtonElement | null = null;
  constructor(cfg: NyConfig) {
    this.audio = cfg.music && cfg.musicTrack !== 'none' ? new Audio(mediaUrl(cfg.music)) : null;
    if (this.audio) {
      this.audio.loop = true;
      this.audio.preload = 'auto';
      this.audio.volume = 0.8;
    }
  }
  /** Birinchi bosishda chaqiriladi (brauzerlar ovozni faqat foydalanuvchi harakatidan keyin yoqadi) */
  play(): void {
    this.audio?.play().catch(() => this.sync());
    this.sync();
  }
  toggle(): void {
    if (!this.audio) return;
    if (this.audio.paused) this.audio.play().catch(() => {});
    else this.audio.pause();
    setTimeout(() => this.sync(), 50);
  }
  button(): HTMLButtonElement | null {
    if (!this.audio) return null;
    this.btn = el('button', 'ny-icon');
    this.btn.type = 'button';
    this.btn.addEventListener('click', () => this.toggle());
    this.audio.addEventListener('play', () => this.sync());
    this.audio.addEventListener('pause', () => this.sync());
    this.sync();
    return this.btn;
  }
  private sync(): void {
    if (!this.btn || !this.audio) return;
    const on = !this.audio.paused;
    this.btn.textContent = on ? '🔊' : '🔇';
    this.btn.setAttribute('aria-label', on ? 'Ovozni oʻchirish' : 'Ovozni yoqish');
  }
}

/* ------------------------------------ Kirish ekrani ------------------------------------ */
export function showIntro(root: HTMLElement, cfg: NyConfig, { kicker = 'Yangi yil tabrigi', text = 'Siz uchun maxsus tabrik tayyorlandi. Ochib koʻring ✨', button = '🎁 Tabrikni ochish' } = {}): Promise<void> {
  return new Promise((resolve) => {
    const intro = el('div', 'ny-intro');
    const box = el('div', 'ny-intro__box');
    const btn = el('button', 'ny-btn', button);
    btn.type = 'button';
    box.append(el('p', 'ny-intro__kicker', kicker), el('h1', 'ny-intro__name', cfg.recipient.name), el('p', 'ny-intro__text', text), btn);
    intro.append(box);
    root.append(intro);
    btn.focus({ preventScroll: true });
    btn.addEventListener(
      'click',
      () => {
        intro.classList.add('is-gone');
        setTimeout(() => intro.remove(), 1000);
        resolve();
      },
      { once: true },
    );
  });
}

/* ------------------------------------ Tabrik kartasi ------------------------------------ */
export interface CardParts {
  wrap: HTMLElement;
  card: HTMLElement;
  replay: HTMLButtonElement;
}
export function buildCard(root: HTMLElement, cfg: NyConfig, { title = 'Yangi yilingiz bilan!' } = {}): CardParts {
  const wrap = el('div', 'ny-card-wrap');
  const card = el('article', 'ny-card');
  card.setAttribute('aria-live', 'polite');
  card.append(el('h2', 'ny-card__title', title), el('p', 'ny-card__to', cfg.recipient.name), el('p', 'ny-card__msg', cfg.message));
  if (cfg.from) card.append(el('p', 'ny-card__from', `— ${cfg.from}`));
  const photos = (cfg.photos || []).filter(Boolean);
  if (photos.length) {
    const row = el('div', 'ny-photos');
    photos.forEach((name, i) => {
      const b = el('button', 'ny-photo');
      b.type = 'button';
      b.style.setProperty('--r', `${[-3, 2, -1.5, 3, -2, 1.5][i % 6]}deg`);
      b.setAttribute('aria-label', `Surat ${i + 1}`);
      const img = el('img');
      img.src = mediaUrl(name);
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      b.append(img);
      b.addEventListener('click', () => openLightbox(mediaUrl(name)));
      row.append(b);
    });
    card.append(row);
  }
  const actions = el('div', 'ny-actions');
  const replay = el('button', 'ny-ghost', '🔁 Qaytadan koʻrish');
  replay.type = 'button';
  actions.append(replay);
  card.append(actions);
  wrap.append(el('div', 'ny-card-spacer'), card);
  root.append(wrap);
  return { wrap, card, replay };
}

export function openLightbox(src: string): void {
  const lb = el('div', 'ny-lightbox');
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-label', 'Surat');
  const img = el('img');
  img.src = src;
  img.alt = '';
  lb.append(img);
  const close = (): void => lb.remove();
  lb.addEventListener('click', close);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && close(), { once: true });
  document.body.append(lb);
}

/** Kartani ko'rsatish; tugagach stats.done = true (sinovlar shuni kutadi) */
export function revealCard(parts: CardParts, instant = false): void {
  parts.wrap.classList.add('is-on');
  const finish = (): void => {
    stats.done = true;
  };
  if (instant) {
    gsap.set(parts.card, { opacity: 1, y: 0 });
    finish();
  } else gsap.to(parts.card, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', onComplete: finish });
}
export function hideCard(parts: CardParts): void {
  parts.wrap.classList.remove('is-on');
  parts.wrap.scrollTop = 0;
  gsap.set(parts.card, { opacity: 0, y: 40 });
}

/* ------------------------------------ Matndan nuqtalar ------------------------------------ */
/**
 * Ismni kanvasga chizib, harflar ichidan nuqtalar olish. Natija: [-0.5..0.5] oraliqda x, y (y — yuqoriga),
 * va "o'qilish tartibi" (0..1, chapdan o'ngga) — yozilish animatsiyasi uchun.
 */
export async function textPoints(text: string, { font = '700 160px Kalam', max = 1200 } = {}): Promise<{ x: number; y: number; order: number }[]> {
  try {
    await document.fonts.load(font, text);
  } catch {
    /* shrift yuklanmasa — tizim shrifti */
  }
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 40;
  const h = 240;
  c.width = Math.min(w, 2400);
  c.height = h;
  ctx.font = font;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, c.width / 2, h / 2, c.width - 20);
  const data = ctx.getImageData(0, 0, c.width, h).data;
  const pts: { x: number; y: number; order: number }[] = [];
  // Avval zich namuna olinadi, keyin kerakli songacha siyraklashtiriladi
  const step = 3;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < c.width; x += step) {
      if (data[(y * c.width + x) * 4 + 3] > 140) pts.push({ x, y, order: 0 });
    }
  }
  let out = pts;
  if (pts.length > max) {
    const k = pts.length / max;
    out = [];
    for (let i = 0; i < max; i++) out.push(pts[Math.floor(i * k)]);
  }
  const scale = Math.max(c.width, h);
  return out
    .map((p) => ({ x: (p.x - c.width / 2) / scale, y: (h / 2 - p.y) / scale, order: 0 }))
    .sort((a, b) => a.x - b.x || b.y - a.y)
    .map((p, i, arr) => ({ ...p, order: i / Math.max(1, arr.length - 1) }));
}

/* ------------------------------------ Zaxira (grafika ishlamasa) ------------------------------------ */
export function cssSnow(root: HTMLElement): void {
  const f = el('div', 'ny-fallback');
  f.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 60; i++) {
    const s = el('i');
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDuration = `${6 + Math.random() * 8}s`;
    s.style.animationDelay = `${-Math.random() * 12}s`;
    s.style.opacity = String(0.3 + Math.random() * 0.7);
    f.append(s);
  }
  root.prepend(f);
}

export function logError(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  stats.errors.push(msg);
  console.error(err);
}
