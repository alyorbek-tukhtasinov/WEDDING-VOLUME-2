// "Saroy" shabloni: zarhal eshik ochiladi, mehmon malaxit zalga kiradi, ismlar katta zarhal ramkada chiqadi.
// Manzaralar Blender'da oldindan chizilgan (img/), sahifada faqat qatlamlar harakatlanadi: telefonda yengil ishlaydi.
// mountSaroy() saytda (main.js) ishlatiladi; preview — paneldagi jonli ko'rinish uchun.
import './fonts/fonts.css';
import './styles.css';
import { deriveConfig, musicUrlOf, MONTHS } from '../../src/lib/config.js';
import { html, raw } from '../../src/lib/dom.js';
import brand from '@brand-config';
import { phrases } from '../../src/lib/events.js';
import { initAutoScroll } from '../../src/lib/autoscroll.js';
import deraza from './img/eshik-devor.webp';
import tavaqa from './img/tavaqa.webp';
import zal from './img/zal.webp';
import bezak from './img/bezak.webp';
import toj from './img/toj.webp';
import soat from './img/soat.webp';
import mil1 from './img/mil1.webp';
import mil2 from './img/mil2.webp';
import oval from './img/oval.webp';
import muhr from './img/muhr.webp';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const pad = (n) => String(n).padStart(2, '0');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let scope = null;
function newScope() {
  scope?.abort();
  const ac = new AbortController();
  const timers = new Set();
  const cleanups = new Set();
  scope = {
    alive: true,
    on: (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: ac.signal }),
    every(fn, ms) {
      const id = setInterval(fn, ms);
      timers.add(id);
      return id;
    },
    cleanup: (fn) => cleanups.add(fn),
    abort() {
      this.alive = false;
      ac.abort();
      timers.forEach(clearInterval);
      cleanups.forEach((f) => f());
    },
  };
  return scope;
}

const ICON = {
  music: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
};

/** Buyurtma uchun: taklifnoma muallifining Instagram manzili (brand.config.js). */
function brandLink() {
  if (!brand?.enabled) return '';
  return html`<a class="brand" href="${brand.url}" target="_blank" rel="noopener">
    ${brand.logo
      ? html`<img src="${brand.logo}" alt="" width="30" height="30" loading="lazy" />`
      : raw('<svg class="brand__icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" /></svg>')}
    <span>${brand.text}<b>${brand.name}</b></span>
  </a>`;
}

/* ------------------------------------ Sahifa ------------------------------------ */
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const pic = (src, cls, w, h, lazy = true) => html`<img class="${cls}" src="${src}" alt="" width="${w}" height="${h}" ${raw(lazy ? 'loading="lazy"' : '')} decoding="async" />`;
const divider = () => pic(bezak, 'bezak', 1100, 300);
// Zal: ismlar ramkasi rasm koordinatalarida joylashadi (styles.css: .hall__frame)
const hall = (inner, id) => html`<div class="hall" id="${id}">
  <div class="hall__img"><img class="hall__up" src="${zal}" alt="" /><img src="${zal}" alt="" width="1620" height="1620" decoding="async" /><i class="shu shu--l"></i><i class="shu shu--r"></i><i class="shu shu--q"></i></div>
  <div class="hall__frame">${inner}</div>
</div>`;

