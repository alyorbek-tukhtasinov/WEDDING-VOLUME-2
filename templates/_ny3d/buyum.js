// 3D buyumlar uchun umumiy qismlar: chizilgan teksturalar, nur, qor qoplami, hajmli ism.
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { tasodif, lerp, clamp } from './sahna.js';

/** Kanvasda chizilgan tekstura */
export function rasm(w, h, chiz, { rang = true, takror = null, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  chiz(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (rang) t.colorSpace = THREE.SRGBColorSpace;
  if (takror) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...takror);
  }
  t.anisotropy = aniso;
  return t;
}

let nurT = null;
export const nurTekstura = () =>
  (nurT ||= rasm(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.12, 'rgba(255,255,255,.62)');
    g.addColorStop(0.35, 'rgba(255,255,255,.17)');
    g.addColorStop(0.7, 'rgba(255,255,255,.035)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }));
/** Yorug'lik atrofidagi yumshoq nur */
export function nur(rang, olcham, kuch = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nurTekstura(), color: rang, opacity: kuch, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.scale.setScalar(olcham);
  return s;
}
/** Ko'p mayda chiroq: bitta chizishda */
export function chiroqlar(nuqtalar, ranglar, olcham) {
  const g = new THREE.BufferGeometry().setFromPoints(nuqtalar);
  const c = new Float32Array(nuqtalar.length * 3);
  const r = new THREE.Color();
  nuqtalar.forEach((_, i) => r.set(ranglar[i % ranglar.length]).toArray(c, i * 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ map: nurTekstura(), size: olcham, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
}

/** Buyum tagidagi yumshoq soya (AO) */
export function tagSoya(en, boy, kuch = 0.5, rang = '0,0,0') {
  const t = rasm(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [s, a] of [[0, 1], [0.45, 0.8], [0.7, 0.36], [0.88, 0.09], [1, 0]]) g.addColorStop(s, `rgba(${rang},${a * kuch})`);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(en, boy), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Yuzasi yuqoriga qaragan joylarga qor yotadi (shader: normal.y bo'yicha) */
export function qorli(mat, { chegara = 0.45, miqdor = 1, rang = 0xf3f7ff, masshtab = 6 } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uQor = { value: new THREE.Vector4(chegara, miqdor, masshtab, 0) };
    s.uniforms.uQorR = { value: new THREE.Color(rang) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vQn; varying vec3 vQp;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat3 qm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          qm = qm * mat3(instanceMatrix);
        #endif
        vQn = normalize(qm * objectNormal);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 qp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          qp = instanceMatrix * qp;
        #endif
        vQp = (modelMatrix * qp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vQn; varying vec3 vQp; uniform vec4 uQor; uniform vec3 uQorR;
        float qh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
        float qnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(qh(i),qh(i+vec3(1,0,0)),f.x),mix(qh(i+vec3(0,1,0)),qh(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(qh(i+vec3(0,0,1)),qh(i+vec3(1,0,1)),f.x),mix(qh(i+vec3(0,1,1)),qh(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float qorK = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        qorK = smoothstep(uQor.x-0.09, uQor.x+0.12, normalize(vQn).y + (qnoise(vQp*uQor.z)-0.5)*0.5) * uQor.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, uQorR, qorK);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, qorK);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - qorK;');
  };
  mat.customProgramCacheKey = () => 'qorli';
  return mat;
}

/** Mayda donador relyef (qor, mato, sopol uchun) */
export const donador = (urug = 3, n = 256) =>
  rasm(n, n, (x) => {
    const r = tasodif(urug);
    const d = x.createImageData(n, n);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 90 + r() * 165;
      d.data.set([v, v, v, 255], i);
    }
    x.putImageData(d, 0, 0);
  }, { rang: false, takror: [6, 6] });

/** Yaltiroq qor zarralari, atrofga yog'adigan qor */
export function qorYogishi({ n = 500, quti = [8, 6, 8], markaz = [0, 3, 0], olcham = 0.05, tez = 0.5, rang = 0xffffff, xira = 0.9 }) {
  const r = tasodif(9);
  const p = new Float32Array(n * 3);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p.set([r(), r(), r()], i * 3);
    s[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const u = { t: { value: 0 }, quti: { value: new THREE.Vector3(...quti) }, m: { value: new THREE.Vector3(...markaz) }, o: { value: olcham }, r: { value: new THREE.Color(rang) }, x: { value: xira }, map: { value: nurTekstura() }, b: { value: 900 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float t,o,b; uniform vec3 quti,m; attribute float s; varying float a;
      void main(){ vec3 p=position; p.y=fract(p.y-t*(0.6+s*0.7)/quti.y);
        p.x=fract(p.x+0.02*sin(t*(0.4+s)+s*40.0)); vec3 w=(p-0.5)*quti+m;
        vec4 v=viewMatrix*vec4(w,1.0); gl_Position=projectionMatrix*v;
        a=smoothstep(0.0,0.08,p.y)*smoothstep(1.0,0.9,p.y)*smoothstep(0.25,0.9,-v.z);
        gl_PointSize=min(b*o*(0.5+s)/-v.z, 60.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 r; uniform float x; varying float a;
      void main(){ float k=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(r, smoothstep(0.03,0.5,k)*a*x);
      #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Points(g, mat);
  o.frustumCulled = false;
  o.onBeforeRender = (rn, _s, cam) => {
    u.b.value = (rn.domElement.height * cam.projectionMatrix.elements[5]) / 2;
  };
  o.yur = (t) => (u.t.value = t * tez);
  o.shaffof = (v) => (u.x.value = v);
  return o;
}

/** Old va orqa yuzlar normali bir tekis bo'lsin (dog' chiqmaydi); `qavariq` yuzni sal bo'rttirib, metallda yumshoq tovlanish beradi */
function tekis(g, qavariq = 0) {
  const { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i += 3) {
    if (Math.abs(p.getZ(i) - p.getZ(i + 1)) + Math.abs(p.getZ(i) - p.getZ(i + 2)) > 1e-5) continue;
    const z = (p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i)) - (p.getY(i + 1) - p.getY(i)) * (p.getX(i + 2) - p.getX(i)) > 0 ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      const ny = (p.getY(i + k) - 0.34) * qavariq;
      const d = Math.hypot(ny, 1);
      n.setXYZ(i + k, 0, ny / d, z / d);
    }
  }
}

/* ------------------------------------ Puflangan harf ------------------------------------ */
/**
 * Folga shardek puflangan harf. Kontur ichida ∇²u = −1 (chetda 0) yechiladi, balandlik z = qavat·√(2u):
 * chiziq kesimi aniq ellips chiqadi, burchak va tutashgan joylari ham silliq bo'ladi (N, K, 2, 7 da ham).
 */
function pufla(shakllar, { semiz = 0.014, qavat = 1.15, h = 0.0135 } = {}) {
  const kesma = [];
  for (const s of shakllar) {
    const { shape, holes } = s.extractPoints(8);
    for (const k of [shape, ...holes]) for (let i = 0, j = k.length - 1; i < k.length; j = i++) if (k[i].distanceToSquared(k[j]) > 1e-12) kesma.push([k[j].x, k[j].y, k[i].x, k[i].y]);
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of kesma) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  x0 -= semiz + h * 2.3;
  y0 -= semiz + h * 2.3;
  const W = Math.ceil((x1 + semiz + h * 2 - x0) / h) + 1;
  const H = Math.ceil((y1 + semiz + h * 2 - y0) / h) + 1;
  // Chetgacha masofa: ichkarida musbat
  const d = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const [px, py] = [x0 + i * h, y0 + j * h];
      let eng = Infinity;
      let ichi = false;
      for (const [ax, ay, bx, by] of kesma) {
        const [ex, ey] = [bx - ax, by - ay];
        const t = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey), 0, 1);
        const [qx, qy] = [px - ax - ex * t, py - ay - ey * t];
        eng = Math.min(eng, qx * qx + qy * qy);
        if (ay > py !== by > py && px < (ex * (py - ay)) / ey + ax) ichi = !ichi;
      }
      d[j * W + i] = (ichi ? 1 : -1) * Math.sqrt(eng) + semiz || 1e-6;
    }
  }
  const ich = [];
  for (let k = 0; k < W * H; k++) if (d[k] > 0) ich.push(k);
  const u = new Float32Array(W * H);
  const YON = [1, -1, W, -W];
  const vazn = new Float32Array(ich.length * 4);
  ich.forEach((k, n) => YON.forEach((o, m) => (vazn[n * 4 + m] = d[k + o] > 0 ? 1 : 1 / clamp(d[k] / (d[k] - d[k + o]), 0.08, 1))));
  for (let q = 0; q < 110; q++) {
    for (let n = 0; n < ich.length; n++) {
      const k = ich[n];
      let [s, v] = [h * h, 0];
      for (let m = 0; m < 4; m++) {
        const w = vazn[n * 4 + m];
        v += w;
        if (d[k + YON[m]] > 0) s += w * u[k + YON[m]];
      }
      u[k] += 1.75 * (s / v - u[k]);
    }
  }
  // Chetdan tashqaridagi qo'shni tugunlarga davom ettiriladi — normal chetda ham to'g'ri bo'ladi
  const uz = (k, o) => (d[k + o] > 0 ? u[k + o] : u[k] * (1 - 1 / clamp(d[k] / (d[k] - d[k + o]), 0.08, 1)));
  const pos = [];
  const nor = [];
  const idx = [];
  const nuqta = new Map();
  const qosh = (kalit, x, y, z, nx, ny, nz) => {
    const l = Math.hypot(nx, ny, nz) || 1;
    nuqta.set(kalit, pos.length / 3);
    pos.push(x, y, z, x, y, -z);
    nor.push(nx / l, ny / l, nz / l, nx / l, ny / l, -nz / l);
    return nuqta.get(kalit);
  };
  const tugun = (k) => {
    if (nuqta.has(k)) return nuqta.get(k);
    const z = qavat * Math.sqrt(2 * u[k]);
    const c = (qavat * qavat) / h;
    return qosh(k, x0 + (k % W) * h, y0 + Math.floor(k / W) * h, z, -(uz(k, 1) - uz(k, -1)) * c, -(uz(k, W) - uz(k, -W)) * c, 2 * z);
  };
  const chet = (a, b) => {
    if (a > b) [a, b] = [b, a];
    const kalit = `${a}-${b}`;
    if (nuqta.has(kalit)) return nuqta.get(kalit);
    const t = d[a] / (d[a] - d[b]);
    const g = (o) => lerp(d[a + o] - d[a - o], d[b + o] - d[b - o], t);
    return qosh(kalit, x0 + lerp(a % W, b % W, t) * h, y0 + lerp(Math.floor(a / W), Math.floor(b / W), t) * h, 0, -g(1), -g(W), 0);
  };
  for (let j = 1; j < H - 2; j++) {
    for (let i = 1; i < W - 2; i++) {
      const k = j * W + i;
      const b = [k, k + 1, k + 1 + W, k + W];
      const kop = [];
      b.forEach((p, n) => {
        const keyin = b[(n + 1) % 4];
        if (d[p] > 0) kop.push(tugun(p));
        if (d[p] > 0 !== d[keyin] > 0) kop.push(chet(p, keyin));
      });
      for (let n = 1; n < kop.length - 1; n++) idx.push(kop[0], kop[n], kop[n + 1], kop[0] + 1, kop[n + 1] + 1, kop[n] + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

/* ------------------------------------ Hajmli ism ------------------------------------ */
const TENG = { ʻ: '‘', ʼ: '’', '`': '‘', '´': '’', '”': '', '“': '', '—': '-', '–': '-' };
/**
 * Ismning har harfi alohida hajmli mesh (animatsiya uchun). Qaytadi: { guruh, harflar, en, boy }.
 * Uzun ism ikki qatorga bo'linadi va `sig` eniga moslab kichraytiriladi.
 */
export function hajmliIsm(shrift, matn, material, { sig = 2, boy = 0.5, qalin = 0.2, faska = 0.03, faskaBoy = faska, qadam = 4, egri = 8, orasi = 0, qator = 1.05, maxQator = 12, burchak = 0.6, qavariq = 0, puf = null } = {}) {
  const font = shrift.isFont ? shrift : new FontLoader().parse(shrift);
  const bor = font.data.glyphs;
  const toza = [...matn.trim()].map((ch) => TENG[ch] ?? ch).flatMap((ch) => (bor[ch] ? [ch] : [...ch.normalize('NFD')].filter((x) => bor[x]))).join('');
  const qatorlar = toza.length > maxQator && toza.includes(' ') ? toza.replace(/ (?=\S*$)/, '\n').split('\n') : [toza];
  const guruh = new THREE.Group();
  const harflar = [];
  const olcham = 1;
  const enlar = qatorlar.map((q) => [...q].reduce((a, ch) => a + bor[ch].ha / 1000 + orasi, -orasi));
  const eni = Math.max(...enlar, 0.4);
  const k = Math.min(boy, sig / eni);
  const kesh = {};
  qatorlar.forEach((q, qi) => {
    let x = -enlar[qi] / 2;
    const y = (qatorlar.length - 1 - qi) * qator;
    for (const ch of q) {
      const ha = bor[ch].ha / 1000;
      if (ch !== ' ') {
        kesh[ch] ||= (() => {
          if (puf) return pufla(font.generateShapes(ch, olcham), puf).translate(-ha / 2, 0, 0);
          const g = toCreasedNormals(new THREE.ExtrudeGeometry(font.generateShapes(ch, olcham), { depth: qalin, bevelEnabled: faska > 0, bevelSize: faska, bevelThickness: faskaBoy, bevelOffset: -faska * 0.35, bevelSegments: qadam, curveSegments: egri }), burchak);
          tekis(g, qavariq);
          g.translate(-ha / 2, 0, -qalin / 2);
          return g;
        })();
        const m = new THREE.Mesh(kesh[ch], material);
        m.position.set(x + ha / 2, y, 0);
        m.castShadow = true;
        m.userData = { x: x + ha / 2, y, i: harflar.length };
        guruh.add(m);
        harflar.push(m);
      }
      x += ha + orasi;
    }
  });
  guruh.scale.setScalar(k);
  return { guruh, harflar, en: eni * k, boy: k * (0.75 + (qatorlar.length - 1) * qator), k };
}

export { mergeGeometries, toCreasedNormals };
/** Bir necha geometriyani [geom, matritsa/pozitsiya] bilan birlashtirish */
export function yig(...qism) {
  const m = new THREE.Matrix4();
  return mergeGeometries(
    qism.map(([g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]]) => {
      const x = g.index ? g.toNonIndexed() : g.clone();
      for (const a of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(a)) x.deleteAttribute(a);
      m.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
      return x.applyMatrix4(m);
    }),
  );
}
export function mesh(g, m, { p = [0, 0, 0], r = [0, 0, 0], s = 1, soya = true, qabul = true } = {}) {
  const o = new THREE.Mesh(g, m);
  o.position.set(...p);
  o.rotation.set(...r);
  Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s);
  o.castShadow = soya;
  o.receiveShadow = qabul;
  return o;
}
/** Guruhdagi eski narsalarni xotiradan tozalash (namunada odam almashganda) */
export function tozalash(g) {
  g.traverse((o) => o.geometry?.dispose());
  g.clear();
}

/** Qavat-qavat archa geometriyasi */
export function archaGeo(qavat = 6, urug = 1) {
  const r = tasodif(urug);
  const q = [];
  for (let i = 0; i < qavat; i++) {
    const t = i / qavat;
    const rad = lerp(0.42, 0.1, t);
    const boy = lerp(0.42, 0.3, t);
    const g = new THREE.ConeGeometry(rad, boy, 22, 3, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) / boy + 0.5; // 0 — etak
      const a = Math.atan2(p.getZ(k), p.getX(k));
      const tish = 1 + (1 - y) * (0.2 * Math.sin(a * 11 + i * 2) + 0.12 * (r() - 0.5));
      p.setX(k, p.getX(k) * tish);
      p.setZ(k, p.getZ(k) * tish);
      p.setY(k, p.getY(k) - (1 - y) * (0.05 + 0.05 * Math.sin(a * 11 + i * 2)));
    }
    g.computeVertexNormals();
    q.push([g, [0, 0.26 + t * 0.95, 0], [0, i * 1.3, 0]]);
  }
  return yig(...q);
}
