// «Tutun yozgan ism»: qorong'i uy → mijoz chiroqni yoqadi → mo'ridan chiqqan tutun osmonda ismni yozadi →
// kamera yulduzli osmonga ko'tariladi → tabrik so'zma-so'z osmonda chiqadi → imzo, gulchiroqdagi suratlar.
// Foydalanuvchi matni faqat textContent orqali chiqadi.
import './tutun.css';
import { gsap } from 'gsap';
import { type NyConfig, type MountOptions, el, FrameMeter, Music, mediaUrl, openLightbox, logError, reducedMotion, stats, DEBUG, SHOT, SHOT_BG } from '../_ny/core';
import { type State, type TutunScene, createTutun, LAMP_TIMES, STORY_END } from './scene';
import { Ovoz } from './ovoz';

const SVG = 'http://www.w3.org/2000/svg';
/** Ism kirillcha yozilgan bo'lsa, sahifadagi so'zlar ham kirillcha */
const WORDS = {
  lotin: {
    lang: 'uz',
    heading: { lines: [['Yangi', 'yilingiz'], ['muborak,']], font: "'Tutun Sarlavha'" },
    intro: 'Sizga tabrik keldi',
    hint: 'Uyning chirogʻini yoqing, qolganini tutun yozadi.',
    light: 'Chiroqni yoqish',
    wait: 'Yonmoqda…',
    again: 'Qaytadan koʻrish',
  },
  kiril: {
    lang: 'uz-Cyrl',
    heading: { lines: [['Янги', 'йилингиз'], ['муборак,']], font: "'Tutun Matn'" },
    intro: 'Сизга табрик келди',
    hint: 'Уйнинг чироғини ёқинг, қолганини тутун ёзади.',
    light: 'Чироқни ёқиш',
    wait: 'Ёнмоқда…',
    again: 'Қайтадан кўриш',
  },
};
type Words = (typeof WORDS)['lotin'];
/** Ism to'liq chiqqach shuncha ko'rinib turadi (soniya) */
const HOLD = 3.1;
let mounted: { stop(): void } | null = null;

