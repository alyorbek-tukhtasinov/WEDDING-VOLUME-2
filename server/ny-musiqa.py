# Yangi yil namunalari uchun fon musiqasi: to'liq kod bilan sintez qilinadi, hech kimning yozuvi ishlatilmaydi.
#   python3 server/ny-musiqa.py [globus sovga milliy nyosmon]     (kerak: numpy, scipy, ffmpeg)
# globus  — «Yolkacha» (L. Bekman, 1903) kuyi, musiqa qutisida; sovga — «Jingle Bells» (J. Pierpont, 1857), qo'ng'iroqcha va torlar.
# Ikkalasining kuyi — jamoat mulki. milliy va nyosmon — shu loyiha uchun yozilgan kuylar.
# Natija: clients/demo-<nom>/media/music.mp3. Oxiri boshiga ulanadi (dum aylanib o'tadi) — uzluksiz takrorlanadi.
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve, lfilter

SR = 44100
ROOT = Path(__file__).resolve().parent.parent
rng = np.random.default_rng(7)
NOTA = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(n):
    d = NOTA[n[0]] + n.count('#') - n.count('b')
    return 12 * (int(n[-1]) + 1) + d


def hz(m):
    return 440 * 2 ** (((midi(m) if isinstance(m, str) else m) - 69) / 12)


def vaqt(d):
    return np.arange(int(d * SR)) / SR


def yumshoq(x, bosh=0.002, oxir=0.03):
    a, b = int(bosh * SR), int(oxir * SR)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
    return x


def quticha(m, d=2.4):
    f, t = hz(m), vaqt(d)
    x = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * s) for k, a, s in ((1, 1, 2.0), (2.0, 0.22, 3.6), (4.02, 0.16, 7), (6.8, 0.07, 16)))
    return yumshoq(x)


def tor(m, d=1.6, yorqin=0.5, sonish=0.996):
    """Chertilgan tor (Karplus–Strong): dutor, pitsikato"""
    f = hz(m)
    n = int(SR / f - 0.5)
    kasr = SR / f - 0.5 - n
    q = lfilter([1 - (1 - yorqin) * 0.8], [1, -(1 - yorqin) * 0.8], rng.uniform(-1, 1, n))
    x = np.zeros(int(d * SR))
    x[:n] = q - q.mean()
    # y[i] = x[i] + s·((1-k)·o'rtacha(i-n) + k·o'rtacha(i-n-1))
    a = np.zeros(n + 3)
    a[0] = 1
    a[n], a[n + 1], a[n + 2] = -sonish * (1 - kasr) / 2, -sonish / 2, -sonish * kasr / 2
    y = lfilter([1], a, x)
    return yumshoq(y / (np.abs(y).max() + 1e-9), 0.001, 0.08)


def pianino(m, d=3.5):
    f, t = hz(m), vaqt(d)
    x = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0003 * k * k) * t) * np.exp(-t * (0.9 + 0.55 * k)) / k ** 1.7 for k in range(1, 8))
    return yumshoq(x, 0.006, 0.2)


def parda(notalar, d):
    """Mayin fon: sal farqli chastotali torlar xori"""
    t = vaqt(d)
    x = np.zeros_like(t)
    for m in notalar:
        for s in (-0.0016, 0, 0.0019):
            p = rng.uniform(0, 6.28)
            x += sum(np.sin(2 * np.pi * hz(m) * (1 + s) * k * t + p * k) / k ** 2.2 for k in (1, 2, 3))
    o = min(d * 0.35, 1.4)
    return yumshoq(x / (3 * len(notalar)), o, o)


def qongiroqcha(d=0.16):
    t = vaqt(d)
    x = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((5200, 6350, 7480, 8900)))
    return yumshoq((x / 4 + 0.25 * rng.normal(size=len(t))) * np.exp(-t * 34))


