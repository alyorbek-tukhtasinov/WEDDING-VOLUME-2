// Botdagi «👀 Ko'rib chiqish» Mini App tugmasi (boshqaruv.<domen>/korinish.html?s=<nom>): mijoz o'z qoralamasini
// "NAMUNA" belgisi bilan ko'radi. Faqat Telegram ichida ochiladi — server Telegram imzosini va egasini tekshiradi. Sayt yig'ilmaydi — shablonning jonli ko'rinish sahifasi (preview-*.html) ishlatiladi.
const PREVIEW = { volume5: 'volume5', volume3: 'volume3', volume4: 'volume3', osmon: 'osmon', volume2: 'v2', suzani: 'suzani', chimildiq: 'chimildiq', saroy: 'saroy', bulut: 'bulut', kitob: 'kitob', yz: 'yz', klassik: 'klassik', tort: 'tort', sevgi: 'sevgi', yulduz: 'yulduz', qorli: 'qorli', tutun: 'tutun', nyosmon: 'nyosmon', globus: 'globus', sovga: 'sovga', milliy: 'milliy' };

const msg = document.getElementById('msg');
const q = new URLSearchParams(location.search);

async function main() {
  const tg = window.Telegram?.WebApp;
  tg?.ready?.();
  tg?.expand?.();
  if (!tg?.initData) {
    msg.textContent = 'Taklifnomani faqat Telegram botimiz ichida, «👀 Ko‘rib chiqish» tugmasi orqali ko‘rish mumkin.';
    return;
  }
  let data;
  try {
    const r = await fetch(`/api/panel/app/draft?s=${encodeURIComponent(q.get('s') || '')}`, { cache: 'no-store', headers: { 'X-Telegram-Init-Data': tg.initData } });
    data = await r.json();
  } catch {
    msg.textContent = 'Internet aloqasini tekshirib, sahifani yangilang.';
    return;
  }
  if (!data?.ok) {
    msg.textContent = data?.message || 'Taklifnoma topilmadi.';
    return;
  }
  // To'langan bo'lsa — haqiqiy saytga
  if (data.paid && data.url) {
    location.replace(data.url);
    return;
  }
  const frame = document.createElement('iframe');
  frame.id = 'frame';
  frame.title = 'Taklifnoma';
  frame.src = `/preview-${PREVIEW[data.template] || 'v2'}.html`;
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data?.previewReady) return;
    frame.contentWindow.postMessage({ config: data.config, media: {}, mediaBase: data.mediaBase || '/media/' }, location.origin);
  });
  document.body.append(frame);
  msg.remove();
}
main();