function renderPage(c, d) {
  const t = c.texts || {};
  const ph = phrases(c);
  const program = (c.program || []).filter((p) => p?.time && p?.title);
  const dress = c.dressCode?.text?.trim() || c.dressCode?.colors?.length ? c.dressCode : null;
  const contacts = (c.contacts || []).filter((x) => x?.name && x?.phone);
  const v = c.venue;
  const caption = t.heroCaption || ph('heroCaption', 'Nikoh to‘yiga taklifnoma');
  const names = d.groom ? html`<b>${d.groom}</b><i>va</i><b>${d.bride}</b>` : html`<b>${d.bride}</b>`;
  const mono = (d.groom ? [d.groom[0], d.bride[0]] : [d.bride[0]]).map((x) => html`<span>${x.toUpperCase()}</span>`);
  // Qo'lyozma shriftda қ, ғ, ҳ yo'q: bunday ism to'liq Oranienbaum'da yoziladi (bir so'zda ikki shrift bo'lmasin)
  const didot = /[қғҳ]/i.test(d.names) ? 'names--didot' : '';
  const units = ['kun', 'soat', 'daqiqa', 'soniya'];

  return html`
    <div class="gate" id="gate">
      <div class="scene" id="scene">
        <div class="doors">
          <div class="door door--l"><img src="${tavaqa}" alt="" /></div>
          <div class="door door--r"><img src="${tavaqa}" alt="" /></div>
          <i class="gap"></i>
        </div>
        <img class="front front--l" src="${deraza}" alt="" /><img class="front front--r" src="${deraza}" alt="" />
        <img class="front" id="front" src="${deraza}" alt="" />
        <p class="mono ${didot}" aria-hidden="true">${mono}</p>
      </div>
      <div class="gate__text"><p>${caption}</p><button class="gate__cta" id="gate-open" type="button">Eshikni ochish</button></div>
    </div>

    <button class="fab" id="music-toggle" type="button" aria-label="Musiqani yoqish" aria-pressed="false" hidden>${raw(ICON.music)}</button>

    <main class="page" id="page">
      <section class="hero" id="hero">
        <h1 class="sr-only">${d.names}</h1>
        ${hall(html`<p class="cap">${caption}</p><div class="names ${didot}" aria-hidden="true">${names}</div><p class="cap cap--date">${d.day}-${d.monthName} ${d.year}</p>`, 'hero-hall')}
      </section>

      <section class="wall invite">
        <div class="ramka rise"><div class="ramka__in">
          ${pic(toj, 'toj', 500, 420)}
          <h2>${t.greeting || 'Hurmatli mehmonimiz!'}</h2>
          <p class="invite__text">${t.invitation || ph('invitation', `Sizni farzandlarimiz ${d.groom} va ${d.bride}ning nikoh to‘yi marosimiga taklif etamiz.`, d.groom, d.bride)}</p>
          ${c.hosts ? html`<p class="invite__hosts">Hurmat bilan,<b>${c.hosts}</b></p>` : ''}
        </div></div>
      </section>

      <section class="wall date" id="date">
        <p class="date__big">${d.day}-${d.monthName}</p>
        <p class="lead">${d.year}-yil, ${d.weekdayName}, soat ${c.event.time}</p>
        <div class="soat" id="soat" role="img" aria-label="Soat ${c.event.time}">
          <img src="${soat}" alt="" width="1000" height="1000" loading="lazy" />
          ${ROMAN.map((r, i) => html`<span style="--a:${i * 30}deg"><b>${r}</b></span>`)}
          <img class="mil" id="mil-soat" src="${mil1}" alt="" /><img class="mil" id="mil-daqiqa" src="${mil2}" alt="" />
        </div>
        ${c.effects?.countdown === false ? '' : html`
        <p class="cap count__cap">${ph('until', 'To‘yimizgacha')}</p>
        <div class="count" id="countdown">
          ${units.map((u) => html`<div>${pic(oval, 'oval', 420, 520)}<b data-unit="${u}">00</b><span>${u}</span></div>`)}
        </div>
        <p class="count__done" id="countdown-done" hidden>${ph('came', 'To‘y kuni keldi. Biz bilan bo‘lganingiz uchun rahmat!')}</p>`}
        <div class="btns"><a class="btn" id="gcal" target="_blank" rel="noopener">Google taqvimga</a><button class="btn" id="ics" type="button">Telefon taqvimiga</button></div>
      </section>

      ${program.length ? html`
      <section class="program" id="program">
        <div class="gilam">
          <h2>${ph('programTitle', 'To‘y dasturi')}</h2>
          <ol class="zina">${program.map((p) => html`<li><time>${p.time}</time><p>${p.title}</p></li>`)}</ol>
        </div>
      </section>` : ''}

      <section class="ivory venue" id="venue">
        <div class="boiserie rise">
          ${divider()}
          <h2>${v.name}</h2>
          <p class="venue__address">${v.address}</p>
          ${v.googleMaps || v.yandexMaps ? html`<div class="btns">
            ${v.googleMaps ? html`<a class="btn btn--full" href="${v.googleMaps}" target="_blank" rel="noopener">Google xaritada ochish</a>` : ''}
            ${v.yandexMaps ? html`<a class="btn" href="${v.yandexMaps}" target="_blank" rel="noopener">Yandex xarita</a>` : ''}
          </div>` : ''}
        </div>
      </section>

      ${dress ? html`
      <section class="ivory dress">
        <div class="boiserie rise">
          <h2>Kiyim ranglari</h2>
          ${dress.text ? html`<p class="lead">${dress.text}</p>` : ''}
          ${dress.colors?.length ? html`<div class="baxmal">${dress.colors.map((col) => html`<i style="--c:${col}">${pic(oval, 'oval', 420, 520)}</i>`)}</div>` : ''}
        </div>
      </section>` : ''}

      ${c.rsvp?.enabled ? html`
      <section class="wall rsvp" id="rsvp">
        <div class="ramka"><div class="ramka__in">
          <h2>Kelasizmi?</h2>
          <form class="form" id="rsvp-form" novalidate>
            <fieldset class="choice">
              <legend class="sr-only">Kela olasizmi?</legend>
              <label><input type="radio" name="attending" value="yes" /><span>Albatta kelaman</span></label>
              <label><input type="radio" name="attending" value="no" /><span>Afsuski, kela olmayman</span></label>
            </fieldset>
            <label class="field"><span>Ismingiz</span><input name="name" autocomplete="name" maxlength="80" required /></label>
            <label class="field" id="guests-field" hidden><span>Necha kishi bo‘lasiz?</span>
              <select name="guests">${Array.from({ length: d.maxGuests }, (_, i) => html`<option value="${i + 1}">${i + 1} kishi</option>`)}</select>
            </label>
            <label class="field"><span>Tilagingiz (ixtiyoriy)</span><textarea name="message" rows="3" maxlength="500"></textarea></label>
            <label class="hp" aria-hidden="true">Veb-sayt<input name="website" tabindex="-1" autocomplete="off" /></label>
            <button class="send" type="submit"><i style="background-image:url(${muhr})"><em class="${didot}" aria-hidden="true">${mono}</em></i><span>Yuborish</span></button>
            <p class="form__status" id="rsvp-status" role="status" aria-live="polite"></p>
            ${d.rsvpClosesAt ? html`<p class="hint">Javobingizni ${Number(c.rsvp.deadline.slice(8))}-${MONTHS[Number(c.rsvp.deadline.slice(5, 7)) - 1]}gacha kutamiz</p>` : ''}
          </form>
          <div class="done" id="rsvp-done" hidden></div>
        </div></div>
        ${c.rsvp.showWishes === false ? '' : html`<div class="galereya" id="garden" hidden>
          <h2>Tilaklar galereyasi</h2>
          <p class="lead">Mehmonlardan <b id="wish-count">0</b> ta tilak</p>
          <div class="galereya__grid" id="garden-grid"></div>
        </div>`}
      </section>` : ''}

      <section class="final" id="final">
        ${hall(html`<p class="final__lead">${t.closing || 'Tashrifingiz biz uchun katta sharaf!'}</p><div class="names ${didot}" aria-hidden="true">${names}</div>`, 'final-hall')}
        <footer class="foot">
          ${contacts.length ? html`<div class="btns">${contacts.map((ct) => html`<a class="btn" href="tel:${ct.phone.replace(/[^\d+]/g, '')}">${ct.name}: ${ct.phone}</a>`)}</div>` : ''}
          ${brandLink()}
        </footer>
      </section>
    </main>
    <audio id="music" loop preload="none"></audio>
  `.value;
}

