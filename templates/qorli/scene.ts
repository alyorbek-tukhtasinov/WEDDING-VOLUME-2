// «Qorli kecha» sahnasi: tungi osmon, oy, qorli tepaliklar, archalar. Qor yog'adi (GPU, bitta draw call),
// katta archaning chiroqlari birin-ketin yonadi (bloom), ism qorga nur bo'lib yoziladi.
// Hamma harakat TSL'da (GPU) hisoblanadi; JS faqat bir nechta uniform'ni (GSAP orqali) o'zgartiradi.
import * as THREE from 'three/webgpu';
import {
  uniform,
  float,
  vec3,
  vec4,
  color,
  time,
  hash,
  instanceIndex,
  instancedBufferAttribute,
  uv,
  sin,
  fract,
  mix,
  smoothstep,
  step,
  screenUV,
  positionWorld,
  floor,
  pass,
  mx_noise_float,
  positionLocal,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tier } from '../_ny/core';

export interface QorliScene {
  render(): void;
  resize(w: number, h: number): void;
  setTier(t: Tier): void;
  /** Animatsiya uchun boshqariladigan qiymatlar */
  u: { lights: { value: number }; write: { value: number }; star: { value: number }; snowSpeed: { value: number } };
  camera: THREE.PerspectiveCamera;
  target: THREE.Vector3;
  drawCalls(): number;
  dispose(): void;
}

const SNOW: Record<Tier, number> = { high: 5000, mid: 2600, low: 900 };
const NAME_PTS: Record<Tier, number> = { high: 1400, mid: 900, low: 500 };
const LIGHTS = 90;

/** Yumshoq dumaloq nuqta (sprite) */
const softDot = (power: number) => smoothstep(1, 0, uv().sub(0.5).length().mul(2)).pow(power);

