// «Sovg'a qutisi» sahnasi: yorug' studiyada katta lak quti. Lentasi yechiladi, qopqog'i otiladi, folga sharlardan ism ko'tariladi.
// Yon tomonda — tilakli kichik qutilar va «2027» sharlari. Ranglar «Kimga?» tanloviga qarab almashadi.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSahna, clamp, lerp, silliq, EASE, tasodif } from '../_ny3d/sahna.js';
import { rasm, nur, tagSoya, hajmliIsm, yig, mesh, tozalash, toCreasedNormals } from '../_ny3d/buyum.js';
import SHRIFT from './fonts/ism.json';

/** fon — studiya, quti, lenta, shar — folga harflar, siyoh — matn, urgu — sarlavha va tugma */
export const RANG = {
  sevgilim: { fon: '#f4c4c0', quti: '#c00f2c', lenta: '#fff0e2', shar: '#e0203f', siyoh: '#4a0c1a', urgu: '#b00d2a' },
  jufti: { fon: '#ecd3bf', quti: '#7a0f2b', lenta: '#f2c777', shar: '#e2a23f', siyoh: '#441020', urgu: '#7a0f2b' },
  onam: { fon: '#f8d9c4', quti: '#e2503f', lenta: '#fff4e6', shar: '#ee5f6e', siyoh: '#56190f', urgu: '#bd3322' },
  otam: { fon: '#c5d6de', quti: '#143456', lenta: '#eebc62', shar: '#e8ad48', siyoh: '#0e2740', urgu: '#143456' },
  otaona: { fon: '#d3dfc6', quti: '#12523a', lenta: '#f3cb78', shar: '#e9b24c', siyoh: '#0c3826', urgu: '#12523a' },
  buvibobo: { fon: '#f0dcb4', quti: '#a03a1c', lenta: '#fff2d8', shar: '#d9782c', siyoh: '#4c1c0c', urgu: '#983416' },
  akauka: { fon: '#b4dde2', quti: '#0a637c', lenta: '#ff9a3d', shar: '#ff8126', siyoh: '#073b4a', urgu: '#0a5d75' },
  opasingil: { fon: '#e3cdef', quti: '#7c2fa4', lenta: '#ffc3dc', shar: '#f0519b', siyoh: '#3a1250', urgu: '#7c2fa4' },
  qarindosh: { fon: '#f5d8b6', quti: '#b0211b', lenta: '#f5c767', shar: '#e8a93c', siyoh: '#4e140e', urgu: '#a81e18' },
  dost: { fon: '#ffd37a', quti: '#1746c4', lenta: '#ff5535', shar: '#ff4a2e', siyoh: '#10255e', urgu: '#1746c4' },
  hamkasb: { fon: '#d3dae4', quti: '#1c2f4b', lenta: '#dfe5ee', shar: '#9fb2cc', siyoh: '#14233a', urgu: '#1c2f4b' },
};
const TILAK_X = 9;
const YIL_X = -9;

/* ---------- Sovg'a buyumlari: yassi shakldan bo'rttirilgan ---------- */
const doira = (x, y, r, ichi = false) => {
  const s = ichi ? new THREE.Path() : new THREE.Shape();
  s.absarc(x, y, r, 0, Math.PI * 2, ichi);
  return s;
};
const kop = (...p) => new THREE.Shape(p.map((q) => new THREE.Vector2(...q)));
const SHAKL = {
  yurak() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.78, 0.02, -0.52, 0.6, 0, 0.25);
    s.bezierCurveTo(0.52, 0.6, 0.78, 0.02, 0, -0.5);
    return [s];
  },
  yulduz: () => [kop(...Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 ? 0.24 : 0.54;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }))],
  uy() {
    const s = kop([-0.36, -0.44], [0.36, -0.44], [0.36, 0.04], [0.52, 0.04], [0, 0.52], [-0.52, 0.04], [-0.36, 0.04]);
    s.holes.push(new THREE.Path([[-0.1, -0.44 + 0.02], [-0.1, -0.12], [0.1, -0.12], [0.1, -0.42]].map((p) => new THREE.Vector2(...p))));
    return [s];
  },
  quyosh: () => [doira(0, 0, 0.27), ...Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    const q = (r, w) => [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w];
    return kop(q(0.36, -0.055), q(0.54, 0), q(0.36, 0.055));
  })],
  kalit() {
    const s = new THREE.Shape();
    s.absarc(0, 0.28, 0.25, -Math.PI / 2 + 0.28, Math.PI * 1.5 - 0.28);
    s.lineTo(-0.07, -0.52);
    s.lineTo(0.24, -0.52);
    s.lineTo(0.24, -0.4);
    s.lineTo(0.15, -0.4);
    s.lineTo(0.15, -0.32);
    s.lineTo(0.24, -0.32);
    s.lineTo(0.24, -0.2);
    s.lineTo(0.07, -0.2);
    s.holes.push(doira(0, 0.3, 0.11, true));
    return [s];
  },
  oy() {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.5, 0.9, Math.PI * 2 - 0.9);
    s.quadraticCurveTo(-0.2, 0, 0.5 * Math.cos(0.9), 0.5 * Math.sin(0.9));
    return [s];
  },
  samolyot: () => [kop([-0.55, 0.06], [0.55, 0.46], [0.16, -0.48], [-0.02, -0.12], [0.3, 0.2], [-0.16, -0.06])],
  barg() {
    const b = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const q = (r, w) => [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w];
      const s = new THREE.Shape();
      s.moveTo(...q(0.03, 0));
      s.bezierCurveTo(...q(0.2, 0.36), ...q(0.62, 0.34), ...q(0.44, 0));
      s.bezierCurveTo(...q(0.62, -0.34), ...q(0.2, -0.36), ...q(0.03, 0));
      b.push(s);
    }
    return b;
  },
  toj: () => [kop([-0.46, -0.36], [0.46, -0.36], [0.54, 0.3], [0.25, 0.02], [0, 0.44], [-0.25, 0.02], [-0.54, 0.3])],
  soat() {
    const s = doira(0, 0, 0.5);
    s.holes.push(doira(0, 0, 0.38, true));
    return [s, kop([-0.04, -0.04], [0.04, -0.04], [0.04, 0.3], [-0.04, 0.3]), kop([0.02, -0.04], [0.24, -0.04], [0.24, 0.04], [0.02, 0.04])];
  },
  nota: () => [doira(-0.26, -0.34, 0.16), doira(0.28, -0.24, 0.16), kop([-0.17, -0.34], [-0.1, -0.34], [-0.1, 0.24], [0.37, 0.34], [0.37, -0.24], [0.44, -0.24], [0.44, 0.52], [-0.17, 0.4])],
  gul: () => [...Array.from({ length: 6 }, (_, i) => doira(Math.cos((i * Math.PI) / 3) * 0.32, Math.sin((i * Math.PI) / 3) * 0.32, 0.19)), doira(0, 0, 0.16)],
};
const buyumGeo = {};
function buyum(nom) {
  return (buyumGeo[nom] ||= toCreasedNormals(new THREE.ExtrudeGeometry(SHAKL[nom](), { depth: 0.1, bevelSize: 0.035, bevelThickness: 0.06, bevelOffset: -0.02, bevelSegments: 5, curveSegments: 20 }).translate(0, 0, -0.05), 0.9));
}

