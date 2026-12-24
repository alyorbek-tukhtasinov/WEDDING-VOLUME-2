// «Milliy qish» sahnasi: tong mahali qorli peshtoq. O'yma eshik ochiladi, kamera hovliga kiradi: so'rida dasturxon,
// qor bosgan xurmo daraxti, moviy gumbaz va tog'lar. Koshin va atlas ranglari «Kimga?» tanloviga qarab almashadi.
import * as THREE from 'three';
import { createSahna, clamp, lerp, silliq, EASE, tasodif } from '../_ny3d/sahna.js';
import { rasm, nur, tagSoya, qorli, qorYogishi, donador, hajmliIsm, yig, mesh, tozalash, archaGeo, chiroqlar, toCreasedNormals } from '../_ny3d/buyum.js';
import { girih, peshtoq, eshik, atlas, paxta, devor } from './naqsh.js';
import SHRIFT from './fonts/ism.json';

const KOSHIN = {
  moviy: { asos: '#12399a', feruza: '#17a7b8', oq: '#f6f3e6', oltin: '#e7b34a', yorug: '#5fd0d6', gul: '#f3c9c0' },
  yashil: { asos: '#0b5a5e', feruza: '#22b39a', oq: '#f6f3e6', oltin: '#efb441', yorug: '#8fe0c0', gul: '#f7d9a8' },
  lojuvard: { asos: '#1a2a7c', feruza: '#2c86d4', oq: '#f6f3e6', oltin: '#e9bd5e', yorug: '#8cc4f2', gul: '#e8a7b4' },
};
const ATLAS = {
  qizil: ['#8e1230', '#f2c230', '#1f7a4c', '#fbf3e0', '#c2183c'],
  binafsha: ['#6d1a63', '#f4b9c8', '#c92a5e', '#fff4e2', '#f0b428'],
  kok: ['#123a7a', '#f0c343', '#1b9aa6', '#fbf3e0', '#0e2a5c'],
};
/** [koshin, atlas, dasturxon o'rtasidagi taom] */
const ODAM = {
  sevgilim: ['lojuvard', 'binafsha', 'anor'], jufti: ['moviy', 'qizil', 'anor'], onam: ['moviy', 'qizil', 'non'], otam: ['moviy', 'kok', 'osh'],
  otaona: ['moviy', 'qizil', 'osh'], buvibobo: ['yashil', 'qizil', 'non'], akauka: ['yashil', 'kok', 'osh'], opasingil: ['lojuvard', 'binafsha', 'anor'],
  qarindosh: ['yashil', 'qizil', 'osh'], dost: ['yashil', 'kok', 'osh'], hamkasb: ['lojuvard', 'kok', 'non'],
};
const EN = 5.4;
const BOY = 6.7;
const R = 1.16; // ravoq yarim eni
const BEL = 2.35;
const UCH = 3.78;
const HZ = -9; // hovli markazi (z)
const DARAXT = new THREE.Vector3(1.3, 0, HZ - 2.1);

const ravoq = (s, r = R, k = 0) => {
  s.lineTo(r, BEL);
  s.bezierCurveTo(r, BEL + 0.78 + k, r * 0.42, UCH - 0.24 + k, 0, UCH + k);
  s.bezierCurveTo(-r * 0.42, UCH - 0.24 + k, -r, BEL + 0.78 + k, -r, BEL);
  return s;
};

