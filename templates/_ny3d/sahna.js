// 3D yangi yil saytlari uchun umumiy sahna: three.js renderer, vaqt va animatsiya, kamera, sifatni moslash.
// Bloom o'rniga nur sprite'lari ishlatiladi — antialias saqlanadi va telefonda tez ishlaydi.
import * as THREE from 'three';
import { stats, DEBUG } from '../_ny/core';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const silliq = (t) => t * t * (3 - 2 * t);
export const EASE = {
  chiziq: (t) => t,
  chiq: (t) => 1 - (1 - t) ** 3,
  kirChiq: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  sakra: (t) => {
    const k = t - 1;
    return 1 + 2.4 * k ** 3 + 1.4 * k * k;
  },
  kir: (t) => t * t * t,
};
/** Har safar bir xil natija beradigan tasodif */
export function tasodif(urug = 1) {
  let s = urug >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(typeof location === 'object' ? location.search : '');
/** ?qadam=1 — kadrlar o'zi yurmaydi, sinov __ny3d.qadam(soniya) bilan yuradi */
const QADAM = params.get('qadam') === '1';

export function createSahna({ root, fon = 0x000000, yorqinlik = 1, tone = THREE.ACESFilmicToneMapping, calm = false, fov = 36, enFov = 22 }) {
  const canvas = document.createElement('canvas');
  root.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const kuchsiz = (navigator.deviceMemory ?? 4) <= 2 || (navigator.hardwareConcurrency || 4) <= 3;
  let dpr = Math.min(window.devicePixelRatio || 1, kuchsiz ? 1.25 : 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = tone;
  renderer.toneMappingExposure = yorqinlik;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(fon);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 200);
  stats.backend = 'webgl2';
  stats.tier = kuchsiz ? 'low' : 'mid';

  /* ---------- Vaqt va animatsiya (hammasi sahna soatida — sinovda ham bir xil yuradi) ---------- */
  let vaqt = 0;
  const ishlar = new Set();
  const harKadr = new Set();
  /** dur soniya davomida f(e, t) chaqiriladi; Promise — tugaganda */
  function tween(dur, f, { ease = EASE.kirChiq, kut = 0 } = {}) {
    return new Promise((tamom) => {
      if (calm) {
        f(1, 1);
        tamom();
        return;
      }
      ishlar.add({ bosh: vaqt + kut, dur, f, ease, tamom });
    });
  }
  const kut = (s) => tween(0.001, () => {}, { kut: s });

  /* ---------- Kamera ---------- */
  const joriy = { pos: new THREE.Vector3(0, 1, 6), nishon: new THREE.Vector3(), z: 1, past: 0 };
  const maqsad = { pos: new THREE.Vector3(0, 1, 6), nishon: new THREE.Vector3(), z: 1, past: 0 };
  const siljish = { x: 0, y: 0, mx: 0, my: 0 };
  let tezlik = 3.2;
  const kor = {
    /** v = { pos: [x,y,z], nishon: [x,y,z], z?: yaqinlashtirish, past?: manzarani ekran bo'yining shu qismicha pastga surish (manfiy — tepaga) } */
    qoy(v, darhol = false) {
      maqsad.pos.fromArray(v.pos);
      maqsad.nishon.fromArray(v.nishon);
      maqsad.z = v.z || 1;
      maqsad.past = v.past || 0;
      if (darhol || calm) {
        joriy.pos.copy(maqsad.pos);
        joriy.nishon.copy(maqsad.nishon);
        joriy.z = maqsad.z;
        joriy.past = maqsad.past;
      }
    },
    aralash: (a, b, t) => ({ pos: a.pos.map((x, i) => lerp(x, b.pos[i], t)), nishon: a.nishon.map((x, i) => lerp(x, b.nishon[i], t)), z: lerp(a.z || 1, b.z || 1, t), past: lerp(a.past || 0, b.past || 0, t) }),
    /** Nuqta v ko'rinishida ekranning qayerida turadi: 0 — tepa, 1 — past */
    balandlik(v, nuqta) {
      const c = new THREE.PerspectiveCamera(burchak(v.z || 1), camera.aspect);
      c.position.fromArray(v.pos);
      c.lookAt(...v.nishon);
      c.updateMatrixWorld();
      return (1 - new THREE.Vector3(...nuqta).project(c).y) / 2 + (v.past || 0);
    },
    tezlik(v) {
      tezlik = v;
    },
    get pos() {
      return joriy.pos;
    },
  };
  const paralaks = (x, y) => {
    siljish.mx = clamp(x, -1, 1);
    siljish.my = clamp(y, -1, 1);
  };
  const sichqon = (e) => e.pointerType === 'mouse' && paralaks((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  let betaBosh = null;
  const egish = (e) => {
    if (e.gamma == null || calm) return;
    betaBosh ??= e.beta;
    paralaks(e.gamma / 28, (e.beta - betaBosh) / 28);
  };
  window.addEventListener('pointermove', sichqon, { passive: true });
  window.addEventListener('deviceorientation', egish, { passive: true });

  let en = 1;
  let boy = 1;
  function olcham() {
    en = root.clientWidth || window.innerWidth;
    boy = root.clientHeight || window.innerHeight;
    renderer.setSize(en, boy, false);
    camera.aspect = en / boy;
  }
  const ro = new ResizeObserver(() => {
    olcham();
    chiz(); // o'lcham o'zgarsa tuval tozalanadi — bo'sh kadr ko'rinmasin
  });
  ro.observe(root);
  olcham();

  const o = new THREE.Vector3();
  const yuqori = new THREE.Vector3(0, 1, 0);
  // Tor ekranda ham sahna eniga sig'sin
  const burchak = (z) => {
    const v1 = 2 * Math.atan(Math.tan((enFov * Math.PI) / 360) / camera.aspect);
    return clamp(Math.max(fov, (v1 * 180) / Math.PI) / z, 10, 80);
  };
  function kamera(dt) {
    const k = 1 - Math.exp(-tezlik * dt);
    joriy.pos.lerp(maqsad.pos, k);
    joriy.nishon.lerp(maqsad.nishon, k);
    joriy.z = lerp(joriy.z, maqsad.z, k);
    joriy.past = lerp(joriy.past, maqsad.past, k);
    siljish.x = lerp(siljish.x, siljish.mx, 1 - Math.exp(-3 * dt));
    siljish.y = lerp(siljish.y, siljish.my, 1 - Math.exp(-3 * dt));
    camera.position.copy(joriy.pos);
    const d = joriy.pos.distanceTo(joriy.nishon);
    o.subVectors(joriy.nishon, joriy.pos).normalize().cross(yuqori).normalize();
    camera.position.addScaledVector(o, siljish.x * d * 0.055 + (calm ? 0 : Math.sin(vaqt * 0.32) * d * 0.008));
    camera.position.y += -siljish.y * d * 0.03 + (calm ? 0 : Math.sin(vaqt * 0.43) * d * 0.004);
    camera.lookAt(joriy.nishon);
    camera.fov = burchak(joriy.z);
    if (Math.abs(joriy.past) > 0.0005) camera.setViewOffset(en, boy, 0, -joriy.past * boy, en, boy);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function yur(dt) {
    vaqt += dt;
    for (const i of ishlar) {
      const t = clamp((vaqt - i.bosh) / i.dur);
      if (vaqt < i.bosh) continue;
      i.f(i.ease(t), t);
      if (t >= 1) {
        ishlar.delete(i);
        i.tamom();
      }
    }
    kamera(dt);
    harKadr.forEach((f) => f(vaqt, dt));
  }
  function chiz() {
    renderer.render(scene, camera);
    stats.frames++;
    stats.drawCalls = renderer.info.render.calls;
  }

  /* ---------- Kadrlar; sekin telefonda aniqlik bosqichma-bosqich pasayadi ---------- */
  let oxirgi = 0;
  let id = 0;
  let sanoq = 0;
  let jami = 0;
  let yozuv = null;
  if (DEBUG) {
    yozuv = Object.assign(document.createElement('div'), { className: 'ny3-debug' });
    document.body.append(yozuv);
  }
  function kadr(t) {
    id = requestAnimationFrame(kadr);
    const dt = Math.min(0.05, (t - oxirgi) / 1000 || 0.016);
    jami += t - oxirgi || 16;
    oxirgi = t;
    yur(dt);
    chiz();
    if (++sanoq < 50) return;
    const fps = 1000 / (jami / sanoq);
    stats.fps = Math.round(fps);
    if (yozuv) yozuv.textContent = `${stats.fps} fps · ${stats.drawCalls} draw · dpr ${dpr.toFixed(2)}`;
    if (fps < 34 && dpr > 1) {
      dpr = Math.max(1, dpr * 0.8);
      renderer.setPixelRatio(dpr);
      olcham();
      chiz();
    }
    sanoq = jami = 0;
  }
  const korinish = () => {
    cancelAnimationFrame(id);
    if (document.hidden || QADAM) return;
    oxirgi = performance.now();
    id = requestAnimationFrame(kadr);
  };
  document.addEventListener('visibilitychange', korinish);
  if (QADAM) {
    globalThis.__ny3d = {
      async qadam(s, fps = 20) {
        for (let i = 0; i < Math.round(s * fps); i++) {
          yur(1 / fps);
          if (i % 5 === 0) await null; // Promise zanjirlari yetib olsin
        }
        await new Promise((r) => setTimeout(r));
        chiz();
      },
    };
  }

  return {
    THREE, renderer, scene, camera, canvas, tween, kut, kor, harKadr, calm, kuchsiz,
    boshla: () => (korinish(), QADAM && (yur(0.016), chiz())),
    get vaqt() {
      return vaqt;
    },
    /** Ekrandagi nuqta ostidagi narsa */
    nur(x, y, narsalar) {
      const r = new THREE.Raycaster();
      const q = canvas.getBoundingClientRect();
      r.setFromCamera(new THREE.Vector2(((x - q.left) / q.width) * 2 - 1, -((y - q.top) / q.height) * 2 + 1), camera);
      return r.intersectObjects(narsalar, true)[0] || null;
    },
    /** Chizilgan yorug'lik xonasidan aks etish xaritasi (PMREM) */
    muhit(quruvchi, xira = 0.03) {
      const s = new THREE.Scene();
      quruvchi(s);
      const p = new THREE.PMREMGenerator(renderer);
      const t = p.fromScene(s, xira).texture;
      p.dispose();
      s.traverse((m) => (m.geometry?.dispose(), m.material?.dispose?.()));
      scene.environment = t;
      return t;
    },
  };
}
