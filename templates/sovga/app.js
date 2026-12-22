// «Sovg'a qutisi»: lentani tortilsa bant yechiladi, qopqoq otiladi va folga sharlardan ism ko'tariladi.
// Tilaklar — oltita kichik quti, har biridan bitta 3D buyum chiqadi. Matnlar: templates/_ny3d/matn.js
import './fonts/fonts.css';
import './styles.css';
import { yarat, qismlar, html } from '../_ny3d/ilova.js';
import { createSovga } from './sahna.js';

export const mountSovga = yarat({
  id: 'sovga',
  createSahna: createSovga,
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
    const ochilgan = new Set();
    let bolim = 'bosh';
    let vaqt = 0;
    const tilak = (i) => {
      const yangi = !ochilgan.has(i);
      if (yangi) {
        ochilgan.add(i);
        sahna?.tilakOch(i, T.tilaklar[i][0]);
        ovoz.taq(0.25, 240);
      }
      ovoz.kuy([i, i + 2, i + 4], 0.09, 0.1);
      matn.classList.remove('is-in');
      clearTimeout(vaqt);
      vaqt = setTimeout(() => {
        matn.textContent = T.tilaklar[i][1];
        matn.classList.add('is-in');
      }, 260);
      $('#son').textContent = `${ochilgan.size} / ${T.tilaklar.length}`;
      if (ochilgan.size === T.tilaklar.length) $('#biri').style.visibility = 'hidden';
    };
    on($('#biri'), 'click', () => {
      const i = T.tilaklar.findIndex((_, j) => !ochilgan.has(j));
      if (i > -1) tilak(i);
    });
    return {
      och: () => {
        sahna.s.kor.tezlik(1.7);
        sahna.s.kut(1.6).then(() => sahna.s.kor.qoy(sahna.korinishlar().bosh));
        return sahna.och({
          lenta: () => ovoz.shabada(1.3, 700, 3200, 0.1),
          titra: () => [0, 0.14, 0.28, 0.42, 0.55, 0.68].forEach((t) => ovoz.taq(0.18, 120, t)),
          portla: () => (ovoz.taq(0.7, 70), ovoz.shabada(1, 900, 5000, 0.2), ovoz.kuy([0, 2, 4, 7])),
          tush: () => ovoz.taq(0.4, 95),
          shar: (i) => ovoz.qongiroq(i, 0.08),
        }).then(() => sahna.s.kor.tezlik(3.2));
      },
      yana: () => {
        sahna?.yana();
        ovoz.shabada(0.9, 900, 5000, 0.16);
        ovoz.kuy([0, 2, 4, 7]);
      },
      bolim: (q) => (bolim = q),
      kirishNuqta: (x, y) => !!sahna.s.nur(x, y, sahna.s.scene.children),
      nuqta(x, y) {
        if (bolim !== 'tilak') return;
        let o = sahna.s.nur(x, y, sahna.kutilar)?.object;
        while (o && o.userData.i == null) o = o.parent;
        if (o) tilak(o.userData.i);
      },
    };
  },
});
