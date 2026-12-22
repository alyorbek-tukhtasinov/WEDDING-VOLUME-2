# Shriftda «ҳ/Ҳ» bo'lmasa: kirill bo'lagidagi «х/Х» ga dumcha qo'shib, faqat shu ikki harfli kichik woff2 yasaydi (asl shriftlar — OFL).
#   python3 ha.py kirill.woff2 chiqish.woff2      (kerak: pip install fonttools brotli)
import sys
from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

t = TTFont(sys.argv[1])
s = subset.Subsetter(subset.Options(layout_features=[], name_IDs=[], notdef_outline=False))
s.populate(unicodes=[0x445, 0x425])
s.subset(t)
gs, k = t.getGlyphSet(), t['head'].unitsPerEm / 1000
cmap = t.getBestCmap()
yangi = {}
for eski, kod, w in ((0x445, 0x4B3, 62), (0x425, 0x4B2, 78)):
    nom = cmap[eski]
    yangi[kod] = nom
    en, lsb = t['hmtx'][nom]
    q = TTGlyphPen(None)
    yozuv = DecomposingRecordingPen(gs)
    gs[nom].draw(yozuv)
    yozuv.replay(q)
    x = en - 22 * k
    for i, (a, b) in enumerate(((x - w * k, 40 * k), (x, 40 * k), (x, -150 * k), (x - w * k, -150 * k))):
        (q.lineTo if i else q.moveTo)((round(a), round(b)))
    q.closePath()
    t['glyf'][nom] = q.glyph()
    t['hmtx'][nom] = (round(en + 24 * k), lsb)
for tab in t['cmap'].tables:
    tab.cmap = dict(yangi)
t.flavor = 'woff2'
t.save(sys.argv[2])
