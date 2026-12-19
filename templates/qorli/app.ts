// «Qorli kecha»: kirish ekrani → kamera osmondan pastga tushadi → archa chiroqlari birin-ketin yonadi →
// ism qorga yoziladi → tabrik kartasi. Sokin rejimda (prefers-reduced-motion) — darhol yakuniy holat.
import '../_ny/ny.css';
import { gsap } from 'gsap';
import {
  type NyConfig,
  type MountOptions,
  type Tier,
  el,
  FrameMeter,
  Music,
  showIntro,
  buildCard,
  revealCard,
  hideCard,
  textPoints,
  cssSnow,
  logError,
  reducedMotion,
  stats,
  SHOT,
  SHOT_BG,
} from '../_ny/core';

const LIGHTS = 90;
let mounted: { stop(): void } | null = null;

export async function mountQorli(cfg: NyConfig, opts: MountOptions = {}): Promise<void> {
  mounted?.stop();
  const root = document.getElementById('app') as HTMLElement;
  root.textContent = '';
  const calm = reducedMotion() || SHOT;
  const music = new Music(cfg);

  const canvas = el('canvas', 'ny-canvas');
  canvas.setAttribute('aria-hidden', 'true');
  root.append(canvas);
  const tools = el('div', 'ny-tools');
  const mbtn = music.button();
  if (mbtn) tools.append(mbtn);
  root.append(tools);
  const card = buildCard(root, cfg);

  // Sahna kodi alohida bo'lakda yuklanadi (kirish ekrani darhol chiqsin)
  const scenePromise = (async () => {
    const [{ createQorli }, { createStage }, pts] = await Promise.all([import('./scene'), import('../_ny/stage'), textPoints(cfg.recipient.name)]);
    const stage = await createStage(canvas);
    stats.backend = stage.backend;
    stats.tier = stage.tier;
    return { qs: createQorli(stage.renderer, stage.tier, pts), tier: stage.tier };
  })();
  scenePromise.catch(logError);

  // Kirish ekrani (ko'rinish/preview rejimida ham — musiqa shu bosish bilan yoqiladi)
  if (!SHOT) {
    await showIntro(root, cfg);
    music.play();
  } else tools.remove();

  let sc: Awaited<typeof scenePromise>;
  try {
    sc = await scenePromise;
  } catch {
    // Grafika ishlamadi — CSS qor va karta
    canvas.remove();
    cssSnow(root);
    revealCard(card, true);
    stats.done = true;
    return;
  }
  const { qs } = sc;
  let tier: Tier = sc.tier;
  const meter = new FrameMeter();
  const onResize = (): void => qs.resize(window.innerWidth, window.innerHeight);
  onResize();
  window.addEventListener('resize', onResize);

  let running = true;
  let raf = 0;
  let downgradedAt = performance.now();
  const loop = (now: number): void => {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    try {
      qs.render();
    } catch (err) {
      logError(err);
      running = false;
      return;
    }
    meter.tick(now, qs.drawCalls());
    // Kuchsiz qurilma: 3 soniyadan keyin fps past bo'lsa — sifat pasayadi
    if (now - downgradedAt > 3000 && tier !== 'low' && meter.avgFps() < 28) {
      tier = tier === 'high' ? 'mid' : 'low';
      stats.tier = tier;
      qs.setTier(tier);
      downgradedAt = now;
    }
  };
  raf = requestAnimationFrame(loop);

  /* ---------- Ketma-ketlik ---------- */
  const cam = qs.camera;
  const end = { x: 0, y: 7.2, z: 15.5, ty: 1.4 };
  const play = (): gsap.core.Timeline | null => {
    hideCard(card);
    if (calm) {
      // Keng ekranda (kompyuter, OG rasm) archa uchi ham sig'sin
      const wide = window.innerWidth / window.innerHeight > 1.2;
      cam.position.set(end.x, wide ? 6 : end.y, wide ? 17.5 : end.z);
      qs.target.set(0, wide ? 2.6 : end.ty, 1.5);
      qs.u.lights.value = LIGHTS;
      qs.u.star.value = 1;
      qs.u.write.value = SHOT_BG ? 0 : 1;
      qs.u.snowSpeed.value = 0.25;
      if (!SHOT) revealCard(card, true);
      else stats.done = true;
      return null;
    }
    stats.done = false;
    qs.u.lights.value = 0;
    qs.u.star.value = 0;
    qs.u.write.value = 0;
    cam.position.set(0, 9, 26);
    qs.target.set(0, 16, -40);
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    tl.to(cam.position, { x: end.x, y: end.y, z: end.z, duration: 4.2 }, 0)
      .to(qs.target, { y: end.ty, z: 1.5, duration: 4.2 }, 0)
      .to(qs.u.lights, { value: LIGHTS, duration: 3.2, ease: 'none' }, 3.4)
      .to(qs.u.star, { value: 1, duration: 0.8, ease: 'back.out(3)' }, 6.4)
      .to(qs.u.write, { value: 1, duration: 3.4, ease: 'power1.inOut' }, 6.8)
      .to(cam.position, { y: end.y + 0.8, z: end.z - 1.5, duration: 3.6, ease: 'sine.inOut' }, 7.2)
      .add(() => revealCard(card), 11.8);
    return tl;
  };
  let tl = play();
  card.replay.addEventListener('click', () => {
    tl?.kill();
    tl = play();
  });

  // Fonda (boshqa ilovaga o'tganda) chizish to'xtaydi
  const onVis = (): void => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (running) raf = requestAnimationFrame(loop);
  };
  document.addEventListener('visibilitychange', onVis);

  mounted = {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      tl?.kill();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      music.audio?.pause();
      qs.dispose();
    },
  };
  if (opts.preview) document.documentElement.dataset.preview = '1';
}