def doira(tur, d=0.5):
    t = vaqt(d)
    if tur == 'bum':
        return yumshoq(np.sin(2 * np.pi * (82 * t + 1.5 * (1 - np.exp(-t * 30)))) * np.exp(-t * 11))
    x = np.sin(2 * np.pi * 310 * t) * np.exp(-t * 38) + 0.35 * lfilter([1, -0.8], [1], rng.normal(size=len(t))) * np.exp(-t * 60)
    return yumshoq(x)


class Tasma:
    def __init__(self, uzun):
        self.n = int(uzun * SR)
        self.b = np.zeros((self.n, 2))

    def qoy(self, t, x, kuch=1.0, pan=0.0):
        i = (int(t * SR) + np.arange(len(x))) % self.n  # dum boshiga o'tadi
        np.add.at(self.b, i, np.outer(x * kuch, (np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))))

    def saqla(self, nom, zal=0.25, uzunlik=2.2):
        t = vaqt(uzunlik)
        nam = np.zeros_like(self.b)
        for k in (0, 1):
            r = lfilter([0.35], [1, -0.65], rng.normal(size=len(t))) * np.exp(-t * 6.9 / uzunlik)
            r /= np.sqrt((r**2).sum())
            y = fftconvolve(np.concatenate([self.b[-len(r):, k], self.b[:, k]]), r)
            nam[:, k] = y[len(r):len(r) + self.n]
        x = self.b + nam * zal
        x = np.tanh(x / np.abs(x).max() * 1.15)
        x *= 10 ** (-17 / 20) / np.sqrt((x**2).mean())
        x *= min(1, 0.89 / np.abs(x).max())
        chiq = ROOT / 'clients' / f'demo-{nom}' / 'media' / 'music.mp3'
        chiq.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', str(chiq)], input=x.astype('<f4').tobytes(), check=True)
        print(f'✔ {nom}: {self.n / SR:.1f} s, {chiq.stat().st_size // 1024} KB')


def kuy(matn):
    """'E5:1 D5:.5 -:1' → [(nota, zarb)]"""
    return [(a, float(b)) for a, b in (x.split(':') for x in matn.split())]


def zarb(*matnlar):
    return [sum(d for _, d in kuy(m)) for m in matnlar]


def globus():
    z = 60 / 92
    a = 'G4:1 E5:1 E5:1 D5:1 E5:1 C5:1 G4:1 G4:1 G4:1 E5:1 E5:1 F5:1 D5:1 G5:3 '
    b = 'G4:1 A4:1 A4:1 F5:1 F5:1 E5:1 D5:1 C5:1 G4:1 E5:1 E5:1 D5:1 E5:1 C5:3 '
    assert zarb(a, b) == [16, 16]
    akk = ['C4 E4 G4', 'C4 E4 G4', 'G3 D4 F4', 'G3 B3 D4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 F4', 'C4 E4 G4']
    T = Tasma(68 * z)
    for q in range(2):
        t = q * 34 * z
        for n, d in kuy(a + b):
            m = midi(n) + 12
            T.qoy(t, quticha(m), 0.8, 0.12)
            if q:
                T.qoy(t + z / 2 if d > 1 else t, quticha(m + 12, 1.4), 0.16, 0.4)
            t += d * z
        for i, c in enumerate(akk):
            t0 = (q * 34 + 1 + i * 4) * z
            n = [midi(x) + 12 for x in c.split()]
            for k, j in enumerate((0, 1, 2, 1)):
                T.qoy(t0 + k * z, quticha(n[j]), 0.3, -0.35)
            T.qoy(t0 - 0.4, parda([x - 12 for x in n], 4 * z + 1), 0.22)
    T.saqla('globus', 0.45, 2.8)


