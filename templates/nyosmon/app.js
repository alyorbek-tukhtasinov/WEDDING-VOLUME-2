// «Yangi yil osmoni»: 31-dekabrdan 1-yanvarga o'tar kechaning haqiqiy osmoni. Mijoz archani yoqadi → cho'qqidagi
// yulduz osmonga uchib, ismni yulduz turkumi qilib yozadi → salyut. Pastda: maktub, tilakli yulduzlardan shakl,
// shu kechaning osmoni, sanoq, suratlar. Matnlar va shakl «Kimga?» tanloviga bog'liq (matn.js).
// Foydalanuvchi matni faqat html`` orqali chiqadi — barcha qiymatlar escape qilinadi.
import '../osmon/fonts/fonts.css';
import './styles.css';
import { html, raw, esc } from '../../src/lib/dom.js';
import { latinToCyrillic } from '../../src/lib/translit.js';
import { fixScriptGlyphs, scriptSafe } from '../../src/lib/i18n.js';
import { RELATIONS } from '../../src/lib/newyear.js';
import { STR, phaseName, dirName } from '../osmon/i18n.js';
import { createSky } from '../osmon/sky/scene.js';
import { mediaUrl, openLightbox, logError, reducedMotion, stats, SHOT, SHOT_BG } from '../_ny/core';
import { matnlar, NAMUNA } from './matn.js';
import { WATERMARK_ID } from '../../src/lib/watermark.js';
import { createBayram, qishPanorama, RANGLAR, YER } from './yer.js';
import { createOvoz } from './ovoz.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TOSHKENT = { lat: 41.3111, lng: 69.2797 };
/** Bo'lim → osmon sahnasidagi kamera ko'rinishi (scene.js, views()) */
const KORINISH = { bosh: 'hero', xat: 'invite', shakl: 'verse', osmon: 'sky', sanoq: 'countdown', surat: 'program', oxiri: 'final' };

const YULDUZCHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l1.9 8.6 8.6 1.9-8.6 1.9L12 22.5l-1.9-8.6L1.5 12l8.6-1.9z" fill="currentColor"/></svg>';
const OVOZ = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';

/** Ism kirillcha bo'lsa, sahifadagi so'zlar ham kirillcha; lotinda ʻ ʼ → ‘ ’ (shriftlarda shu belgilar chiroyli) */
const kirilmi = (s) => /[\u0400-\u04FF]/.test(s);
const tirnoq = (s) => String(s ?? '').replace(/ʻ/g, '‘').replace(/ʼ/g, '’');
const ogir = (v, f) => (typeof v === 'string' ? f(v) : v);

let sahna = null; // { sky, bayram, root } — namunada odam almashtirilganda osmon qayta hisoblanmaydi
let tozala = null;

