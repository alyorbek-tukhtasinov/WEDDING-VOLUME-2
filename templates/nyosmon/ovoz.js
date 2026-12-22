// Tovushlar fayl emas, Web Audio: archa chiroqlari va tilak yulduzlari — qo'ng'iroqcha, salyut — uzoqdagi gumburlash.
const NOTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export function createOvoz() {
  let ctx = null;
  let chiqish = null;
  let jim = false;
  let oxirgi = 0;
  const tayyor = () => ctx && !jim && ctx.state === 'running';
  return {
    /** Birinchi bosishda chaqiriladi (brauzer ovozga shundagina ruxsat beradi) */
    och() {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC || ctx) return;
      ctx = new AC();
      chiqish = ctx.createGain();
      chiqish.gain.value = 0.5;
      chiqish.connect(ctx.destination);
      ctx.resume?.();
    },
    jim(v) {
      jim = v;
    },
    get jimmi() {
      return jim;
    },
    qongiroq(i, kuch = 0.16) {
      if (!tayyor()) return;
      const t = ctx.currentTime;
      const f = NOTA[((i % NOTA.length) + NOTA.length) % NOTA.length];
      for (const [k, a, d] of [[1, 1, 1.6], [2.76, 0.32, 0.7], [5.4, 0.12, 0.3]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f * k;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(kuch * a, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(chiqish);
        o.start(t);
        o.stop(t + d + 0.05);
      }
    },
    gumbur(x = 0.5) {
      if (!tayyor() || ctx.currentTime - oxirgi < 0.12) return;
      const t = (oxirgi = ctx.currentTime);
      const n = Math.floor(ctx.sampleRate * 0.9);
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
      const s = ctx.createBufferSource();
      s.buffer = b;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(90, t + 0.7);
      const g = ctx.createGain();
      g.gain.value = 0.34;
      const p = ctx.createStereoPanner?.();
      if (p) p.pan.value = (x - 0.5) * 1.2;
      s.connect(f).connect(g);
      (p ? g.connect(p) : g).connect(chiqish);
      s.start(t);
    },
    toxtat() {
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
