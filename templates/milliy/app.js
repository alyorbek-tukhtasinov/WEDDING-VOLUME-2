// «Milliy qish»: koshinli peshtoq, o'yma eshik ochiladi va qorli hovliga kiriladi. So'rida dasturxon, xurmo daraxtida oltita tilak.
// Matnlar: templates/_ny3d/matn.js, naqshlar: naqsh.js
import './fonts/fonts.css';
import './styles.css';
import { yarat, qismlar, html } from '../_ny3d/ilova.js';
import { createMilliy } from './sahna.js';

export const mountMilliy = yarat({
  id: 'milliy',
  createSahna: createMilliy,
  sahifa: (c, T, yil, demo) => html`${qismlar.kirish(c, T, demo)}
    <main id="hikoya">
      <section class="qism qism--bosh" data-q="bosh"><h2 class="bosh__tabrik">${T.tabrik}</h2><p class="pastga">${T.k('Pastga suring')}</p></section>
      <section class="qism qism--xat" data-q="xat">${qismlar.xat(c, T)}</section>
      <section class="qism qism--tilak" data-q="tilak">
        <div class="tilak" aria-live="polite"><p class="tilak__matn is-in" id="tilak">${T.bos}</p></div>
        <div class="tilak__past"><p class="tilak__son" id="son">0 / ${T.tilaklar.length}</p><button class="btn" id="biri" type="button">${T.biri}</button></div>
      </section>
      <section class="qism qism--sanoq" data-q="sanoq">${qismlar.sanoq(T, yil)}</section>
      ${qismlar.suratlar(c, T)}
      ${qismlar.oxiri(c, T, T.salyut)}
    </main>`,
  boshqar({ $, on, T, sahna, ovoz }) {
    const matn = $('#tilak');
    const uzilgan = new Set();
    let bolim = 'bosh';
    let vaqt = 0;
    const tilak = (i) => {
      if (uzilgan.has(i)) return;
      uzilgan.add(i);
      sahna?.uz(i);
      ovoz.kuy([i, i + 2, i + 5], 0.1, 0.1);
      matn.classList.remove('is-in');
      clearTimeout(vaqt);
      vaqt = setTimeout(() => {
        matn.textContent = T.tilaklar[i];
        matn.classList.add('is-in');
      }, 320);
      $('#son').textContent = `${uzilgan.size} / ${T.tilaklar.length}`;
      if (uzilgan.size === T.tilaklar.length) $('#biri').style.visibility = 'hidden';
    };
    on($('#biri'), 'click', () => {
      const i = T.tilaklar.findIndex((_, j) => !uzilgan.has(j));
      if (i > -1) tilak(i);
    });
    return {
      och: () =>
        sahna.och({
          taq: () => ovoz.taq(0.7, 150),
          eshik: () => (ovoz.shabada(2.2, 90, 320, 0.3), ovoz.taq(0.4, 70, 0.1)),
          hovli: () => ovoz.shabada(2, 700, 2400, 0.08),
          harf: (i) => ovoz.qongiroq(i, 0.09),
        }),
      yana: () => {
        sahna?.uchir();
        ovoz.shabada(1.6, 500, 2600, 0.12);
        ovoz.kuy([0, 2, 4, 7]);
      },
      bolim: (q) => (bolim = q),
      kirishNuqta: () => true,
      nuqta(x, y) {
        if (bolim !== 'tilak') return;
        let o = sahna.s.nur(x, y, sahna.tilakli)?.object;
        while (o && o.userData.i == null) o = o.parent;
        if (o) tilak(o.userData.i);
      },
    };
  },
});
