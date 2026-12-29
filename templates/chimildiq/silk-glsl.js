// Ipak pardaning shakli va yaltirashi (GLSL). Saytda ham (silk.js), reels montajida ham shu kod ishlaydi.
// u: 0 — tashqi chet, 1 — o'rtadagi chok; v: 0 — tepa, 1 — etak. uSide: -1 chap, +1 o'ng parda.
export const CLOTH = `
uniform float uSide, uOpen, uTime, uAspect, uWind;
uniform vec3 uTouch; // x, y (-1..1), kuch
float ochiq(float v) { float o = clamp(uOpen * 1.45 - v * 0.45, 0.0, 1.0); return o * o * (3.0 - 2.0 * o); }
vec3 mato(vec2 p) {
  float u = p.x, v = p.y, o = ochiq(v);
  // Ochilganda parda belidan bog'langandek torayadi, etagi yana yoyiladi
  float bel = exp(-pow((v - 0.47) / 0.19, 2.0));
  float ochW = mix(0.36, 0.30, smoothstep(0.0, 1.0, v)) - 0.20 * bel;
  float w = mix(1.0, ochW, o);
  float A = mix(0.030, 0.085 - 0.03 * bel, o) * (0.55 + 0.45 * smoothstep(0.0, 0.25, v));
  float ph = u * 6.2831 * 5.0 + sin(v * 3.1 + uTime * 0.55) * 0.55 + v * 1.1;
  float ph2 = u * 6.2831 * 11.7 + 1.7 + sin(v * 5.0 - uTime * 0.7) * 0.8;
  float z = A * sin(ph) + A * 0.34 * sin(ph2);
  z += uWind * (0.045 * sin(uTime * 1.3 + v * 4.2 + u * 3.0) + 0.02 * sin(uTime * 2.1 - v * 7.0 + u * 8.0)) * v;
  float x = uSide * (1.0 + 0.10 * o - (w + 0.10 * o) * u) + uSide * A * 0.22 * cos(ph) * (1.0 - pow(u, 12.0) * (1.0 - o));
  float y = 1.10 - v * (2.22 - 0.05 * o * bel);
  x += uSide * uWind * 0.012 * sin(uTime * 1.1 + v * 3.0) * v * u * o;
  vec2 q = vec2((x - uTouch.x) * uAspect, y - uTouch.y);
  z += uTouch.z * 0.20 * exp(-dot(q, q) * 7.0) * (0.7 + 0.3 * cos(length(q) * 16.0 - uTime * 6.0));
  return vec3(x * uAspect, y, z);
}
vec3 normalAt(vec2 p) {
  vec3 a = mato(p + vec2(0.0035, 0.0)) - mato(p - vec2(0.0035, 0.0));
  vec3 b = mato(p + vec2(0.0, 0.006)) - mato(p - vec2(0.0, 0.006));
  vec3 n = cross(a, b);
  n *= sign(n.z + 1e-6);
  return normalize(n);
}`;

export const SHADE = `
uniform vec3 uGold;
uniform float uSheen;
vec3 ipak(vec3 base, vec3 n, float z, vec2 uv) {
  vec3 L = normalize(vec3(-0.45, 0.55, 0.75));
  float d = dot(n, L) * 0.5 + 0.5;
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float s = max(dot(n, H), 0.0);
  float keng = pow(s, 7.0), tor = pow(s, 46.0);
  float soya = smoothstep(-0.10, 0.05, z);
  vec3 c = base * (0.24 + 1.02 * d * d) * mix(0.58, 1.06, soya);
  c += (base * 0.55 + 0.20) * keng * 0.26 * uSheen;
  c += vec3(1.0, 0.95, 0.9) * tor * 0.30 * uSheen;
  return c;
}
// Chokdagi zar jiyak
vec4 jiyak(vec2 uv, float rep) {
  float e = smoothstep(0.952, 0.956, uv.x);
  float t = abs(fract(uv.y * rep) - 0.5) * 2.0;
  float k = (uv.x - 0.956) / 0.044;
  float gul = smoothstep(0.10, 0.0, abs(abs(k - 0.5) * 1.6 - t * 0.7));
  vec3 c = mix(uGold * 0.62, uGold * 1.25, gul);
  c = mix(c, uGold * 1.2, step(abs(k - 0.5), 0.5) * smoothstep(0.40, 0.46, abs(k - 0.5)));
  return vec4(c, e);
}`;