/** Ismlar ramka eniga to'liq sig'adi: uzun ism ham, qisqasi ham. */
function fitNames() {
  for (const box of $$('.names')) {
    box.style.fontSize = '100px';
    const w = Math.max(...$$('b', box).map((b) => b.offsetWidth));
    const frame = box.closest('.hall__frame').getBoundingClientRect();
    const big = box.closest('.hero') ? 1 : 0.8;
    box.style.fontSize = `${Math.min((frame.width * 0.92 * big * 100) / w, frame.height * (box.children.length > 1 ? 0.235 : 0.3) * big)}px`;
  }
}

/* ------------------------------------ Soat ------------------------------------ */
function initClock(c) {
  const [h, m] = c.event.time.split(':').map(Number);
  const hh = $('#mil-soat');
  const mm = $('#mil-daqiqa');
  const set = (t) => {
    const min = (h * 60 + m) * t;
    hh.style.setProperty('--r', `${(min / 720) * 360}deg`);
    mm.style.setProperty('--r', `${min * 6}deg`);
  };
  if (reduced || !('IntersectionObserver' in window)) return set(1);
  // Millar yarim tundan to'y vaqtigacha aylanib keladi
  set(0);
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const t0 = performance.now();
    const step = (now) => {
      const t = clamp((now - t0) / 3200);
      set(1 - (1 - t) ** 4);
      if (t < 1 && scope.alive) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.5 });
  io.observe($('#soat'));
  scope.cleanup(() => io.disconnect());
}

