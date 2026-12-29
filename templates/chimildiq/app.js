// "Chimildiq" shabloni: ekranni xonatlas parda yopib turadi. Mehmon uni barmog'i bilan ochadi,
// ortidan atlas iplaridan to'qilgan kelin-kuyov ismlari chiqadi. Oxirida parda qayta yopiladi.
// mountChimildiq() saytda (main.js) ishlatiladi; preview — paneldagi jonli ko'rinish uchun.
import './fonts/fonts.css';
import './styles.css';
import { deriveConfig, musicUrlOf, MONTHS, WEEKDAYS_SHORT } from '../../src/lib/config.js';
import { html, raw } from '../../src/lib/dom.js';
import brand from '@brand-config';
import { phrases } from '../../src/lib/events.js';
import { initAutoScroll } from '../../src/lib/autoscroll.js';
import { atlasTile } from './atlas.js';
import { createSilk } from './silk.js';
import { featherMask, inkTile, makeWord, wishStripe } from './weave.js';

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
function weekStrip(d) {
  // To'y haftasi, dushanbadan
  const monday = Date.UTC(d.year, d.month - 1, d.day) - ((d.weekday + 6) % 7) * 864e5;
  return Array.from({ length: 7 }, (_, i) => {
    const n = new Date(monday + i * 864e5).getUTCDate();
    return html`<li class="${n === d.day ? 'is-day' : ''}"><span>${WEEKDAYS_SHORT[i]}</span><b>${n}</b></li>`;
  });
}

const label = (inner, id = '') => html`<div class="label" ${raw(id ? `id="${id}"` : '')}>
  <div class="label__half label__half--l">${inner}</div>
  <div class="label__half label__half--r" aria-hidden="true">${inner}</div>
</div>`;

