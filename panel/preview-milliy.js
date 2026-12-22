// «Milliy qish» — qoralama ko'rinishi: saytning o'z kodi bilan, «NAMUNA» belgisi bilan.
import { mountMilliy } from '../templates/milliy/app.js';

let started = false;
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data?.config || started) return;
  started = true;
  const { config, media, mediaBase } = e.data;
  globalThis.__TAKLIFNOMA_MEDIA__ = (name) => media?.[name] || `${mediaBase || '/media/'}${name}`;
  mountMilliy(config).catch((err) => console.error(err));
});
parent.postMessage({ previewReady: 'milliy' }, location.origin);
