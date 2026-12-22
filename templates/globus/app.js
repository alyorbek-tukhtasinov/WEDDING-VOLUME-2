// «Qor globusi»: stol ustidagi shisha shar. Silkitilsa — qor yog'adi, oltin harflardan ism chiqadi, har silkitishda bitta tilak.
// Sanoq bo'limida kamera shar ichidagi qorli ko'chaga kiradi. Matnlar: templates/_ny3d/matn.js
import './fonts/fonts.css';
import './styles.css';
import { yarat, qismlar, html } from '../_ny3d/ilova.js';
import { createGlobus } from './sahna.js';

export const mountGlobus = yarat({
  id: 'globus',
  createSahna: createGlobus,
  sahifa: (c, T, yil, demo) => html`${qismlar.kirish(c, T, demo)}
    <main id="hikoya">
      <section class="qism qism--bosh" data-q="bosh"><h2 class="bosh__tabrik">${T.tabrik}</h2><p class="pastga">${T.k('Pastga suring')}</p></section>
      <section class="qism qism--xat" data-q="xat">${qismlar.xat(c, T)}</section>
      <section class="qism qism--tilak" data-q="tilak">
        <div class="tilak" aria-live="polite"><p class="tilak__matn is-in" id="tilak">${T.bos}</p></div>
        <div class="tilak__past"><p class="tilak__son" id="son">0 / ${T.tilaklar.length}</p><button class="btn" id="silkit" type="button">${T.och}</button></div>
      </section>
      <section class="qism qism--sanoq" data-q="sanoq">${qismlar.sanoq(T, yil)}</section>
      ${qismlar.suratlar(c, T)}
      ${qismlar.oxiri(c, T, T.yana)}
    </main>`,
  boshqar({ $, on, T, sahna, ovoz, calm }) {
    const matn = $('#tilak');
    let n = 0;
    let bolim = 'bosh';
    const silkit = async (tugadi) => {
      ovoz.shabada(1.7, 260, 1900, 0.16);
      await sahna.silkit(() => ovoz.taq(0.4, 90));
      tugadi?.();
    };
    let kutmoqda = false;
    const tilak = async () => {
      if (kutmoqda || !sahna) return;
      kutmoqda = true;
      matn.classList.remove('is-in');
      const i = n % T.tilaklar.length;
      n++;
      await silkit();
      matn.textContent = T.tilaklar[i];
      matn.classList.add('is-in');
      ovoz.qongiroq(i * 2);
      ovoz.qongiroq(i * 2 + 2, 0.1, 0.14);
      $('#son').textContent = `${Math.min(n, T.tilaklar.length)} / ${T.tilaklar.length}`;
      $('#silkit').textContent = T.yana;
      kutmoqda = false;
    };
    on($('#silkit'), 'click', tilak);
    sahna?.flik(() => {
      if (!document.body.classList.contains('tayyor')) return $('#och')?.click();
      return bolim === 'tilak' ? tilak() : silkit();
    });
    // Telefonning o'zini silkitish (iPhone alohida ruxsat so'raydi — u yerda tugma va barmoq bilan)
    let oxirgi = 0;
    if (!calm && typeof DeviceMotionEvent !== 'undefined' && !DeviceMotionEvent.requestPermission)
      on(window, 'devicemotion', (e) => {
        const a = e.accelerationIncludingGravity;
        if (!a || Math.hypot(a.x, a.y, a.z) < 23 || Date.now() - oxirgi < 1800) return;
        oxirgi = Date.now();
        if (!document.body.classList.contains('tayyor')) $('#och')?.click();
        else if (bolim === 'tilak') tilak();
        else silkit();
      });
    return {
      async och() {
        sahna.s.kor.qoy(sahna.korinishlar().bosh);
        await silkit();
        await sahna.ismChiqar((i) => {
          ovoz.taq(0.16, 220);
          ovoz.qongiroq(i, 0.09);
        });
      },
      yana: () => silkit(() => ovoz.kuy([0, 2, 4, 7])),
      bolim: (q) => (bolim = q),
      kirishNuqta: () => true,
    };
  },
});
