// 3D yangi yil saytlarining umumiy qismi: matnlar, ovoz/musiqa, sahifa bo'ylab kamera, sanoq, suratlar, namuna.
// Har shablon o'z sahifasi (HTML), sahnasi va o'yinini beradi: templates/{globus,sovga,milliy}/app.js.
// Foydalanuvchi matni faqat html`` orqali chiqadi — barcha qiymatlar escape qilinadi.
import './ilova.css';
import { html, raw, esc } from '../../src/lib/dom.js';
import { latinToCyrillic } from '../../src/lib/translit.js';
import { RELATIONS } from '../../src/lib/newyear.js';
import { WATERMARK_ID } from '../../src/lib/watermark.js';
import { mediaUrl, openLightbox, logError, reducedMotion, stats, SHOT, SHOT_BG } from '../_ny/core';
import { matnlar, NAMUNA } from './matn.js';
import { createOvoz } from './ovoz.js';

export { html, raw };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const OVOZ = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';

const kirilmi = (s) => /[\u0400-\u04FF]/.test(s);
const tirnoq = (s) => String(s ?? '').replace(/ʻ/g, '‘').replace(/ʼ/g, '’');
const ogir = (v, f) => (typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map((x) => ogir(x, f)) : v);

/* ---------- Umumiy bo'laklar (har shablon o'z joyiga qo'yadi) ---------- */
export const qismlar = {
  kirish: (c, T, demo) => html`<section class="kirish" id="kirish">
      <div class="kirish__in">
        <p class="kirish__kim">${c.ism}</p>
        <h1 class="kirish__bosh">${T.kirish}</h1>
      </div>
      <div class="kirish__past">
        <button class="btn" id="och" type="button">${T.och}</button>
        ${demo ? html`<div class="namuna"><p>${T.k('Namuna: kim uchunligini tanlang')}</p>
          <div class="namuna__q" role="group">${RELATIONS.map((r) => html`<button type="button" data-kim="${r.id}" aria-pressed="${String(r.id === c.recipient.relation)}">${tirnoq(NAMUNA[r.id][2])}</button>`)}</div></div>` : ''}
      </div>
    </section>`,
  xat: (c, T) => html`<article class="xat ny-card" id="xat">
      <h2 class="sarlavha">${T.xat}</h2>
      <p class="xat__matn ${[...c.message].length > 330 ? 'xat__matn--uzun' : ''}">${raw(esc(tirnoq(c.message)).replace(/\n/g, '<br>'))}</p>
      ${c.from ? html`<p class="xat__imzo">${tirnoq(c.from)}</p>` : ''}
    </article>`,
  sanoq: (T, yil) => html`<div class="sanoq">
      <p class="sanoq__yil">${yil}</p>
      <p class="sanoq__nom" id="sanoq-nom">${T.k('Yangi yilgacha qoldi')}</p>
      <div class="sanoq__q" id="sanoq" role="timer">${['kun', 'soat', 'daqiqa', 'soniya'].map((u) => html`<div><b data-u="${u}">0</b><span>${T.k(u)}</span></div>`)}</div>
    </div>`,
  suratlar: (c, T) => {
    const s = (c.photos || []).filter(Boolean);
    return s.length
      ? html`<section class="qism qism--surat" data-q="surat"><div class="suratlar suratlar--${s.length}">${s.map((n, i) => html`<button type="button" class="surat" data-s="${n}" aria-label="${T.k(`${i + 1}-surat`)}"><img src="${mediaUrl(n)}" alt="" loading="lazy" decoding="async" /></button>`)}</div></section>`
      : '';
  },
  oxiri: (c, T, tugma) => html`<section class="qism qism--oxiri" data-q="oxiri">
      <div class="oxiri__tepa"><p class="oxiri__gap">${T.yakun}</p>${c.from ? html`<p class="xat__imzo">${tirnoq(c.from)}</p>` : ''}</div>
      <div class="oxiri__tugma"><button class="btn" id="yana" type="button">${tugma}</button><button class="havola" id="boshidan" type="button">${T.boshidan}</button></div>
    </section>`,
};