export function createMilliy({ root, calm }) {
  const s = createSahna({ root, calm, fon: 0xdfc6cf, yorqinlik: 0.94, fov: 36, enFov: 22.5 });
  const { scene, harKadr, tween } = s;
  const r = tasodif(31);
  scene.fog = new THREE.Fog(0xe6c3c4, 13, 62);

  s.muhit((e) => {
    const g = new THREE.SphereGeometry(10, 32, 16);
    const c = [];
    const p = g.attributes.position;
    const a = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 10;
      if (y > 0) a.setRGB(0.85, 0.52, 0.44).lerp(new THREE.Color(0.26, 0.36, 0.66), Math.min(1, y * 1.7));
      else a.setRGB(0.4, 0.41, 0.5);
      c.push(a.r, a.g, a.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    e.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const q = (rang, o, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: rang, side: THREE.DoubleSide }));
      m.position.set(...o);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
    q(new THREE.Color(16, 9.5, 5), [-7, 3.2, 4], 2.6, 2.6);
    q(new THREE.Color(2.4, 2.2, 2.4), [4, 5, 6], 5, 2);
  }, 0.02);

  /* ---------- Osmon va tog'lar ---------- */
  const osmon = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 p;
      float h(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float f(vec2 q){ return n(q)*0.5+n(q*2.1)*0.25+n(q*4.3)*0.125+n(q*8.7)*0.0625; }
      void main(){ float y=p.y; vec3 a=vec3(0.98,0.72,0.56), b=vec3(0.90,0.62,0.68), c=vec3(0.50,0.60,0.86), d=vec3(0.22,0.36,0.70);
        vec3 k=mix(a,b,smoothstep(0.02,0.17,y)); k=mix(k,c,smoothstep(0.12,0.4,y)); k=mix(k,d,smoothstep(0.35,0.95,y));
        vec3 q=normalize(vec3(-0.34,0.1,-1.0)); float s=max(dot(p,q),0.0);
        k+=vec3(1.0,0.62,0.3)*pow(s,14.0)*0.42+vec3(1.0,0.85,0.6)*pow(s,220.0)*0.8;
        vec2 u=p.xz/(abs(y)+0.16); float m=smoothstep(0.42,0.72,f(u*vec2(0.9,2.1)+3.0));
        k=mix(k, mix(vec3(1.0,0.78,0.72),vec3(1.0,0.95,0.95),smoothstep(0.1,0.5,y)), m*0.6*smoothstep(0.03,0.2,y));
        gl_FragColor=vec4(k,1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(osmon);
  const togG = (urug, balandlik, z, en, rang, qor) => {
    const q = tasodif(urug);
    const N = 90;
    const M2 = 14;
    const g = new THREE.PlaneGeometry(en, 1, N, M2);
    const p = g.attributes.position;
    const f = [q() * 9, q() * 9, q() * 9];
    const tepa = (x) => {
      const t = x / en;
      const e = (w, k) => 1 - Math.abs(((t * w + k) % 1 + 1) % 1 - 0.5) * 2;
      return balandlik * (0.42 + 0.34 * e(3.1, f[0]) + 0.2 * e(7.3, f[1]) + 0.1 * e(17, f[2]));
    };
    const c = [];
    for (let i = 0; i < p.count; i++) {
      const v = p.getY(i) + 0.5;
      const x = p.getX(i);
      const j = Math.floor(i / (N + 1));
      p.setY(i, tepa(x) * v);
      p.setZ(i, (1 - v) * 9 + Math.sin(x * 1.3 + j * 0.9) * 1.1 * (1 - v) + (q() - 0.5) * 0.9 * v * (1 - v) * 4);
      p.setX(i, x + (q() - 0.5) * 0.5);
      const qk = clamp((v - 0.2 + (q() - 0.5) * 0.35) * 2.2);
      const k = new THREE.Color(rang).lerp(new THREE.Color(qor), qk);
      c.push(k.r, k.g, k.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(toCreasedNormals(g, 0.5), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    m.position.set(0, -0.6, z);
    scene.add(m);
  };
  togG(4, 15, -58, 130, 0x7585b4, 0xfff0ee);
  togG(9, 9, -44, 110, 0x6a78a6, 0xffeeea);

  /* ---------- Yorug'lik ---------- */
  const quyosh = new THREE.DirectionalLight(0xffc88e, 3.1);
  quyosh.castShadow = true;
  quyosh.shadow.mapSize.set(2048, 2048);
  Object.assign(quyosh.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 30 });
  quyosh.shadow.radius = 4;
  quyosh.shadow.bias = -0.0006;
  quyosh.shadow.normalBias = 0.03;
  scene.add(quyosh, quyosh.target, new THREE.HemisphereLight(0xaabcf8, 0xe0c4c8, 0.42));
  const quyoshJoyi = (z) => {
    quyosh.position.set(-7.5, 8, z + 7);
    quyosh.target.position.set(0, 1.4, z);
  };

  /* ---------- Qorli yer ---------- */
  const qorM = new THREE.MeshStandardMaterial({ color: 0xf1f3fb, roughness: 0.92, bumpMap: donador(4), bumpScale: 1.6, envMapIntensity: 0.8 });
  const yerG = new THREE.PlaneGeometry(40, 44, 120, 132);
  yerG.rotateX(-Math.PI / 2);
  const yp = yerG.attributes.position;
  for (let i = 0; i < yp.count; i++) {
    const x = yp.getX(i);
    const z = yp.getZ(i) - 8;
    const yol = silliq(clamp((Math.abs(x) - 0.85) / 0.9));
    yp.setY(i, yol * (0.1 + 0.07 * Math.sin(x * 1.7 + z * 0.8) + 0.05 * Math.sin(x * 3.9 - z * 2.3)) - 0.015 * (1 - yol));
    yp.setZ(i, z);
  }
  yerG.computeVertexNormals();
  yerG.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 6));
  scene.add(mesh(yerG, qorM, { soya: false }));
  // Yo'lak: qor orasidan ko'ringan g'isht
  const yolak = rasm(256, 1024, (x, w, h) => {
    const q = tasodif(5);
    x.clearRect(0, 0, w, h);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 6; i++) {
      if (q() < 0.3) continue;
      const t = 0.75 + q() * 0.35;
      const c = Math.abs((i + 0.5) / 6 - 0.5) * 2;
      x.fillStyle = `rgba(${176 * t},${128 * t},${104 * t},${(1 - c ** 3) * (0.25 + q() * 0.65)})`;
      x.fillRect(i * 43 + (j % 2) * 21 - 10, j * 32 + 2, 39, 28);
    }
  });
  const ym = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 18), new THREE.MeshStandardMaterial({ map: yolak, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  ym.rotation.x = -Math.PI / 2;
  ym.position.set(0, 0.005, 1.5);
  ym.receiveShadow = true;
  scene.add(ym);

  /* ---------- Peshtoq ---------- */
  const tosh = new THREE.Group();
  scene.add(tosh);
  const pShakl = new THREE.Shape();
  pShakl.moveTo(-EN / 2, 0);
  pShakl.lineTo(-EN / 2, BOY);
  pShakl.lineTo(EN / 2, BOY);
  pShakl.lineTo(EN / 2, 0);
  pShakl.lineTo(R, 0);
  ravoq(pShakl);
  pShakl.lineTo(-R, 0);
  const koshinM = new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.16, bumpScale: 2.2 });
  const gishtM = qorli(new THREE.MeshStandardMaterial({ color: 0xcfae84, roughness: 0.92 }), { chegara: 0.6 });
  tosh.add(mesh(new THREE.ExtrudeGeometry(pShakl, { depth: 1, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, -1), [koshinM, gishtM]));
  const xaritala = (t, en, boy) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / en, 1 / boy);
    t.offset.set(0.5, 0);
    return t;
  };
  koshinM.bumpMap = xaritala(rasm(810, 1005, peshtoq(null, EN, BOY, true), { rang: false }), EN, BOY);
  // Ravoq bo'ylab eshilgan feruza arqon
  const yolKesim = ravoq(new THREE.Path([new THREE.Vector2(R + 0.075, 0)]), R + 0.075, 0.09);
  yolKesim.lineTo(-R - 0.075, 0);
  const uchP = yolKesim.getSpacedPoints(260).map((p) => new THREE.Vector3(p.x, p.y, 0.03));
  const arqonM = new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const chiz = new THREE.CatmullRomCurve3(uchP);
  for (const f of [0, Math.PI]) {
    const e = [];
    for (let i = 0; i <= 420; i++) {
      const t = i / 420;
      const p = chiz.getPointAt(t);
      const g = chiz.getTangentAt(t);
      const a = t * 190 + f;
      e.push(new THREE.Vector3(p.x - g.y * Math.cos(a) * 0.035, p.y + g.x * Math.cos(a) * 0.035, 0.035 + Math.sin(a) * 0.035));
    }
    tosh.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e), 840, 0.034, 6), f ? arqonM : new THREE.MeshPhysicalMaterial({ color: 0xf4f1e4, roughness: 0.3, clearcoat: 1 })));
  }
  // Tepasidagi qor va kungura
  const qorQalin = (w, h, dd, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, dd, Math.ceil(w * 7), 3, 5);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i);
      const v = p.getY(i) / h;
      const c = p.getZ(i) / dd;
      const ch = Math.max(Math.abs(u) / (w / 2), Math.abs(c) * 2);
      if (v > 0) p.setY(i, p.getY(i) * (1.5 - ch ** 4 * 1.1) + 0.035 * Math.sin(u * 5 + x) + 0.02 * Math.sin(u * 13));
      else p.setY(i, p.getY(i) - Math.max(0, Math.sin(u * 4.3 + x * 3) * 0.05 + Math.sin(u * 9) * 0.03) * (c > 0.4 ? 1 : 0));
    }
    g.computeVertexNormals();
    return mesh(toCreasedNormals(g, 1.4), qorM, { p: [x, y, z] });
  };
  tosh.add(qorQalin(EN + 0.12, 0.2, 1.14, 0, BOY + 0.07, -0.48));
  // Burjlar (guldasta)
  const burjT = rasm(512, 1024, () => {}, { takror: [1, 1] });
  const burjM = new THREE.MeshPhysicalMaterial({ map: burjT, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const gumbazM = qorli(new THREE.MeshPhysicalMaterial({ color: 0x17a7b8, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }), { chegara: 0.74, masshtab: 3.4, miqdor: 0.95 });
  const gumbaz = (rad, qov, bal = 1.25) => {
    const pr = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = t * Math.PI * 0.5;
      pr.push(new THREE.Vector2(Math.max(0.001, rad * (Math.cos(a) ** 0.82) * (1 + 0.1 * Math.sin(t * Math.PI) * (1 - t))), rad * bal * (Math.sin(a) ** 1.08)));
    }
    const g = new THREE.LatheGeometry(pr, qov * 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.045 * Math.abs(Math.cos((a * qov) / 2)) ** 0.7 - 0.03;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  };
  const oltinM = new THREE.MeshStandardMaterial({ color: 0xf0b850, metalness: 1, roughness: 0.25 });
  const nayza = (k) => yig([new THREE.SphereGeometry(0.1 * k, 16, 12), [0, 0.08 * k, 0]], [new THREE.SphereGeometry(0.065 * k, 16, 12), [0, 0.25 * k, 0]], [new THREE.ConeGeometry(0.03 * k, 0.4 * k, 10), [0, 0.5 * k, 0]]);
  for (const x of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(x * (EN / 2 + 0.36), 0, -0.4);
    g.add(mesh(new THREE.CylinderGeometry(0.38, 0.44, BOY + 0.4, 40), burjM, { p: [0, (BOY + 0.4) / 2, 0] }));
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.2, 40), gishtM, { p: [0, BOY + 0.5, 0] }));
    g.add(mesh(gumbaz(0.42, 16, 1.4), gumbazM, { p: [0, BOY + 0.6, 0] }), mesh(nayza(0.8), oltinM, { p: [0, BOY + 1.18, 0] }));
    tosh.add(g);
  }
  // Zina
  tosh.add(mesh(new THREE.BoxGeometry(3.2, 0.13, 0.75), gishtM, { p: [0, 0.055, 0.3] }));

  /* ---------- Eshik ---------- */
  const taxtaM = new THREE.MeshStandardMaterial({ map: xaritala(rasm(700, 1140, eshik(R * 2, UCH, false)), R * 2, UCH), bumpMap: xaritala(rasm(700, 1140, eshik(R * 2, UCH, true), { rang: false }), R * 2, UCH), bumpScale: 5, roughness: 0.55 });
  const misM = new THREE.MeshStandardMaterial({ color: 0xd29a45, metalness: 1, roughness: 0.3 });
  const tavaqa = [-1, 1].map((yon) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.02);
    sh.lineTo(yon * (R - 0.02), 0.02);
    sh.lineTo(yon * (R - 0.02), BEL);
    sh.bezierCurveTo(yon * (R - 0.02), BEL + 0.76, yon * R * 0.42, UCH - 0.26, 0, UCH - 0.02);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: false, curveSegments: 20 });
    g.translate(-yon * R, 0, -0.045);
    // UV surilgan bo'lsa ham naqsh joyida qoladi (uv = dastlabki x, y)
    const o = new THREE.Group();
    o.position.set(yon * R, 0, -0.42);
    o.add(mesh(g, taxtaM));
    const xq = -yon * (R - 0.16);
    const halqa = new THREE.Group();
    halqa.position.set(xq, 1.62, 0.07);
    halqa.add(mesh(new THREE.TorusGeometry(0.1, 0.018, 12, 32), misM, { p: [0, -0.1, 0.02] }));
    o.add(halqa, mesh(new THREE.SphereGeometry(0.045, 20, 14), misM, { p: [xq, 1.62, 0.06] }), mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 8), misM, { p: [xq, 1.62, 0.05], r: [Math.PI / 2, 0, 0] }));
    const mix = [];
    for (let i = 0; i < 5; i++) for (const yy of [0.79, 2.13]) mix.push([new THREE.SphereGeometry(0.026, 10, 8), [-yon * (0.2 + i * 0.19), yy, 0.05], [0, 0, 0], [1, 1, 0.6]]);
    o.add(mesh(yig(...mix), misM));
    tosh.add(o);
    return { o, halqa, yon };
  });
  const tirqish = nur(0xffb765, 4.4, 0);
  tirqish.position.set(0, 1.8, -0.9);
  scene.add(tirqish);

  /* ---------- Fonar va archalar ---------- */
  const fonarT = rasm(128, 128, (x) => {
    x.fillStyle = '#ffd68a';
    x.fillRect(0, 0, 128, 128);
    girih(x, 0, 0, 128, 128, 32, { fon: '#ffcf7a', yulduz: '#ffe9b8', chiziq: '#5a3410', ichi: '#ffbf5a', oltin: '#8a5316' }, 0.12);
  });
  const fonarM = new THREE.MeshBasicMaterial({ map: fonarT, color: new THREE.Color(1.35, 1.15, 0.9) });
  const fonarNur = [];
  for (const x of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(x * 1.68, 2.62, 0.34);
    g.add(mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.34, 8), fonarM, { soya: false }));
    g.add(mesh(yig([new THREE.ConeGeometry(0.19, 0.2, 8), [0, 0.27, 0]], [new THREE.CylinderGeometry(0.17, 0.17, 0.03, 8), [0, 0.175, 0]], [new THREE.CylinderGeometry(0.12, 0.13, 0.03, 8), [0, -0.18, 0]], [new THREE.ConeGeometry(0.07, 0.12, 8), [0, -0.25, 0], [Math.PI, 0, 0]], [new THREE.TorusGeometry(0.04, 0.01, 8, 16), [0, 0.4, 0]], [new THREE.BoxGeometry(0.025, 0.025, 0.42), [0, 0.45, -0.17]]), misM));
    const n = nur(0xffa94a, 1.7, 0.6);
    n.position.z = 0.1;
    g.add(n);
    fonarNur.push(n);
    tosh.add(g);
    const p = new THREE.PointLight(0xffa040, 2.2, 3.4, 1.7);
    p.position.set(x * 1.68, 2.55, 0.75);
    tosh.add(p);
  }
  const archaM = qorli(new THREE.MeshStandardMaterial({ color: 0x1d5a40, roughness: 0.9, side: THREE.DoubleSide }), { chegara: 0.68, masshtab: 9 });
  const ag = archaGeo(7, 4);
  const np = [];
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const a = t * Math.PI * 11;
    np.push(new THREE.Vector3(Math.cos(a) * lerp(0.43, 0.06, t), 0.14 + t * 1.08, Math.sin(a) * lerp(0.43, 0.06, t)));
  }
  for (const x of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(x * 2.05, 0.05, 1.05);
    g.scale.setScalar(1.12);
    const c = chiroqlar(np, [0xffc45e, 0xffe2a8, 0xff8a4a], 0.13);
    g.add(mesh(ag, archaM, { p: [0, 0.3, 0] }), mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 28), koshinTuvak(), { p: [0, 0.2, 0] }));
    c.position.y = 0.3;
    g.add(c);
    tosh.add(g);
  }
  function koshinTuvak() {
    const t = rasm(512, 160, paxta);
    return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.25, clearcoat: 1 });
  }

  /* ---------- Hovli: devor, gumbaz, minora ---------- */
  const devorM = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const dv = mesh(new THREE.PlaneGeometry(26, 3.6), devorM, { p: [0, 1.75, HZ - 7.2], soya: false });
  scene.add(dv, qorQalin(26.2, 0.2, 0.9, 0, 3.6, HZ - 7.5));
  const uzoq = new THREE.Group();
  uzoq.position.set(-2.1, 0, HZ - 14);
  uzoq.scale.setScalar(0.7);
  const barabanT = rasm(1024, 256, () => {});
  const barabanM = new THREE.MeshPhysicalMaterial({ map: barabanT, roughness: 0.4, clearcoat: 0.6 });
  uzoq.add(mesh(new THREE.CylinderGeometry(2.05, 2.05, 5.6, 56), gishtM, { p: [0, 2.4, 0], soya: false }), mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.5, 56, 1, true), barabanM, { p: [0, 4.55, 0], soya: false }));
  uzoq.add(mesh(new THREE.TorusGeometry(2.12, 0.09, 10, 56), arqonM, { p: [0, 5.32, 0], r: [Math.PI / 2, 0, 0], soya: false }), mesh(gumbaz(2.16, 32, 1.28), gumbazM, { p: [0, 5.36, 0], soya: false }), mesh(nayza(2.2), oltinM, { p: [0, 8.05, 0], soya: false }));
  scene.add(uzoq);
  const minT = rasm(256, 1024, () => {});
  const minM = new THREE.MeshPhysicalMaterial({ map: minT, roughness: 0.5, clearcoat: 0.5 });
  const minora = (x, z, k) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(k);
    g.add(mesh(new THREE.CylinderGeometry(0.42, 0.68, 9, 36), minM, { p: [0, 4.5, 0], soya: false }));
    g.add(mesh(new THREE.LatheGeometry([[0.42, 0], [0.5, 0.15], [0.66, 0.3], [0.68, 0.42], [0.5, 0.44]].map((p) => new THREE.Vector2(...p)), 32), gishtM, { p: [0, 9, 0], soya: false }));
    g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.75, 8), new THREE.MeshStandardMaterial({ color: 0xffc67c, emissive: 0xff9a3c, emissiveIntensity: 0.6 }), { p: [0, 9.8, 0], soya: false }));
    g.add(mesh(gumbaz(0.56, 16, 1.2), gumbazM, { p: [0, 10.15, 0], soya: false }), mesh(nayza(1), oltinM, { p: [0, 10.8, 0], soya: false }));
    scene.add(g);
  };
  minora(2.9, HZ - 13.5, 0.72);
  minora(-6.4, HZ - 17, 1);
  minora(7.6, HZ - 19, 1.05);

  /* ---------- Xurmo daraxti ---------- */
  const shoxM = qorli(new THREE.MeshStandardMaterial({ color: 0x4b3428, roughness: 1 }), { chegara: 0.3, masshtab: 14 });
  const uchlar = [];
  const daraxt = (joy, k, urug, og = 0) => {
    const q = tasodif(urug);
    const qism = [];
    const yuq = new THREE.Vector3(0, 1, 0);
    const Q = new THREE.Quaternion();
    const osh = (p, d, uz, rad, n) => {
      const e = p.clone().addScaledVector(d, uz);
      Q.setFromUnitVectors(yuq, d);
      const g = new THREE.CylinderGeometry(rad * 0.7, rad, uz * 1.04, rad > 0.05 ? 10 : 6);
      const eu = new THREE.Euler().setFromQuaternion(Q);
      const m = p.clone().lerp(e, 0.5);
      qism.push([g, m.toArray(), [eu.x, eu.y, eu.z]]);
      if (n <= 0) {
        uchlar.push(joy.clone().addScaledVector(e, k));
        return;
      }
      const son = n > 3 ? 3 : 2;
      for (let i = 0; i < son; i++) {
        const a = (i / son) * Math.PI * 2 + q() * 2.2;
        const og2 = 0.75 + q() * 0.4;
        const v = new THREE.Vector3(Math.cos(a) * og2, 0.4 + q() * 0.2, Math.sin(a) * og2).normalize();
        const y = d.clone().multiplyScalar(0.62).add(v).add(new THREE.Vector3(og * 0.16, -0.05 * (4 - n), 0)).normalize();
        osh(e, y, uz * (0.7 + q() * 0.16), rad * 0.62, n - 1);
      }
    };
    osh(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(og * 0.12, 1, 0.03).normalize(), 1.35, 0.15, 5);
    const m = mesh(yig(...qism), shoxM, { p: joy.toArray(), s: k });
    scene.add(m);
  };
  daraxt(DARAXT, 0.86, 5, -1);
  const uchN = uchlar.length;
  daraxt(new THREE.Vector3(-3.7, 0, HZ - 5), 0.95, 12, 0.3);
  const xurmoG = new THREE.SphereGeometry(1, 28, 20);
  const xp = xurmoG.attributes.position;
  for (let i = 0; i < xp.count; i++) {
    const a = Math.atan2(xp.getZ(i), xp.getX(i));
    const y = xp.getY(i);
    const k = 1 + 0.035 * Math.cos(a * 4) * (1 - y * y);
    xp.setXYZ(i, xp.getX(i) * k, y * 0.84 - (y > 0.8 ? (y - 0.8) * 0.5 : 0), xp.getZ(i) * k);
  }
  xurmoG.computeVertexNormals();
  // Shar choki: birinchi va oxirgi ustun normali bir xil bo'lsin
  const xn = xurmoG.attributes.normal;
  for (let r = 0; r <= 20; r++) {
    const [a, b] = [r * 29, r * 29 + 28];
    const n = new THREE.Vector3().fromBufferAttribute(xn, a).add(new THREE.Vector3().fromBufferAttribute(xn, b)).normalize();
    xn.setXYZ(a, n.x, n.y, n.z);
    xn.setXYZ(b, n.x, n.y, n.z);
  }
  const bargcha = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const q = i % 2 ? 0.2 : 0.62;
    bargcha[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  const kosaG = yig([new THREE.ExtrudeGeometry(bargcha, { depth: 0.05, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 2 }), [0, 0.74, 0], [-Math.PI / 2, 0, 0]], [new THREE.CylinderGeometry(0.05, 0.07, 0.4, 8), [0, 0.95, 0]]);
  const xurmoM = new THREE.MeshPhysicalMaterial({ color: 0xff6a12, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: 0xc23a00, emissiveIntensity: 0.28 });
  const kosaM = new THREE.MeshStandardMaterial({ color: 0x6d6a35, roughness: 0.85 });
  const mevalar = uchlar.filter((_, i) => i % 3 !== 1);
  const mv = new THREE.InstancedMesh(xurmoG, qorli(xurmoM.clone(), { chegara: 0.8, masshtab: 12 }), mevalar.length);
  const mk = new THREE.InstancedMesh(kosaG, kosaM, mevalar.length);
  const d = new THREE.Object3D();
  mevalar.forEach((p, i) => {
    d.position.copy(p);
    d.position.y -= 0.12;
    d.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3);
    d.scale.setScalar(0.082 + r() * 0.026);
    d.updateMatrix();
    mv.setMatrixAt(i, d.matrix);
    mk.setMatrixAt(i, d.matrix);
  });
  mv.castShadow = true;
  scene.add(mv, mk);
  // Tilakli oltita yirik xurmo
  const JOY = [[-1.05, 2.3], [-0.3, 2.62], [0.45, 2.36], [-0.75, 3.02], [0.12, 3.2], [-0.4, 1.86]];
  const ipM = new THREE.MeshStandardMaterial({ color: 0x4b3428, roughness: 1 });
  const tilakli = JOY.map(([x, y], i) => {
    const g = new THREE.Group();
    const m = new THREE.Group();
    m.add(mesh(xurmoG, xurmoM.clone()), mesh(kosaG, kosaM));
    const n = nur(0xffa040, 4.6, 0.22);
    m.add(n);
    m.scale.setScalar(0.15);
    g.position.set(DARAXT.x + x, y, DARAXT.z + 0.85);
    // Bandini eng yaqin shoxga ulaymiz
    const yaqin = uchlar.slice(0, uchN).map((u) => [u, u.distanceTo(new THREE.Vector3(g.position.x, y + 0.45, g.position.z))]).sort((a, b) => a[1] - b[1])[0][0];
    const o = yaqin.clone().sub(g.position);
    g.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(o.x * 0.25, Math.max(0.3, o.y), o.z * 0.3), o), 14, 0.012, 6), ipM), m);
    scene.add(g);
    g.userData = { i, m, n, uzilgan: false };
    return g;
  });

  /* ---------- So'ri va dasturxon ---------- */
  const sori = new THREE.Group();
  sori.position.set(-0.1, 0, HZ);
  scene.add(sori);
  const oyma = rasm(512, 128, (x) => girih(x, 0, 0, 512, 128, 64, { fon: '#4a230e', yulduz: '#9a5d2e', chiziq: '#c88a4e', ichi: '#6a3517', oltin: '#d79a5a' }, 0.08), { takror: [1, 1] });
  const yogM = new THREE.MeshStandardMaterial({ color: 0x8a5229, roughness: 0.6 });
  const oymaM = new THREE.MeshStandardMaterial({ map: oyma, bumpMap: oyma, bumpScale: 3, roughness: 0.6 });
  const SE = 2.7;
  const SB = 2.1;
  sori.add(mesh(new THREE.BoxGeometry(SE, 0.12, SB), yogM, { p: [0, 0.46, 0] }), mesh(new THREE.BoxGeometry(SE - 0.1, 0.2, 0.05), oymaM, { p: [0, 0.32, SB / 2 - 0.05] }));
  const oyoq = new THREE.LatheGeometry([[0.05, 0], [0.09, 0.04], [0.05, 0.12], [0.1, 0.28], [0.08, 0.42], [0.08, 0.46]].map((p) => new THREE.Vector2(...p)), 18);
  sori.add(mesh(yig(...[-1, 1].flatMap((x) => [-1, 1].map((z) => [oyoq, [x * (SE / 2 - 0.12), 0, z * (SB / 2 - 0.12)]]))), yogM));
  const ustuncha = new THREE.LatheGeometry([[0.04, 0], [0.055, 0.06], [0.03, 0.12], [0.05, 0.28], [0.03, 0.44], [0.055, 0.5], [0.03, 0.56], [0.05, 0.62], [0.001, 0.68]].map((p) => new THREE.Vector2(...p)), 16);
  const us = [];
  for (let i = 0; i <= 6; i++) us.push([ustuncha, [-SE / 2 + 0.06 + (i * (SE - 0.12)) / 6, 0.5, -SB / 2 + 0.06]]);
  for (const x of [-1, 1]) for (let i = 1; i < 4; i++) us.push([ustuncha, [x * (SE / 2 - 0.06), 0.5, -SB / 2 + 0.06 + i * 0.42]]);
  sori.add(mesh(yig(...us, [new THREE.BoxGeometry(SE, 0.05, 0.06), [0, 0.98, -SB / 2 + 0.06]], [new THREE.BoxGeometry(0.06, 0.05, 1.35), [SE / 2 - 0.06, 0.98, -SB / 2 + 0.7]], [new THREE.BoxGeometry(0.06, 0.05, 1.35), [-SE / 2 + 0.06, 0.98, -SB / 2 + 0.7]]), yogM));
  sori.add(qorQalin(SE + 0.04, 0.055, 0.1, 0, 1.03, -SB / 2 + 0.06));
  const atlasM = new THREE.MeshPhysicalMaterial({ roughness: 0.55, sheen: 0.6, sheenRoughness: 0.4 });
  const yumshoq = (w, h, dd) => {
    const g = new THREE.BoxGeometry(w, h, dd, 24, 5, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2);
      const z = p.getZ(i) / (dd / 2);
      const y = p.getY(i) / (h / 2);
      const k = Math.max(Math.abs(x) ** 6, Math.abs(z) ** 6);
      p.setY(i, p.getY(i) * (1.1 - 0.55 * k) + (y > 0 ? 0.008 * Math.sin(x * 14) * Math.sin(z * 9) : 0));
      p.setX(i, p.getX(i) * (1 - 0.03 * y * y));
      p.setZ(i, p.getZ(i) * (1 - 0.05 * y * y));
    }
    g.computeVertexNormals();
    return toCreasedNormals(g, 1.6);
  };
  sori.add(mesh(yumshoq(2.45, 0.13, 0.52), atlasM, { p: [0, 0.585, -0.68] }), mesh(yumshoq(0.5, 0.13, 1.3), atlasM, { p: [-0.98, 0.585, 0.22] }), mesh(yumshoq(0.5, 0.13, 1.3), atlasM, { p: [0.98, 0.585, 0.22] }));
  const bolish = yumshoq(0.5, 0.2, 0.32);
  sori.add(mesh(bolish, atlasM, { p: [-0.68, 0.8, -0.86], r: [1.05, 0, 0.06] }), mesh(bolish, atlasM, { p: [0.68, 0.8, -0.86], r: [1.05, 0, -0.06] }));
  // Xontaxta
  const xt = new THREE.Group();
  xt.position.set(0, 0.52, 0.16);
  sori.add(xt);
  const dastM = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.9 });
  xt.add(mesh(new THREE.BoxGeometry(1.24, 0.06, 0.94), yogM, { p: [0, 0.24, 0] }), mesh(new THREE.BoxGeometry(1.16, 0.12, 0.86), oymaM, { p: [0, 0.16, 0] }), mesh(yumshoq(1.27, 0.022, 0.97), dastM, { p: [0, 0.281, 0] }));
  const hosh = rasm(512, 384, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = '#b3202f';
    x.lineWidth = 7;
    x.strokeRect(20, 20, w - 40, h - 40);
    for (let i = 0; i < 26; i++) for (const y of [44, h - 44]) {
      x.fillStyle = i % 2 ? '#1a6f8c' : '#b3202f';
      x.beginPath();
      x.moveTo(34 + i * 18, y - 9); x.lineTo(42 + i * 18, y); x.lineTo(34 + i * 18, y + 9); x.lineTo(26 + i * 18, y);
      x.fill();
    }
  });
  const hm = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshStandardMaterial({ map: hosh, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  hm.rotation.x = -Math.PI / 2;
  hm.position.y = 0.297;
  hm.receiveShadow = true;
  xt.add(hm);
  const sopT = rasm(1024, 256, paxta);
  const sopM = new THREE.MeshPhysicalMaterial({ map: sopT, roughness: 0.16, clearcoat: 1, side: THREE.DoubleSide });
  const lathe = (p, n = 40) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), n);
  const DY = 0.292;
  const choynak = new THREE.Group();
  choynak.position.set(-0.36, DY, 0.16);
  choynak.rotation.y = -0.5;
  choynak.add(mesh(lathe([[0.001, 0], [0.075, 0], [0.08, 0.012], [0.115, 0.045], [0.133, 0.095], [0.125, 0.145], [0.09, 0.185], [0.066, 0.2]]), sopM));
  choynak.add(mesh(yig([lathe([[0.07, 0.198], [0.062, 0.215], [0.03, 0.232], [0.001, 0.236]])], [new THREE.SphereGeometry(0.017, 14, 10), [0, 0.248, 0]], [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.11, 0.075, 0], [0.17, 0.09, 0], [0.19, 0.15, 0], [0.225, 0.19, 0]].map((p) => new THREE.Vector3(...p))), 20, 0.019, 10)], [new THREE.TorusGeometry(0.062, 0.011, 10, 24, Math.PI * 1.15), [-0.118, 0.12, 0], [0, 0, Math.PI * 0.43]]), new THREE.MeshPhysicalMaterial({ color: 0x123f9e, roughness: 0.16, clearcoat: 1 })));
  xt.add(choynak);
  const piyolaG = lathe([[0.001, 0.008], [0.03, 0.006], [0.032, 0], [0.036, 0.01], [0.06, 0.04], [0.074, 0.075], [0.071, 0.075], [0.056, 0.042], [0.001, 0.018]], 32);
  const choyM = new THREE.MeshPhysicalMaterial({ color: 0xb8641a, roughness: 0.05, clearcoat: 1 });
  for (const [x, z] of [[-0.12, 0.33], [0.24, 0.34], [-0.5, -0.12]]) xt.add(mesh(piyolaG, sopM, { p: [x, DY, z] }), mesh(new THREE.CircleGeometry(0.062, 28), choyM, { p: [x, DY + 0.054, z], r: [-Math.PI / 2, 0, 0], soya: false }));
  // Non: o'rtasi chekichlangan
  const nonG = lathe([[0.001, 0.022], [0.06, 0.024], [0.085, 0.034], [0.12, 0.062], [0.155, 0.06], [0.172, 0.035], [0.16, 0.008], [0.001, 0]], 44);
  const nonT = rasm(512, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    for (const [k, c] of [[0, '#c98a45'], [0.3, '#c98236'], [0.5, '#a9541a'], [0.72, '#d9964a'], [1, '#e8c48c']]) g.addColorStop(k, c);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const q = tasodif(4);
    for (let i = 0; i < 240; i++) {
      x.fillStyle = i % 2 ? 'rgba(255,240,205,.8)' : 'rgba(90,40,8,.4)';
      x.fillRect(q() * w, h * (0.25 + q() * 0.4), 3, 2);
    }
  });
  const nonM = new THREE.MeshStandardMaterial({ map: nonT, roughness: 0.75 });
  xt.add(mesh(nonG, nonM, { p: [0.42, DY, 0.08] }), mesh(nonG, nonM, { p: [0.44, DY + 0.052, 0.05], r: [0.06, 1, -0.04] }));
  const laganG = lathe([[0.001, 0.012], [0.1, 0.012], [0.11, 0], [0.13, 0.012], [0.22, 0.04], [0.235, 0.05], [0.22, 0.048], [0.12, 0.022], [0.001, 0.022]], 56);
  xt.add(mesh(laganG, sopM, { p: [0.02, DY, -0.1] }));
  const taom = new THREE.Group();
  taom.position.set(0.02, DY + 0.02, -0.1);
  xt.add(taom);
  function taomQoy(nom) {
    tozalash(taom);
    if (nom === 'osh') {
      const g = new THREE.IcosahedronGeometry(0.17, 5);
      const p = g.attributes.position;
      const c = [];
      const q = tasodif(3);
      const k = new THREE.Color();
      for (let i = 0; i < p.count; i += 3) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const sabzi = Math.sin(x * 60) * Math.cos(z * 52 + y * 30) > 0.45;
        k.set(sabzi ? 0xe87a1c : q() > 0.5 ? 0xf0cf83 : 0xe6b85e);
        for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b);
      }
      for (let i = 0; i < p.count; i++) {
        const n = 1 + 0.035 * Math.sin(p.getX(i) * 90 + p.getZ(i) * 70) + 0.025 * Math.sin(p.getY(i) * 110 + p.getX(i) * 40);
        p.setXYZ(i, p.getX(i) * n, Math.max(0, p.getY(i)) * 0.62 * n, p.getZ(i) * n);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      taom.add(mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true })));
      const got = new THREE.MeshStandardMaterial({ color: 0x7a3f1f, roughness: 0.6 });
      taom.add(mesh(yig(...[[0, 0.1, 0, 0.04], [0.05, 0.09, 0.03, 0.032], [-0.045, 0.092, 0.03, 0.034], [0.01, 0.092, -0.05, 0.03]].map(([x, y, z, k2]) => [new THREE.BoxGeometry(1, 0.8, 1, 3, 3, 3), [x, y, z], [x * 9, z * 20, y * 4], k2])), got));
      taom.add(mesh(new THREE.SphereGeometry(0.032, 18, 14), new THREE.MeshStandardMaterial({ color: 0xf3e6cd, roughness: 0.6 }), { p: [0.02, 0.135, 0.02], s: [1, 0.85, 1] }));
    } else if (nom === 'anor') {
      const am = new THREE.MeshPhysicalMaterial({ color: 0xb3122a, roughness: 0.38, clearcoat: 0.5 });
      const toj = new THREE.CylinderGeometry(0.026, 0.014, 0.034, 6, 1, true);
      for (const [x, y, z, k, a] of [[-0.075, 0.07, 0.03, 0.078, 0.3], [0.08, 0.066, 0.05, 0.074, -0.4], [0.0, 0.068, -0.085, 0.076, 0.1], [0.005, 0.175, 0, 0.07, 0.15]]) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.rotation.z = a;
        g.add(mesh(new THREE.SphereGeometry(k, 28, 20), am), mesh(toj, am, { p: [0, k + 0.008, 0] }));
        taom.add(g);
      }
    } else {
      taom.add(mesh(nonG, nonM, { s: 1.05 }), mesh(nonG, nonM, { p: [0.01, 0.055, 0.01], r: [0.03, 0.8, 0.05], s: 1 }), mesh(nonG, nonM, { p: [-0.01, 0.11, -0.01], r: [-0.05, 2, 0], s: 0.92 }));
    }
  }
  const bug = Array.from({ length: 6 }, (_, i) => {
    const n = nur(0xffffff, 0.14, 0.2);
    n.material.blending = THREE.NormalBlending;
    n.userData.f = i / 6;
    xt.add(n);
    return n;
  });
  const sk = tagSoya(3.6, 3, 0.4, '60,50,90');
  sk.position.set(-0.1, 0.03, HZ);
  scene.add(sk);

  /* ---------- Kaptarlar: bitta chizishda, qanot shaderda qoqiladi ---------- */
  const KN = 22;
  const tana = new THREE.SphereGeometry(1, 12, 8);
  tana.scale(0.09, 0.075, 0.22);
  const qanot = (yon) => {
    const g = new THREE.BufferGeometry();
    const p = [[0, 0, -0.09], [0.24, 0, -0.13], [0.52, 0, 0.04], [0.26, 0, 0.08], [0, 0, 0.1]].map(([x, y, z]) => [x * yon, y, z]);
    const t = yon > 0 ? [0, 3, 1, 1, 3, 2, 0, 4, 3] : [0, 1, 3, 1, 2, 3, 0, 3, 4];
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap((i) => p[i]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(t.length * 2).fill(0), 2));
    g.computeVertexNormals();
    return g;
  };
  const dum = new THREE.ConeGeometry(0.09, 0.2, 4);
  dum.rotateX(-Math.PI / 2);
  dum.scale(1, 0.15, 1);
  const kapG = yig([tana], [new THREE.SphereGeometry(0.06, 10, 8), [0, 0.05, -0.21]], [dum, [0, 0.01, 0.27]], [qanot(1)], [qanot(-1)]);
  const kapU = { t: { value: 0 } };
  const kaptar = new THREE.InstancedMesh(kapG, new THREE.ShaderMaterial({
    uniforms: kapU, side: THREE.DoubleSide,
    vertexShader: `uniform float t; varying float y; void main(){ vec3 p=position; float f=float(gl_InstanceID)*1.7; float w=max(0.0,abs(p.x)-0.06);
      float q=sin(t*13.0+f); p.y+=w*(q*1.05+0.25); p.x*=1.0-0.18*abs(q)*smoothstep(0.1,0.5,abs(p.x)); y=normal.y*0.5+0.5+w*q*0.6;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.0); }`,
    fragmentShader: `varying float y; void main(){ gl_FragColor=vec4(mix(vec3(0.66,0.62,0.76),vec3(1.0,0.97,0.93),clamp(y,0.0,1.0)),1.0);
      #include <colorspace_fragment>
      }`,
  }), KN);
  kaptar.frustumCulled = false;
  kaptar.visible = false;
  scene.add(kaptar);
  const kap = Array.from({ length: KN }, () => ({ a: r() * 0.9, b: r(), c: r(), k: 0.75 + r() * 0.5 }));
  let uchish = -1;
  const uchir = () => (uchish = calm ? -1 : 0);
  const kapV = new THREE.Vector3();
  const kapO = new THREE.Vector3();
  const kapYol = (k, t, v) => {
    const a = lerp(-0.3, 4.6, t);
    const rad = 1.2 + t * 7 + k.b * 1.6;
    return v.set(Math.cos(a) * rad * 0.62 - 0.4 + k.c * 1.2, 1.3 + t * 7.5 + k.c * 1.4 + Math.sin(t * 9 + k.b * 6) * 0.2, HZ - 1.2 - Math.sin(a) * rad * 0.6 - t * 3);
  };

  /* ---------- Qor yog'ishi ---------- */
  const qor1 = qorYogishi({ n: 420, quti: [9, 8, 8], markaz: [0, 3.6, 4.5], olcham: 0.045, tez: 0.55 });
  const qor2 = qorYogishi({ n: 560, quti: [11, 9, 14], markaz: [0, 4, HZ + 1.5], olcham: 0.04, tez: 0.5 });
  scene.add(qor1, qor2);

  /* ---------- Ism ---------- */
  const ismG = new THREE.Group();
  let ismY = 3.12;
  ismG.position.set(0, ismY, HZ + 0.8);
  scene.add(ismG);
  const ismM = new THREE.MeshPhysicalMaterial({ color: 0xffb53c, metalness: 1, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.08, envMapIntensity: 1.5, emissive: 0x7a3400, emissiveIntensity: 0.22, fog: false });
  let harflar = [];
  let ismTepa = 0;
  function ismQoy(matn) {
    tozalash(ismG);
    harflar = [];
    if (!matn) return;
    const x = hajmliIsm(SHRIFT, matn, ismM, { sig: 2.42, boy: 0.72, qalin: 0.16, faska: 0.026, faskaBoy: 0.045, qadam: 4, egri: 10, orasi: 0.03, maxQator: 13, burchak: 0.5, qavariq: 1.5 });
    ismTepa = new THREE.Box3().setFromObject(x.guruh).max.y;
    ismY = 3.12 + clamp(0.72 - x.boy) * 0.55; // kichik (uzun) ism daraxt va gumbazdan balandroq tursin
    ismG.position.y = ismY;
    ismG.add(x.guruh);
    harflar = x.harflar;
    harflar.forEach((h) => (h.visible = false));
  }

  /* ---------- Holat ---------- */
  let ichkarida = false;
  let osilgan = null;
  function ichkari(v) {
    ichkarida = v;
    quyoshJoyi(v ? HZ : 0);
    tosh.traverse((o) => o.isMesh && (o.castShadow = !v));
    qor1.visible = !v;
  }
  function yop() {
    tavaqa.forEach(({ o }) => (o.rotation.y = 0));
    tirqish.material.opacity = 0;
    kaptar.visible = false;
    uchish = -1;
    osilgan = null;
    tilakli.forEach((g) => {
      const { m, n } = g.userData;
      g.userData.uzilgan = false;
      g.add(m);
      m.position.set(0, 0, 0);
      m.rotation.set(0, 0, 0);
      m.scale.setScalar(0.15);
      m.visible = true;
      n.material.opacity = 0.22;
    });
    ichkari(false);
  }

  harKadr.add((t, dt) => {
    qor1.yur(t);
    qor2.yur(t);
    fonarNur.forEach((n, i) => (n.material.opacity = 0.52 + 0.08 * Math.sin(t * 7 + i * 2) * Math.sin(t * 3.1)));
    bug.forEach((n) => {
      const q = (t * 0.16 + n.userData.f) % 1;
      const b = n.userData.f * 6 < 3;
      n.position.set(b ? -0.17 + Math.sin(t + q * 4) * 0.02 : 0.02 + Math.sin(t * 0.8 + q * 5) * 0.03, (b ? 0.48 : 0.42) + q * 0.4, b ? 0.24 : -0.1);
      n.scale.setScalar(0.08 + q * 0.22);
      n.material.opacity = 0.3 * (1 - q) * silliq(clamp(q * 5));
    });
    tilakli.forEach((g, i) => {
      const { m, n, uzilgan } = g.userData;
      if (uzilgan) return;
      g.rotation.z = Math.sin(t * 1.1 + i) * 0.035;
      m.scale.setScalar(0.15 * (1 + 0.035 * Math.sin(t * 2.2 + i * 1.3)));
      n.material.opacity = 0.2 + 0.1 * Math.sin(t * 2.2 + i * 1.3);
    });
    if (osilgan) osilgan.rotation.y += dt * 0.9;
    if (!calm) ismG.position.y = ismY + Math.sin(t * 0.8) * 0.02;
    if (uchish >= 0) {
      uchish += dt / 7;
      kaptar.visible = uchish < 1.25;
      kapU.t.value = t;
      kap.forEach((k, i) => {
        const q = clamp((uchish - k.a * 0.16) / 1, 0, 1);
        kapYol(k, q, kapV);
        kapYol(k, q + 0.01, kapO);
        d.position.copy(kapV);
        d.up.set(0, 1, 0);
        d.lookAt(kapV.clone().multiplyScalar(2).sub(kapO));
        d.scale.setScalar(q <= 0.001 || q >= 0.999 ? 0 : k.k * silliq(clamp(q * 14)));
        d.updateMatrix();
        kaptar.setMatrixAt(i, d.matrix);
      });
      kaptar.instanceMatrix.needsUpdate = true;
      if (uchish > 1.3) uchish = -1;
    }
  });

  const HOVLI = { pos: [0, 1.95, -1.5], nishon: [0, 2.42, HZ] };
  return {
    s,
    uchir,
    tilakli,
    qoy({ ism, kim }) {
      const [kosh, at, tm] = ODAM[kim] || ODAM.qarindosh;
      const P = KOSHIN[kosh];
      koshinM.map?.dispose();
      koshinM.map = xaritala(rasm(1620, 2010, peshtoq(P, EN, BOY, false)), EN, BOY);
      koshinM.needsUpdate = true;
      arqonM.color.set(P.feruza);
      gumbazM.color.set(P.feruza);
      const chizT = (t, f) => {
        const c = t.image;
        f(c.getContext('2d'), c.width, c.height);
        t.needsUpdate = true;
      };
      const G = { fon: P.asos, yulduz: P.feruza, chiziq: P.oq, ichi: P.yorug, oltin: P.oltin };
      chizT(burjT, (x, w, h) => {
        x.fillStyle = '#d6b588';
        x.fillRect(0, 0, w, h);
        x.lineWidth = 26;
        for (let i = -6; i < 16; i++) {
          x.strokeStyle = i % 2 ? P.asos : P.feruza;
          x.beginPath();
          x.moveTo(0, i * 128);
          x.lineTo(w, i * 128 + 256);
          x.stroke();
          x.beginPath();
          x.moveTo(w, i * 128);
          x.lineTo(0, i * 128 + 256);
          x.stroke();
        }
        for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) {
          x.fillStyle = P.oq;
          x.save();
          x.translate(i * 128 + (j % 2) * 64, j * 64);
          x.rotate(Math.PI / 4);
          x.fillRect(-9, -9, 18, 18);
          x.restore();
        }
        girih(x, 0, 0, w, 90, 85, G);
        girih(x, 0, h - 90, w, 90, 85, G);
      });
      chizT(barabanT, (x, w, h) => {
        girih(x, 0, 0, w, h, 128, G);
        x.fillStyle = P.oq;
        x.fillRect(0, 0, w, 8);
        x.fillRect(0, h - 8, w, 8);
      });
      chizT(minT, (x, w, h) => {
        x.fillStyle = '#d3b083';
        x.fillRect(0, 0, w, h);
        for (let j = 0; j < 9; j++) {
          const y = j * 114;
          if (j % 2) girih(x, 0, y, w, 52, 51, G);
          else for (let i = 0; i < 9; i++) {
            x.fillStyle = i % 2 ? P.asos : P.feruza;
            x.beginPath();
            x.moveTo(i * 28.5, y + 52); x.lineTo(i * 28.5 + 14, y + 30); x.lineTo(i * 28.5 + 28, y + 52); x.lineTo(i * 28.5 + 14, y + 74);
            x.fill();
          }
        }
      });
      devorM.map?.dispose();
      devorM.map = rasm(2048, 284, devor(P));
      devorM.needsUpdate = true;
      atlasM.map?.dispose();
      atlasM.map = rasm(512, 512, atlas(ATLAS[at]));
      atlasM.needsUpdate = true;
      taomQoy(tm);
      ismQoy(ism);
      yop();
    },
    /** Taqillatish → eshik ochiladi → kamera hovliga kiradi */
    async och(tovush = {}) {
      const { kor } = s;
      kor.tezlik(1.5);
      kor.qoy({ pos: [0, 1.7, 5.2], nishon: [0, 1.95, 0] });
      await s.kut(0.5);
      for (let i = 0; i < 3; i++) {
        tovush.taq?.(i);
        await tween(0.3, (_, t) => tavaqa.forEach(({ halqa }) => (halqa.rotation.x = -Math.sin(t * Math.PI) * 0.6)), { ease: EASE.chiziq });
      }
      await s.kut(0.3);
      tovush.eshik?.();
      tween(2.6, (e, t) => (tirqish.material.opacity = 0.75 * Math.sin(Math.min(1, t * 1.3) * Math.PI) ** 0.8), { ease: EASE.chiziq });
      const e1 = tween(2.6, (e) => tavaqa.forEach(({ o, yon }) => (o.rotation.y = -yon * 1.78 * e)));
      await s.kut(1.1);
      kor.tezlik(1.05);
      kor.qoy({ pos: [0, 1.85, 0.4], nishon: [0, 1.9, HZ] });
      await s.kut(1.5);
      ichkari(true);
      kor.qoy(HOVLI);
      await e1;
      tovush.hovli?.();
      uchir();
      await Promise.all(harflar.map((h, i) => {
        const { x, y } = h.userData;
        const k = i * 0.1;
        s.kut(k).then(() => ((h.visible = true), tovush.harf?.(i)));
        return tween(1.15, (e, t) => {
          h.position.set(x, y - (1 - e) * 1.5, -(1 - e) * 2);
          h.rotation.y = (1 - EASE.chiq(t)) * Math.PI * 1.5;
          h.scale.setScalar(Math.max(0.001, e));
        }, { kut: k, ease: EASE.sakra });
      }));
      kor.tezlik(3.2);
    },
    /** Xurmo uziladi va kameraga yaqin suzib keladi */
    async uz(i) {
      const g = tilakli[i];
      const { m, n } = g.userData;
      if (osilgan && osilgan !== m) {
        const eski = osilgan;
        const y0 = eski.position.y;
        tween(0.6, (e) => {
          eski.position.y = y0 - e * 1.6;
          eski.scale.setScalar(0.2 * (1 - e * 0.6));
          if (e >= 1) eski.visible = false;
        }, { ease: EASE.kir });
      }
      osilgan = m;
      m.visible = true;
      if (!g.userData.uzilgan) {
        g.userData.uzilgan = true;
        scene.attach(m);
      }
      const a = m.position.clone();
      const v = s.camera.getWorldDirection(new THREE.Vector3());
      const b = s.camera.position.clone().addScaledVector(v, 3.4).add(new THREE.Vector3(0, -0.34, 0));
      const k0 = m.scale.x;
      await tween(1, (e, t) => {
        m.position.lerpVectors(a, b, e);
        m.position.y += Math.sin(t * Math.PI) * 0.25;
        m.scale.setScalar(lerp(k0, 0.2, e));
        n.material.opacity = lerp(0.3, 0.5, e);
      });
    },
    korinishlar: () => ({
      kirish: { pos: [0, 2.2, 16.6], nishon: [0, 4.35, 0] },
      bosh: HOVLI,
      xat: { pos: [0.6, 2.6, HZ + 3.7], nishon: [0, 0, HZ + 0.1] },
      tilak: { pos: [1.7, 2.3, HZ + 4.2], nishon: [DARAXT.x - 0.32, 2.5, DARAXT.z] },
      sanoq: { pos: [-0.5, 4.3, HZ - 3.2], nishon: [-2.05, 5.75, HZ - 14] },
      surat: { pos: [-1.5, 2.2, HZ + 6.4], nishon: [0.35, 1.6, HZ - 1] },
      oxiri: { pos: [0, 2.05, -0.9], nishon: [0, 2.85, HZ] },
      shot: { pos: [-1.9, 1.9, -2.6], nishon: [-1.7, 2.1, HZ] },
    }),
    bolim(q) {
      // Yaqindan qaralganda ism yo'lni to'smasin
      ismG.visible = q === 'bosh' || q === 'oxiri';
      if (q !== 'tilak' && osilgan) osilgan.visible = false;
      if (q === 'sanoq' || q === 'oxiri') uchir();
    },
    shot() {
      tavaqa.forEach(({ o, yon }) => (o.rotation.y = -yon * 1.78));
      ichkari(true);
      harflar.forEach((h) => (h.visible = true));
    },
    tepa: () => [0, ismY + ismTepa, HZ + 0.8],
    get ichkarida() {
      return ichkarida;
    },
  };
}