export function createQorli(renderer: THREE.WebGPURenderer, tier: Tier, namePts: { x: number; y: number; order: number }[]): QorliScene {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
  const target = new THREE.Vector3(0, 2, 0);

  const u = {
    lights: uniform(0), // nechta chiroq yongan (0..LIGHTS)
    write: uniform(0), // ism qanchasi yozilgan (0..1)
    star: uniform(0), // tepadagi yulduz (0..1)
    snowSpeed: uniform(1),
  };

  /* ---------- Osmon: gradient + yulduzlar ---------- */
  const skyTop = color('#050a1f');
  const skyHorizon = color('#1d2f63');
  scene.backgroundNode = mix(skyHorizon, skyTop, smoothstep(0.25, 1.0, screenUV.y.oneMinus()));

  const stars = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }));
  {
    const m = stars.material as THREE.SpriteNodeMaterial;
    const a = hash(instanceIndex).mul(Math.PI * 2);
    const b = hash(instanceIndex.add(101)).mul(0.9).add(0.08); // ufqdan yuqorida
    const r = 160;
    m.positionNode = vec3(a.cos().mul(b.cos()).mul(r), b.sin().mul(r).add(-10), a.sin().mul(b.cos()).mul(r).sub(40));
    const tw = sin(time.mul(hash(instanceIndex.add(7)).mul(3).add(1)).add(hash(instanceIndex.add(3)).mul(6.28))).mul(0.35).add(0.65);
    m.colorNode = vec4(vec3(0.85, 0.9, 1).mul(tw), softDot(2).mul(tw));
    m.scaleNode = hash(instanceIndex.add(11)).mul(0.9).add(0.35);
    stars.count = tier === 'low' ? 500 : 1100;
    stars.frustumCulled = false;
    scene.add(stars);
  }

  // Oy
  const moon = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }));
  {
    const m = moon.material as THREE.SpriteNodeMaterial;
    const d = uv().sub(0.5).length().mul(2);
    const disc = smoothstep(0.42, 0.38, d);
    const glow = smoothstep(1, 0.3, d).pow(2.2).mul(0.5);
    m.colorNode = vec4(vec3(1, 0.97, 0.88).mul(disc.mul(1.6).add(glow)), disc.add(glow));
    moon.position.set(-38, 46, -110);
    moon.scale.setScalar(34);
    scene.add(moon);
  }

  /* ---------- Yorug'lik ---------- */
  scene.add(new THREE.HemisphereLight('#7f97d0', '#0d1428', 0.75));
  const moonLight = new THREE.DirectionalLight('#c9dbff', 0.9);
  moonLight.position.set(-30, 40, -20);
  scene.add(moonLight);
  const warm = new THREE.PointLight('#ffb35c', 0, 30, 1.6); // archa chiroqlari yonganda qorni iliq yoritadi
  warm.position.set(0, 3, 1.5);
  scene.add(warm);

  /* ---------- Qorli yer ---------- */
  const groundGeo = new THREE.PlaneGeometry(160, 160, tier === 'low' ? 48 : 96, tier === 'low' ? 48 : 96);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  {
    // Tepaliklar: markaz tekis (ism yoziladigan joy), chetlari ko'tariladi
    const p = positionLocal;
    const dist = p.xz.length();
    const hills = mx_noise_float(p.xz.mul(0.045)).mul(3.2).add(mx_noise_float(p.xz.mul(0.18)).mul(0.35));
    const lift = smoothstep(9, 45, dist).mul(hills.add(dist.mul(0.06)));
    groundMat.positionNode = vec3(p.x, p.y.add(lift), p.z);
    groundMat.colorNode = mix(color('#8d9fc8'), color('#c2d0ee'), smoothstep(-0.2, 0.6, mx_noise_float(p.xz.mul(0.3))));
    // Qor uchqunlari: kamdan-kam piksellar miltillaydi
    const cell = floor(positionWorld.xz.mul(26));
    const g = hash(cell.x.add(cell.y.mul(913)));
    const flick = sin(time.mul(2.5).add(g.mul(60))).mul(0.5).add(0.5);
    groundMat.emissiveNode = vec3(0.9, 0.95, 1).mul(step(0.996, g).mul(flick).mul(1.4));
  }
  const ground = new THREE.Mesh(groundGeo, groundMat);
  scene.add(ground);

  /* ---------- Archalar (bitta instanced mesh) ---------- */
  const tiers = [0, 1, 2].map((i) => {
    const c = new THREE.ConeGeometry(1.25 - i * 0.3, 1.5, 12, 1, false);
    c.translate(0, 0.95 + i * 0.85, 0);
    return c;
  });
  const trunk = new THREE.CylinderGeometry(0.14, 0.18, 0.6, 6);
  trunk.translate(0, 0.3, 0);
  const treeGeo = mergeGeometries([trunk, ...tiers].map((g) => g.toNonIndexed()));
  treeGeo.computeVertexNormals();
  const treeMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, flatShading: true });
  {
    // Pastki qism — tana rangi, yuqori qismlar — yashil, uchlari qorli
    const y = positionLocal.y;
    const needles = mix(color('#0f3b2c'), color('#1d5a40'), hash(instanceIndex).mul(0.6));
    // Qor — shoxlarda tartibsiz dog'lar (shovqin), pastda kamroq
    const snowCap = smoothstep(0.15, 0.55, mx_noise_float(positionLocal.mul(vec3(3.2, 5, 3.2)).add(hash(instanceIndex).mul(9)))).mul(step(0.6, y)).mul(0.6);
    treeMat.colorNode = mix(mix(color('#4a2f1e'), needles, step(0.6, y)), color('#e8f0ff'), snowCap);
  }
  const TREES: [number, number, number][] = [
    [0, -1.5, 2.3], // markaziy katta archa
    [-7, -6, 1.5],
    [6.5, -7, 1.7],
    [-11, -14, 1.9],
    [12, -13, 1.6],
    [-4, -18, 1.4],
    [3.5, -22, 1.8],
    [-15, -5, 1.3],
    [16, -4, 1.2],
    [-20, -20, 2.0],
    [20, -19, 1.9],
    [9, -30, 2.2],
    [-10, -32, 2.1],
  ];
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, TREES.length);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    TREES.forEach(([x, z, s], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      trees.setMatrixAt(i, m);
    });
  }
  scene.add(trees);

  /* ---------- Archa chiroqlari (spiral bo'ylab, birin-ketin yonadi) ---------- */
  const lightPos = new Float32Array(LIGHTS * 3);
  const lightHue = new Float32Array(LIGHTS);
  const TS = TREES[0][2];
  // Archa sirtining radiusi (birlik o'lchamda): uch konusning eng kengi
  const treeR = (y: number): number =>
    Math.max(0, ...[0, 1, 2].map((i) => {
      const base = 0.2 + i * 0.85;
      const top = base + 1.5;
      return y < base || y > top ? 0 : (1.25 - i * 0.3) * ((top - y) / 1.5);
    }));
  for (let i = 0; i < LIGHTS; i++) {
    const t = i / (LIGHTS - 1);
    const y = 0.45 + t * 2.95; // archa balandligi bo'ylab (birlik o'lchamda)
    const r = treeR(y) * 0.92 + 0.04;
    const a = t * Math.PI * 2 * 5.5;
    lightPos.set([Math.cos(a) * r * TS + TREES[0][0], y * TS, Math.sin(a) * r * TS + TREES[0][1]], i * 3);
    lightHue[i] = i % 4;
  }
  const lights = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  {
    const m = lights.material as THREE.SpriteNodeMaterial;
    const pos = instancedBufferAttribute<'vec3'>(new THREE.InstancedBufferAttribute(lightPos, 3));
    const hue = instancedBufferAttribute<'float'>(new THREE.InstancedBufferAttribute(lightHue, 1));
    m.positionNode = pos;
    const idx = instanceIndex.toFloat();
    const on = smoothstep(idx, idx.add(1), u.lights);
    const tw = sin(time.mul(2.2).add(hash(instanceIndex).mul(30))).mul(0.25).add(0.85);
    const pal = mix(mix(color('#ffcf6b'), color('#ff5d5d'), step(0.5, hue)), mix(color('#7fd4ff'), color('#9dff9a'), step(2.5, hue)), step(1.5, hue));
    m.colorNode = vec4(pal.mul(on.mul(tw).mul(3.2)), softDot(1.6).mul(on));
    m.scaleNode = float(0.32).mul(on.mul(0.6).add(0.4));
    lights.count = LIGHTS;
    lights.frustumCulled = false;
    scene.add(lights);
  }
  // Tepadagi yulduz
  const star = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  {
    const m = star.material as THREE.SpriteNodeMaterial;
    const c = uv().sub(0.5);
    const rays = smoothstep(0.06, 0, c.x.abs().mul(c.y.abs()).mul(40)).mul(smoothstep(0.5, 0.05, c.length()));
    const core = smoothstep(0.25, 0, c.length());
    const pulse = sin(time.mul(3)).mul(0.1).add(1);
    m.colorNode = vec4(color('#ffe7a3').mul(rays.add(core).mul(u.star).mul(4).mul(pulse)), rays.add(core).mul(u.star));
    star.position.set(TREES[0][0], 3.55 * TS, TREES[0][1]);
    star.scale.setScalar(1.6);
    scene.add(star);
  }

  /* ---------- Ism — qorga nur bo'lib yoziladi ---------- */
  const NAME_W = 5.6; // dunyo birligida ism eni (tor telefon ekraniga ham sig'adi)
  const pts = namePts.slice(0, NAME_PTS[tier]);
  const namePos = new Float32Array(Math.max(1, pts.length) * 3);
  const nameOrd = new Float32Array(Math.max(1, pts.length));
  pts.forEach((p, i) => {
    // Yer ustida, archa oldida; matnning "yuqorisi" kameradan uzoqroqda
    namePos.set([p.x * NAME_W, 0.08, 3.4 - p.y * NAME_W * 1.3], i * 3);
    nameOrd[i] = p.order;
  });
  const nameSpr = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  {
    const m = nameSpr.material as THREE.SpriteNodeMaterial;
    const pos = instancedBufferAttribute<'vec3'>(new THREE.InstancedBufferAttribute(namePos, 3));
    const ord = instancedBufferAttribute<'float'>(new THREE.InstancedBufferAttribute(nameOrd, 1));
    const shown = step(ord, u.write);
    const fresh = smoothstep(0.06, 0, u.write.sub(ord)).mul(shown); // yangi yozilgan joy yorqinroq
    const jitter = vec3(hash(instanceIndex).sub(0.5), 0, hash(instanceIndex.add(5)).sub(0.5)).mul(0.05);
    m.positionNode = pos.add(jitter);
    const base = mix(color('#ffc35a'), color('#fff3d6'), fresh);
    m.colorNode = vec4(base.mul(shown.mul(1.6).add(fresh.mul(3.5))), softDot(1.3).mul(shown));
    m.scaleNode = float(0.2).add(fresh.mul(0.26)).mul(shown);
    nameSpr.count = Math.max(1, pts.length);
    nameSpr.frustumCulled = false;
    scene.add(nameSpr);
  }

  /* ---------- Qor (GPU'da yog'adi, bitta draw call) ---------- */
  const snow = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }));
  {
    const m = snow.material as THREE.SpriteNodeMaterial;
    const H = 26;
    const rx = hash(instanceIndex);
    const ry = hash(instanceIndex.add(17));
    const rz = hash(instanceIndex.add(31));
    const rs = hash(instanceIndex.add(47));
    const speed = rs.mul(0.55).add(0.35).mul(u.snowSpeed);
    const y = fract(ry.sub(time.mul(speed).div(H))).mul(H).sub(1);
    const sway = sin(time.mul(rs.add(0.4)).add(rx.mul(40))).mul(0.6);
    m.positionNode = vec3(rx.sub(0.5).mul(44).add(sway), y, rz.mul(-40).add(12));
    const near = smoothstep(-28, 10, rz.mul(-40).add(12));
    m.colorNode = vec4(vec3(0.95, 0.97, 1), softDot(1.3).mul(near.mul(0.6).add(0.35)));
    m.scaleNode = rs.mul(0.09).add(0.05);
    snow.count = SNOW[tier];
    snow.frustumCulled = false;
    scene.add(snow);
  }

  /* ---------- Post-processing: bloom (past darajada o'chiq) ---------- */
  let pipeline: THREE.RenderPipeline | null = null;
  const makePipeline = (t: Tier): void => {
    pipeline?.dispose();
    pipeline = null;
    if (t === 'low') return;
    pipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const out = scenePass.getTextureNode('output');
    const glow = bloom(out, t === 'high' ? 1.05 : 0.85, 0.55, 0.62);
    pipeline.outputNode = out.add(glow);
  };
  makePipeline(tier);

  // Chiroqlar yonganda iliq nur
  const updateWarm = (): void => {
    warm.intensity = (u.lights.value / LIGHTS) * 26;
  };

  return {
    u,
    camera,
    target,
    render() {
      updateWarm();
      camera.lookAt(target);
      if (pipeline) pipeline.render();
      else renderer.render(scene, camera);
    },
    resize(w, h) {
      camera.aspect = w / h;
      // Tor ekranda (telefon) ko'proq ko'rinsin
      camera.fov = w / h < 0.7 ? 62 : 50;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
    setTier(t) {
      snow.count = SNOW[t];
      stars.count = t === 'low' ? 500 : 1100;
      makePipeline(t);
    },
    drawCalls: () => renderer.info.render.drawCalls,
    dispose() {
      pipeline?.dispose();
      renderer.dispose();
    },
  };
}
