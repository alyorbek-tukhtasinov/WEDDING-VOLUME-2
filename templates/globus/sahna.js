// «Qor globusi» sahnasi: kaminli xonada stol ustida shisha shar. Ichida — qorli tun, chirog'i yoniq uy, archa va qorbobolar
// (kimligi «Kimga?» tanloviga bog'liq). Shar silkitilsa ko'tariladi, qor bo'ron bo'lib aylanadi va sekin yotadi.
import * as THREE from 'three';
import { createSahna, clamp, lerp, silliq, EASE, tasodif } from '../_ny3d/sahna.js';
import { rasm, nur, chiroqlar, tagSoya, qorli, donador, hajmliIsm, yig, mesh, tozalash, toCreasedNormals, archaGeo } from '../_ny3d/buyum.js';
import SHRIFT from './fonts/ism.json';
import XONA from './xona.jpg';

const M = new THREE.Vector3(0, 1.62, 0); // shar markazi
/** Qorbobolar guruhi va yuragi: odamga qarab */
const GURUH = { sevgilim: 'juft', jufti: 'juft', onam: 'oila', otam: 'oila', otaona: 'oila', buvibobo: 'oila', qarindosh: 'oila', akauka: 'oyin', opasingil: 'oyin', dost: 'oyin', hamkasb: 'sovga' };
/** Shar ichidagi yer balandligi (shar markaziga nisbatan) */
const yer = (x, z) => -0.47 + (0.055 * Math.cos(x * 3.1 + 0.6) * Math.cos(z * 2.7) + 0.018 * Math.sin(x * 9 + z * 6)) * clamp(1.25 - 1.45 * (x * x + z * z)) - 0.06 * (x * x + z * z);

function yogoch() {
  const chiz = (rang) => (x, w, h) => {
    const r = tasodif(5);
    const n = 5;
    for (let p = 0; p < n; p++) {
      const y0 = (p * h) / n;
      const t = 0.8 + r() * 0.35;
      x.fillStyle = rang ? `rgb(${74 * t},${41 * t},${24 * t})` : `rgb(${120 * t},${120 * t},${120 * t})`;
      x.fillRect(0, y0, w, h / n);
      for (let i = 0; i < 130; i++) {
        const y = y0 + r() * (h / n);
        const a = r() * 0.17;
        x.strokeStyle = r() > 0.35 ? `rgba(18,7,2,${a})` : `rgba(${rang ? '190,120,70' : '255,255,255'},${a * 0.8})`;
        x.lineWidth = 0.6 + r() * 2.2;
        x.beginPath();
        const f = r() * 6;
        for (let k = 0; k <= 16; k++) x.lineTo((k * w) / 16, y + Math.sin(k * 0.7 + f) * 3.2 + Math.sin(k * 0.23 + f) * 5);
        x.stroke();
      }
      x.fillStyle = 'rgba(8,3,1,.75)';
      x.fillRect(0, y0, w, 3);
    }
  };
  return { map: rasm(1024, 1024, chiz(true), { takror: [2.2, 1.5] }), rel: rasm(1024, 1024, chiz(false), { rang: false, takror: [2.2, 1.5] }) };
}

function qorbobo(olcham, { shapka = 0x23263a, sharf = 0xd23a3a, qol = 0.5, ayol = false } = {}) {
  const g = new THREE.Group();
  const oq = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.85, bumpMap: donador(8, 128), bumpScale: 0.6 });
  g.add(mesh(yig([new THREE.SphereGeometry(0.5, 28, 20), [0, 0.42, 0], [0, 0, 0], [1, 0.9, 1]], [new THREE.SphereGeometry(0.36, 28, 20), [0, 1.03, 0]], [new THREE.SphereGeometry(0.27, 28, 20), [0, 1.52, 0]]), oq));
  const qora = new THREE.MeshStandardMaterial({ color: 0x14151c, roughness: 0.5 });
  const t = new THREE.SphereGeometry(0.032, 10, 8);
  g.add(mesh(yig([t, [-0.09, 1.6, 0.245]], [t, [0.09, 1.6, 0.245]], [t, [0, 1.15, 0.34]], [t, [0, 1.0, 0.355]], ...[-2, -1, 0, 1, 2].map((i) => [t, [i * 0.045, 1.42 + i * i * 0.009, 0.25], [0, 0, 0], 0.55])), qora, { soya: false }));
  g.add(mesh(new THREE.ConeGeometry(0.04, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xff7a24, roughness: 0.6 }), { p: [0, 1.53, 0.37], r: [Math.PI / 2, 0, 0] }));
  const sh = new THREE.MeshStandardMaterial({ color: sharf, roughness: 0.9 });
  g.add(mesh(yig([new THREE.TorusGeometry(0.235, 0.07, 10, 26), [0, 1.3, 0], [Math.PI / 2, 0, 0]], [new THREE.BoxGeometry(0.13, 0.42, 0.05), [0.14, 1.08, 0.33], [-0.18, 0.2, 0.12]]), sh));
  const s = new THREE.MeshStandardMaterial({ color: shapka, roughness: 0.75 });
  g.add(ayol
    ? mesh(yig([new THREE.SphereGeometry(0.285, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), [0, 1.6, -0.02]], [new THREE.TorusGeometry(0.28, 0.05, 8, 26), [0, 1.61, -0.02], [Math.PI / 2, 0, 0]], [new THREE.SphereGeometry(0.09, 12, 10), [0, 1.93, -0.02]]), s)
    : mesh(yig([new THREE.CylinderGeometry(0.2, 0.21, 0.32, 24), [0, 1.9, -0.02]], [new THREE.CylinderGeometry(0.33, 0.33, 0.035, 28), [0, 1.74, -0.02]]), s));
  const shox = new THREE.MeshStandardMaterial({ color: 0x4a2e1c, roughness: 1 });
  const b = new THREE.CylinderGeometry(0.018, 0.026, 0.62, 6);
  g.add(mesh(yig([b, [-0.52, 1.16, 0.04], [0, 0, 1.1 - qol]], [b, [0.52, 1.16, 0.04], [0, 0, -1.1 + qol]]), shox));
  g.scale.setScalar(olcham);
  return g;
}

function yurakShakl(k = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5 * k);
  s.bezierCurveTo(-0.75 * k, 0.02 * k, -0.5 * k, 0.58 * k, 0, 0.24 * k);
  s.bezierCurveTo(0.5 * k, 0.58 * k, 0.75 * k, 0.02 * k, 0, -0.5 * k);
  return s;
}

