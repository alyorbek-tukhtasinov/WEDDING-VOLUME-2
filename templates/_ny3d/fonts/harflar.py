# 3D ism uchun shrift: woff2 bo'laklari (lotin, kirill, kirill-ext) → three.js FontLoader JSON (faqat ismda uchraydigan belgilar).
#   python3 harflar.py chiqish.json lotin.woff2 kirill.woff2 kirill-ext.woff2      (kerak: pip install fonttools brotli)
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen, decomposeQuadraticSegment

BELGILAR = set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ‘’'-.,&!"
               "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюяЁёЎўҚқҒғҲҳ")

class Qalam(BasePen):
    def __init__(self, gs, k):
        super().__init__(gs)
        self.o, self.k = [], k
    def _q(self, *pts):
        for x, y in pts:
            self.o += [str(round(x * self.k)), str(round(y * self.k))]
    def _moveTo(self, p): self.o.append('m'); self._q(p)
    def _lineTo(self, p): self.o.append('l'); self._q(p)
    def _curveToOne(self, a, b, c): self.o.append('b'); self._q(c, a, b)
    def _qCurveToOne(self, a, b): self.o.append('q'); self._q(b, a)

chiq, *fayllar = sys.argv[1:]
glyphs, bosh = {}, None
for f in fayllar:
    t = TTFont(f)
    k = 1000 / t['head'].unitsPerEm
    bosh = bosh or t
    cmap, gs = t.getBestCmap(), t.getGlyphSet()
    for kod, nom in cmap.items():
        ch = chr(kod)
        if ch not in BELGILAR or ch in glyphs:
            continue
        q = Qalam(gs, k)
        gs[nom].draw(q)
        glyphs[ch] = {'ha': round(gs[nom].width * k), 'o': ' '.join(q.o)}
# Shriftda «ҳ» yo'q bo'lsa — «х» ning o'ng oyog'iga dumcha qo'shiladi
for a, b, w in (('ҳ', 'х', 62), ('Ҳ', 'Х', 78)):
    if a not in glyphs and b in glyphs:
        g = glyphs[b]; x = g['ha'] - 22
        glyphs[a] = {'ha': g['ha'] + 24, 'o': g['o'] + f' m {x - w} 40 l {x} 40 l {x} -150 l {x - w} -150 l {x - w} 40'}
yoq = BELGILAR - set(glyphs)
print(chiq, len(glyphs), "yo'q:", ''.join(sorted(yoq)))
h = bosh['hhea']; k = 1000 / bosh['head'].unitsPerEm
json.dump({'glyphs': glyphs, 'familyName': 'ism', 'ascender': round(h.ascent * k), 'descender': round(h.descent * k), 'underlinePosition': 0, 'underlineThickness': 0,
           'boundingBox': {'yMin': round(h.descent * k), 'yMax': round(h.ascent * k)}, 'resolution': 1000}, open(chiq, 'w'), ensure_ascii=False, separators=(',', ':'))
