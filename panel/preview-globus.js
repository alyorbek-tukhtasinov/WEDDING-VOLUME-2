// «Qor globusi» — qoralama ko'rinishi: saytning o'z kodi bilan, «NAMUNA» belgisi bilan.
import { mountGlobus } from '../templates/globus/app.js';

let started = false;
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data?.config || started) return;
  started = true;
  const { config, media, mediaBase } = e.data;
  globalThis.__TAKLIFNOMA_MEDIA__ = (name) => media?.[name] || `${mediaBase || '/media/'}${name}`;
  mountGlobus(config).catch((err) => console.error(err));
});
parent.postMessage({ previewReady: 'globus' }, location.origin);