/* ------------------------------------ Surilish ------------------------------------ */
function initScroll() {
  const steps = $$('.zina li');
  const rise = $$('.rise');
  if (reduced) return [...steps, ...rise].forEach((x) => x.classList.add('is-in'));
  const halls = $$('.hall');
  const upd = () => {
    const vh = innerHeight;
    for (const s of steps) s.classList.toggle('is-in', s.getBoundingClientRect().top < vh * 0.74);
    for (const s of rise) if (s.getBoundingClientRect().top < vh * 0.86) s.classList.add('is-in');
    for (const h of halls) {
      const r = h.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) h.style.setProperty('--y', String(clamp(-r.top / vh, -1, 1)));
    }
  };
  let q = 0;
  scope.on(window, 'scroll', () => (q ||= requestAnimationFrame(() => ((q = 0), upd()))), { passive: true });
  scope.on(window, 'resize', () => (fitNames(), upd()));
  upd();
}

/* ------------------------------------ Sanoq ------------------------------------ */
function initCountdown(d) {
  const cells = Object.fromEntries($$('[data-unit]').map((n) => [n.dataset.unit, n]));
  if (!cells.kun) return;
  const tick = () => {
    const s = Math.floor((d.start.getTime() - Date.now()) / 1000);
    if (s <= 0) {
      $('#countdown').hidden = true;
      $('#countdown-done').hidden = false;
      return;
    }
    cells.kun.textContent = String(Math.floor(s / 86400));
    cells.soat.textContent = pad(Math.floor((s % 86400) / 3600));
    cells.daqiqa.textContent = pad(Math.floor((s % 3600) / 60));
    cells.soniya.textContent = pad(s % 60);
  };
  tick();
  scope.every(tick, 1000);
}

const utcStamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
function initCalendar(c, d) {
  const title = phrases(c)('calTitle', `${d.names} — to‘y`, d.names);
  const where = `${c.venue.name}, ${c.venue.address}`;
  const details = `${c.texts?.invitation || ''}\n\n${location.href}`;
  const gcal = $('#gcal');
  if (gcal) gcal.href = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${utcStamp(d.start)}/${utcStamp(d.end)}`, details, location: where })}`;
  $('#ics')?.addEventListener('click', () => {
    const e = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Taklifnoma//UZ', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:${utcStamp(d.start)}-${encodeURIComponent(d.names)}@taklifnoma`, `DTSTAMP:${utcStamp(new Date())}`,
      `DTSTART:${utcStamp(d.start)}`, `DTEND:${utcStamp(d.end)}`, `SUMMARY:${e(title)}`, `LOCATION:${e(where)}`, `DESCRIPTION:${e(details)}`,
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${e(title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'toy-taklifnoma.ics' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

/* ------------------------------------ Musiqa ------------------------------------ */
function initMusic(src) {
  const audio = $('#music');
  const btn = $('#music-toggle');
  if (!src) {
    btn.remove();
    return { play() {} };
  }
  audio.src = src;
  audio.volume = 0.55;
  const sync = () => {
    const on = !audio.paused;
    btn.classList.toggle('is-playing', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Musiqani o‘chirish' : 'Musiqani yoqish');
  };
  const play = () => audio.play().catch(() => {}).finally(sync);
  audio.addEventListener('play', sync);
  audio.addEventListener('pause', sync);
  btn.addEventListener('click', () => (audio.paused ? play() : audio.pause()));
  scope.on(document, 'visibilitychange', () => {
    if (document.hidden && !audio.paused) {
      audio.pause();
      audio.dataset.resume = '1';
    } else if (!document.hidden && audio.dataset.resume) {
      delete audio.dataset.resume;
      play();
    }
  });
  return { play };
}

/* ------------------------------------ Javob va tilaklar ------------------------------------ */
function initRsvp(c, d, preview) {
  const form = $('#rsvp-form');
  if (!form) return;
  const status = $('#rsvp-status');
  const doneBox = $('#rsvp-done');
  const guestsField = $('#guests-field');
  const storageKey = `rsvp:${d.names}:${c.event.originalDate || c.event.date}`;
  const store = {
    get() {
      try {
        return JSON.parse(localStorage.getItem(storageKey) || 'null');
      } catch {
        return null;
      }
    },
    set(v) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(v));
      } catch {
        /* localStorage mavjud emas */
      }
    },
  };
  let saved = preview ? null : store.get();
  const guestId = saved?.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
  const thanks = (a, name) => (a === 'yes' ? `Rahmat, ${name}! Sizni ${phrases(c)('thanksAt', 'to‘yda')} intizorlik bilan kutamiz.` : `Rahmat, ${name}! Xabar berganingiz uchun minnatdormiz.`);
  const showDone = (text, withChange = true) => {
    form.hidden = true;
    doneBox.hidden = false;
    doneBox.innerHTML = html`<p>${text}</p>${withChange ? html`<button class="link" type="button" id="rsvp-change">Javobni o‘zgartirish</button>` : ''}`.value;
    $('#rsvp-change')?.addEventListener('click', () => {
      doneBox.hidden = true;
      form.hidden = false;
      if (saved) {
        form.elements.namedItem('name').value = saved.name || '';
        for (const r of form.querySelectorAll('[name="attending"]')) r.checked = r.value === saved.attending;
        form.elements.namedItem('guests').value = saved.guests || '1';
        form.elements.namedItem('message').value = saved.message || '';
        sync();
      }
    });
  };
  const now = Date.now();
  if ((d.rsvpClosesAt && now > d.rsvpClosesAt.getTime()) || now >= d.start.getTime()) showDone('Javoblar qabul qilish muddati tugagan. Tilaklaringiz uchun rahmat!', false);
  else if (saved?.name && saved?.attending) showDone(thanks(saved.attending, saved.name));

  const submitLabel = $('.send > span', form);
  function sync() {
    guestsField.hidden = form.elements.namedItem('attending').value !== 'yes';
    submitLabel.textContent = form.elements.namedItem('message').value.trim() ? 'Tilak bilan yuborish' : 'Yuborish';
  }
  form.addEventListener('change', sync);
  form.addEventListener('input', sync);
  sync();
  const setStatus = (text, isError = false) => {
    status.textContent = text;
    status.classList.toggle('is-error', isError);
  };

  // Tilaklar galereyasi: har bir tilak — zarhal ramkada
  const garden = $('#garden');
  const grid = $('#garden-grid');
  const known = new Set();
  function addWish(w, { fresh = false } = {}) {
    const key = `${w.name}|${w.message}`;
    if (!garden || known.has(key)) return;
    known.add(key);
    garden.hidden = false;
    const el = document.createElement('div');
    el.className = `wish${fresh ? ' is-fresh' : ''}`;
    el.innerHTML = html`<p>${w.message}</p><span>${w.name}</span>`.value;
    fresh ? grid.prepend(el) : grid.append(el);
    $('#wish-count').textContent = String(known.size);
  }

  async function loadWishes() {
    if (preview) {
      [
        { name: 'Mehmon', message: 'Baxtingiz saroydek mustahkam, xonadoningiz to‘kin bo‘lsin!' },
        { name: 'Do‘stingiz', message: 'Umringiz birga, yo‘lingiz yorug‘ bo‘lsin.' },
        { name: 'Qarindoshingiz', message: 'Qo‘sha qaringlar!' },
      ].forEach((w) => addWish(w));
      return;
    }
    try {
      const json = await (await fetch('/api/wishes', { cache: 'no-store' })).json();
      if (json?.ok && Array.isArray(json.wishes)) json.wishes.slice(0, 60).forEach((w) => addWish(w));
    } catch {
      /* tarmoq yo'q */
    }
  }
  if (garden) loadWishes();
  if (garden && !preview) scope.every(() => !document.hidden && loadWishes(), 45000);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (preview) return setStatus('Ko‘rinish rejimi — javob yuborilmaydi.');
    const data = Object.fromEntries(new FormData(form));
    data.name = (data.name || '').trim();
    data.message = (data.message || '').trim();
    if (data.name.length < 2) return setStatus('Iltimos, ismingizni kiriting.', true);
    if (!data.attending) return setStatus('Iltimos, kela olishingizni belgilang.', true);
    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    setStatus('Yuborilmoqda…');
    try {
      const res = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, id: guestId, couple: d.names }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setStatus(json.error === 'not_configured' ? 'Hozircha javobni qabul qilib bo‘lmadi. Birozdan so‘ng urinib ko‘ring.' : 'Xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.', true);
        return;
      }
      const { website, ...answer } = data;
      saved = { ...answer, id: guestId };
      store.set(saved);
      setStatus('');
      showDone(thanks(data.attending, data.name));
      if (garden && data.message) {
        addWish({ name: data.name, message: data.message }, { fresh: true });
        setTimeout(() => garden.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }), 600);
      }
    } catch {
      setStatus('Internet aloqasini tekshirib, qayta urinib ko‘ring.', true);
    } finally {
      btn.disabled = false;
    }
  });
}

