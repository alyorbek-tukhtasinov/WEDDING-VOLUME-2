// «Tutun yozgan ism» (Yangi yil tabrigi) — qoralama ko'rinishi: saytning o'z kodi bilan, «NAMUNA» belgisi bilan.
import { mountTutun } from '../templates/tutun/app';
import type { NyConfig } from '../templates/_ny/core';

let started = false;
window.addEventListener('message', (e: MessageEvent) => {
  if (e.origin !== location.origin || !e.data?.config || started) return;
  started = true;
  const { config, media, mediaBase } = e.data as { config: NyConfig; media?: Record<string, string>; mediaBase?: string };
  (globalThis as unknown as { __TAKLIFNOMA_MEDIA__: (n: string) => string }).__TAKLIFNOMA_MEDIA__ = (name) => media?.[name] || `${mediaBase || '/media/'}${name}`;
  mountTutun(config, { preview: true }).catch((err) => console.error(err));
});
parent.postMessage({ previewReady: 'tutun' }, location.origin);
