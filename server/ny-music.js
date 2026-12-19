// Yangi yil tabriklari uchun musiqa: admin botga audio fayl yuboradi → shu ro'yxatga qo'shiladi.
// Repo'da emas, serverda: <DATA_DIR>/ny-music/<id>.<ext> + index.json. Sayt saqlanganda tanlangan trek
// sayt media papkasiga hardlink qilinadi (media/music.<ext>) — qurish va qoralama ko'rinishi uni o'zi oladi.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR } from './data.js';

const dir = () => path.join(DATA_DIR(), 'ny-music');
const indexFile = () => path.join(dir(), 'index.json');
export const NY_AUDIO = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg' };
const MAX_BYTES = 20e6;
export const MAX_TRACKS = 30;

export function listNyTracks() {
  try {
    const all = JSON.parse(fs.readFileSync(indexFile(), 'utf8'));
    return Array.isArray(all) ? all.filter((t) => t?.id && fs.existsSync(path.join(dir(), t.file))) : [];
  } catch {
    return [];
  }
}
export const findNyTrack = (id) => listNyTracks().find((t) => t.id === id) || null;
export const nyTrackPath = (t) => path.join(dir(), t.file);

function writeIndex(list) {
  fs.mkdirSync(dir(), { recursive: true });
  const tmp = `${indexFile()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
  fs.renameSync(tmp, indexFile());
}

/** Fayl turini mazmunidan aniqlash (kengaytmaga ishonilmaydi) */
export function sniffAudio(buf) {
  if (!buf || buf.length < 12) return '';
  if (buf.subarray(0, 3).toString() === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3';
  if (buf.subarray(4, 8).toString() === 'ftyp') return 'm4a';
  if (buf.subarray(0, 4).toString() === 'OggS') return 'ogg';
  return '';
}

/** Yangi trek. title — admin yozgan nom (izoh) yoki fayl nomi. */
export function addNyTrack(buf, title, { fileId = '', addedBy = '' } = {}) {
  const ext = sniffAudio(buf);
  if (!ext) throw new Error('Faqat MP3, M4A yoki OGG audio fayl');
  if (buf.length > MAX_BYTES) throw new Error('Fayl 20 MB dan katta');
  const list = listNyTracks();
  if (list.length >= MAX_TRACKS) throw new Error(`Koʻpi bilan ${MAX_TRACKS} ta trek — avval keraksizini oʻchiring`);
  const name = String(title || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Yangi yil qoʻshigʻi';
  const id = `ny-${crypto.randomBytes(3).toString('hex')}`;
  fs.mkdirSync(dir(), { recursive: true });
  fs.writeFileSync(path.join(dir(), `${id}.${ext}`), buf);
  const t = { id, title: name, file: `${id}.${ext}`, fileId, addedBy: String(addedBy), addedAt: new Date().toISOString() };
  writeIndex([...list, t]);
  return t;
}

export function renameNyTrack(id, title) {
  const list = listNyTracks();
  const t = list.find((x) => x.id === id);
  if (!t) return null;
  t.title = String(title || '').replace(/[<>]/g, '').trim().slice(0, 60) || t.title;
  writeIndex(list);
  return t;
}

/** Ro'yxatdan olib tashlash. Fayl o'chiriladi, lekin uni ishlatayotgan saytlardagi nusxa (hardlink) qoladi. */
export function removeNyTrack(id) {
  const list = listNyTracks();
  const t = list.find((x) => x.id === id);
  if (!t) return false;
  writeIndex(list.filter((x) => x.id !== id));
  fs.rmSync(path.join(dir(), t.file), { force: true });
  return true;
}

export function setNyTrackFileId(id, fileId) {
  const list = listNyTracks();
  const t = list.find((x) => x.id === id);
  if (!t || t.fileId === fileId) return;
  t.fileId = fileId;
  writeIndex(list);
}