function svg(tag: string, attrs: Record<string, string>): SVGElement {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function soundButton(): HTMLButtonElement {
  const b = el('button', 'tt-icon');
  b.type = 'button';
  const s = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  s.append(svg('path', { d: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z' }), svg('path', { class: 'tt-waves', d: 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11' }), svg('path', { class: 'tt-cross', d: 'M16 9.5l5 5M21 9.5l-5 5' }));
  b.append(s);
  return b;
}

/** Suratlar: gulchiroq ipiga qisqich bilan ilingan */
function photoRope(photos: string[]): HTMLElement {
  const hang = el('div', 'tt-hang');
  const rope = el('div', 'tt-rope');
  const line = svg('svg', { viewBox: '0 0 100 48', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  line.append(svg('path', { d: 'M0 8Q50 46 100 8', fill: 'none', stroke: '#f3d9b8', 'stroke-width': '1.6', 'vector-effect': 'non-scaling-stroke' }));
  rope.append(line);
  photos.forEach((name, i) => {
    const x = (i + 0.5) / photos.length;
    const b = el('button', 'tt-photo');
    b.type = 'button';
    b.setAttribute('aria-label', `Surat ${i + 1}`);
    b.style.setProperty('--dip', `${Math.round(38 * 2 * x * (1 - x))}px`);
    b.style.setProperty('--r', `${[-2.2, 1.6, -1.2, 2.4, -1.8, 1.3][i % 6]}deg`);
    b.style.setProperty('--d', `${-i * 1.3}s`);
    const img = el('img');
    img.src = mediaUrl(name);
    img.alt = '';
    img.decoding = 'async';
    b.append(img);
    b.addEventListener('click', () => openLightbox(mediaUrl(name)));
    rope.append(b);
  });
  hang.append(rope);
  return hang;
}

interface Letter {
  root: HTMLElement;
  again: HTMLButtonElement;
  show(instant: boolean): void;
  hide(): void;
}
function buildLetter(cfg: NyConfig, words_: Words): Letter {
  const root = el('section', 'tt-letter');
  root.setAttribute('aria-label', 'Tabrik');
  root.tabIndex = -1;
  const inner = el('div', 'tt-letter__in');
  const msg = el('p', 'tt-msg');
  const n = [...cfg.message].length;
  msg.style.setProperty('--fs', n <= 120 ? '1.62rem' : n <= 260 ? '1.4rem' : n <= 430 ? '1.22rem' : '1.1rem');
  let words = 0;
  for (const part of cfg.message.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      msg.append(document.createTextNode(part));
      continue;
    }
    const s = el('span', '', part);
    s.style.setProperty('--i', String(words++));
    msg.append(s);
  }
  const step = Math.min(110, 7500 / Math.max(1, words));
  msg.style.setProperty('--step', `${step}ms`);
  inner.append(msg);
  if (cfg.from) inner.append(el('p', 'tt-from', cfg.from));
  const photos = (cfg.photos || []).filter(Boolean);
  if (photos.length) inner.append(photoRope(photos));
  const again = el('button', 'tt-again', words_.again);
  again.type = 'button';
  inner.append(again);
  root.append(inner);

  let timer = 0;
  const finish = (): void => {
    clearTimeout(timer);
    root.classList.add('is-done');
    stats.done = true;
  };
  const all = (): void => {
    msg.classList.add('is-all');
    finish();
  };
  // Shoshilgan odam bosib yoki surib, matnni darhol to'liq ko'radi
  root.addEventListener('pointerdown', all);
  root.addEventListener('wheel', all, { passive: true });
  root.addEventListener('keydown', all);
  return {
    root,
    again,
    show(instant) {
      msg.classList.remove('is-all');
      root.scrollTop = 0;
      root.classList.add('is-on');
      root.focus({ preventScroll: true });
      if (instant) all();
      else timer = window.setTimeout(finish, words * step + 700);
    },
    hide() {
      clearTimeout(timer);
      root.classList.remove('is-on', 'is-done');
    },
  };
}

export async function mountTutun(cfg: NyConfig, opts: MountOptions = {}): Promise<void> {
  mounted?.stop();
  const root = document.getElementById('app') as HTMLElement;
  root.textContent = '';
  const calm = reducedMotion();
  const tx: Words = /[\u0400-\u04FF]/.test(cfg.recipient.name) ? WORDS.kiril : WORDS.lotin;
  root.lang = tx.lang;
  const music = new Music(cfg);
  const ovoz = new Ovoz(Boolean(music.audio));

  const stage = el('div', 'tt-stage');
  const canvas = el('canvas', 'tt-canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Qorli qishloq: tutun osmonda «${cfg.recipient.name}» deb yozadi. Yangi yilingiz muborak.`);
  stage.append(canvas);
  const letter = buildLetter(cfg, tx);
  const sound = soundButton();
  root.append(stage, letter.root, sound);

  const state: State = { story: 0, clock: 0, tilt: 0, gone: 0, noText: SHOT_BG };
  let scene: TutunScene | null = null;
  let scale = 1;
  let before = 0;
  let fixed = false;
  let running = true;
  let raf = 0;
  let last = 0;
  let dirty = true;
  let playing = false;
  let risen = false;
  let tl: gsap.core.Timeline | null = null;
  const meter = new FrameMeter();
  stats.done = false;

  const onResize = (): void => {
    if (!scene) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    root.style.setProperty('--stage', `${scene.stageWidth(w, h)}px`);
    stage.classList.toggle('is-wide', scene.stageWidth(w, h) < w - 1);
    scene.resize(w, h, Math.min(window.devicePixelRatio || 1, 3) * scale);
    dirty = true;
  };
  const frame = (now: number): void => {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!scene) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!calm) state.clock += dt;
    if (playing && !calm) {
      state.story += dt;
      // Sekin qurilmada ham ism yozilib bo'lmaguncha kamera ko'tarilmaydi
      if (!risen && state.story > STORY_END + HOLD) {
        risen = true;
        toSky();
      }
    }
    // Sokin rejimda sahna qimirlamaydi: faqat holat o'zgarganda chiziladi
    if (calm && !dirty) return;
    dirty = false;
    scene.render(state);
    meter.tick(now, scene.drawCalls());
    // Sekin qurilma: aniqlik biroz pasayadi, harakat silliq qoladi
    if (!calm && !fixed && stats.frames % 50 === 0) {
      const fps = meter.avgFps();
      if (before && fps < before * 1.12) {
        // Foyda bermadi (masalan, iPhone quvvat tejash rejimida 30 kadrga cheklaydi) — aniqlik qaytariladi
        scale /= 0.78;
        fixed = true;
      } else if (fps < 42 && scale > 0.5) {
        before = fps;
        scale *= 0.78;
      } else {
        before = 0;
        return;
      }
      stats.tier = scale > 0.9 ? 'high' : scale > 0.6 ? 'mid' : 'low';
      onResize();
    }
  };

  const open = async (): Promise<void> => {
    scene = await createTutun(canvas, cfg.recipient.name, tx.heading);
    stats.backend = 'webgl2';
    stats.tier = 'high';
    onResize();
    scene.render(state);
    canvas.classList.add('is-on');
  };
  const ready = open();
  ready.catch(logError);
  raf = requestAnimationFrame(frame);

  /* ---------- Ketma-ketlik ---------- */
  function toSky(): void {
    ovoz.rise();
    tl = gsap
      .timeline()
      .to(state, { gone: 1, duration: 2.1, ease: 'power1.in' }, 0)
      .to(state, { tilt: 1, duration: 3.6, ease: 'power2.inOut' }, 0.5)
      .add(() => letter.show(false), 3.1);
  }
  const play = (): void => {
    tl?.kill();
    letter.hide();
    stats.done = false;
    if (!scene) {
      letter.show(true);
      return;
    }
    if (calm) {
      Object.assign(state, { story: 8, tilt: 0, gone: 0 });
      dirty = true;
      tl = gsap
        .timeline()
        .to(canvas, { opacity: 0, duration: 0.5 }, 4)
        .add(() => {
          Object.assign(state, { tilt: 1, gone: 1 });
          dirty = true;
        })
        .to(canvas, { opacity: 1, duration: 0.5 })
        .add(() => letter.show(true));
      return;
    }
    Object.assign(state, { story: 0, gone: 0 });
    playing = true;
    risen = false;
    ovoz.story(LAMP_TIMES);
  };
  letter.again.addEventListener('click', () => {
    if (calm || !scene) return play();
    // Avval yerga qaytamiz, chiroqlar o'chgan holda, keyin boshidan
    letter.hide();
    tl?.kill();
    playing = false;
    state.story = 0;
    tl = gsap.timeline().to(state, { tilt: 0, duration: 2, ease: 'power2.inOut' }).add(play, '+=0.2');
  });

  /* ---------- Ovoz ---------- */
  let muted = false;
  const syncSound = (): void => {
    sound.setAttribute('aria-pressed', String(muted));
    sound.setAttribute('aria-label', muted ? 'Ovozni yoqish' : 'Ovozni oʻchirish');
  };
  sound.addEventListener('click', () => {
    muted = !muted;
    ovoz.setMuted(muted);
    if (muted) music.audio?.pause();
    else music.play();
    syncSound();
  });
  syncSound();

  /* ---------- Hayot davri ---------- */
  const onVis = (): void => {
    ovoz.pause(document.hidden);
    last = 0;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      if (tl?.isActive()) tl.pause();
      music.audio?.pause();
    } else if (running) {
      raf = requestAnimationFrame(frame);
      tl?.resume();
      if (started && !muted) music.play();
    }
  };
  const onLost = (e: Event): void => e.preventDefault();
  const onRestored = (): void => {
    scene = null;
    open().catch(logError);
  };
  let started = false;
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('resize', onResize);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  mounted = {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      tl?.kill();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      music.audio?.pause();
      ovoz.close();
      scene?.dispose();
    },
  };
  if (opts.preview) document.documentElement.dataset.preview = '1';
  if (DEBUG) (globalThis as unknown as { __tutun: unknown }).__tutun = { state, freeze: () => ((playing = false), tl?.kill()), draw: () => scene?.render(state), canvas };

  /* ---------- OG rasm uchun tayyor kadr ---------- */
  if (SHOT) {
    sound.remove();
    await ready;
    state.story = 8;
    stats.done = true;
    return;
  }

  /* ---------- Kirish ---------- */
  const intro = el('div', 'tt-intro');
  const btn = el('button', 'tt-btn', tx.light);
  btn.type = 'button';
  intro.append(el('h1', '', tx.intro), el('p', '', tx.hint), btn);
  root.append(intro);
  await new Promise<void>((resolve) => btn.addEventListener('click', () => resolve(), { once: true }));
  started = true;
  ovoz.unlock();
  music.play();
  btn.disabled = true;
  btn.textContent = tx.wait;
  // Grafika ochilmasa ham tabrik matni chiqadi
  await ready.catch(() => undefined);
  intro.classList.add('is-gone');
  setTimeout(() => intro.remove(), 900);
  play();
}
