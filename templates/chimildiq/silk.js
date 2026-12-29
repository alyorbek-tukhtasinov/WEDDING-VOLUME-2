// Chimildiq: ikki tabaqa ipak parda (WebGL). Kutubxonasiz: bitta to'r, bitta shader.
import { CLOTH, SHADE } from './silk-glsl.js';

const VS = `precision highp float;
attribute vec2 p; varying vec2 vUv; varying vec3 vN; varying float vZ;
${CLOTH}
uniform float uLift;
void main() {
  vec3 q = mato(p); vN = normalAt(p); vZ = q.z; vUv = p;
  float k = 1.0 / (1.0 - q.z * 0.42);
  gl_Position = vec4(q.x / uAspect * k, q.y * k + uLift, -q.z * 0.5, 1.0);
}`;
const FS = `precision highp float;
varying vec2 vUv; varying vec3 vN; varying float vZ;
uniform sampler2D uTex; uniform vec2 uRep; uniform float uDim;
${SHADE}
void main() {
  vec2 t = vec2(vUv.x * uRep.x, (vUv.y - 0.4955) * uRep.y);
  vec3 b = texture2D(uTex, t).rgb;
  vec4 j = jiyak(vUv, 46.0);
  b = mix(b, j.rgb, j.a);
  gl_FragColor = vec4(ipak(b, normalize(vN), vZ, vUv) * uDim, 1.0);
}`;

export function createSilk(canvas, tile, { gold = [0.93, 0.7, 0.28] } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const NX = 150, NY = 60, pts = [], idx = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pts.push(i / NX, j / NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + NX + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const u = Object.fromEntries(['uSide', 'uOpen', 'uTime', 'uAspect', 'uWind', 'uTouch', 'uLift', 'uRep', 'uDim', 'uGold', 'uSheen', 'uTex'].map((n) => [n, U(n)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  gl.uniform3fv(u.uGold, gold);
  gl.uniform1i(u.uTex, 0);

  let aspect = 1;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, r = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h) return;
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    gl.viewport(0, 0, canvas.width, canvas.height);
    aspect = w / h;
  };
  resize();
  return {
    resize,
    draw({ open = 0, time = 0, wind = 1, touch = [0, 0, 0], lift = 0, dim = 1, sheen = 1 }) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.uOpen, open);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform1f(u.uWind, wind);
      gl.uniform3fv(u.uTouch, touch);
      gl.uniform1f(u.uLift, lift);
      gl.uniform1f(u.uDim, dim);
      gl.uniform1f(u.uSheen, sheen);
      // Keng ekranda naqsh cho'zilmasin: tabaqada butun sonli takror
      const cols = Math.max(1, Math.round(aspect * 1.6));
      gl.uniform2f(u.uRep, cols, (1.11 * cols) / aspect);
      for (const s of [-1, 1]) {
        gl.uniform1f(u.uSide, s);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