/**
 * shablon = {
 *   id, sahifa(c, T, yil, demo) → html, createSahna({ root, calm }) → sahna, korinish: { bo'lim: sahna ko'rinishi },
 *   boshqar(ctx) → { och(): Promise, yana(), bolim?(q), nuqta?(x, y), boshlash?() }
 * }
 * sahna: { s: createSahna() natijasi, qoy({ ism, kim, yil }), korinishlar(), tepa() → sarlavha tagidagi narsaning eng baland nuqtasi [x, y, z],
 *          quyi?() → pastki yozuv yopmasligi kerak bo'lgan eng past nuqta, ... }
 */
export function yarat(shablon) {
  let sahna = null; // namunada odam almashtirilganda sahna qayta qurilmaydi
  let tozala = null;

  return async function mount(cfg, { kim = null } = {}) {
    tozala?.();
    const ac = new AbortController();
    const on = (t, e, f, o = {}) => t?.addEventListener(e, f, { ...o, signal: ac.signal });
    const calm = reducedMotion();
    const demo = cfg.demo === true;

    let c = { ...cfg, recipient: { ...cfg.recipient } };
    if (demo && kim) {
      const [ism, from, , n] = NAMUNA[kim];
      const { default: bank } = await import('../../src/lib/ny-bank.json');
      const { fillGreeting } = await import('../../src/lib/newyear.js');
      c = { ...c, recipient: { name: ism, relation: kim }, from, message: fillGreeting(bank[kim][n].text, { name: ism }) };
    }
    const kr = kirilmi(c.recipient.name);
    const k = (s) => (kr ? latinToCyrillic(s) : tirnoq(s));
    const M = matnlar(shablon.id, c.recipient.relation);
    const T = { ...Object.fromEntries(Object.entries(M).map(([a, v]) => [a, a === 'tilaklar' && Array.isArray(v[0]) ? v.map(([n, t]) => [n, k(t)]) : ogir(v, k)])), k };
    c.ism = tirnoq(c.recipient.name.trim());
    const sana = c.event?.date || '2027-01-01';
    const yil = sana.slice(0, 4);
    const boshi = new Date(`${sana}T00:00:00${c.event?.timezone || '+05:00'}`);
    const ildiz = document.documentElement;
    ildiz.lang = kr ? 'uz-Cyrl' : 'uz';
    ildiz.dataset.kim = c.recipient.relation;

    /* ---------- Sahifa ---------- */
    const app = $('#app');
    sahna?.root.remove();
    app.innerHTML = html`<div class="sahna" id="sahna" aria-hidden="true"></div>${shablon.sahifa(c, T, yil, demo)}<button class="ovoz" id="ovoz" type="button">${raw(OVOZ)}</button>`.value;
    if (sahna) $('#sahna').replaceWith(sahna.root);
    ildiz.classList.add('is-locked');
    document.body.classList.remove('ochiq', 'tayyor');
    document.body.classList.toggle('namunali', !!document.getElementById(WATERMARK_ID));
    window.scrollTo(0, 0);
    stats.done = false;

    /* ---------- Ovoz va musiqa ---------- */
    const ovoz = createOvoz();
    const audio = c.music && c.musicTrack !== 'none' ? Object.assign(new Audio(mediaUrl(c.music)), { loop: true, preload: 'auto', volume: 0.6 }) : null;
    const ovozBtn = $('#ovoz');
    let ochildi = false;
    const ovozKor = () => {
      ovozBtn.setAttribute('aria-pressed', String(!ovoz.jimmi));
      ovozBtn.setAttribute('aria-label', k(ovoz.jimmi ? 'Ovozni yoqish' : 'Ovozni oʻchirish'));
    };
    ovozKor();
    on(ovozBtn, 'click', () => {
      ovoz.jim(!ovoz.jimmi);
      if (ovoz.jimmi) audio?.pause();
      else if (ochildi) audio?.play().catch(() => {});
      ovozKor();
    });
    on(document, 'visibilitychange', () => {
      if (!audio || !ochildi) return;
      if (document.hidden) audio.pause();
      else if (!ovoz.jimmi) audio.play().catch(() => {});
    });

    /* ---------- Sahna ---------- */
    if (!sahna) {
      const root = $('#sahna');
      try {
        const x = shablon.createSahna({ root, calm });
        sahna = Object.assign(x, { root });
      } catch (e) {
        logError(e);
        ildiz.classList.add('sahnasiz');
      }
    }
    await document.fonts?.ready;
    if (ac.signal.aborted) return;
    sahna?.qoy({ ism: SHOT_BG ? '' : c.ism, kim: c.recipient.relation, yil });

    /* ---------- Paydo bo'lish ---------- */
    const kuzat = [];
    const korindi = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        korindi.unobserve(e.target);
      }),
      { threshold: 0.2 },
    );
    kuzat.push(korindi);
    $$('.xat, .sanoq, .suratlar, .oxiri__tepa, .ochil').forEach((e) => (calm ? e.classList.add('is-in') : korindi.observe(e)));
    $$('.surat').forEach((b) => on(b, 'click', () => openLightbox(mediaUrl(b.dataset.s))));

    const ctx = { $, $$, on, c, T, k, sahna, ovoz, calm, signal: ac.signal };
    const oyin = shablon.boshqar(ctx);

    /* ---------- Sanoq ---------- */
    const birlik = Object.fromEntries($$('[data-u]').map((e) => [e.dataset.u, e]));
    let otdi = null;
    const sana1 = () => {
      const s = Math.floor((boshi - Date.now()) / 1000);
      if (s <= 0) {
        if (otdi === true) return;
        $('#sanoq').hidden = true;
        $('#sanoq-nom').textContent = k('kirib keldi. Yaxshi kunlar endi boshlanadi.');
        if (otdi === false) oyin.yana();
        otdi = true;
        return;
      }
      otdi = false;
      const v = { kun: Math.floor(s / 86400), soat: Math.floor(s / 3600) % 24, daqiqa: Math.floor(s / 60) % 60, soniya: s % 60 };
      for (const u in v) birlik[u].textContent = String(v[u]);
    };
    sana1();
    const sanaId = setInterval(sana1, 1000);

    /* ---------- Kamera sahifa bilan yuradi ---------- */
    const bolimlar = $$('[data-q]');
    let langar = [];
    let joylangan = {};
    let faol = '';
    /**
     * Uzun ism yoki ikki qatorli sarlavhada yozuvlar sahnadagi ism ustiga tushmasin:
     * manzara yuqori va pastki yozuv orasiga suriladi, sig'masa uzoqlashadi.
     */
    function joyla(v, yuqori, pastki) {
      const bolim = yuqori.closest('.qism');
      const orni = (e) => (e.offsetTop - (e.offsetParent === bolim ? 0 : bolim.offsetTop)) / window.innerHeight;
      const zazor = 10 / window.innerHeight;
      const tepa = orni(yuqori) + yuqori.offsetHeight / window.innerHeight + zazor;
      const past = sahna.quyi ? orni(pastki) - zazor : Infinity;
      const w = { ...v, z: v.z || 1 };
      for (; ; w.z -= 0.03) {
        w.past = 0;
        const kerak = tepa - sahna.s.kor.balandlik(w, sahna.tepa()); // musbat — kamida shuncha pastga
        const ruxsat = sahna.quyi ? past - sahna.s.kor.balandlik(w, sahna.quyi()) : Infinity; // ko'pi bilan shuncha
        w.past = clamp(Math.max(kerak, Math.min(0, ruxsat)), -0.13, 0.13);
        if ((w.past >= kerak - 0.001 && w.past <= ruxsat + 0.001) || w.z < 0.6) return w;
      }
    }
    function olcha() {
      const vh = window.innerHeight;
      const maxY = Math.max(0, $('#hikoya').getBoundingClientRect().bottom + window.scrollY - vh);
      langar = bolimlar.map((s, i) => {
        if (!i) return 0;
        const r = s.getBoundingClientRect();
        const tepa = r.top + window.scrollY;
        return clamp(s.dataset.q === 'oxiri' ? tepa : tepa + r.height / 2 - vh / 2, 0, maxY);
      });
      if (sahna) {
        const V = sahna.korinishlar();
        joylangan = { bosh: joyla(V.bosh, $('.bosh__tabrik'), $('.pastga')), oxiri: joyla(V.oxiri, $('.oxiri__tepa'), $('.oxiri__tugma')) };
      }
      for (let i = 1; i < langar.length; i++) langar[i] = Math.max(langar[i], langar[i - 1] + 1);
    }
    function kamera() {
      if (!sahna || !ochildi || !langar.length) return;
      const V = { ...sahna.korinishlar(), ...joylangan };
      const y = window.scrollY;
      let i = 0;
      while (i < langar.length - 1 && y >= langar[i + 1]) i++;
      const v = (j) => V[bolimlar[j].dataset.q] || V.bosh;
      const t = i < langar.length - 1 ? (y - langar[i]) / (langar[i + 1] - langar[i]) : 0;
      const e = clamp((t - 0.15) / 0.7, 0, 1);
      sahna.s.kor.qoy(t ? sahna.s.kor.aralash(v(i), v(i + 1), e * e * (3 - 2 * e)) : v(i));
      const q = bolimlar[t > 0.5 ? i + 1 : i].dataset.q;
      if (q === faol) return;
      faol = q;
      document.body.dataset.bolim = q;
      sahna.bolim?.(q);
      oyin.bolim?.(q);
    }
    olcha();
    document.body.dataset.bolim = 'bosh';
    on(window, 'scroll', kamera, { passive: true });
    on(window, 'resize', () => requestAnimationFrame(() => (olcha(), kamera(), !ochildi && sahna?.s.kor.qoy(sahna.korinishlar().kirish, true))));
    const ro = new ResizeObserver(() => (olcha(), kamera()));
    ro.observe($('#hikoya'));
    kuzat.push(ro);

    tozala = () => {
      ac.abort();
      kuzat.forEach((x) => x.disconnect());
      clearInterval(sanaId);
      audio?.pause();
      ovoz.toxtat();
    };

    /* ---------- Namuna: kim uchun ---------- */
    $$('[data-kim]').forEach((b) => b.tagName === 'BUTTON' && on(b, 'click', () => mount(cfg, { kim: b.dataset.kim }).catch(logError)));
    const tanlangan = $('button[data-kim][aria-pressed="true"]');
    if (tanlangan) tanlangan.parentElement.scrollLeft = tanlangan.offsetLeft - tanlangan.parentElement.clientWidth / 2 + tanlangan.offsetWidth / 2;

    sahna?.s.kor.qoy(sahna.korinishlar().kirish, true);
    sahna?.s.boshla();
    ildiz.classList.add('sahna-tayyor');

    /* ---------- Ulashish rasmi foni ---------- */
    if (SHOT) {
      $('#kirish').remove();
      ovozBtn.remove();
      $('#hikoya').style.visibility = 'hidden';
      sahna.shot?.();
      sahna.s.kor.qoy(sahna.korinishlar().shot || sahna.korinishlar().bosh, true);
      stats.done = true;
      return;
    }

    /* ---------- Ochilish ---------- */
    const tugadi = () => {
      ildiz.classList.remove('is-locked');
      document.body.classList.add('tayyor');
      stats.done = true;
      kamera();
    };
    const och = async () => {
      if (ochildi) return;
      ochildi = true;
      ovoz.och();
      if (!ovoz.jimmi) audio?.play().catch(() => {});
      $('#och').disabled = true;
      $('#kirish').classList.add('is-gone');
      document.body.classList.add('ochiq');
      setTimeout(() => !ac.signal.aborted && $('#kirish')?.remove(), 1100);
      try {
        if (sahna) await oyin.och();
      } catch (e) {
        logError(e);
      }
      if (!ac.signal.aborted) tugadi();
    };
    on($('#och'), 'click', och);
    on($('#yana'), 'click', () => oyin.yana());
    on($('#boshidan'), 'click', () => mount(cfg, { kim }).catch(logError));
    on(app, 'click', (e) => {
      if (!sahna || e.target.closest('button, a, .xat, .namuna')) return;
      if (!ochildi) oyin.kirishNuqta?.(e.clientX, e.clientY) && och();
      else oyin.nuqta?.(e.clientX, e.clientY);
    });
    $('#och').focus({ preventScroll: true });
  };
}