def sovga():
    z = 60 / 176
    a = 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 '
    b1, b2 = 'E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 ', 'G5:1 G5:1 F5:1 D5:1 C5:4 '
    v = 'G4:1 E5:1 D5:1 C5:1 G4:3 G4:.5 G4:.5 G4:1 E5:1 D5:1 C5:1 A4:4 A4:1 F5:1 E5:1 D5:1 B4:4 G5:1 G5:1 F5:1 D5:1 E5:4 '
    v2 = 'G4:1 E5:1 D5:1 C5:1 G4:4 G4:1 E5:1 D5:1 C5:1 A4:3 A4:1 A4:1 F5:1 E5:1 D5:1 G5:1 G5:1 G5:1 G5:1 A5:1 G5:1 F5:1 D5:1 C5:2 G5:2 '
    ak, av = 'C C C C F C D G C C C C F C G C'.split(), 'C C C F F G G C C C C F F G G C'.split()
    assert zarb(a, b1, b2, v, v2) == [24, 8, 8, 32, 32]
    AK = {'C': ('C3', 'E4 G4 C5'), 'F': ('F2', 'F4 A4 C5'), 'G': ('G2', 'F4 G4 B4'), 'D': ('D3', 'F#4 A4 C5')}
    qism = [(a + b1 + a + b2, ak, 0), (v + v2, av, 1), (a + b1 + a + b2, ak, 2)]
    T = Tasma(len(qism) * 64 * z)
    for q, (matn, akk, tur) in enumerate(qism):
        t = q * 64 * z
        for n, d in kuy(matn):
            m = midi(n)
            if tur == 1:
                T.qoy(t, tor(m, 1.0, 0.7), 0.55, 0.15)
                T.qoy(t, quticha(m + 12, 1.0), 0.16, 0.3)
            else:
                T.qoy(t, quticha(m + 12, 1.5), 0.55, 0.15)
                T.qoy(t, tor(m, 0.8, 0.6), 0.35, -0.1)
            t += d * z
        for i, c in enumerate(akk):
            t0 = (q * 64 + i * 4) * z
            bas, ust = AK[c]
            for k in (0, 2):
                T.qoy(t0 + k * z, tor(midi(bas) + (7 if k and c != 'G' else 0), 0.9, 0.25), 0.6, -0.05)
                for x in ust.split():
                    T.qoy(t0 + (k + 1) * z, tor(x, 0.45, 0.45, 0.985), 0.2, -0.4)
            for k in range(4):
                T.qoy(t0 + k * z, qongiroqcha(), 0.2 if k % 2 else 0.12, 0.45)
    T.saqla('sovga', 0.2, 1.4)


def milliy():
    # 6/8 raqs usuli, re-doriy pardasi; dutorda qo'sh tor (pastki tor doim jaranglab turadi)
    z = 60 / 208  # nimchorak
    A = 'D4:2 F4:1 G4:3 A4:2 G4:1 F4:3 G4:1 F4:1 E4:1 F4:2 E4:1 D4:6 '
    B = 'A4:2 C5:1 D5:3 C5:2 B4:1 A4:3 G4:1 A4:1 B4:1 C5:2 B4:1 A4:6 '
    C = 'D5:2 E5:1 F5:3 E5:2 D5:1 C5:3 D5:1 C5:1 B4:1 A4:2 G4:1 A4:6 '
    D = 'A4:2 G4:1 F4:3 G4:2 F4:1 E4:3 F4:1 E4:1 D4:1 E4:2 C4:1 D4:6 '
    asos = {'A': 'D A D F C C D D'.split(), 'B': 'D D F F G G A A'.split(), 'C': 'D D C C G G A A'.split(), 'D': 'F F C C D C D D'.split()}
    tuz = 'AABDCBCDAD'
    assert zarb(A, B, C, D) == [24] * 4
    lad = dict(A=A, B=B, C=C, D=D)
    T = Tasma(len(tuz) * 24 * z)
    for q, h in enumerate(tuz):
        t = q * 24 * z
        for n, d in kuy(lad[h]):
            bol = int(d) if d <= 3 else 3
            T.qoy(t, tor(n, 1.7, 0.6, 0.997), 0.62, 0.12)
            for k in range(1, bol):  # dutor zarbi: cho'zilgan nota mayda takrorlanadi
                T.qoy(t + k * z, tor(n, 0.7, 0.45, 0.994), 0.2, 0.12)
            if q >= 4:
                T.qoy(t, pianino(midi(n) + 12, 1.6), 0.09, 0.45)
            t += d * z
        for i, c in enumerate(asos[h]):
            t0 = (q * 24 + i * 3) * z
            m = midi(c + '3')
            T.qoy(t0, tor(m, 1.6, 0.35, 0.997), 0.36, -0.3)
            T.qoy(t0 + 2 * z, tor(m + (7 if c != 'B' else 6), 0.9, 0.3, 0.995), 0.16, -0.3)
            if i % 2 == 0:
                T.qoy(t0 - 0.2, parda([m, m + 7, m + 12], 6 * z + 0.5), 0.13)
            if q >= 1:
                for k, tr, g in (((0, 'bum', 0.5), (2, 'tak', 0.13)) if i % 2 == 0 else ((0, 'tak', 0.2), (1, 'bum', 0.26), (2, 'tak', 0.12))):
                    T.qoy(t0 + k * z, doira(tr), g, 0.25)
    T.saqla('milliy', 0.3, 1.9)


