// Sahna tovushlari: fayl emas, Web Audio'da shu yerning o'zida yasaladi (shamol, qo'ng'iroqchalar, tutun shuvillashi).
// Musiqa tanlangan bo'lsa shamol eshitilmaydi, qo'ng'iroqchalar esa pastroq chalinadi.

const NOTE = (semi: number): number => 523.25 * 2 ** (semi / 12);
/** Derazalar yonganda: do, re, mi, sol, lya */
const LAMPS = [0, 2, 4, 7, 9];
/** Ism yozilganda yuqoriga chiqadigan ohang */
const WRITE = [0, 4, 7, 9, 12, 16, 19, 21, 24];

export class Ovoz {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private live: AudioScheduledSourceNode[] = [];
  private muted = false;
  constructor(private readonly withMusic: boolean) {}

  /** Faqat foydalanuvchi bosganda chaqiriladi (brauzer qoidasi) */
  unlock(): void {
    if (this.ctx) return;
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 1;
      master.connect(ctx.destination);
      const n = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const d = n.getChannelData(0);
      let b = 0;
      for (let i = 0; i < d.length; i++) {
        b = 0.97 * b + 0.03 * (Math.random() * 2 - 1);
        d[i] = b * 6;
      }
      this.ctx = ctx;
      this.master = master;
      this.noise = n;
      void ctx.resume();
      if (!this.withMusic) this.wind();
    } catch {
      this.ctx = null; // ovoz bo'lmasa ham tabrik ishlayveradi
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.08);
  }

  pause(hidden: boolean): void {
    if (!this.ctx) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }

  /** Sahna boshlanishi bilan bir xil vaqtda: derazalar → tutun → ism */
  story(lamps: readonly number[]): void {
    this.stop();
    const { ctx } = this;
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    const v = this.withMusic ? 0.4 : 1;
    lamps.forEach((s, i) => this.bell(NOTE(LAMPS[i % LAMPS.length]), t0 + s, 0.11 * v, 1.6));
    this.whoosh(t0 + 1.0, 2.4, 0.16 * v);
    WRITE.forEach((s, i) => this.bell(NOTE(s + 12), t0 + 3.0 + i * 0.17, 0.045 * v, 1.3));
    for (const s of [0, 7, 16, 24]) this.bell(NOTE(s), t0 + 4.65, 0.075 * v, 3.6);
  }

  /** Osmonga ko'tarilish */
  rise(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = this.withMusic ? 0.4 : 1;
    this.whoosh(t, 2.6, 0.12 * v);
    [12, 16, 19, 23].forEach((s, i) => this.bell(NOTE(s), t + 1.5 + i * 0.32, 0.05 * v, 2.6));
  }

  stop(): void {
    for (const s of this.live) {
      try {
        s.stop();
      } catch {
        /* allaqachon tugagan */
      }
    }
    this.live = [];
  }

  close(): void {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
  }

  private bell(f: number, t: number, vol: number, len: number): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    for (const [mul, k, l] of [[1, 1, 1], [2.76, 0.32, 0.45], [5.4, 0.12, 0.2]]) {
      if (f * mul > 15000) continue;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * k, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * l);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + len * l + 0.05);
      this.live.push(o);
    }
  }

  private whoosh(t: number, len: number, vol: number): void {
    const { ctx, master, noise } = this;
    if (!ctx || !master || !noise) return;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(260, t);
    f.frequency.linearRampToValueAtTime(980, t + len * 0.7);
    f.frequency.linearRampToValueAtTime(420, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + len * 0.45);
    g.gain.linearRampToValueAtTime(0, t + len);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + len + 0.05);
    this.live.push(s);
  }

  private wind(): void {
    const { ctx, master, noise } = this;
    if (!ctx || !master || !noise) return;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 420;
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 2);
    lfo.frequency.value = 0.11;
    depth.gain.value = 160;
    lfo.connect(depth).connect(f.frequency);
    s.connect(f).connect(g).connect(master);
    s.start();
    lfo.start();
  }
}