function renderPage(c, d) {
  const t = c.texts || {};
  const ph = phrases(c);
  const program = (c.program || []).filter((p) => p?.time && p?.title);
  const dress = c.dressCode?.text?.trim() || c.dressCode?.colors?.length ? c.dressCode : null;
  const contacts = (c.contacts || []).filter((x) => x?.name && x?.phone);
  const v = c.venue;
  const caption = t.heroCaption || ph('heroCaption', 'Nikoh to‘yiga taklifnoma');
  // Uzun ism yakuniy kartaga sig'ishi uchun: eng uzun so'zdagi harflar soni
  const longest = Math.max(...`${d.groom || ''} ${d.bride}`.split(/[\s-]+/).map((w) => w.length));
  const names = d.groom ? html`${d.groom} <i>va</i> ${d.bride}` : d.bride;

  return html`
    <canvas class="silk" id="silk" aria-hidden="true"></canvas>

    <div class="gate" id="gate">
      ${label(html`<p class="label__cap">${caption}</p><p class="label__main">Chimildiqni oching</p><p class="label__hint">Barmog‘ingiz bilan suring</p>`, 'gate-label')}
      <button class="gate__btn" id="gate-open" type="button" aria-label="Taklifnomani ochish"></button>
    </div>

    <button class="fab" id="music-toggle" type="button" aria-label="Musiqani yoqish" aria-pressed="false" hidden>${raw(ICON.music)}</button>

    <main class="page" id="page">
      <section class="hero" id="hero">
        <h1 class="sr-only">${d.names}</h1>
        <p class="hero__cap">${caption}</p>
        <div class="names" id="names" aria-hidden="true"></div>
        <p class="hero__date">${d.day}-${d.monthName} ${d.year}</p>
      </section>

      <section class="band band--anor invite">
        <h2>${t.greeting || 'Hurmatli mehmonimiz!'}</h2>
        <p class="invite__text">${t.invitation || ph('invitation', `Sizni farzandlarimiz ${d.groom} va ${d.bride}ning nikoh to‘yi marosimiga taklif etamiz.`, d.groom, d.bride)}</p>
        ${c.hosts ? html`<p class="invite__hosts">Hurmat bilan,<br /><b>${c.hosts}</b></p>` : ''}
      </section>

      <section class="band band--zafar date" id="date">
        <p class="date__day" id="date-day" aria-hidden="true"></p>
        <p class="date__month"><b>${d.monthName}</b><span>${d.weekdayName}, soat ${c.event.time}</span></p>
        <ol class="week" aria-label="To‘y haftasi">${weekStrip(d)}</ol>
        ${c.effects?.countdown === false ? '' : html`
        <div class="count" id="countdown" aria-label="${ph('until', 'To‘yimizgacha')}">
          ${['kun', 'soat', 'daqiqa', 'soniya'].map((u) => html`<div><b data-unit="${u}">00</b><span>${u}</span></div>`)}
        </div>
        <p class="count__done" id="countdown-done" hidden>${ph('came', 'To‘y kuni keldi. Biz bilan bo‘lganingiz uchun rahmat!')}</p>`}
        <div class="btns"><a class="btn" id="gcal" target="_blank" rel="noopener">Google taqvimga</a><button class="btn" id="ics" type="button">Telefon taqvimiga</button></div>
      </section>

      ${program.length ? html`
      <section class="band band--nil program" id="program">
        <h2>${ph('programTitle', 'To‘y dasturi')}</h2>
        <ol class="thread" id="thread">
          ${program.map((p) => html`<li><time>${p.time}</time><p>${p.title}</p></li>`)}
        </ol>
      </section>` : ''}

      <section class="band band--yashil venue" id="venue">
        <div class="pin" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <h2>${v.name}</h2>
        <p class="venue__address">${v.address}</p>
        ${v.googleMaps || v.yandexMaps ? html`<div class="btns">
          ${v.googleMaps ? html`<a class="btn btn--full" href="${v.googleMaps}" target="_blank" rel="noopener">Google xaritada ochish</a>` : ''}
          ${v.yandexMaps ? html`<a class="btn" href="${v.yandexMaps}" target="_blank" rel="noopener">Yandex xarita</a>` : ''}
        </div>` : ''}
      </section>

      ${dress ? html`
      <section class="band band--pushti dress">
        <h2>${'Kiyim ranglari'}</h2>
        ${dress.text ? html`<p class="lead">${dress.text}</p>` : ''}
        ${dress.colors?.length ? html`<div class="cloths">${dress.colors.map((col, i) => html`<i style="--c:${col};--i:${i}"></i>`)}</div>` : ''}
      </section>` : ''}

      ${c.rsvp?.enabled ? html`
      <section class="band band--oq rsvp" id="rsvp">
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
          <button class="btn btn--full btn--send" type="submit"><span>Yuborish</span></button>
          <p class="form__status" id="rsvp-status" role="status" aria-live="polite"></p>
          ${d.rsvpClosesAt ? html`<p class="hint">Javobingizni ${Number(c.rsvp.deadline.slice(8))}-${MONTHS[Number(c.rsvp.deadline.slice(5, 7)) - 1]}gacha kutamiz</p>` : ''}
        </form>
        <div class="done" id="rsvp-done" hidden></div>
        ${c.rsvp.showWishes === false ? '' : html`<div class="bolt" id="garden" hidden>
          <h3>Tilaklar atlasi</h3>
          <p class="lead">Har bir tilak matoga yangi yo‘l bo‘lib qo‘shiladi. Hozir <b id="wish-count">0</b> ta.</p>
          <div class="bolt__cloth" id="garden-grid"></div>
        </div>`}
      </section>` : ''}

      <section class="final" id="final">
        <div class="final__card">
          <p class="final__lead">${t.closing || 'Tashrifingiz biz uchun katta sharaf!'}</p>
          <p class="final__names" style="--n:${longest}">${names}</p>
          ${contacts.length ? html`<div class="btns">${contacts.map((ct) => html`<a class="btn" href="tel:${ct.phone.replace(/[^\d+]/g, '')}">${ct.name}: ${ct.phone}</a>`)}</div>` : ''}
          ${brandLink()}
        </div>
      </section>
    </main>
    <audio id="music" loop preload="none"></audio>
  `.value;
}