def nyosmon():
    # Sekin vals: mayin pianino, cho'ziq fon, yulduzdek qo'ng'iroqchalar
    z = 60 / 84
    akk = ['D3 F#3 A3', 'B2 D3 F#3', 'G2 B2 D3', 'A2 C#3 E3', 'D3 F#3 A3', 'B2 D3 F#3', 'G2 B2 D3', 'A2 D3 E3',
           'G2 B2 D3', 'A2 C#3 E3', 'F#2 A2 C#3', 'B2 D3 F#3', 'G2 B2 D3', 'E3 G3 B3', 'A2 C#3 E3', 'D3 F#3 A3']
    k1 = 'F#5:2 E5:1 D5:3 B4:2 D5:1 C#5:3 F#5:2 G5:1 F#5:3 E5:1 D5:1 B4:1 E5:3 '
    k2 = 'D5:2 G5:1 E5:3 C#5:2 F#5:1 D5:3 B4:1 D5:1 G5:1 F#5:1 E5:1 D5:1 E5:2 C#5:1 D5:3 '
    assert zarb(k1, k2) == [24, 24]
    T = Tasma(2 * 48 * z)
    for q in range(2):
        t = q * 48 * z
        for n, d in kuy(k1 + k2):
            T.qoy(t, pianino(n, 4), 0.55, 0.08)
            if q:
                T.qoy(t, quticha(midi(n) + 12, 2.5), 0.13, 0.35)
            t += d * z
        for i, c in enumerate(akk):
            t0 = (q * 48 + i * 3) * z
            n = [midi(x) for x in c.split()]
            T.qoy(t0, pianino(n[0], 4), 0.42, -0.25)
            T.qoy(t0 + z, pianino(n[1] + 12, 3), 0.2, -0.2)
            T.qoy(t0 + 2 * z, pianino(n[2] + 12, 3), 0.2, -0.15)
            T.qoy(t0 - 0.7, parda([n[0], n[2], n[1] + 12, n[2] + 12], 3 * z + 1.6), 0.4)
            if i % 2:
                T.qoy(t0 + 1.5 * z, quticha(n[(i // 2) % 3] + 36, 2.6), 0.07, 0.6 * (-1) ** (i // 2))
    T.saqla('nyosmon', 0.5, 3.4)


HAMMASI = {'globus': globus, 'sovga': sovga, 'milliy': milliy, 'nyosmon': nyosmon}
for nom in sys.argv[1:] or HAMMASI:
    HAMMASI[nom]()