/** Shishada aks etadigan xona: deraza, kamin, gulchiroqlar (equirect kanvas) */
const aksRasmi = () =>
  rasm(1024, 512, (x, w, h) => {
    x.fillStyle = '#020203';
    x.fillRect(0, 0, w, h);
    const dog = (cx, cy, r, c) => {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(cx - r, cy - r, r * 2, r * 2);
    };
    dog(150, 300, 190, 'rgba(255,120,30,.75)');
    dog(900, 260, 170, 'rgba(255,170,80,.35)');
    x.filter = 'blur(2.5px)';
    x.fillStyle = 'rgba(205,225,255,.95)';
    for (const [a, b] of [[418, 118], [446, 118], [418, 152], [446, 152]]) x.fillRect(a, b, 24, 30);
    x.filter = 'blur(1.5px)';
    const r = tasodif(4);
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `rgba(255,${190 + r() * 50},${110 + r() * 70},${0.5 + r() * 0.5})`;
      x.beginPath();
      x.arc(820 + r() * 170, 130 + r() * 220, 2 + r() * 4, 0, 7);
      x.fill();
    }
    x.filter = 'none';
  });

export function createGlobus({ root, calm }) {
  const s = createSahna({ root, calm, fon: 0x0b0a0c, yorqinlik: 1.12, fov: 35, enFov: 21.5 });
  const { scene, harKadr, tween } = s;
  const r = tasodif(21);

  s.muhit((e) => {
    e.background = new THREE.Color(0x0d0a0a);
    const p = (rang, k, o, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(rang).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...o);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
    p(0xff8a3a, 9, [-7, 0.5, 2], 4, 3);
    p(0xffd9a0, 6, [2, 7, 4], 5, 3);
    p(0x7fa8ff, 1.6, [1, 3, -8], 3, 5);
    p(0xffb870, 1.7, [0, 3.4, 9], 14, 5);
    p(0xffe9c4, 5, [-3.5, 1.4, 8], 2.2, 5);
    p(0xffc070, 3, [7, 2, -1], 3, 6);
    p(0xfff1dc, 5, [3, 3, 8], 1.2, 3.4);
    p(0x2a1509, 1, [0, -6, 0], 20, 20);
  }, 0.02);

  /* ---------- Xona ---------- */
  const xona = new THREE.TextureLoader().load(XONA);
  xona.colorSpace = THREE.SRGBColorSpace;
  xona.wrapS = THREE.MirroredRepeatWrapping;
  xona.repeat.x = 5;
  xona.offset.x = -2; // o'rtadagi nusxa to'g'ri turadi
  const devor = new THREE.Mesh(new THREE.PlaneGeometry(48, 17), new THREE.MeshBasicMaterial({ map: xona, toneMapped: false, color: 0xe8e0dc }));
  devor.position.set(0, 1.55, -9);
  scene.add(devor);
  // Xonadagi chiroqlar — yirik, xira doiralar
  const dogT = rasm(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(0.8, 'rgba(255,255,255,.7)');
    g.addColorStop(0.92, 'rgba(255,255,255,.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  });
  const doglar = [];
  for (let g = 0; g < 4; g++) {
    const p = [];
    for (let i = 0; i < 12; i++) p.push(new THREE.Vector3(i % 3 ? 1.3 + r() * 2.6 : -4 + r() * 2, i % 3 ? 0.6 + r() * 5 : 3.6 + r() * 1.2, -8 + r() * 1.5));
    const m = new THREE.Points(new THREE.BufferGeometry().setFromPoints(p), new THREE.PointsMaterial({ map: dogT, size: 0.26 + g * 0.12, color: [0xffb04a, 0xffd48a, 0xff7a3a, 0xffe6bd][g], transparent: true, opacity: 0.32 - g * 0.05, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.userData = { o: m.material.opacity, f: g * 1.7, v: 0.5 + g * 0.2 };
    doglar.push(m);
    scene.add(m);
  }

  /* ---------- Yorug'lik ---------- */
  const asosiy = new THREE.DirectionalLight(0xffd3a0, 2.1);
  asosiy.position.set(-3.2, 5.5, 4.2);
  asosiy.castShadow = true;
  asosiy.shadow.mapSize.set(2048, 2048);
  Object.assign(asosiy.shadow.camera, { left: -2.6, right: 2.6, top: 3.2, bottom: -2, near: 1, far: 14 });
  asosiy.shadow.radius = 5;
  asosiy.shadow.bias = -0.0006;
  asosiy.shadow.normalBias = 0.02;
  scene.add(asosiy, new THREE.HemisphereLight(0xb09890, 0x2a1408, 0.35));

  /* ---------- Stol ---------- */
  const y = yogoch();
  const etak = rasm(8, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#000');
    g.addColorStop(0.24, '#fff');
    g.addColorStop(1, '#fff');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }, { rang: false });
  const stol = new THREE.Mesh(new THREE.PlaneGeometry(16, 11), new THREE.MeshStandardMaterial({ map: y.map, bumpMap: y.rel, bumpScale: 1.4, roughness: 0.8, roughnessMap: y.rel, transparent: true, alphaMap: etak, envMapIntensity: 0.4 }));
  stol.rotation.x = -Math.PI / 2;
  stol.position.z = 1.2;
  stol.receiveShadow = true;
  scene.add(stol);
  const soya = tagSoya(3.5, 3.5, 0.85);
  soya.position.y = 0.004;
  scene.add(soya);

  /* ---------- Shar: taglik, shisha, ichki dunyo ---------- */
  const shar = new THREE.Group();
  scene.add(shar);
  const oltin = new THREE.MeshStandardMaterial({ color: 0xf0b45a, metalness: 1, roughness: 0.24 });
  const prof = [[0, 0], [1.02, 0], [1.05, 0.05], [1.05, 0.13], [0.99, 0.18], [0.94, 0.2], [0.9, 0.26], [0.85, 0.4], [0.82, 0.55], [0.84, 0.62], [0.88, 0.65], [0.88, 0.72], [0.84, 0.76], [0.72, 0.76]].map((p) => new THREE.Vector2(...p));
  const tagY = rasm(1024, 256, (x, w, h) => {
    const q = tasodif(8);
    x.fillStyle = '#5a2413';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      x.fillStyle = q() > 0.5 ? `rgba(24,6,2,${q() * 0.3})` : `rgba(190,92,46,${q() * 0.18})`;
      x.fillRect(0, q() * h, w, 0.6 + q() * 2.4);
    }
  });
  shar.add(mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshPhysicalMaterial({ map: tagY, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.14 })));
  const halqa = (rad, q, b) => mesh(new THREE.TorusGeometry(rad, q, 14, 96), oltin, { p: [0, b, 0], r: [Math.PI / 2, 0, 0] });
  shar.add(halqa(0.99, 0.022, 0.185), halqa(0.8, 0.045, 0.8), halqa(0.885, 0.014, 0.685));
  // Taglikdagi oltin yulduzchalar kamari
  const yul = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035), oltin, 28);
  const d = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const k = i % 2 ? 0.6 : 1;
    d.position.set(Math.sin(a) * 0.845, 0.46, Math.cos(a) * 0.845);
    d.rotation.set(0, a, 0);
    d.scale.set(k, k * 1.5, k * 0.6);
    d.updateMatrix();
    yul.setMatrixAt(i, d.matrix);
  }
  shar.add(yul);

  const aks = aksRasmi();
  aks.wrapS = THREE.RepeatWrapping;
  const sharG = new THREE.SphereGeometry(1, 96, 64);
  const ichU = { x: { value: xona }, ich: { value: 0 }, dengiz: { value: new THREE.Vector2(1, 1) } };
  const orqa = new THREE.Mesh(sharG, new THREE.ShaderMaterial({
    uniforms: ichU, side: THREE.BackSide,
    vertexShader: 'varying vec3 n; varying vec3 p; void main(){ n=normalMatrix*normal; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    // Suvli shar orqasidagi xonani teskari ko'rsatadi; ustidan tungi osmon
    fragmentShader: `uniform sampler2D x; uniform float ich; varying vec3 n; varying vec3 p;
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 m=normalize(n); vec2 u=vec2(0.5-m.x*-0.42, 0.42+m.y*-0.3);
        vec3 room=texture2D(x,vec2(u.x,u.y)).rgb; room*=room*1.5;
        float t=smoothstep(-0.45,0.95,p.y);
        vec3 osmon=mix(vec3(0.115,0.17,0.37),vec3(0.008,0.018,0.07),t);
        osmon+=vec3(0.22,0.12,0.16)*smoothstep(0.35,-0.35,p.y)*0.7;
        vec2 g=vec2(atan(p.x,p.z)*22.0,p.y*22.0); vec2 c=floor(g); float s=h(c);
        vec2 f=fract(g)-0.5-0.3*(vec2(h(c+3.1),h(c+7.7))-0.5);
        osmon+=step(0.86,s)*smoothstep(0.12,0.0,length(f))*smoothstep(0.05,0.5,p.y)*vec3(0.8,0.88,1.0)*(s-0.8)*4.0;
        vec3 k=mix(osmon+room*0.55*(1.0-ich), osmon, ich);
        float qir=1.0-abs(m.z); k*=mix(1.0-0.6*pow(qir,3.0),1.0,ich);
        gl_FragColor=vec4(k,1.0);
        #include <colorspace_fragment>
      }`,
  }));
  orqa.position.copy(M);
  shar.add(orqa);
  const old = new THREE.Mesh(sharG, new THREE.ShaderMaterial({
    uniforms: { a: { value: aks }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 w=modelMatrix*vec4(position,1.0); n=mat3(modelMatrix)*normal; v=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D a; uniform float k; varying vec3 n; varying vec3 v;
      vec3 e(vec3 r){ return texture2D(a, vec2(atan(r.x,r.z)/6.28318+0.5, 0.5+asin(clamp(r.y,-1.0,1.0))/3.14159)).rgb; }
      void main(){ vec3 N=normalize(n), V=normalize(v); float c=clamp(-dot(N,V),0.0,1.0); float f=pow(1.0-c,4.0);
        vec3 r=reflect(V,N); vec3 q=e(r); q*=q;
        vec3 ic=e(reflect(V,-N*vec3(1.0,0.75,1.0))); // ichki yuzadan ikkinchi, xira aks
        vec3 o=q*(0.34+f*1.5)+ic*ic*0.05;
        float hal=smoothstep(0.34,0.06,c); o+=vec3(1.0,0.72,0.45)*hal*0.2*smoothstep(-0.2,-0.9,N.x)+vec3(0.55,0.7,1.0)*hal*0.16*smoothstep(0.1,0.9,N.y);
        float al=clamp(hal*0.32,0.0,1.0);
        gl_FragColor=vec4(o*k,al*k);
        #include <colorspace_fragment>
      }`,
  }));
  old.position.copy(M);
  old.renderOrder = 20;
  shar.add(old);

  const dunyo = new THREE.Group();
  dunyo.position.copy(M);
  shar.add(dunyo);

  // Qorli yer
  const yg = new THREE.CircleGeometry(0.945, 72, 0, Math.PI * 2);
  const halqalar = [];
  for (let i = 1; i <= 26; i++) halqalar.push(i / 26);
  const yp = [];
  const yi = [];
  for (let i = 0; i <= 26; i++) for (let j = 0; j <= 72; j++) {
    const a = (j / 72) * Math.PI * 2;
    const q = (i / 26) * 0.85;
    yp.push(Math.cos(a) * q, yer(Math.cos(a) * q, Math.sin(a) * q), Math.sin(a) * q);
  }
  for (let i = 0; i < 26; i++) for (let j = 0; j < 72; j++) {
    const a = i * 73 + j;
    yi.push(a, a + 1, a + 73, a + 1, a + 74, a + 73);
  }
  yg.dispose();
  const yerG = new THREE.BufferGeometry();
  yerG.setAttribute('position', new THREE.Float32BufferAttribute(yp, 3));
  yerG.setAttribute('uv', new THREE.Float32BufferAttribute(yp.flatMap((_, i) => (i % 3 ? [] : [yp[i], yp[i + 2]])), 2));
  yerG.setIndex(yi);
  yerG.computeVertexNormals();
  const qorM = new THREE.MeshStandardMaterial({ color: 0xe4ecff, roughness: 0.9, bumpMap: donador(4), bumpScale: 1.1, envMapIntensity: 0.6 });
  dunyo.add(mesh(yerG, qorM, { soya: false }));
  // Yer ostidagi qor qatlami shishaga tegib turadi
  const tub = Math.acos(-0.52);
  dunyo.add(mesh(new THREE.SphereGeometry(0.988, 72, 16, 0, Math.PI * 2, tub, Math.PI * 0.86 - tub), new THREE.MeshStandardMaterial({ color: 0xb9caf0, roughness: 0.75, bumpMap: donador(4), bumpScale: 2, emissive: 0x1a2a5a, emissiveIntensity: 0.35 }), { soya: false }));

  // Uy
  const uy = new THREE.Group();
  const taxta = rasm(256, 128, (x, w) => {
    const q = tasodif(3);
    for (let i = 0; i < 8; i++) {
      const g = x.createLinearGradient(0, i * 16, 0, i * 16 + 16);
      g.addColorStop(0, '#8d532c');
      g.addColorStop(0.45, '#a9683a');
      g.addColorStop(1, '#4a2612');
      x.fillStyle = g;
      x.fillRect(0, i * 16, w, 16);
      for (let k = 0; k < 14; k++) {
        x.fillStyle = `rgba(40,16,6,${q() * 0.35})`;
        x.fillRect(q() * w, i * 16 + 3 + q() * 10, 20 + q() * 60, 1);
      }
    }
  });
  const old2 = new THREE.Shape([[-0.27, 0], [0.27, 0], [0.27, 0.24], [0, 0.46], [-0.27, 0.24]].map((p) => new THREE.Vector2(...p)));
  const devorG = new THREE.ExtrudeGeometry(old2, { depth: 0.44, bevelEnabled: false });
  devorG.translate(0, 0, -0.22);
  devorG.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 2));
  taxta.wrapS = taxta.wrapT = THREE.RepeatWrapping;
  uy.add(mesh(devorG, new THREE.MeshStandardMaterial({ map: taxta, roughness: 0.85, bumpMap: taxta, bumpScale: 1.2 })));
  const tom = (qalin, chiq2, k) => {
    const q = new THREE.Shape();
    const e = 0.36 + chiq2;
    q.moveTo(-e, 0.165);
    q.lineTo(0, 0.462);
    q.lineTo(e, 0.165);
    q.quadraticCurveTo(e + 0.02 * k, 0.165 + qalin * 0.6, e - 0.015, 0.165 + qalin);
    q.quadraticCurveTo(0.12, 0.44 + qalin * 0.9, 0, 0.462 + qalin * 1.05);
    q.quadraticCurveTo(-0.12, 0.44 + qalin * 0.9, -e + 0.015, 0.165 + qalin);
    q.quadraticCurveTo(-e - 0.02 * k, 0.165 + qalin * 0.6, -e, 0.165);
    const g = new THREE.ExtrudeGeometry(q, { depth: 0.54 + chiq2, bevelEnabled: true, bevelSize: 0.012 * k, bevelThickness: 0.022 * k, bevelSegments: 4, curveSegments: 8 });
    g.translate(0, 0, -(0.54 + chiq2) / 2);
    return g;
  };
  uy.add(mesh(tom(0.03, 0, 0.3), new THREE.MeshStandardMaterial({ color: 0x5a2f1b, roughness: 0.9 })));
  uy.add(mesh(tom(0.085, 0.012, 1).translate(0, 0.022, 0), qorM));
  uy.add(mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), new THREE.MeshStandardMaterial({ color: 0x8c4a3c, roughness: 0.95 }), { p: [0.16, 0.46, -0.08] }), mesh(new THREE.SphereGeometry(0.062, 16, 10), qorM, { p: [0.16, 0.6, -0.08], s: [1, 0.55, 1] }));
  const derazaT = rasm(128, 128, (x) => {
    const g = x.createRadialGradient(64, 78, 6, 64, 70, 90);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.5, '#ffc255');
    g.addColorStop(1, '#e07a1c');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(190,70,30,.45)';
    x.beginPath();
    x.moveTo(0, 0); x.quadraticCurveTo(44, 30, 14, 128); x.lineTo(0, 128); x.moveTo(128, 0); x.quadraticCurveTo(84, 30, 114, 128); x.lineTo(128, 128);
    x.fill();
    x.strokeStyle = '#3a1a0c';
    x.lineWidth = 14;
    x.strokeRect(0, 0, 128, 128);
    x.lineWidth = 7;
    x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 128); x.moveTo(0, 60); x.lineTo(128, 60); x.stroke();
  });
  const derazaM = new THREE.MeshBasicMaterial({ map: derazaT, color: new THREE.Color(1.5, 1.4, 1.25) });
  const dz = (p, ry, k = 0.12) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(k, k), derazaM);
    m.position.set(...p);
    m.rotation.y = ry;
    uy.add(m);
    const n = nur(0xffa040, k * 4.2, 0.5);
    n.position.set(p[0] + Math.sin(ry) * 0.03, p[1], p[2] + Math.cos(ry) * 0.03);
    uy.add(n);
  };
  dz([-0.15, 0.15, 0.222], 0);
  dz([0.15, 0.15, 0.222], 0);
  dz([0, 0.33, 0.222], 0, 0.085);
  dz([-0.272, 0.14, 0], -Math.PI / 2);
  dz([0.272, 0.14, 0.04], Math.PI / 2);
  uy.add(mesh(new THREE.BoxGeometry(0.1, 0.19, 0.015), new THREE.MeshStandardMaterial({ color: 0x9c2f24, roughness: 0.6 }), { p: [0, 0.095, 0.225] }));
  uy.add(mesh(new THREE.TorusGeometry(0.026, 0.009, 8, 20), new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.9 }), { p: [0, 0.14, 0.236], soya: false }));
  uy.position.set(-0.24, yer(-0.24, -0.18) - 0.01, -0.2);
  uy.rotation.y = 0.32;
  uy.scale.setScalar(0.95);
  dunyo.add(uy);
  const uyNur = new THREE.PointLight(0xffa24a, 0.5, 1.4, 1.6);
  uyNur.position.set(-0.13, yer(0, 0.1) + 0.2, 0.16);
  dunyo.add(uyNur);
  const oyNur = new THREE.PointLight(0x9fbcff, 1.5, 3, 1.2);
  oyNur.position.set(0.45, 0.82, 0.35);
  dunyo.add(oyNur);
  // Mo'ri tutuni
  const tutun = Array.from({ length: 7 }, (_, i) => {
    const n = nur(0xb9c6e6, 0.1, 0.2);
    n.material.blending = THREE.NormalBlending;
    n.userData.f = i / 7;
    dunyo.add(n);
    return n;
  });

  // Archalar
  const barg = qorli(new THREE.MeshStandardMaterial({ color: 0x1c5a3c, roughness: 0.9, side: THREE.DoubleSide }), { chegara: 0.71, miqdor: 0.95, masshtab: 17 });
  const ag = archaGeo(6, 2);
  const joy = [[0.62, -0.42, 0.42], [0.38, -0.66, 0.5], [0.08, -0.74, 0.4], [-0.62, -0.42, 0.44], [-0.72, -0.05, 0.3], [-0.38, -0.7, 0.36], [0.76, -0.1, 0.3], [-0.6, 0.35, 0.2], [0.72, 0.24, 0.22]];
  const orm = new THREE.InstancedMesh(ag, barg, joy.length);
  joy.forEach(([x, z, k], i) => {
    d.position.set(x, yer(x, z) - 0.03, z);
    d.rotation.set(0, i * 1.7, 0);
    d.scale.setScalar(k);
    d.updateMatrix();
    orm.setMatrixAt(i, d.matrix);
  });
  orm.castShadow = orm.receiveShadow = true;
  dunyo.add(orm);
  const bosh = new THREE.Group();
  bosh.position.set(0.3, yer(0.3, -0.12) - 0.02, -0.12);
  bosh.scale.setScalar(0.66);
  bosh.add(mesh(ag, barg), mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 1 }), { p: [0, 0.06, 0] }));
  const np = [];
  for (let i = 0; i < 74; i++) {
    const t = i / 74;
    const a = t * Math.PI * 2 * 6.2;
    const q = lerp(0.43, 0.05, t);
    np.push(new THREE.Vector3(Math.cos(a) * q, 0.14 + t * 1.08, Math.sin(a) * q));
  }
  const gul = chiroqlar(np, [0xffd27a, 0xff6a4a, 0xffe8b8, 0x6fd0ff, 0xffb040], 0.075);
  bosh.add(gul);
  const yulduzS = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const q = i % 2 ? 0.045 : 0.105;
    yulduzS[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  const yulduz = mesh(new THREE.ExtrudeGeometry(yulduzS, { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xffd060, metalness: 0.9, roughness: 0.2, emissive: 0xffa020, emissiveIntensity: 0.9 }), { p: [0, 1.4, 0] });
  const yulduzNur = nur(0xffc860, 0.75, 0.9);
  yulduzNur.position.set(0, 1.41, 0.04);
  bosh.add(yulduz, yulduzNur);
  dunyo.add(bosh);
  // Fonar
  const fonar = new THREE.Group();
  const cho = new THREE.MeshStandardMaterial({ color: 0x1b1d24, metalness: 0.7, roughness: 0.45 });
  fonar.add(mesh(yig([new THREE.CylinderGeometry(0.009, 0.013, 0.4, 10), [0, 0.2, 0]], [new THREE.CylinderGeometry(0.03, 0.035, 0.03, 12), [0, 0.015, 0]], [new THREE.ConeGeometry(0.045, 0.04, 6), [0, 0.5, 0]], [new THREE.CylinderGeometry(0.028, 0.02, 0.012, 6), [0, 0.4, 0]]), cho));
  fonar.add(mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.07, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.25, 0.65) }), { p: [0, 0.443, 0], soya: false }));
  const fn = nur(0xffb050, 0.42, 0.85);
  fn.position.y = 0.45;
  fonar.add(fn);
  fonar.position.set(0.56, yer(0.56, 0.22), 0.22);
  dunyo.add(fonar);

  /* ---------- Odamga qarab o'zgaradigan qism ---------- */
  const odam = new THREE.Group();
  dunyo.add(odam);
  let yurak = null;
  function odamQoy(kim) {
    tozalash(odam);
    yurak = null;
    const qoy = (o, x, z, ry = 0) => {
      o.position.set(x, yer(x, z) - 0.012, z);
      o.rotation.y = ry;
      odam.add(o);
    };
    const g = GURUH[kim] || 'oila';
    if (g === 'juft') {
      qoy(qorbobo(0.165, { sharf: 0xd8323c, qol: 0.75 }), 0.03, 0.42, 0.32);
      qoy(qorbobo(0.15, { sharf: 0xf0b0b8, shapka: 0xd8323c, ayol: true, qol: 0.75 }), 0.21, 0.42, -0.32);
      yurak = mesh(toCreasedNormals(new THREE.ExtrudeGeometry(yurakShakl(0.12), { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 5, curveSegments: 16 }), 1), new THREE.MeshPhysicalMaterial({ color: 0xe01f38, roughness: 0.2, clearcoat: 1, emissive: 0x8a0a1c, emissiveIntensity: 0.6 }), { p: [0.12, -0.03, 0.42], soya: false });
      const n = nur(0xff4a5c, 0.32, 0.5);
      yurak.add(n);
      odam.add(yurak);
    } else if (g === 'oila') {
      qoy(qorbobo(0.17, { sharf: 0x2f6fae, qol: 0.5 }), 0.0, 0.4, 0.15);
      qoy(qorbobo(0.15, { sharf: 0xe0a030, shapka: 0xb8323c, ayol: true, qol: 0.5 }), 0.19, 0.42, -0.1);
      qoy(qorbobo(0.095, { sharf: 0xd8323c, shapka: 0x2f8a5a, ayol: true, qol: 0.95 }), 0.1, 0.56, 0);
    } else if (g === 'oyin') {
      qoy(qorbobo(0.2, { sharf: 0x2aa0a0, qol: 1.25 }), 0.03, 0.42, 0.1);
      const qizil = new THREE.MeshStandardMaterial({ color: 0xc8302c, roughness: 0.5 });
      const chana = mesh(yig([new THREE.BoxGeometry(0.11, 0.012, 0.24), [0, 0.05, 0]], [new THREE.BoxGeometry(0.012, 0.012, 0.3), [-0.045, 0.012, 0.01]], [new THREE.BoxGeometry(0.012, 0.012, 0.3), [0.045, 0.012, 0.01]], [new THREE.TorusGeometry(0.045, 0.006, 6, 12, Math.PI), [0, 0.055, 0.14], [0, 0, 0]], ...[-0.045, 0.045].flatMap((x) => [-0.08, 0.08].map((z) => [new THREE.BoxGeometry(0.01, 0.04, 0.01), [x, 0.03, z]]))), qizil);
      qoy(chana, 0.27, 0.5, -0.7);
      for (const [x, z] of [[-0.14, 0.56], [-0.1, 0.6], [-0.17, 0.61], [-0.135, 0.585]]) qoy(mesh(new THREE.SphereGeometry(0.026, 14, 10), qorM), x, z);
      odam.children.at(-1).position.y += 0.04;
    } else {
      qoy(qorbobo(0.17, { sharf: 0x2f5fae, qol: 0.6 }), -0.02, 0.44, 0.15);
      [[0.2, 0.36, 0.1, 0x2f5fae], [0.32, 0.28, 0.08, 0xe8eef8], [0.28, 0.44, 0.065, 0xc8302c]].forEach(([x, z, k, rang], i) => {
        const q = new THREE.Group();
        q.add(mesh(new THREE.BoxGeometry(k, k, k), new THREE.MeshStandardMaterial({ color: rang, roughness: 0.35 }), { p: [0, k / 2, 0] }));
        q.add(mesh(yig([new THREE.BoxGeometry(k * 1.02, k * 1.02, k * 0.18), [0, k / 2, 0]], [new THREE.BoxGeometry(k * 0.18, k * 1.02, k * 1.02), [0, k / 2, 0]], [new THREE.TorusGeometry(k * 0.16, k * 0.045, 6, 14), [-k * 0.16, k * 1.1, 0], [0, 0, 0.5]], [new THREE.TorusGeometry(k * 0.16, k * 0.045, 6, 14), [k * 0.16, k * 1.1, 0], [0, 0, -0.5]]), oltin));
        qoy(q, x, z, i * 0.6);
      });
    }
  }

  /* ---------- Shar ichidagi qor ---------- */
  const N = 1100;
  const qp = new Float32Array(N * 3);
  const qv = new Float32Array(N * 3);
  const qc = new Float32Array(N * 3);
  const yotgan = new Uint8Array(N);
  const yer2 = (i) => {
    const a = r() * Math.PI * 2;
    const q = Math.sqrt(r()) * 0.83;
    qp[i * 3] = Math.cos(a) * q;
    qp[i * 3 + 2] = Math.sin(a) * q;
    qp[i * 3 + 1] = yer(qp[i * 3], qp[i * 3 + 2]) + 0.006;
  };
  for (let i = 0; i < N; i++) {
    yer2(i);
    yotgan[i] = 1;
    if (i % 9 === 0) qc.set([1, 0.74, 0.28], i * 3);
    else qc.set([0.95, 0.98, 1], i * 3);
  }
  const qg = new THREE.BufferGeometry();
  qg.setAttribute('position', new THREE.BufferAttribute(qp, 3));
  qg.setAttribute('color', new THREE.BufferAttribute(qc, 3));
  const parcha = rasm(32, 32, (x) => {
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
  });
  const qor = new THREE.Points(qg, new THREE.PointsMaterial({ map: parcha, size: 0.032, vertexColors: true, transparent: true, depthWrite: false }));
  qor.frustumCulled = false;
  qor.renderOrder = 5;
  dunyo.add(qor);
  let kuch = 0;
  function qorYur(t, dt) {
    kuch *= Math.exp(-dt * 0.55);
    const e = kuch;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      if (yotgan[i]) {
        if (e > 0.35 && r() < e * dt * 9) {
          yotgan[i] = 0;
          qv[j] = (r() - 0.5) * 1.4 * e;
          qv[j + 1] = (0.6 + r() * 1.5) * e;
          qv[j + 2] = (r() - 0.5) * 1.4 * e;
        } else continue;
      }
      const x = qp[j];
      const yy = qp[j + 1];
      const z = qp[j + 2];
      const f = Math.sin(x * 5 + t * 1.3 + i) * 0.5 + Math.cos(z * 4 - t + i * 0.3) * 0.5;
      const s1 = 1 - Math.exp(-dt * 2.4);
      const tush = -0.1 - (i % 7) * 0.012;
      qv[j] += ((-z * 2.6 + f * 0.7) * e + f * 0.035 - qv[j]) * s1;
      qv[j + 2] += ((x * 2.6 + f * 0.6) * e + f * 0.03 - qv[j + 2]) * s1;
      qv[j + 1] += (tush + (f * 0.9 + 0.35 - yy * 0.6) * e - qv[j + 1]) * s1;
      let nx = x + qv[j] * dt;
      let ny = yy + qv[j + 1] * dt;
      let nz = z + qv[j + 2] * dt;
      const l = Math.hypot(nx, ny, nz);
      if (l > 0.95) {
        nx *= 0.95 / l; ny *= 0.95 / l; nz *= 0.95 / l;
      }
      const yb = yer(nx, nz) + 0.006;
      if (ny < yb) {
        ny = yb;
        if (e < 0.35) yotgan[i] = 1;
        else qv[j + 1] = Math.abs(qv[j + 1]) * 0.6;
      }
      qp[j] = nx; qp[j + 1] = ny; qp[j + 2] = nz;
    }
    qg.attributes.position.needsUpdate = true;
  }

  /* ---------- Stol ustidagi bezaklar ---------- */
  const bezak = new THREE.Group();
  scene.add(bezak);
  const igna = new THREE.ConeGeometry(0.0075, 0.17, 4);
  igna.translate(0, 0.085, 0);
  const ignaM = new THREE.MeshStandardMaterial({ color: 0x2c6b43, roughness: 0.8 });
  const shoxlar = [
    [[-2.3, 0.1, 0.35], [-1.75, 0.13, 0.75], [-1.12, 0.08, 1.12]], [[-2.1, 0.12, -0.3], [-1.6, 0.17, 0.2], [-1.2, 0.06, 0.55]],
    [[2.3, 0.1, 0.2], [1.75, 0.14, 0.6], [1.15, 0.08, 1.0]], [[2.2, 0.1, -0.5], [1.7, 0.18, -0.1], [1.25, 0.06, 0.3]],
  ].map((p) => new THREE.QuadraticBezierCurve3(...p.map((q) => new THREE.Vector3(...q))));
  const nIgna = 230;
  const ignalar = new THREE.InstancedMesh(igna, ignaM, shoxlar.length * nIgna);
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  shoxlar.forEach((c, ci) => {
    bezak.add(mesh(new THREE.TubeGeometry(c, 12, 0.014, 6), new THREE.MeshStandardMaterial({ color: 0x4b2f1b, roughness: 1 })));
    for (let i = 0; i < nIgna; i++) {
      const t = i / nIgna;
      c.getPoint(t, v);
      c.getTangent(t, v2);
      const a = i * 2.4;
      const o = new THREE.Vector3(Math.cos(a), Math.abs(Math.sin(a)) * 0.9 + 0.1, Math.sin(a)).addScaledVector(v2, 1.05).normalize();
      d.position.copy(v);
      d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), o);
      d.scale.setScalar(0.75 + r() * 0.5);
      d.updateMatrix();
      ignalar.setMatrixAt(ci * nIgna + i, d.matrix);
      ignalar.setColorAt(ci * nIgna + i, new THREE.Color().setHSL(0.39 + r() * 0.03, 0.42, 0.2 + r() * 0.16));
    }
  });
  ignalar.castShadow = ignalar.receiveShadow = true;
  bezak.add(ignalar);
  const sharcha = (p, k, rang, xira = 0.12) => {
    const q = mesh(new THREE.SphereGeometry(k, 40, 28), new THREE.MeshPhysicalMaterial({ color: rang, metalness: 0.55, roughness: xira, clearcoat: 1, clearcoatRoughness: 0.05 }), { p });
    q.add(mesh(new THREE.CylinderGeometry(k * 0.2, k * 0.22, k * 0.2, 20), oltin, { p: [k * 0.5, k * 0.88, 0], r: [0, 0, -0.5] }));
    const w = tagSoya(k * 3.2, k * 3.2, 0.7);
    w.position.set(p[0], 0.006, p[2]);
    bezak.add(q, w);
  };
  sharcha([-1.22, 0.21, 0.82], 0.21, 0xa8141f);
  sharcha([1.3, 0.17, 0.95], 0.17, 0xd99a3a, 0.2);
  sharcha([1.52, 0.13, 0.42], 0.13, 0x9c1420, 0.3);
  sharcha([-1.6, 0.13, 1.18], 0.13, 0xe2b060, 0.16);
  // Shamlar
  const alangaT = rasm(64, 128, (x) => {
    const g = x.createRadialGradient(32, 88, 2, 32, 74, 52);
    g.addColorStop(0, '#fffbe6');
    g.addColorStop(0.35, '#ffd873');
    g.addColorStop(0.7, 'rgba(255,130,30,.8)');
    g.addColorStop(1, 'rgba(255,80,0,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(32, 4);
    x.bezierCurveTo(44, 46, 58, 66, 50, 98);
    x.bezierCurveTo(44, 122, 20, 122, 14, 98);
    x.bezierCurveTo(6, 66, 20, 46, 32, 4);
    x.fill();
  });
  const alangalar = [];
  for (const [x, z, h, q] of [[-1.42, -0.62, 0.95, 0.16], [-1.05, -1.15, 0.6, 0.16], [1.55, -0.95, 0.72, 0.17]]) {
    const sh = mesh(new THREE.CylinderGeometry(q, q * 1.02, h, 40), new THREE.MeshPhysicalMaterial({ color: 0xfff0d8, roughness: 0.55, emissive: 0xff8a30, emissiveIntensity: 0.16, sheen: 0.4 }), { p: [x, h / 2, z] });
    const a = new THREE.Sprite(new THREE.SpriteMaterial({ map: alangaT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.5, 1.3, 1.1) }));
    a.position.set(x, h + 0.13, z);
    a.scale.set(0.11, 0.25, 1);
    const n = nur(0xff9a3c, 1.5, 0.5);
    n.position.set(x, h + 0.13, z);
    const w = tagSoya(q * 3.4, q * 3.4, 0.7);
    w.position.set(x, 0.005, z);
    bezak.add(sh, a, n, w);
    alangalar.push({ a, n, f: x * 7 });
  }
  const shamNur = new THREE.PointLight(0xff9440, 5, 6, 1.6);
  shamNur.position.set(-1.35, 1.3, -0.2);
  scene.add(shamNur);

  /* ---------- Ism ---------- */
  const ismG = new THREE.Group();
  ismG.position.set(0, 0.012, 1.5);
  ismG.rotation.x = -0.2;
  scene.add(ismG);
  const ismM = new THREE.MeshPhysicalMaterial({ color: 0xffc56a, metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.6, emissive: 0x6b3a08, emissiveIntensity: 0.55 });
  let harflar = [];
  let past = 0;
  const ismSoya = tagSoya(2.6, 0.7, 0.55);
  ismSoya.position.set(0, 0.007, 1.53);
  ismSoya.material.opacity = 0;
  scene.add(ismSoya);
  function ismQoy(matn) {
    tozalash(ismG);
    harflar = [];
    if (!matn) return;
    const x = hajmliIsm(SHRIFT, matn, ismM, { sig: 1.78, boy: 0.5, qalin: 0.2, faska: 0.022, faskaBoy: 0.03, qadam: 4, egri: 10, orasi: 0.035, maxQator: 13, burchak: 0.5, qavariq: 0.9 });
    const b = new THREE.Box3().setFromObject(x.guruh);
    past = -b.min.y;
    x.guruh.position.y = past;
    ismG.add(x.guruh);
    harflar = x.harflar;
    ismSoya.scale.x = clamp(x.en / 1.9, 0.35, 1.1);
    yashir();
  }
  const yashir = () => {
    harflar.forEach((h) => (h.visible = false));
    ismSoya.material.opacity = 0;
  };

  /* ---------- Harakat ---------- */
  let burilish = 0;
  let burT = 0;
  let ichida = 0;
  let ichMaqsad = 0;
  let ismY = 0;
  harKadr.add((t, dt) => {
    doglar.forEach((m) => (m.material.opacity = m.userData.o * (0.75 + 0.25 * Math.sin(t * m.userData.v + m.userData.f))));
    alangalar.forEach(({ a, n, f }) => {
      const k = 0.5 + 0.5 * Math.sin(t * 9 + f) * Math.sin(t * 5.3 + f * 2);
      a.scale.set(0.105 + k * 0.012, 0.235 + k * 0.04, 1);
      n.material.opacity = 0.4 + k * 0.12;
    });
    shamNur.intensity = 4.6 + Math.sin(t * 9) * Math.sin(t * 5.7) * 0.7;
    gul.material.opacity = 0.82 + 0.18 * Math.sin(t * 2.4);
    yulduzNur.material.opacity = 0.7 + 0.25 * Math.sin(t * 1.7);
    fn.material.opacity = 0.75 + 0.1 * Math.sin(t * 7.1);
    if (yurak) {
      yurak.position.y = -0.02 + Math.sin(t * 1.6) * 0.012;
      yurak.rotation.y = Math.sin(t * 0.9) * 0.5;
      yurak.scale.setScalar(1 + 0.07 * Math.max(0, Math.sin(t * 3.4)) ** 3);
    }
    tutun.forEach((n) => {
      const q = (t * 0.12 + n.userData.f) % 1;
      n.position.set(-0.07 + q * 0.12 + Math.sin(q * 5 + t * 0.4) * 0.02, 0.13 + q * 0.42, -0.24);
      n.scale.setScalar(0.06 + q * 0.17);
      n.material.opacity = 0.34 * (1 - q) * silliq(clamp(q * 5));
    });
    qorYur(t, dt);
    burT *= Math.exp(-dt * 1.6);
    burilish += burT * dt;
    if (ichMaqsad || (Math.abs(burT) < 0.05 && !ushlab)) burilish = lerp(burilish, Math.round(burilish / (Math.PI * 2)) * Math.PI * 2 + (ichMaqsad ? 0 : Math.sin(t * 0.25) * 0.16), 1 - Math.exp(-dt * (ichMaqsad ? 4 : 0.5)));
    dunyo.rotation.y = burilish;
    // Kamera shar ichiga kirganda shisha va xona o'rnini tungi osmon oladi
    ismG.position.y = lerp(ismG.position.y, ismY, 1 - Math.exp(-dt * 6));
    ismSoya.visible = ismY > 0;
    const m = s.camera.position.distanceTo(M);
    ichida = lerp(ichida, m < 1 ? 1 : clamp((1.6 - m) / 0.6), 1 - Math.exp(-dt * 8));
    ichU.ich.value = ichida;
    old.visible = m > 1.02;
    old.material.uniforms.k.value = 1 - ichida * 0.85;
  });

  let ushlab = null;
  let flik = null;
  s.canvas.style.touchAction = 'pan-y';
  s.canvas.addEventListener('pointerdown', (e) => (ushlab = { x: e.clientX, id: e.pointerId, jami: 0 }));
  window.addEventListener('pointermove', (e) => {
    if (!ushlab || e.pointerId !== ushlab.id) return;
    const dx = e.clientX - ushlab.x;
    ushlab.x = e.clientX;
    ushlab.jami += Math.abs(dx);
    burilish += dx * 0.008;
    burT = clamp(lerp(burT, dx * 0.5, 0.4), -9, 9);
  });
  const qoyvor = (e) => {
    if (!ushlab || e.pointerId !== ushlab.id) return;
    if (Math.abs(burT) > 3 && ushlab.jami > 60) flik?.();
    ushlab = null;
  };
  window.addEventListener('pointerup', qoyvor);
  window.addEventListener('pointercancel', () => (ushlab = null));

  let band = false;
  /** Sharni ko'tarib silkitish */
  async function silkit(qushildi) {
    if (band) return;
    band = true;
    if (calm) kuch = 0.4;
    await tween(1.55, (_, t) => {
      const k = Math.sin(Math.min(1, t * 1.25) * Math.PI) ** 0.7 * (t < 0.8 ? 1 : 0);
      const kuchi = t < 0.72 ? Math.sin(clamp(t / 0.72) * Math.PI) : 0;
      shar.position.y = 0.34 * k;
      shar.position.x = Math.sin(t * 34) * 0.11 * kuchi;
      shar.rotation.z = Math.sin(t * 34 + 0.6) * 0.19 * kuchi;
      shar.rotation.x = Math.sin(t * 21) * 0.07 * kuchi;
      soya.material.opacity = 1 - 0.55 * k;
      soya.scale.setScalar(1 + 0.22 * k);
      if (t > 0.12 && t < 0.75) kuch = Math.min(1.25, kuch + 0.055);
    }, { ease: EASE.chiziq });
    shar.position.set(0, 0, 0);
    shar.rotation.set(0, 0, 0);
    band = false;
    qushildi?.();
  }

  const K = (dx = 0, dy = 0, dz2 = 0) => [M.x + dx, M.y + dy, M.z + dz2];
  return {
    s,
    silkit,
    flik: (f) => (flik = f),
    qoy({ ism, kim }) {
      odamQoy(kim);
      ismQoy(ism);
      ichMaqsad = 0;
      ismY = 0.012;
      kuch = 0.12;
    },
    /** Oltin harflar birma-bir stolga tushadi */
    ismChiqar(tegdi) {
      tween(0.9, (e) => (ismSoya.material.opacity = e), { kut: 0.4 });
      return Promise.all(harflar.map((h, i) => {
        const y0 = h.userData.y;
        const k = 0.09 * i;
        s.kut(k).then(() => (h.visible = true));
        return tween(0.62, (_, t) => {
          const q = t < 0.55 ? 1 - (t / 0.55) ** 2 : 0.13 * Math.sin(((t - 0.55) / 0.45) * Math.PI) * (1 - t);
          h.position.y = y0 + q * 4.4;
          h.rotation.z = (1 - clamp(t / 0.55)) * (i % 2 ? 0.7 : -0.7);
          h.rotation.x = (1 - clamp(t / 0.55)) * 0.9;
          if (t >= 0.55 && !h.userData.t) {
            h.userData.t = 1;
            tegdi?.(i);
          }
        }, { kut: k, ease: EASE.chiziq }).then(() => (h.userData.t = 0));
      }));
    },
    tepa: () => [0, M.y + 1.02, 0],
    quyi: () => [0, 0, 1.62],
    korinishlar: () => ({
      kirish: { pos: [0, 2.0, 8.1], nishon: [0, 1.5, 0] },
      bosh: { pos: [0, 1.7, 7.4], nishon: [0, 1.3, 0.2] },
      xat: { pos: [-1.5, 2.6, 5.6], nishon: [0.1, 1.05, 0], z: 0.9 },
      tilak: { pos: K(0.25, 0.3, 6.1), nishon: K(0, -0.02, 0) },
      sanoq: { pos: K(-0.3, -0.05, 0.85), nishon: K(0.04, 0.03, -0.3), z: 0.55 },
      surat: { pos: [2.6, 2.1, 6.4], nishon: [0.1, 1.1, 0], z: 0.92 },
      oxiri: { pos: [0, 1.75, 8.9], nishon: [0, 1.16, 0.2] },
      shot: { pos: [-1.25, 1.7, 5.7], nishon: [-1.25, 1.42, 0], z: 0.95 },
    }),
    bolim(q) {
      ichMaqsad = q === 'sanoq' ? 1 : 0;
      ismY = q === 'bosh' || q === 'oxiri' ? 0.012 : -1.4; // boshqa bo'limlarda harflar stol ostiga tushadi
      if (q === 'sanoq') kuch = Math.max(kuch, 0.32);
    },
    shot() {
      kuch = 0.9;
      harflar.forEach((h) => (h.visible = true));
      ismSoya.material.opacity = 1;
      for (let i = 0; i < 40; i++) qorYur(i / 20, 0.05);
    },
  };
}