/* ------------------------------------ Parda ------------------------------------ */
function initSilk({ preview, onOpen }) {
  const canvas = $('#silk');
  const gate = $('#gate');
  const final = $('#final');
  const hero = $('#hero');
  let silk = null;
  try {
    silk = createSilk(canvas, atlasTile({ w: 1024, h: 2048, palette: 'shohi' }));
  } catch {
    /* WebGL yo'q: parda o'rnida oddiy atlas fon */
  }
  if (!silk) {
    canvas.hidden = true;
    const url = `url(${atlasTile({ palette: 'shohi' }).toDataURL()})`;
    gate.style.background = `${url} 50% 50% / 50vw`;
    final.style.background = `${url} 50% 50% / 50vw`;
  }
  let open = preview ? 1 : 0;
  let target = open;
  let vel = 0;
  let state = preview ? 'open' : 'closed';
  const touch = { x: 0, y: 0, k: 0, want: 0 };
  const label = $('#gate-label');

  let last = 0;
  let raf = 0;
  const frame = (now) => {
    raf = 0;
    if (!scope.alive) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (state !== 'open') {
      // Prujina: qo'yib yuborilganda mato o'z og'irligi bilan suriladi
      const stiff = state === 'opening' ? 9 : 60;
      vel += ((target - open) * stiff - vel * (state === 'opening' ? 5.2 : 14)) * dt;
      open += vel * dt;
      if (state === 'opening' && open > 0.995) {
        open = 1;
        state = 'open';
      }
      label?.style.setProperty('--o', String(Math.max(0, open)));
    }
    touch.k += (touch.want - touch.k) * Math.min(1, dt * 7);
    const vh = innerHeight;
    const y = scrollY;
    const fr = final.getBoundingClientRect();
    const atFinal = state === 'open' && !preview && fr.top < vh;
    const atHero = y < hero.offsetHeight;
    if (silk && (atFinal || atHero)) {
      canvas.style.visibility = 'visible';
      canvas.classList.toggle('is-back', atFinal);
      const p = clamp((vh - fr.top) / Math.min(vh, fr.height) - 0.15, 0, 0.85) / 0.85;
      silk.draw({
        open: atFinal ? 1 - p * p * (3 - 2 * p) : clamp(open, 0, 1.02),
        time: reduced ? 1 : now / 1000,
        wind: reduced ? 0 : 1 + Math.min(1.5, Math.abs(vel)),
        touch: [touch.x, touch.y, touch.k],
        lift: atFinal ? 0 : (y / vh) * 2,
      });
    } else canvas.style.visibility = 'hidden';
    if (!reduced || state !== 'open') request();
  };
  const request = () => (raf ||= requestAnimationFrame(frame));
  scope.on(window, 'scroll', request, { passive: true });
  scope.on(window, 'resize', () => (silk?.resize(), request()));
  scope.cleanup(() => (cancelAnimationFrame(raf), silk?.destroy()));
  request();
  if (preview) return;

  const go = () => {
    if (state === 'opening' || state === 'open') return;
    state = 'opening';
    target = 1.03;
    touch.want = 0;
    gate.classList.add('is-opening');
    onOpen();
  };
  if (reduced) {
    $('#gate-open').addEventListener('click', () => { open = 1; go(); });
    return;
  }
  const btn = $('#gate-open');
  let start = null;
  const norm = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
  scope.on(btn, 'pointerdown', (e) => {
    start = e.clientX;
    btn.setPointerCapture?.(e.pointerId);
    [touch.x, touch.y] = norm(e);
    touch.want = 1;
    state = 'drag';
  });
  scope.on(btn, 'pointermove', (e) => {
    if (state === 'opening' || state === 'open') return;
    if (start === null) {
      // Sichqoncha ustidan o'tsa, mato yengil bo'rtadi
      [touch.x, touch.y] = norm(e);
      touch.want = 0.45;
      return;
    }
    [touch.x, touch.y] = norm(e);
    target = clamp(Math.abs(e.clientX - start) / (innerWidth * 0.9), 0, 0.6);
    if (target > 0.3) (start = null), go();
  });
  const end = () => {
    if (start === null) return;
    start = null;
    if (state === 'drag') (target = 0), (touch.want = 0);
  };
  scope.on(btn, 'pointerup', end);
  scope.on(btn, 'pointercancel', end);
  // Oddiy bosish va klaviatura ham ochadi
  btn.addEventListener('click', go);
}

/* ------------------------------------ Ismlar ------------------------------------ */
function initNames(d) {
  const host = $('#names');
  const vw = Math.min(innerWidth, 560);
  const rows = d.groom ? [d.groom, d.bride] : [d.bride];
  const words = rows.map((text, i) => {
    const w = makeWord(text, { width: vw * 0.73, max: vw * 0.32, dpr: Math.min(devicePixelRatio || 1, 2), seed: 5 + i * 8 });
    const cv = Object.assign(document.createElement('canvas'), { width: w.W, height: w.H });
    cv.style.cssText = `width:${w.cssW}px;height:${w.cssH}px`;
    host.append(cv);
    if (i === 0 && rows.length > 1) host.insertAdjacentHTML('beforeend', '<span>va</span>');
    return { w, cv, g: cv.getContext('2d') };
  });
  return {
    show(instant) {
      host.classList.add('is-in');
      const t0 = performance.now();
      const step = (now) => {
        let more = false;
        words.forEach(({ w, cv, g }, i) => {
          const t = instant ? 1 : clamp((now - t0 - i * 320) / 2000);
          g.clearRect(0, 0, cv.width, cv.height);
          if (t > 0) w.paint(g, t);
          if (t < 1) more = true;
        });
        if (more && scope.alive) requestAnimationFrame(step);
      };
      step(t0);
    },
  };
}

/** Sana raqami ko'ringanda to'qiladi. */
function initDay(d) {
  const host = $('#date-day');
  const vw = Math.min(innerWidth, 560);
  const w = makeWord(String(d.day), { width: vw * 0.86, max: vw * 0.74, dpr: Math.min(devicePixelRatio || 1, 2), seed: 12, fill: '#17102e' });
  const cv = Object.assign(document.createElement('canvas'), { width: w.W, height: w.H });
  cv.style.cssText = `width:${w.cssW}px;height:${w.cssH}px`;
  host.append(cv);
  const g = cv.getContext('2d');
  if (reduced || !('IntersectionObserver' in window)) return w.paint(g, 1);
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const t0 = performance.now();
    const step = (now) => {
      const t = clamp((now - t0) / 1250);
      g.clearRect(0, 0, cv.width, cv.height);
      w.paint(g, t);
      if (t < 1 && scope.alive) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.35 });
  io.observe(host);
  scope.cleanup(() => io.disconnect());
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