/* ------------------------------------ Ishga tushirish ------------------------------------ */
export async function mountSaroy(c, { preview = false } = {}) {
  newScope();
  const d = deriveConfig(c);
  const app = $('#app');
  // Ismlar ramkaga o'lchab sig'diriladi, shuning uchun shrift oldin yuklanadi (ko'pi bilan 2.5 soniya)
  try {
    const wait = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 2500))]);
    await wait(Promise.all([document.fonts.load('60px "Pinyon Script"', d.names), document.fonts.load('60px "Great Vibes S"', d.names), document.fonts.load('30px Oranienbaum', d.names)]));
  } catch {
    /* shriftsiz ham davom etamiz */
  }
  const y = window.scrollY;
  const root = document.documentElement;
  app.innerHTML = renderPage(c, d);
  fitNames();
  initClock(c);
  initCountdown(d);
  initCalendar(c, d);
  initScroll();
  initRsvp(c, d, preview);

  const gate = $('#gate');
  if (preview) {
    gate.remove();
    $('#music-toggle')?.remove();
    document.body.classList.add('is-open');
    window.scrollTo(0, y);
    return;
  }
  const music = initMusic(musicUrlOf(c));
  const ascroll = initAutoScroll(c, { slow: '.invite, .date', theme: { bg: 'rgba(4,34,26,.82)', ink: '#f3dfae' } });
  root.classList.add('is-locked');
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    window.scrollTo(0, 0);
    music.play();
    gate.classList.add('is-opening');
    $('#hero').classList.add('is-entering');
    setTimeout(() => document.body.classList.add('is-open'), reduced ? 0 : 2300);
    setTimeout(() => {
      gate.remove();
      root.classList.remove('is-locked');
      const fab = $('#music-toggle');
      if (fab) fab.hidden = false;
      // Ismlar to'liq yozilib, o'qilib bo'lgach sahifa o'zi yura boshlaydi
      setTimeout(() => ascroll.ready(), reduced ? 0 : 3000);
    }, reduced ? 100 : 3600);
  };
  gate.addEventListener('click', open);
}
