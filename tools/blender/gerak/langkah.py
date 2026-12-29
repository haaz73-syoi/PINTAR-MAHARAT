"""RAWI: penyelesai langkah (jalan, jalan laju, lari) untuk semua orang dalam permainan. Python dan numpy/scipy sahaja.

Kenapa: gait() lama (watak/animate_v2.py) membengkokkan lutut 35 hingga 45 darjah semasa kaki menanggung berat dan
meluruskannya semasa menolak. Orang sebenar terbalik. Pinggul juga tidak pernah beralih ke sisi.

Caranya: lengkung lutut, paha dan tapak daripada rujukan Gait Motion (.claude/skills/gait-motion, MIT) menjadi sasaran.
Tapak yang berpijak kekal di satu tempat di tanah (bergolek pada tumit, kemudian pada hujung kasut). Ketinggian pinggul,
tempat tumit mendarat dan sudut tolakan dicari (least squares) supaya lutut mengikut sasaran itu dengan ukuran kaki watak
ini sendiri. Semasa dihayun, kaki mengikut sudut paha dan lutut rujukan, dan disambung tanpa hentakan pada kedua-dua hujung.

Paksi di sini: y ke depan, z ke atas, unit model. u = fasa kaki, 0 = tumit mendarat.
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares

# fasa, paha (+ depan), lutut (bengkok), tapak (+ jari ke bawah). Baris jalan: Gait Motion.
JALAN = [(0, 22, 5, -17), (.10, 21, 16, 0), (.18, 13, 14, 0), (.33, -5, 5, 0), (.47, -14, 9, 7), (.50, -14, 14, 12),
         (.59375, -2, 44, 54), (.69, 13, 62, 49), (.78, 24, 55, 24), (.88, 25, 19, -10), (.96, 23, 5, -19), (1, 22, 5, -17)]
# Jalan laju: ayunan paha lebih besar, lutut lebih menyerap semasa mendarat.
LAJU = [(0, 27, 7, -20), (.09, 25, 20, 0), (.17, 16, 18, 0), (.32, -5, 8, 0), (.45, -17, 11, 9), (.48, -17, 16, 15),
        (.57, -4, 46, 56), (.67, 16, 66, 50), (.77, 30, 58, 22), (.88, 32, 22, -12), (.96, 28, 7, -21), (1, 27, 7, -20)]
# Lari biasa (bukan pecut): lutut depan rendah, tumit belakang tidak dilipat sampai ke punggung, badan tinggi semasa berpijak.
LARI = [(0, 27, 15, -5), (.06, 23, 27, 0), (.12, 12, 29, 3), (.19, -7, 22, 20), (.26, -21, 16, 44), (.33, -22, 34, 60),
        (.42, -10, 60, 62), (.54, 13, 72, 44), (.66, 32, 60, 20), (.77, 37, 40, 2), (.89, 32, 19, -9), (1, 27, 15, -5)]
# Lari perlahan: langkah lebih pendek, kaki lebih lama di tanah. Dipakai semasa mula lari, membelok tajam dan membawa barang.
LARI_KECIL = [(0, 23, 13, -7), (.07, 20, 26, 0), (.15, 10, 30, 2), (.23, -4, 24, 12), (.30, -15, 17, 32), (.37, -18, 31, 52),
              (.46, -9, 54, 56), (.57, 10, 65, 40), (.68, 26, 54, 18), (.79, 31, 34, 0), (.90, 27, 16, -10), (1, 23, 13, -7)]

# Berjubah labuh (Asiah dan wanita): langkah sama laju, tetapi kaki tidak dilipat tinggi ke belakang.
LARI_JUBAH = [(0, 25, 15, -5), (.06, 21, 27, 0), (.12, 11, 29, 3), (.19, -7, 21, 20), (.26, -19, 15, 40), (.33, -18, 25, 47),
              (.42, -6, 42, 42), (.54, 14, 54, 28), (.66, 29, 48, 12), (.77, 33, 33, 0), (.89, 29, 18, -9), (1, 25, 15, -5)]
LARI_KECIL_JUBAH = [(0, 22, 13, -7), (.07, 19, 26, 0), (.15, 9, 29, 2), (.23, -4, 23, 12), (.30, -14, 16, 30), (.37, -16, 25, 42),
                    (.46, -6, 42, 42), (.57, 10, 50, 30), (.68, 23, 43, 12), (.79, 27, 28, -1), (.90, 25, 15, -10), (1, 22, 13, -7)]


def lengkung(rows, k):
    """Lengkung berkala yang licin melalui titik jadual (kubik, rata pada puncak: tiada lonjakan)."""
    t = np.array([r[0] for r in rows[:-1]], float)
    v = np.array([r[k] for r in rows[:-1]], float)
    n = len(t)
    m = np.zeros(n)
    for i in range(n):
        a, b = (i - 1) % n, (i + 1) % n
        h0, h1 = (t[i] - t[a]) % 1, (t[b] - t[i]) % 1
        d0, d1 = (v[i] - v[a]) / h0, (v[b] - v[i]) / h1
        m[i] = 0 if d0 * d1 <= 0 else 2 * d0 * d1 / (d0 + d1)

    def f(u):
        u = np.asarray(u, float) % 1
        i = np.clip(np.searchsorted(t, u, side="right") - 1, 0, n - 1)
        j = (i + 1) % n
        h = (t[j] - t[i]) % 1
        s = (u - t[i]) / h
        return ((1 + 2 * s) * (1 - s) ** 2 * v[i] + s * (1 - s) ** 2 * h * m[i] + s * s * (3 - 2 * s) * v[j] - s * s * (1 - s) * h * m[j])
    return f


def halus(x):
    x = np.clip(x, 0, 1)
    return x * x * x * (10 - 15 * x + 6 * x * x)


class Langkah:
    """l1, l2: paha dan betis. tumit, hujung: (y, z) dari buku lali. D: jarak satu kitar (dua langkah).
    beta: bahagian kitar kaki itu berpijak. laju: unit model sesaat (larian sahaja, untuk hukum graviti)."""

    TITIK = np.array([0, .03, .06, .09, .13, .30, .38, .44, .49, .54, .60, .68])  # tempat sudut tapak boleh diubah sedikit

    def __init__(s, l1, l2, tumit, hujung, D, beta, jadual, tolak=0.62, lari=False, laju=None, angkat=0.016, ayun=0.05, lembut=4e-8):
        s.l1, s.l2, s.L, s.D, s.beta, s.lari, s.angkat, s.ayun, s.lembut = l1, l2, l1 + l2, D, beta, lari, angkat, ayun, lembut
        s.tumit, s.hujung = np.array(tumit, float), np.array(hujung, float)
        s.paha, s.lutut, s.tapak = (lengkung(jadual, k) for k in (1, 2, 3))
        s.tolak, s.ayun_tapak, s.titik = tolak, 1.2 if lari else 0.85, s.TITIK * (beta / 0.58)
        if lari:  # terapung mengikut graviti: tertinggi di udara, terendah di tengah pijakan
            T, g = D / laju, 9.81 / 0.8
            s.apung = 1.25 * g * T * T / (16 * math.pi ** 2)
        s.selesai()
        s.siap_hayun()

    # --- tapak ---
    def condong(s, u, x=None):
        """Sudut tapak, + jari ke atas. Tolakan dikecilkan: kasut keras bergolek pada hujungnya, bukan pada pangkal jari."""
        x = s.x if x is None else x
        u = np.asarray(u, float) % 1
        p = s.tapak(u)
        k = np.where(p > 0, s.tolak + (s.ayun_tapak - s.tolak) * halus((u - s.beta) / 0.14) * (u > s.beta), 1.0)
        return -p * k + s._licin(u, x)

    def _licin(s, u, x):
        t = np.append(s.titik, [s.titik[-1] + .07, .84])
        v = np.append(x[6:], [0, 0])
        return CubicSpline(np.append(t, 1.0), np.append(v, v[0]), bc_type="periodic")(u)

    def golek(s, t):
        """Anjakan buku lali apabila tapak condong t darjah tetapi tumit (t>0) atau hujung (t<0) kekal di tempatnya."""
        t = np.asarray(t, float)
        a = np.radians(t)
        r = np.where((t > 0)[..., None], s.tumit, s.hujung)
        c, d = np.cos(a), np.sin(a)
        return r - np.stack([c * r[..., 0] - d * r[..., 1], d * r[..., 0] + c * r[..., 1]], -1)

    # --- pinggul ---
    def tinggi(s, u, x=None):
        """Tinggi sendi paha di atas buku lali yang rata; dua ayunan setiap kitar."""
        x = s.x if x is None else x
        a = 4 * math.pi * np.asarray(u, float)
        return x[0] + x[1] * np.cos(a) + x[2] * np.sin(a) + x[3] * np.cos(2 * a) + x[4] * np.sin(2 * a)

    def pijak(s, u, x=None):
        """Buku lali semasa berpijak, dari sendi paha: (y, z)."""
        x = s.x if x is None else x
        u = np.asarray(u, float)
        g = s.golek(s.condong(u, x))
        return np.stack([x[5] - s.D * u + g[..., 0], g[..., 1] - s.tinggi(u, x)], -1)

    def bengkok(s, p):
        """Sudut lutut (darjah) untuk buku lali di p dari sendi paha."""
        d = np.hypot(p[..., 0], p[..., 1])
        c = (s.l1 ** 2 + s.l2 ** 2 - np.minimum(d, s.L * 0.99999) ** 2) / (2 * s.l1 * s.l2)
        return 180 - np.degrees(np.arccos(np.clip(c, -1, 1)))

    def selesai(s):
        u = np.linspace(0, s.beta, 60)
        sasar = s.lutut(u)

        def beza(x):
            p = s.pijak(u, x)
            d = np.hypot(p[..., 0], p[..., 1])
            k = s.bengkok(p) - sasar
            out = [k * (1 + 1.2 * (u < 0.22)), np.maximum(0, d - 0.9985 * s.L) / s.L * 4000, np.diff(k, 2), 0.22 * x[6:], 0.8 * x[6:7], 0.12 * np.diff(x[6:], 2)]
            if s.lari:
                a = 2 * math.pi * s.beta
                out.append(3000 * (x[1:3] + s.apung * np.array([math.cos(a), math.sin(a)])))
                out.append(3000 * x[3:5])
            else:  # badan tidak turun naik lebih daripada yang perlu
                out.append(np.array([max(0, np.hypot(x[1], x[2]) * 2 - s.ayun) * 1500, 500 * x[3], 500 * x[4]]))
            return np.concatenate([np.atleast_1d(o).ravel() for o in out])
        x0 = np.concatenate([[0.965 * s.L, 0, 0, 0, 0, s.beta * s.D * (0.42 if s.lari else 0.5)], np.zeros(len(s.titik))])
        s.x = least_squares(beza, x0, max_nfev=300).x
        s.sisa = float(np.sqrt(np.mean((s.bengkok(s.pijak(u)) - sasar) ** 2)))

    # --- hayun ---
    def rujuk(s, u):
        """Buku lali daripada sudut rujukan sahaja, dari sendi paha."""
        t, k = np.radians(s.paha(u)), np.radians(s.lutut(u))
        return np.stack([s.l1 * np.sin(t) + s.l2 * np.sin(t - k), -s.l1 * np.cos(t) - s.l2 * np.cos(t - k)], -1)

    def siap_hayun(s, n=81):
        """Laluan paling lembut (hentakan terkecil) dari tempat kaki dilepaskan ke tempat ia mendarat, dengan kelajuan yang
        sama di kedua-dua hujung, sambil mengikut rujukan. z diukur dari tanah, supaya kasut tidak mencecah tanah."""
        b, e = s.beta, 1e-4
        w = np.linspace(0, 1, n)
        u = b + (1 - b) * w
        tanah = lambda q, uu: q + np.stack([0 * np.asarray(uu, float), s.tinggi(uu)], -1)
        A, Z = tanah(s.pijak(b), b), tanah(s.pijak(0.0), 0.0)
        va = (A - tanah(s.pijak(b - e), b - e)) / e * (1 - b)
        vz = (tanah(s.pijak(e), e) - Z) / e * (1 - b)
        R = tanah(s.rujuk(u), u)
        R = R + (A - R[0]) * (1 - halus(w))[:, None] + (Z - R[-1]) * halus(w)[:, None]
        r = np.radians(s.condong(u))
        rendah = np.min([np.sin(r) * q[0] + np.cos(r) * q[1] for q in (s.tumit, s.hujung)], 0) - s.tumit[1]
        lepas = s.angkat * np.sin(math.pi * w) ** 2 - rendah  # buku lali sekurang-kurangnya setinggi ini
        h = w[1]
        D3 = np.diff(np.eye(n), 3, axis=0) / h ** 3
        C = np.zeros((4, n))
        C[0, 0] = C[1, -1] = 1
        C[2, 0], C[2, 1] = -1 / h, 1 / h
        C[3, -2], C[3, -1] = -1 / h, 1 / h
        berat = 1 - np.exp(-w * (1 - w) / 0.03)
        s.w, s.lalu = w, np.zeros((n, 2))
        for k in range(2):
            sasar, wt = R[:, k].copy(), berat.copy()
            if k:  # tinggi kaki ikut sudut lutut rujukan pada tempat kaki itu berada, dan lutut tidak pernah terkunci
                kn = np.radians(np.maximum(s.lutut(u), 14 * np.sin(math.pi * w)))
                kord = np.sqrt(s.l1 ** 2 + s.l2 ** 2 + 2 * s.l1 * s.l2 * np.cos(kn))
                sasar = s.tinggi(u) - np.sqrt(np.maximum(kord ** 2 - s.lalu[:, 0] ** 2, 0.04))
                lepas = np.maximum(lepas, s.tinggi(u) - np.sqrt(np.maximum((0.9975 * s.L) ** 2 - s.lalu[:, 0] ** 2, 0.04)))
                sasar = sasar + (A[1] - sasar[0]) * (1 - halus(w / 0.25)) + (Z[1] - sasar[-1]) * halus((w - 0.75) / 0.25)
            for _ in range(12 if k else 1):
                H = D3.T @ D3 * h * s.lembut + np.diag(wt) * h
                K = np.block([[H, C.T], [C, np.zeros((4, 4))]])
                q = np.linalg.solve(K, np.concatenate([wt * h * sasar, [A[k], Z[k], va[k], vz[k]]]))[:n]
                if not k or np.all(q >= lepas - 1e-3):
                    break
                j = q < lepas
                sasar[j], wt[j] = lepas[j] + 0.002, wt[j] * 2 + 2
            s.lalu[:, k] = q

    def kaki(s, u):
        """Buku lali dari sendi paha pada mana-mana fasa, dan condong tapak."""
        u = float(u) % 1
        t = float(s.condong(u))
        if u <= s.beta:
            p = s.pijak(u)
        else:
            w = (u - s.beta) / (1 - s.beta)
            p = np.array([np.interp(w, s.w, s.lalu[:, 0]), np.interp(w, s.w, s.lalu[:, 1]) - float(s.tinggi(u))])
        d = math.hypot(*p)
        if d > 0.9985 * s.L:
            p = p * (0.9985 * s.L / d)
        return p, t

    def jadual(s, n=33):
        out = []
        for u in np.linspace(0, 1, n):
            p, t = s.kaki(u)
            r = math.radians(t)
            rendah = min(math.sin(r) * q[0] + math.cos(r) * q[1] for q in (s.tumit, s.hujung)) - s.tumit[1]
            out.append((u, float(s.bengkok(p)), float(s.lutut(u)), t, p[0], p[1] + s.tinggi(u), s.tinggi(u), p[1] + s.tinggi(u) + rendah))
        return out


if __name__ == "__main__":  # semak dengan ukuran Hamzah
    for nama, kw in {"Jalan": dict(D=1.5, beta=.59, jadual=JALAN), "Laju": dict(D=1.9, beta=.565, jadual=LAJU, ayun=0.062),
                     "Lari": dict(D=3.8, beta=.27, jadual=LARI, lari=True, laju=7 / 0.82)}.items():
        g = Langkah(0.4397, 0.4408, (-0.11, -0.107), (0.24, -0.107), **kw)
        print(nama, "sisa lutut %.1f darjah; tinggi pinggul %.3f..%.3f" % (g.sisa, *(f(g.tinggi(np.linspace(0, 1, 99))) for f in (np.min, np.max))), "x", np.round(g.x, 3))
        for r in g.jadual(25):
            print("  %.2f lutut %5.1f (sasar %5.1f) tapak %6.1f  y %6.3f  z %6.3f pinggul %.3f kasut %.3f" % r)