/* ------------------------------------ Surilishga bog'liq harakat ------------------------------------ */
function initScroll() {
  const bands = $$('.band');
  const thread = $('#thread');
  const items = thread ? $$('li', thread) : [];
  if (reduced) {
    bands.forEach((b) => b.style.setProperty('--in', '1'));
    thread?.style.setProperty('--len', '1');
    items.forEach((i) => i.classList.add('is-in'));
    return;
  }
  const upd = () => {
    const vh = innerHeight;
    for (const b of bands) {
      const r = b.getBoundingClientRect();
      if (r.top < vh * 1.3 && r.bottom > -vh * 0.3) b.style.setProperty('--in', String(clamp((vh - r.top) / (vh * 0.7))));
    }
    if (thread) {
      const r = thread.getBoundingClientRect();
      const len = clamp((vh * 0.72 - r.top) / r.height);
      thread.style.setProperty('--len', String(len));
      for (const i of items) i.classList.toggle('is-in', i.offsetTop + 20 < len * r.height);
    }
  };
  let q = 0;
  scope.on(window, 'scroll', () => (q ||= requestAnimationFrame(() => ((q = 0), upd()))), { passive: true });
  scope.on(window, 'resize', upd);
  upd();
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

  const submitLabel = $('button[type="submit"] span', form);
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

  // Tilaklar atlasi: har bir tilak — matoga yangi yo'l
  const garden = $('#garden');
  const grid = $('#garden-grid');
  const known = new Set();
  function addWish(w, { fresh = false } = {}) {
    const key = `${w.name}|${w.message}`;
    if (!garden || known.has(key)) return;
    known.add(key);
    garden.hidden = false;
    const s = wishStripe(key);
    const el = document.createElement('div');
    el.className = `wish${s.dark ? ' wish--dark' : ''}${fresh ? ' is-fresh' : ''}`;
    el.style.cssText = `--bg:${s.bg};--dot:${s.dot}`;
    el.innerHTML = html`<p>${w.message}</p><span>${w.name}</span>`.value;
    fresh ? grid.prepend(el) : grid.append(el);
    $('#wish-count').textContent = String(known.size);
  }

  async function loadWishes() {
    if (preview) {
      [
        { name: 'Mehmon', message: 'Baxtingiz atlasdek rang-barang bo‘lsin!' },
        { name: 'Do‘stingiz', message: 'Oilangiz mustahkam, xonadoningiz nurga to‘la bo‘lsin.' },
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
export async function mountChimildiq(c, { preview = false } = {}) {
  newScope();
  const d = deriveConfig(c);
  const app = $('#app');
  // Ismlar canvas'da chiziladi, shuning uchun shrift oldin yuklanadi (ko'pi bilan 2.5 soniya)
  try {
    const sample = `${d.names}0123456789`;
    await Promise.race([document.fonts.load('60px "Yeseva One"', sample), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* shriftsiz ham davom etamiz */
  }
  const y = window.scrollY;
  const root = document.documentElement;
  root.style.setProperty('--ink-tile', `url(${inkTile().toDataURL()})`);
  root.style.setProperty('--feather', `url(${featherMask()})`);
  app.innerHTML = renderPage(c, d);
  const names = initNames(d);
  initDay(d);
  initCountdown(d);
  initCalendar(c, d);
  initScroll();
  initRsvp(c, d, preview);

  const gate = $('#gate');
  if (preview) {
    gate.remove();
    $('#music-toggle')?.remove();
    document.body.classList.add('is-open');
    initSilk({ preview: true });
    names.show(true);
    window.scrollTo(0, y);
    return;
  }
  const music = initMusic(musicUrlOf(c));
  const ascroll = initAutoScroll(c, { slow: '.invite, .date', theme: { bg: 'rgba(23,16,46,.72)', ink: '#fff' } });
  root.classList.add('is-locked');
  initSilk({
    onOpen() {
      window.scrollTo(0, 0);
      music.play();
      setTimeout(() => names.show(reduced), reduced ? 0 : 520);
      setTimeout(() => {
        gate.remove();
        root.classList.remove('is-locked');
        document.body.classList.add('is-open');
        const fab = $('#music-toggle');
        if (fab) fab.hidden = false;
        ascroll.ready();
      }, reduced ? 100 : 2600);
    },
  });
}
