// Tovushlar fayl emas, Web Audio: qo'ng'iroqcha, shabada, taqillatish, eshik.
const NOTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

export function createOvoz() {
  let ctx = null;
  let chiqish = null;
  let jim = false;
  const tayyor = () => ctx && !jim && ctx.state !== 'closed';
  const shovqin = (dur) => {
    const n = Math.floor(ctx.sampleRate * dur);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    return s;
  };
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
    qongiroq(i, kuch = 0.16, keyin = 0) {
      if (!tayyor()) return;
      const t = ctx.currentTime + keyin;
      const f = NOTA[((i % NOTA.length) + NOTA.length) % NOTA.length];
      for (const [k, a, d] of [[1, 1, 1.6], [2.76, 0.32, 0.7], [5.4, 0.12, 0.3]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f * k;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(kuch * a, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(chiqish);
        o.start(t);
        o.stop(t + d + 0.05);
      }
    },
    kuy(notalar, oraliq = 0.13, kuch = 0.12) {
      notalar.forEach((n, i) => this.qongiroq(n, kuch, i * oraliq));
    },
    /** Shabada: a → b Hz oralig'ida suzadigan shovqin */
    shabada(dur = 1.4, a = 300, b = 1600, kuch = 0.12) {
      if (!tayyor()) return;
      const t = ctx.currentTime;
      const s = shovqin(dur);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 0.9;
      f.frequency.setValueAtTime(a, t);
      f.frequency.exponentialRampToValueAtTime(b, t + dur * 0.45);
      f.frequency.exponentialRampToValueAtTime(a, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(kuch, t + dur * 0.35);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(chiqish);
      s.start(t);
    },
    /** Yog'ochga urilgan bo'g'iq tovush */
    taq(kuch = 0.5, past = 130, keyin = 0) {
      if (!tayyor()) return;
      const t = ctx.currentTime + keyin;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(past * 1.7, t);
      o.frequency.exponentialRampToValueAtTime(past, t + 0.05);
      g.gain.setValueAtTime(kuch, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(chiqish);
      o.start(t);
      o.stop(t + 0.25);
    },
    toxtat() {
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