/** Fazodagi chiziq bo'ylab lenta: p(t) — markaz, w(t) — [yo'nalish, eni] */
function lentaGeo(p, w, n = 40, k = 6) {
  const pos = [];
  const uv = [];
  const id = [];
  const a = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    a.fromArray(p(t));
    const [d, en] = w(t);
    for (let j = 0; j <= k; j++) {
      const s = j / k - 0.5;
      const buk = (0.25 - s * s) * en * 0.5; // eniga biroz bukilgan
      pos.push(a.x + d[0] * s * en, a.y + d[1] * s * en + buk, a.z + d[2] * s * en);
      uv.push(j / k, t * 3);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const q = i * (k + 1) + j;
    id.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(id);
  g.computeVertexNormals();
  return g;
}
const halqaGeo = (L, H, W) =>
  lentaGeo(
    (t) => [L * Math.sin(Math.PI * t) ** 0.8, H * (0.62 * Math.sin(2 * Math.PI * t) + 0.55 * Math.sin(Math.PI * t)), 0],
    (t) => [[0, 0, 1], W * (0.28 + 0.72 * Math.sin(Math.PI * t) ** 0.7)],
  );

export function createSovga({ root, calm }) {
  const s = createSahna({ root, calm, fon: 0xf4c4c0, yorqinlik: 1.06, tone: THREE.NeutralToneMapping, fov: 34, enFov: 21 });
  const { scene, harKadr, tween } = s;
  const r = tasodif(12);

  s.muhit((e) => {
    e.background = new THREE.Color(0.2, 0.19, 0.21);
    const p = (k, o, w, h) => {
      const c = Array.isArray(k) ? new THREE.Color(...k) : new THREE.Color(k, k, k);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      m.position.set(...o);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
    p(9, [-1, 8, 2], 6, 4);
    p([9, 8.4, 7.8], [-6, 2.6, 5], 1.8, 5.5);
    p([5, 5, 5.4], [3.4, 3.4, 7.5], 1.3, 4.4);
    p([3.6, 3.8, 4.4], [7, 2, 2], 1.6, 6);
    p(0.85, [0, 0.5, 9.5], 16, 9);
    p(2.6, [2, 5, 8], 5, 1.4);
    p(0.06, [4.6, 0.5, 7], 1.6, 6);
    p(0.05, [-1.6, -2.2, 8], 6, 1.4);
    p(0.08, [0, 1, -8], 14, 3);
    p([1, 0.86, 0.8], [0, -6, 0], 16, 16);
  }, 0.015);

  const quyosh = new THREE.DirectionalLight(0xfff2e2, 2.5);
  quyosh.castShadow = true;
  quyosh.shadow.mapSize.set(2048, 2048);
  Object.assign(quyosh.shadow.camera, { left: -4, right: 4, top: 6, bottom: -3, near: 1, far: 22 });
  quyosh.shadow.radius = 7;
  quyosh.shadow.bias = -0.0005;
  quyosh.shadow.normalBias = 0.03;
  scene.add(quyosh, quyosh.target, new THREE.HemisphereLight(0xffffff, 0xffd8c8, 0.32));
  const nurJoyi = (x) => {
    quyosh.position.set(x - 4.5, 8.5, 5.5);
    quyosh.target.position.set(x, 0.8, 0);
  };
  nurJoyi(0);

  const yerSoya = new THREE.ShadowMaterial({ opacity: 0.24 });
  const pol = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), yerSoya);
  pol.rotation.x = -Math.PI / 2;
  pol.receiveShadow = true;
  scene.add(pol);

  /* ---------- Materiallar (rangi qoy() da) ---------- */
  const ato = rasm(256, 256, (x) => {
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
      x.fillStyle = `rgba(255,255,255,${0.14 + 0.1 * Math.sin(i * 1.7)})`;
      x.fillRect(0, i, 256, 1);
    }
    x.fillStyle = '#d8d8d8';
    x.fillRect(0, 0, 9, 256);
    x.fillRect(247, 0, 9, 256);
  }, { rang: false, takror: [1, 6] });
  const qutiM = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const ichiM = new THREE.MeshStandardMaterial({ roughness: 0.8, color: 0xfff0dc });
  const lentaM = new THREE.MeshPhysicalMaterial({ roughness: 0.36, metalness: 0.12, sheen: 1, sheenRoughness: 0.35, bumpMap: ato, bumpScale: 0.7, side: THREE.DoubleSide });
  const sharM = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.17, clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 1.25 });
  const latexM = new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 });
  const oltinM = new THREE.MeshPhysicalMaterial({ color: 0xffbe4d, metalness: 1, roughness: 0.18, clearcoat: 0.6, envMapIntensity: 1.25 });

  /** Quti qog'ozidagi oltin yulduzlar: rang va metallik xaritasi */
  function qogoz(rang) {
    const chiz = (fon, bez) => (x, w, h) => {
      const q = tasodif(6);
      x.fillStyle = fon;
      x.fillRect(0, 0, w, h);
      x.fillStyle = bez;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        const cx = (i + (j % 2) * 0.5 + 0.25) * (w / 6);
        const cy = (j + 0.5) * (h / 6);
        const R = (i + j) % 3 ? 7 + q() * 3 : 19;
        x.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const rr = k % 2 ? R * 0.3 : R;
          x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        x.fill();
      }
      const g = x.createLinearGradient(0, 0, 0, h); // pastga qarab to'qroq
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${bez === '#fff' ? 0 : 0.34})`);
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    };
    return [rasm(512, 512, chiz(rang, '#ffcf73')), rasm(512, 512, chiz('#000', '#fff'), { rang: false })];
  }

  /* ---------- Katta quti ---------- */
  const E = 2;
  const B = 1.45;
  const quti = new THREE.Group();
  quti.rotation.y = 0.52;
  scene.add(quti);
  const dev = new RoundedBoxGeometry(E, B, 0.07, 3, 0.025);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    quti.add(mesh(dev, qutiM, { p: [Math.sin(a) * (E / 2 - 0.035), B / 2, Math.cos(a) * (E / 2 - 0.035)], r: [0, a, 0] }));
    quti.add(mesh(new THREE.PlaneGeometry(E - 0.1, B - 0.05), ichiM, { p: [Math.sin(a) * (E / 2 - 0.075), B / 2, Math.cos(a) * (E / 2 - 0.075)], r: [0, a + Math.PI, 0], soya: false }));
  }
  const ao = tagSoya(3.7, 3.7, 0.5, '70,20,20');
  ao.position.y = 0.004;
  quti.add(ao);
  // Ichidagi yumshoq qog'oz
  const salfetka = new THREE.IcosahedronGeometry(0.9, 5);
  const sp = salfetka.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const k = 1 + 0.16 * Math.sin(x * 9 + z * 5) * Math.cos(z * 8 - y * 6) + 0.07 * Math.sin(x * 21 + y * 17 + z * 13);
    sp.setXYZ(i, clamp(x * k * 1.15, -0.9, 0.9), y * k * 0.42, clamp(z * k * 1.15, -0.9, 0.9));
  }
  salfetka.computeVertexNormals();
  const salfetkaM = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
  quti.add(mesh(salfetka, salfetkaM, { p: [0, 0.95, 0] }));
  const ichNur = new THREE.PointLight(0xffc873, 0, 5, 1.4);
  ichNur.position.set(0, 1.6, 0);
  const portlash = nur(0xffe2a0, 0.1, 0);
  portlash.position.set(0, 1.7, 0);
  quti.add(ichNur, portlash);
  // Lenta: yon tomonlari
  const LE = 0.36;
  const yonlar = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const g = new THREE.PlaneGeometry(LE, B, 1, 1);
    g.translate(0, B / 2, 0);
    const m = mesh(g, lentaM, { p: [Math.sin(a) * (E / 2 + 0.008), 0, Math.cos(a) * (E / 2 + 0.008)], r: [0, a, 0] });
    yonlar.push(m);
    quti.add(m);
  }

  // Qopqoq
  const qopqoq = new THREE.Group();
  const QB = 0.4;
  const QE = E + 0.13;
  qopqoq.position.y = B - 0.14;
  quti.add(qopqoq);
  const qg = new RoundedBoxGeometry(QE, QB, QE, 4, 0.05);
  for (let i = 0; i < qg.attributes.uv.count; i++) if (Math.abs(qg.attributes.normal.getY(i)) < 0.6) qg.attributes.uv.setY(i, 0.76 + qg.attributes.uv.getY(i) * 0.24);
  qopqoq.add(mesh(qg, qutiM, { p: [0, QB / 2, 0] }));
  const qLenta = new THREE.Group();
  qopqoq.add(qLenta);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    qLenta.add(mesh(new THREE.PlaneGeometry(LE, QB), lentaM, { p: [Math.sin(a) * (QE / 2 + 0.006), QB / 2, Math.cos(a) * (QE / 2 + 0.006)], r: [0, a, 0] }));
  }
  qLenta.add(mesh(new THREE.PlaneGeometry(LE, QE), lentaM, { p: [0, QB + 0.006, 0], r: [-Math.PI / 2, 0, 0] }), mesh(new THREE.PlaneGeometry(LE, QE), lentaM, { p: [0, QB + 0.009, 0], r: [-Math.PI / 2, 0, Math.PI / 2] }));

  // Bant: pastki 4, ustki 4 halqa, tugun va ikki dum
  const bant = new THREE.Group();
  bant.position.y = QB + 0.05;
  bant.rotation.y = -0.3;
  qopqoq.add(bant);
  const halqalar = [];
  const hal = (g, a, q, y) => {
    const o = new THREE.Group();
    o.rotation.y = a;
    const m = mesh(g, lentaM, { r: [0, 0, q], p: [0, y, 0] });
    o.add(m);
    bant.add(o);
    halqalar.push(o);
  };
  const katta = halqaGeo(0.98, 0.42, 0.46);
  const kichik = halqaGeo(0.7, 0.4, 0.42);
  for (let i = 0; i < 4; i++) hal(katta, (i * Math.PI) / 2 + 0.4, 0.02, 0);
  for (let i = 0; i < 4; i++) hal(kichik, (i * Math.PI) / 2 + 1.18, 0.62, 0.06);
  bant.add(mesh(new THREE.SphereGeometry(0.17, 24, 16), lentaM, { p: [0, 0.14, 0], s: [1, 0.85, 1] }));
  const dumlar = [-0.35, 0.42].map((a, i) => {
    const uz = 1.55 + i * 0.25;
    const g = lentaGeo(
      (t) => {
        const q = t * uz;
        const tush = Math.max(0, q - 0.98);
        return [Math.sin(q * 5 + i) * 0.05 * t, 0.05 + 0.1 * Math.sin(Math.min(1, q) * Math.PI) - tush * 0.95 + Math.sin(q * 7) * 0.02, Math.min(q, 0.98 + tush * 0.22) + 0.02];
      },
      (t) => [[1, 0, 0], 0.16 + 0.18 * silliq(clamp(t * 4))],
      44,
    );
    const o = new THREE.Group();
    o.rotation.y = a + 0.3;
    o.add(mesh(g, lentaM));
    bant.add(o);
    return o;
  });

  /* ---------- Konfetti ---------- */
  const KN = 460;
  const konf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.11), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 0.55, roughness: 0.32 }), KN);
  konf.frustumCulled = false;
  konf.castShadow = true;
  scene.add(konf);
  const kp = Array.from({ length: KN }, () => ({ p: new THREE.Vector3(0, -5, 0), v: new THREE.Vector3(), a: new THREE.Vector3(), w: new THREE.Vector3(), h: 0 }));
  const d = new THREE.Object3D();
  function sochil(x = 0, y = 1.6, kuch = 1, dan = 0, soni = KN) {
    for (let i = dan; i < Math.min(KN, dan + soni); i++) {
      const k = kp[i];
      const a = r() * Math.PI * 2;
      const q = r() ** 0.6;
      k.p.set(x + Math.cos(a) * 0.35, y, Math.sin(a) * 0.35);
      k.v.set(Math.cos(a) * q * 3.1 * kuch, (5.2 + r() * 5.2) * kuch, Math.sin(a) * q * 2.8 * kuch + 0.4);
      k.a.set(r() * 6, r() * 6, r() * 6);
      k.w.set((r() - 0.5) * 14, (r() - 0.5) * 14, (r() - 0.5) * 14);
      k.h = 1;
    }
  }
  function konfYur(t, dt) {
    let bor = false;
    for (let i = 0; i < KN; i++) {
      const k = kp[i];
      if (!k.h) continue;
      bor = true;
      const q = Math.exp(-dt * 1.9);
      k.v.x = k.v.x * q + Math.sin(t * 3 + i) * dt * 0.8;
      k.v.z = k.v.z * q + Math.cos(t * 2.6 + i * 1.3) * dt * 0.6;
      k.v.y = Math.max(-1.15 - (i % 5) * 0.12, k.v.y * q - 5.2 * dt);
      k.p.addScaledVector(k.v, dt);
      k.a.addScaledVector(k.w, dt * (k.v.y < 0 ? 0.45 : 1));
      if (k.p.y < 0.012) {
        k.p.y = 0.008 + (i % 9) * 0.0012;
        k.a.set(-Math.PI / 2 + (r() - 0.5) * 0.2, 0, k.a.z);
        k.h = 0;
      }
      d.position.copy(k.p);
      d.rotation.set(k.a.x, k.a.y, k.a.z);
      d.scale.setScalar(1);
      d.updateMatrix();
      konf.setMatrixAt(i, d.matrix);
    }
    if (bor) konf.instanceMatrix.needsUpdate = true;
  }
  function konfTozala() {
    d.position.set(0, -9, 0);
    d.updateMatrix();
    kp.forEach((k, i) => {
      k.h = 0;
      konf.setMatrixAt(i, d.matrix);
    });
    konf.instanceMatrix.needsUpdate = true;
  }
  konfTozala();

  /* ---------- Ism: folga sharlar va iplari ---------- */
  const ismG = new THREE.Group();
  scene.add(ismG);
  let sharlar = [];
  let ipG = null;
  const IPN = 10;
  const ipM = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75 });
  let ismTepa = 0;
  function ismQoy(matn) {
    ismTepa = 0;
    tozalash(ismG);
    sharlar = [];
    ipG = null;
    const x = hajmliIsm(SHRIFT, matn, sharM, { puf: {}, sig: 3.05, boy: 1.05, orasi: 0.035, maxQator: 11, qator: 0.98 });
    const y0 = 3.05 - x.boy * 0.25 - Math.max(0, x.boy - x.k) * 0.9;
    x.harflar.forEach((h, i) => {
      const u = h.userData;
      const nx = u.x * x.k;
      const ny = y0 + u.y * x.k - 0.1 * (nx * nx);
      const o = new THREE.Group();
      h.position.set(0, -0.36, 0);
      o.scale.setScalar(x.k);
      o.add(h);
      o.userData = { m: new THREE.Vector3(nx, ny + 0.36 * x.k, 0.25 + 0.1 * Math.cos(nx)), f: i * 1.9, q: 0, k: x.k };
      o.visible = false;
      ismG.add(o);
      sharlar.push(o);
      h.geometry.computeBoundingBox();
      ismTepa = Math.max(ismTepa, o.userData.m.y + (h.geometry.boundingBox.max.y - 0.36) * x.k);
    });
    // Yumaloq sharlar ism ostida to'da bo'lib turadi
    [[-1.3, 2.28, -0.2, 0.3, 1], [1.28, 2.2, -0.1, 0.28, 0], [-0.62, 1.98, -0.45, 0.25, 0], [0.55, 2.4, -0.5, 0.31, 2], [0.02, 2.12, -0.7, 0.24, 1]].forEach(([x1, y1, z1, k, m], i) => {
      const o = new THREE.Group();
      const g = new THREE.SphereGeometry(1, 40, 28);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) p.setXYZ(j, p.getX(j) * (1 + p.getY(j) * 0.12), p.getY(j) * 1.16, p.getZ(j) * (1 + p.getY(j) * 0.12));
      g.computeVertexNormals();
      o.add(mesh(g, [sharM, oltinM, latexM][m], { qabul: false }), mesh(new THREE.ConeGeometry(0.1, 0.13, 14), [sharM, oltinM, latexM][m], { p: [0, -1.18, 0] }));
      o.userData = { m: new THREE.Vector3(x1, y1 - (x.harflar.length ? 0 : 0.3), z1), f: 20 + i * 2.3, q: 0, k, ip: 1.2 };
      o.visible = false;
      ismG.add(o);
      sharlar.push(o);
    });
    ipG = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(sharlar.length * IPN * 6), 3)), ipM);
    ipG.frustumCulled = false;
    ismG.add(ipG);
  }
  const og = new THREE.Vector3(0, 1.15, 0);
  function sharYur(t) {
    if (!ipG) return;
    const a = ipG.geometry.attributes.position.array;
    let n = 0;
    sharlar.forEach((o) => {
      const { m, f, q, k, ip = 0.36 } = o.userData;
      const teb = q * (calm ? 0 : 1);
      o.position.set(lerp(m.x * 0.2, m.x, silliq(clamp(q * 1.2))) + Math.sin(t * 0.7 + f) * 0.022 * teb, lerp(1.0, m.y, q) + Math.sin(t * 1.1 + f) * 0.035 * teb, lerp(0, m.z, q));
      o.rotation.set(Math.sin(t * 0.8 + f) * 0.05, Math.sin(t * 0.6 + f * 1.4) * 0.16 * teb, Math.sin(t * 0.9 + f) * 0.045 - m.x * 0.05 * q);
      const b = { x: o.position.x, y: o.position.y - ip * k, z: o.position.z };
      for (let i = 0; i < IPN; i++) for (const e of [i, i + 1]) {
        const s1 = e / IPN;
        const egil = Math.sin(s1 * Math.PI) * 0.09 * Math.sin(t * 0.9 + f + s1 * 3);
        a[n++] = lerp(og.x, b.x, s1 ** 1.5) + egil;
        a[n++] = lerp(og.y, b.y, s1);
        a[n++] = lerp(og.z, b.z, s1);
      }
      if (!o.visible) a.fill(0, n - IPN * 6, n);
    });
    ipG.geometry.attributes.position.needsUpdate = true;
  }

  /* ---------- Tilakli qutilar ---------- */
  const tilakG = new THREE.Group();
  tilakG.position.x = TILAK_X;
  scene.add(tilakG);
  const supaM = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const JOY = [[-0.86, 0, 0.5], [0, 0, 0.72], [0.86, 0, 0.5], [-0.86, 0.95, -0.55], [0, 1.15, -0.55], [0.86, 0.95, -0.55]];
  for (const [x, y, z] of JOY.slice(3)) tilakG.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, y, 56), supaM, { p: [x, y / 2, z] }));
  for (const [x, y, z] of JOY) {
    const w = tagSoya(y ? 1.4 : 0.95, y ? 1.4 : 0.95, 0.4, '70,20,20');
    w.position.set(x, 0.005, z);
    tilakG.add(w);
  }
  const kichikM = [qutiM, sharM, lentaM].map((m) => m.clone());
  kichikM[2].side = THREE.FrontSide;
  const kichikL = [lentaM.clone(), oltinM, qutiM.clone()];
  const kutilar = JOY.map(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = [0.35, -0.2, -0.45, 0.25, 0.5, -0.3][i];
    const k = 0.5 + (i % 3 === 1 ? 0.06 : 0);
    const h = [0.42, 0.5, 0.38, 0.46, 0.4, 0.48][i];
    const mt = kichikM[(i * 2 + (i > 2 ? 1 : 0)) % 3];
    const lt = kichikL[(i * 2 + (i > 2 ? 1 : 0)) % 3];
    g.add(mesh(new RoundedBoxGeometry(k, h, k, 3, 0.025), mt, { p: [0, h / 2, 0] }));
    g.add(mesh(yig([new THREE.BoxGeometry(k + 0.012, h - 0.02, k * 0.2), [0, h / 2, 0]], [new THREE.BoxGeometry(k * 0.2, h - 0.02, k + 0.012), [0, h / 2, 0]]), lt));
    const q = new THREE.Group();
    q.position.y = h;
    q.add(mesh(new RoundedBoxGeometry(k + 0.05, 0.11, k + 0.05, 3, 0.025), mt, { p: [0, 0.03, 0] }));
    q.add(mesh(yig([new THREE.BoxGeometry(k + 0.064, 0.118, k * 0.2), [0, 0.032, 0]], [new THREE.BoxGeometry(k * 0.2, 0.118, k + 0.064), [0, 0.032, 0]]), lt));
    const bh = halqaGeo(k * 0.42, k * 0.3, k * 0.26);
    for (let j = 0; j < 4; j++) q.add(mesh(bh, lt, { p: [0, 0.09, 0], r: [0, (j * Math.PI) / 2 + 0.7, 0] }));
    q.add(mesh(new THREE.SphereGeometry(k * 0.1, 16, 12), lt, { p: [0, 0.13, 0] }));
    g.add(q);
    tilakG.add(g);
    g.userData = { i, q, h, ochiq: false };
    return g;
  });
  const chiqgan = kutilar.map((g, i) => {
    const o = new THREE.Group();
    o.position.copy(g.position);
    o.visible = false;
    o.add(nur(0xffe0a0, 1.2, 0.28));
    o.userData = { f: i, q: 0, m: null };
    tilakG.add(o);
    return o;
  });

  /* ---------- «2027» ---------- */
  const yilG = new THREE.Group();
  yilG.position.set(YIL_X, 0, 0);
  scene.add(yilG);
  function yilQoy(yil) {
    tozalash(yilG);
    const x = hajmliIsm(SHRIFT, yil, oltinM, { puf: { h: 0.011 }, sig: 9, boy: 1.5, orasi: 0.02 });
    x.harflar.forEach((h, i) => {
      const o = new THREE.Group();
      h.position.set(0, 0.03, 0);
      o.add(h);
      o.scale.setScalar(1.62);
      const ust = i < 2;
      o.position.set((i % 2 ? 0.5 : -0.5) * (ust ? 1.02 : 1.06), ust ? 1.24 : 0, ust ? -0.05 : 0.1);
      o.rotation.set(0, [0.14, -0.12, 0.1, -0.16][i], [0.05, -0.04, -0.03, 0.05][i]);
      o.userData.y = o.position.y;
      yilG.add(o);
    });
    const w = tagSoya(3.2, 1.6, 0.45, '70,20,20');
    w.position.set(0, 0.004, 0.1);
    yilG.add(w);
    const q = tasodif(5);
    for (let i = 0; i < 9; i++) {
      const k = 0.09 + q() * 0.13;
      yilG.add(mesh(new THREE.SphereGeometry(k, 32, 24), [qutiM, oltinM, sharM, lentaM][i % 4], { p: [(q() - 0.5) * 2.5, k, 0.55 + q() * 0.75] }));
    }
  }

  /* ---------- Holat ---------- */
  /** Otilgan qopqoqning joyi: qutining o'ng yoniga suyangan */
  const YOTGAN = { p: [1.62, 0.98, -0.75], r: [0.06, 0.12, -1.94] };
  let ochilgan = false;
  function yop() {
    ochilgan = false;
    qopqoq.position.set(0, B - 0.14, 0);
    qopqoq.rotation.set(0, 0, 0);
    qopqoq.visible = bant.visible = qLenta.visible = true;
    bant.position.set(0, QB + 0.05, 0);
    halqalar.forEach((h) => h.scale.setScalar(1));
    dumlar.forEach((o) => (o.position.set(0, 0, 0), o.scale.setScalar(1), (o.visible = true)));
    yonlar.forEach((m) => ((m.visible = true), m.scale.setScalar(1)));
    ichNur.intensity = 0;
    portlash.material.opacity = 0;
    kutilar.forEach((g) => {
      const u = g.userData;
      u.ochiq = false;
      u.q.position.set(0, u.h, 0);
      u.q.rotation.set(0, 0, 0);
    });
    chiqgan.forEach((o) => ((o.visible = false), (o.userData.q = 0)));
    konfTozala();
  }
  const ochiqHolat = () => {
    ochilgan = true;
    bant.visible = qLenta.visible = false;
    yonlar.forEach((m) => (m.visible = false));
    qopqoq.position.set(...YOTGAN.p);
    qopqoq.rotation.set(...YOTGAN.r);
    ichNur.intensity = 9;
  };

  harKadr.add((t, dt) => {
    konfYur(t, dt);
    sharYur(t);
    if (!ochilgan) bant.rotation.z = Math.sin(t * 1.4) * 0.012;
    kutilar.forEach((g, i) => {
      if (!g.userData.ochiq) g.userData.q.rotation.z = Math.max(0, Math.sin(t * 1.3 - i * 0.9) - 0.93) * Math.sin(t * 40) * 0.9;
    });
    chiqgan.forEach((o) => {
      const { q, f } = o.userData;
      if (!o.visible) return;
      const g = kutilar[f];
      o.position.y = g.position.y + g.userData.h + lerp(-0.1, 0.42, q) + Math.sin(t * 1.5 + f) * 0.025;
      if (o.userData.m) o.userData.m.rotation.y = Math.sin(t * 0.9 + f) * 0.6 + (1 - q) * 6;
    });
    yilG.children.forEach((o, i) => {
      if (o.userData.y == null) return;
      o.position.y = o.userData.y + (calm ? 0 : Math.sin(t * 0.9 + i * 1.5) * 0.02 + 0.02);
    });
  });

  let faol = 0;
  return {
    s,
    qoy({ ism, kim, yil }) {
      const R = RANG[kim] || RANG.qarindosh;
      const st = document.documentElement.style;
      for (const k of ['fon', 'siyoh', 'urgu']) st.setProperty(`--${k}`, R[k]);
      const oq = new THREE.Color(R.fon);
      scene.background = rasm(64, 512, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h);
        const c = (k) => `#${oq.clone().lerp(new THREE.Color(0xffffff), k).getHexString()}`;
        g.addColorStop(0, R.fon);
        g.addColorStop(0.45, c(0.42));
        g.addColorStop(0.66, c(0.3));
        g.addColorStop(1, c(0.02));
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      });
      yerSoya.color.set(R.siyoh);
      const [m, mt] = qogoz(R.quti);
      qutiM.map?.dispose();
      Object.assign(qutiM, { map: m, metalnessMap: mt, metalness: 1 });
      qutiM.needsUpdate = true;
      lentaM.color.set(R.lenta);
      sharM.color.set(R.shar);
      latexM.color.set(R.lenta);
      supaM.color.copy(oq).lerp(new THREE.Color(0xffffff), 0.15);
      kichikM[0].copy(qutiM);
      kichikM[1].color.set(R.shar);
      kichikM[2].color.set(R.lenta);
      kichikL[0].color.set(R.lenta);
      kichikL[2].color.set(R.quti);
      kichikL[2].map = null;
      ipM.color.set(R.siyoh).lerp(oq, 0.35);
      const c = new THREE.Color();
      const T = [R.quti, R.shar, '#ffc65a', '#ffffff', R.lenta, '#ffc65a'];
      for (let i = 0; i < KN; i++) konf.setColorAt(i, c.set(T[i % T.length]));
      konf.instanceColor.needsUpdate = true;
      yop();
      ismQoy(ism);
      yilQoy(yil);
      faol = 0;
      nurJoyi(0);
    },
    /** Lenta yechiladi → qopqoq otiladi → sharlar ko'tariladi */
    async och(tovush = {}) {
      tovush.lenta?.();
      await tween(1.25, (_, t) => {
        const e = EASE.kir(t);
        dumlar.forEach((o, i) => {
          o.position.set(0, -0.25 * e, e * (2.6 + i * 0.4));
          o.scale.set(1, 1, 1 + e * 0.8);
          if (t > 0.92) o.visible = false;
        });
        halqalar.forEach((h, i) => h.scale.setScalar(Math.max(0.001, 1 - silliq(clamp(t * 1.7 - i * 0.075)))));
        bant.position.y = QB + 0.05 - e * 0.1;
      }, { ease: EASE.chiziq });
      bant.visible = false;
      await tween(0.55, (_, t) => {
        yonlar.forEach((m) => m.scale.set(1, Math.max(0.001, 1 - EASE.kir(t)), 1));
        qLenta.children.forEach((m, i) => i < 4 && (m.visible = t < 0.3));
      }, { ease: EASE.chiziq });
      qLenta.visible = false;
      yonlar.forEach((m) => (m.visible = false));
      tovush.titra?.();
      await tween(0.85, (_, t) => {
        const k = t * t;
        quti.position.x = Math.sin(t * 62) * 0.028 * k;
        quti.rotation.z = Math.sin(t * 50) * 0.014 * k;
        qopqoq.position.y = B - 0.14 + Math.abs(Math.sin(t * 28)) * 0.05 * k;
        ichNur.intensity = 4 * k;
      }, { ease: EASE.chiziq });
      quti.position.x = quti.rotation.z = 0;
      tovush.portla?.();
      sochil();
      tween(0.9, (_, t) => {
        portlash.scale.setScalar(1 + t * 7);
        portlash.material.opacity = 0.95 * (1 - t) ** 1.5;
        ichNur.intensity = 9 + 22 * (1 - t);
      }, { ease: EASE.chiziq });
      // Qopqoq aylanib uchib, quti yoniga suyanib qoladi
      const ol = tween(1.15, (_, t) => {
        qopqoq.position.set(YOTGAN.p[0] * t, lerp(B - 0.14, YOTGAN.p[1], t * t) + 8 * t * (1 - t), YOTGAN.p[2] * t);
        qopqoq.rotation.set((YOTGAN.r[0] - Math.PI * 2) * t, YOTGAN.r[1] * t, YOTGAN.r[2] * t);
      }, { ease: EASE.chiziq }).then(() => tovush.tush?.());
      await s.kut(0.25);
      await Promise.all([ol, ...sharlar.map((o, i) => {
        s.kut(i * 0.1).then(() => ((o.visible = true), tovush.shar?.(i)));
        return tween(1.9, (_, t) => {
          const e = 1 - (1 - t) ** 3;
          o.userData.q = e + Math.sin(t * Math.PI) * 0.045;
          o.scale.setScalar(o.userData.k * lerp(0.15, 1, silliq(clamp(t * 1.8))));
        }, { kut: i * 0.1, ease: EASE.chiziq });
      })]);
      ochiqHolat();
    },
    kutilar,
    /** i-quti ochiladi, ichidan buyum chiqadi */
    async tilakOch(i, nom) {
      const g = kutilar[i];
      const o = chiqgan[i];
      const u = g.userData;
      if (u.ochiq) return;
      u.ochiq = true;
      if (o.userData.m) o.remove(o.userData.m);
      const m = mesh(buyum(nom), ['yulduz', 'quyosh', 'toj', 'kalit', 'oy', 'soat'].includes(nom) ? oltinM : kichikM[1], { s: 0.46 });
      o.add(m);
      o.userData.m = m;
      const yon = i % 3 === 0 ? -1 : 1;
      tween(0.75, (_, t) => {
        u.q.position.set(yon * 0.36 * t, u.h + 1.5 * t * (1 - t) - (t * t) * (u.h - 0.24) * 0.62, -0.18 * t);
        u.q.rotation.set(0, 0, -yon * 1.15 * t);
      }, { ease: EASE.chiziq });
      sochil(TILAK_X + g.position.x, g.position.y + u.h, 0.42, (i * 60) % KN, 60);
      o.visible = true;
      await tween(1, (e) => (o.userData.q = e), { ease: EASE.sakra });
    },
    /** Yana konfetti: qaysi bo'limda turilgan bo'lsa, o'sha yerda */
    yana: () => sochil(faol, faol ? 0.3 : 1.5, faol ? 0.8 : 1),
    tepa: () => [0, ismTepa, 0.35],
    korinishlar: () => ({
      kirish: { pos: [0, 3.9, 8.6], nishon: [0, 1.08, 0] },
      bosh: { pos: [0, 2.5, 9.6], nishon: [0, 1.84, 0] },
      xat: { pos: [0, 2.9, 9.4], nishon: [0, 0.92, 0] },
      tilak: { pos: [TILAK_X, 2.7, 8.4], nishon: [TILAK_X, 1.3, 0] },
      sanoq: { pos: [YIL_X, 1.9, 7.9], nishon: [YIL_X, 1.75, 0] },
      surat: { pos: [2.6, 1.0, 8.8], nishon: [0, 1.9, 0] },
      oxiri: { pos: [-0.4, 2, 10.6], nishon: [0, 2.0, 0] },
      shot: { pos: [-1.95, 2.3, 7.6], nishon: [-1.95, 1.5, 0] },
    }),
    bolim(q) {
      faol = q === 'tilak' ? TILAK_X : q === 'sanoq' ? YIL_X : 0;
      nurJoyi(faol);
      if (q === 'sanoq') sochil(YIL_X, 0.2, 0.75, 0, 240);
    },
    shot() {
      ochiqHolat();
      sharlar.forEach((o) => ((o.visible = true), (o.userData.q = 1), o.scale.setScalar(o.userData.k)));
      sochil();
      for (let i = 0; i < 22; i++) konfYur(i / 20, 0.05);
    },
  };
}