function shaklSvg(sh) {
  const L = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const nuqta = (pts) => pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".7"/>`).join('');
  const ch = sh.chiziq
    .map(([a, b, o]) => `<g class="ch" data-a="${a}" data-b="${b}"><path pathLength="1" d="${L([sh.tilak[a], ...o, sh.tilak[b]])}"/>${nuqta(o)}</g>`)
    .join('');
  const yk = sh.yakun.map((p) => `<g class="ch ch--yakun"><path pathLength="1" d="${L(p)}"/>${nuqta(p)}</g>`).join('');
  return raw(`<svg viewBox="0 0 100 100" aria-hidden="true">${ch}${yk}</svg>`);
}

function sahifa(c, T, yil, demo) {
  const sozlar = raw(
    esc(tirnoq(c.message))
      .split(/(\s+)/)
      .map((w, i) => (/\S/.test(w) ? `<span class="w" style="--i:${i >> 1}">${w}</span>` : w.replace(/\n/g, '<br>')))
      .join(''),
  );
  const uzun = [...c.message].length;
  const surat = (c.photos || []).filter(Boolean);
  return html`
    <div class="sky" id="sky"></div>
    <div class="parda" aria-hidden="true"></div>

    <section class="kirish" id="kirish">
      <div class="kirish__in">
        <p class="ust">${T.k('Yangi yil tabrigi')}</p>
        <h1 class="kirish__bosh">${T.kirish}</h1>
        <p class="kirish__ism">${c.ism}</p>
        <button class="no-btn" id="yoq" type="button">${T.yoq}</button>
      </div>
      ${demo ? html`<div class="namuna"><p>${T.k('Namuna: kim uchunligini tanlang, sayt oʻzgaradi')}</p>
        <div class="namuna__q" role="group">${RELATIONS.map((r) => html`<button type="button" data-kim="${r.id}" aria-pressed="${String(r.id === c.recipient.relation)}">${tirnoq(NAMUNA[r.id][2])}</button>`)}</div></div>` : ''}
    </section>

    <button class="ovoz" id="ovoz" type="button">${raw(OVOZ)}</button>

    <main id="hikoya">
      <section class="qism qism--bosh" data-q="bosh">
        <p class="bosh__tabrik">${T.tabrik}</p>
        <h2 class="bosh__ism">${c.ism}</h2>
        <p class="bosh__past"><span>${yil}</span><i aria-hidden="true"></i>${T.k('Pastga suring')}</p>
      </section>

      <section class="qism" data-q="xat">
        <article class="varaq ny-card" id="xat">
          <span class="varaq__y">${raw(YULDUZCHA)}</span>
          <h2 class="sarlavha">${T.xat}</h2>
          <p class="xat__matn ${uzun > 330 ? 'xat__matn--uzun' : ''}">${sozlar}</p>
          ${c.from ? html`<p class="xat__imzo">${tirnoq(c.from)}</p>` : ''}
        </article>
      </section>

      <section class="qism qism--shakl" data-q="shakl">
        <h2 class="sarlavha">${T.shaklNomi}</h2>
        <p class="izoh">${T.bos}</p>
        <div class="shakl" id="shakl">
          ${shaklSvg(T.shakl)}
          ${T.shakl.tilak.map(([x, y], i) => html`<button type="button" class="tilak" data-i="${i}" style="left:${x}%;top:${y}%" aria-label="${T.k(`${i + 1}-tilak`)}">${raw(YULDUZCHA)}</button>`)}
        </div>
        <div class="tilak__matn" aria-live="polite"><p id="tilak-matn"></p><p class="tilak__son" id="tilak-son">0 / 6</p></div>
      </section>

      <section class="qism qism--past" data-q="osmon">
        <article class="varaq">
          <span class="varaq__y">${raw(YULDUZCHA)}</span>
          <h2 class="sarlavha">${T.osmonNomi}</h2>
          <p class="izoh izoh--katta">${T.osmonIzoh}</p>
          <dl class="faktlar" id="faktlar"></dl>
          <p class="mayda">${T.osmon}</p>
        </article>
      </section>

      <section class="qism" data-q="sanoq">
        <div class="sanoq">
          <p class="sanoq__yil">${yil}</p>
          <p class="izoh izoh--katta" id="sanoq-nom">${T.k('Yangi yilgacha qoldi')}</p>
          <div class="sanoq__q" id="sanoq" role="timer">${['kun', 'soat', 'daqiqa', 'soniya'].map((u) => html`<div><b data-u="${u}">0</b><span>${T.k(u)}</span></div>`)}</div>
        </div>
      </section>

      ${surat.length ? html`<section class="qism" data-q="surat">
        <h2 class="sarlavha">${T.surat}</h2>
        <div class="suratlar suratlar--${surat.length}">${surat.map((n, i) => html`<button type="button" class="surat" data-s="${n}" aria-label="${T.k(`${i + 1}-surat`)}"><img src="${mediaUrl(n)}" alt="" loading="lazy" decoding="async" /></button>`)}</div>
      </section>` : ''}

      <section class="qism qism--oxiri" data-q="oxiri">
        <div class="oxiri__tepa">
          <p class="oxiri__gap">${T.oxiri}</p>
          ${c.from ? html`<p class="xat__imzo">${tirnoq(c.from)}</p>` : ''}
        </div>
        <div class="oxiri__tugma">
          <button class="no-btn" id="salyut" type="button">${T.salyut}</button>
          <button class="no-link" id="boshidan" type="button">${T.boshidan}</button>
        </div>
      </section>
    </main>`.value;
}

export async function mountOsmonYil(cfg, { kim = null } = {}) {
  tozala?.();
  const ac = new AbortController();
  const on = (t, e, f, o = {}) => t.addEventListener(e, f, { ...o, signal: ac.signal });
  const vaqtlar = new Set();
  const keyin = (f, ms) => {
    const id = setTimeout(() => {
      vaqtlar.delete(id);
      f();
    }, ms);
    vaqtlar.add(id);
  };
  const kuzat = [];
  const calm = reducedMotion();
  const demo = cfg.demo === true;

  /* ---------- Matnlar ---------- */
  let c = { ...cfg, recipient: { ...cfg.recipient } };
  if (demo && kim) {
    const [ism, from, , n = 0] = NAMUNA[kim];
    const { default: bank } = await import('../../src/lib/ny-bank.json');
    const { fillGreeting } = await import('../../src/lib/newyear.js');
    c = { ...c, recipient: { name: ism, relation: kim }, from, message: fillGreeting(bank[kim][n].text, { name: ism }) };
  }
  const kr = kirilmi(c.recipient.name);
  const k = (s) => (kr ? latinToCyrillic(s) : tirnoq(s));
  const M = matnlar(c.recipient.relation);
  const T = { ...Object.fromEntries(Object.entries(M).map(([a, v]) => [a, ogir(v, k)])), tilaklar: M.tilaklar.map(k), k };
  c.ism = tirnoq(c.recipient.name.trim());
  // Uzun ism-familiya tik ekranda ikki qatorda yoziladi
  const ismOsmon = scriptSafe(c.ism.length > 11 ? c.ism.replace(/ (?=\S*$)/, '\n') : c.ism);
  const sana = c.event?.date || '2027-01-01';
  const boshi = new Date(`${sana}T00:00:00${c.event?.timezone || '+05:00'}`);
  document.documentElement.lang = kr ? 'uz-Cyrl' : 'uz';

  /* ---------- Sahifa ---------- */
  const app = $('#app');
  sahna?.root.remove();
  app.innerHTML = sahifa(c, T, sana.slice(0, 4), demo);
  if (sahna) $('#sky').replaceWith(sahna.root);
  fixScriptGlyphs(app);
  document.documentElement.classList.add('is-locked');
  document.body.classList.remove('ochiq', 'ism-chiqdi');
  // To'lovgacha pastda «NAMUNA» izohi turadi — tugmalar uning ustida qolsin
  document.body.classList.toggle('namunali', !!document.getElementById(WATERMARK_ID));
  window.scrollTo(0, 0);
  stats.done = false;
  const css = (rgb) => `rgb(${rgb.join(' ')})`;
  document.documentElement.style.setProperty('--rang', css(M.rang[0]));

  /* ---------- Ovoz va musiqa ---------- */
  const ovoz = createOvoz();
  const audio = c.music && c.musicTrack !== 'none' ? Object.assign(new Audio(mediaUrl(c.music)), { loop: true, preload: 'auto', volume: 0.6 }) : null;
  const ovozBtn = $('#ovoz');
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

  let ochildi = false;
  const bayram = sahna?.bayram || createBayram({ reduced: calm, onBoom: (x) => sahna?.boom?.(x) });
  bayram.ochir();
  bayram.setRanglar(M.rang);
  if (sahna) sahna.boom = (x) => ovoz.gumbur(x);

  tozala = () => {
    ac.abort();
    vaqtlar.forEach(clearTimeout);
    kuzat.forEach((o) => o.disconnect());
    audio?.pause();
    ovoz.toxtat();
  };
  on(document, 'visibilitychange', () => {
    if (!audio || !ochildi) return;
    if (document.hidden) audio.pause();
    else if (!ovoz.jimmi) audio.play().catch(() => {});
  });

  /* ---------- Bo'limlarning paydo bo'lishi ---------- */
  const korindi = new IntersectionObserver(
    (es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      korindi.unobserve(e.target);
    }),
    { threshold: 0.22 },
  );
  kuzat.push(korindi);
  $$('.varaq, .qism--shakl, .sanoq, .suratlar, .oxiri__tepa').forEach((e) => (calm ? e.classList.add('is-in') : korindi.observe(e)));

  /* ---------- Tilakli yulduzlar ---------- */
  const yongan = new Set();
  const matn = $('#tilak-matn');
  const tugmalar = $$('.tilak');
  const keyingi = () => tugmalar.forEach((b, i) => b.classList.toggle('navbat', i === tugmalar.findIndex((_, j) => !yongan.has(j))));
  keyingi();
  let tilakVaqt = 0;
  const yoz = (s, sinf = '') => {
    clearTimeout(tilakVaqt);
    matn.classList.remove('is-in');
    tilakVaqt = setTimeout(() => {
      matn.textContent = s;
      matn.className = sinf;
      requestAnimationFrame(() => matn.classList.add('is-in'));
    }, calm ? 0 : 180);
  };
  tugmalar.forEach((b, i) =>
    on(b, 'click', () => {
      const yangi = !yongan.has(i);
      yongan.add(i);
      b.classList.add('yongan');
      tugmalar.forEach((x) => x.classList.toggle('joriy', x === b));
      ovoz.qongiroq(yangi ? yongan.size - 1 : i);
      yoz(T.tilaklar[i]);
      $('#tilak-son').textContent = `${yongan.size} / 6`;
      $$('.ch[data-a]').forEach((g) => yongan.has(+g.dataset.a) && yongan.has(+g.dataset.b) && g.classList.add('is-on'));
      keyingi();
      if (yangi && yongan.size === 6) {
        // Oxirgi tilakni o'qishga vaqt qoladi, so'ng shakl to'liq yonadi
        keyin(() => {
          $('#shakl').classList.add('toliq');
          $('.qism--shakl').classList.add('tugadi');
          tugmalar.forEach((x) => x.classList.remove('joriy'));
          yoz(T.yakun, 'yakun');
          [0, 2, 4, 7].forEach((n, j) => keyin(() => ovoz.qongiroq(n, 0.11), j * 130));
          bayram.otash(4);
        }, 2600);
      }
    }),
  );

  /* ---------- Sanoq ---------- */
  const birlik = Object.fromEntries($$('[data-u]').map((e) => [e.dataset.u, e]));
  let otdi = null;
  const sana1 = () => {
    const s = Math.floor((boshi - Date.now()) / 1000);
    if (s <= 0) {
      if (otdi === true) return;
      $('#sanoq').hidden = true;
      $('#sanoq-nom').textContent = k('kirib keldi. Yaxshi kunlar endi boshlanadi.');
      // Sahifa ochiq turganda yil almashdi
      if (otdi === false) {
        bayram.otash(12);
        [0, 2, 4, 5, 7].forEach((n, j) => keyin(() => ovoz.qongiroq(n), j * 160));
      }
      otdi = true;
      return;
    }
    otdi = false;
    const v = { kun: Math.floor(s / 86400), soat: Math.floor(s / 3600) % 24, daqiqa: Math.floor(s / 60) % 60, soniya: s % 60 };
    for (const u in v) birlik[u].textContent = String(v[u]);
  };
  sana1();
  const sanaId = setInterval(sana1, 1000);
  ac.signal.addEventListener('abort', () => clearInterval(sanaId));

  $$('.surat').forEach((b) => on(b, 'click', () => openLightbox(mediaUrl(b.dataset.s))));

  /* ---------- Namuna: kim uchun ---------- */
  $$('[data-kim]').forEach((b) => on(b, 'click', () => mountOsmonYil(cfg, { kim: b.dataset.kim }).catch(logError)));
  const tanlangan = $('[data-kim][aria-pressed="true"]');
  if (tanlangan) tanlangan.parentElement.scrollLeft = tanlangan.offsetLeft - tanlangan.parentElement.clientWidth / 2 + tanlangan.offsetWidth / 2;

  /* ---------- Osmon ---------- */
  const tayyor = (async () => {
    if (sahna) {
      await sahna.sky.rename('', ismOsmon);
      if (ac.signal.aborted) return;
      sahna.sky.setNight(0);
      sahna.sky.setView(sahna.sky.views().hero, true);
    } else {
      const root = $('#sky');
      const sky = await createSky({
        root, date: boshi, ...TOSHKENT, groom: '', bride: ismOsmon, reduced: calm, palette: RANGLAR, ground: YER, namesW: 0.86, ghost: 0.42, skyline: qishPanorama,
        labels: Object.fromEntries(Object.entries({ moon: STR.uz.moon, ...STR.uz.planetNames }).map(([a, v]) => [a, k(v)])),
        paintSky: bayram.paintSky,
        paintFront: (fx, kadr) => {
          bayram.paintFront(fx, kadr);
          stats.frames++;
          stats.drawCalls = 1;
        },
      });
      sahna = { sky, bayram, root, boom: (x) => ovoz.gumbur(x) };
      stats.backend = 'osmon';
      document.documentElement.classList.add('osmon-tayyor');
    }
    faktlar(sahna.sky.stats);
    kamera();
  })();
  tayyor.catch((e) => {
    logError(e);
    document.documentElement.classList.add('osmonsiz');
  });

  function faktlar(s) {
    const U = STR.uz;
    const q = [
      [k('Oy'), s.moon.alt > 0 ? `${phaseName(U, s.moon.illumination, s.moon.waxing)}, ${U.moonLit(Math.round(s.moon.illumination * 100))}` : U.moonDown],
      [k('Sayyoralar'), s.planets.length ? s.planets.map((p) => `${U.planetNames[p.id] || p.name} (${dirName(U, p.az)})`).join(', ') : U.planetsDown],
      [k('Yulduzlar'), U.starsCount(s.visibleStars)],
    ];
    $('#faktlar').innerHTML = html`${q.map(([a, b]) => html`<div><dt>${a}</dt><dd>${k(b)}</dd></div>`)}`.value;
  }

  /* ---------- Kamera sahifa bilan yuradi ---------- */
  const qismlar = $$('[data-q]');
  let langar = [];
  let faol = '';
  function olcha() {
    const vh = window.innerHeight;
    const maxY = Math.max(0, $('#hikoya').getBoundingClientRect().bottom + window.scrollY - vh);
    langar = qismlar.map((s, i) => {
      if (!i) return 0;
      const e = $('.varaq', s) || s;
      const r = e.getBoundingClientRect();
      const tepa = r.top + window.scrollY;
      if (s.dataset.q === 'oxiri') return Math.min(maxY, tepa);
      return clamp(s.classList.contains('qism--past') ? tepa - vh * 0.42 : tepa + r.height / 2 - vh / 2, 0, maxY);
    });
    for (let i = 1; i < langar.length; i++) langar[i] = Math.max(langar[i], langar[i - 1] + 1);
  }
  function kamera() {
    if (!sahna || !langar.length) return;
    const V = sahna.sky.views();
    const y = window.scrollY;
    let i = 0;
    while (i < langar.length - 1 && y >= langar[i + 1]) i++;
    const v = (j) => V[KORINISH[qismlar[j].dataset.q]];
    let t = 0;
    if (i < langar.length - 1) t = (y - langar[i]) / (langar[i + 1] - langar[i]);
    const e = clamp((t - 0.12) / 0.76, 0, 1);
    sahna.sky.setView(t ? sahna.sky.blend(v(i), v(i + 1), e * e * (3 - 2 * e)) : v(i));
    const q = qismlar[t > 0.5 ? i + 1 : i].dataset.q;
    if (q === faol) return;
    faol = q;
    sahna.sky.showLabels(q === 'osmon');
    sahna.sky.setNamesAlpha(q === 'bosh' || q === 'oxiri' ? 1 : 0);
    // Oxirgi bo'limga yetganda osmon yana bayram qiladi
    if (q === 'oxiri' && ochildi) bayram.otash(7);
  }
  olcha();
  on(window, 'scroll', kamera, { passive: true });
  on(window, 'resize', () => requestAnimationFrame(() => requestAnimationFrame(() => (olcha(), kamera()))));
  const ro = new ResizeObserver(() => (olcha(), kamera()));
  ro.observe($('#hikoya'));
  kuzat.push(ro);

  /* ---------- OG rasm foni ---------- */
  if (SHOT) {
    $('#kirish').remove();
    ovozBtn.remove();
    $('#hikoya').style.visibility = 'hidden';
    await tayyor;
    sahna.sky.setNight(1, true);
    bayram.yoq(null, true);
    if (!SHOT_BG) sahna.sky.startNames();
    stats.done = true;
    return;
  }

  /* ---------- Ochilish ---------- */
  const tugadi = () => {
    document.body.classList.add('ism-chiqdi');
    stats.done = true;
  };
  on($('#yoq'), 'click', async () => {
    if (ochildi) return;
    ochildi = true;
    ovoz.och();
    if (!ovoz.jimmi) audio?.play().catch(() => {});
    $('#yoq').disabled = true;
    await tayyor.catch(() => {});
    if (ac.signal.aborted) return;
    $('#kirish').classList.add('is-gone');
    document.body.classList.add('ochiq');
    keyin(() => $('#kirish')?.remove(), 1300);
    const ochiq = () => document.documentElement.classList.remove('is-locked');
    if (!sahna) {
      ochiq();
      return tugadi();
    }
    const { sky } = sahna;
    sky.setNight(1);
    if (calm) {
      bayram.yoq(null, true);
      sky.startNames();
      ochiq();
      return tugadi();
    }
    keyin(() => {
      for (let i = 0; i < 8; i++) keyin(() => ovoz.qongiroq(i, 0.1), i * 340);
      bayram.yoq(() =>
        bayram.uchir(() => sky.namePoint(), () => {
          ovoz.qongiroq(7);
          sky.startNames();
          ochiq();
          keyin(tugadi, 3600);
          keyin(() => bayram.otash(9), 4300);
        }),
      );
    }, 500);
  });
  $('#yoq').focus({ preventScroll: true });

  on($('#salyut'), 'click', () => bayram.otash(8));
  on($('#boshidan'), 'click', () => mountOsmonYil(cfg, { kim }).catch(logError));
  // Bo'sh osmonga bosilsa — o'sha joyda salyut
  on(app, 'click', (e) => {
    if (!ochildi || !document.body.classList.contains('ism-chiqdi') || e.target.closest('button, a, .varaq, .qism--shakl, .kirish')) return;
    bayram.otash(1, [e.clientX / window.innerWidth, clamp(e.clientY / window.innerHeight, 0.08, 0.62)]);
  });
}
