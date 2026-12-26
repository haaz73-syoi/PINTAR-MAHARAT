"""RAWI: dua helai kain ihram, dijatuhkan pada badan dengan simulasi kain sendiri (../kain/jahit.cpp).

  izar   dililit di pinggang, bertindih di depan, kelim di atas buku lali;
  tutup  rida' ketika solat: kedua-dua bahu ditutup, satu lapisan dari setiap bahu dan bersilang di dada dan belakang;
  rida'  idtiba': dari bahu kiri ke belakang, lalu di bawah ketiak kanan, melintasi dada, naik semula ke bahu kiri
         dan hujungnya jatuh di belakang bahu. Bahu dan lengan kanan terbuka.

Guna (dari folder kerja yang mengandungi jahit.py dan program jahit): python kain.py izar|rida|tutup <badan.npz> <keluar.npz> [izar.npz]
"""
import sys

import numpy as np
from scipy import ndimage as nd

import jahit as K

APA, BADAN, OUT = sys.argv[1:4]
B = np.load(BADAN)
K.LO, K.H, K.DIM = B["LO"], float(B["H"]), np.array(B["sd_atas"].shape)
WAIST, HEM = float(B["pinggang"]), float(B["kelim"])
J = dict(zip(B["sendi_nama"], B["sendi"]))
YC = float(J["spine-3"][1]) - 0.01
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))  # noqa: E731


def keliling(med, phi, z, g):
    """Jarak dari paksi badan ke permukaan pada arah phi (0 = depan, + = kiri watak) dan tinggi z."""
    r = np.arange(0.40, 0.02, -0.004)
    phi, z = np.broadcast_arrays(phi, z)
    q = np.stack([r * np.sin(phi)[..., None], YC - r * np.cos(phi)[..., None], np.broadcast_to(z[..., None], phi.shape + r.shape)], -1)
    d = med(q)
    hit = np.argmax(d < g, axis=-1)
    return r[hit]

def isi_kain(C, X, had=None):
    """Kain yang sudah jatuh dijadikan sebahagian daripada badan untuk lapisan berikutnya."""
    S = np.zeros(K.DIM, bool)
    V_, F_ = X.reshape(-1, 3), K.muka(X)
    T = np.concatenate([F_[:, [0, 1, 2]], F_[:, [0, 2, 3]]])
    if had is not None:
        T = T[had(V_[T].mean(1))]
    S[tuple(K.titik(V_, T).T)] = True
    S |= C
    for k in range(S.shape[2]):
        if S[:, :, k].any():
            S[:, :, k] = nd.binary_fill_holes(nd.binary_closing(S[:, :, k], iterations=2))
    return S


def rida(med, J, ekor=0.46, tinggi=0.066):
    """Satu helai kain yang bertumpu di bahu kiri dan melingkari badan di bawah ketiak kanan; `ekor` = panjang hujungnya."""
    LEBAR, h, NP, G = 0.66, 0.0082, 7, 0.006
    nv = int(round(LEBAR / h)) + 1
    v = np.linspace(0, 1, nv)
    # rabung bahu kiri: dari tepi leher ke pangkal lengan
    sh = J["l-shoulder"]
    x = np.linspace(0.082, abs(sh[0]) + 0.052, 60)
    y = np.full(60, sh[1] + 0.004)
    zz = np.arange(1.62, 1.20, -0.002)
    zt = zz[np.argmax(med(np.stack([np.broadcast_to(x[:, None], (60, len(zz))), np.broadcast_to(y[:, None], (60, len(zz))), np.broadcast_to(zz, (60, len(zz)))], -1)) < G, axis=1)]
    c = np.stack([x, y, nd.gaussian_filter1d(zt, 2, mode="nearest")], 1)
    Q = K.garis(c, nv)
    ketiak = float(J["r-shoulder"][2]) - 0.135
    zR = ketiak + (WAIST - 0.20 - ketiak) * v
    print("rabung %.3f..%.3f m, ketiak %.3f, bawah %.3f" % (Q[0, 2], Q[-1, 2], ketiak, zR[-1]))

    def kipas(belakang, n):
        """Dari rabung bahu kiri turun menyerong ke rusuk kanan, di depan atau di belakang badan."""
        t = np.linspace(0, 1, n)[:, None]
        phiQ = np.arctan2(Q[:, 0], YC - Q[:, 1])[None]
        if belakang:
            phiQ = np.where(phiQ < 0, phiQ + 2 * np.pi, phiQ)
        ujung = 1.5 * np.pi if belakang else -0.5 * np.pi
        phi = phiQ + (ujung - phiQ) * (0.35 * t + 0.65 * t ** 1.5)
        z = Q[:, 2][None] + (zR[None] - Q[:, 2][None]) * (0.75 * smooth(0, 1, t) + 0.25 * t)
        r = keliling(med, phi, np.minimum(z, 1.40), G)
        r = nd.gaussian_filter(r, (4, 2), mode="nearest") + 0.004
        rq = np.hypot(Q[:, 0], YC - Q[:, 1])[None]
        w = smooth(0, 0.30, t)
        r = rq * (1 - w) + r * w
        X = np.stack([r * np.sin(phi), YC - r * np.cos(phi), z], -1)
        for _ in range(3):
            X = med.luar(X, G)
            X[1:-1] = nd.gaussian_filter1d(X, 2, axis=0, mode="nearest")[1:-1]
        return med.luar(X, G)

    # panjang setiap titik di sepanjang laluan; lipatan mengecil dari bahu ke rusuk
    a = kipas(True, 92)
    b = kipas(False, 92)[::-1]
    # ekor: jatuh di belakang bahu kiri, di atas lapisan pertama
    ne = 58
    t = np.linspace(0, 1, ne)[1:, None]
    ez = Q[:, 2][None] - 0.035 * smooth(0, 0.15, t) - ekor * np.maximum(t - 0.08, 0)
    ex = Q[:, 0][None] * (1 - 0.10 * t)
    ey = np.full_like(ez, Q[0, 1]) + 0.05 * smooth(0, 0.18, t)
    e = np.stack([ex, ey, ez], -1)
    for _ in range(40):  # tolak ke belakang sahaja sehingga di luar badan
        e[..., 1] += np.clip(0.010 - med(e), 0, 0.01)
    e[..., 1] = nd.gaussian_filter(e[..., 1], (3, 2), mode="nearest")
    X = np.concatenate([a, b[1:], e])
    nu = len(X)
    # jadikan jarak sepanjang u sekata
    L = np.linalg.norm(np.diff(X, axis=0), axis=2)
    ru = np.concatenate([L, L[-1:]])
    lebar = np.linalg.norm(np.diff(X, axis=1), axis=2).sum(1)  # lebar yang ada pada setiap u
    ratio = np.maximum(LEBAR / np.maximum(lebar, 0.05), 1)
    ph = np.linspace(0, 2 * np.pi, 400)
    amps = np.linspace(0, 1.6, 200)
    pj = np.array([np.trapezoid(np.sqrt(1 + (2 * np.pi * k * np.cos(ph)) ** 2), ph) / (2 * np.pi) for k in amps])
    A = np.interp(ratio, pj, amps) * lebar / NP
    A = nd.gaussian_filter1d(np.minimum(A, 0.030), 3)
    nrm = med.arah(X)
    ombak = 1 + np.sin(2 * np.pi * NP * v[None] + 0.6 * np.sin(np.arange(nu) * 0.05)[:, None])
    lapis = np.zeros(nu)  # lapisan kedua dan ekor diletak di atas lapisan pertama
    k0 = len(a) + len(b) - 2
    s = np.arange(nu)
    lapis = tinggi * smooth(k0 - 34, k0 - 8, s)
    X0 = X + nrm * (A[:, None] * ombak + lapis[:, None])[..., None]
    X0 = med.luar(X0, G)
    p = K.Pakaian()
    p.tambah(X0, ru * 1.015, np.full((nu, nv), LEBAR / (nv - 1)), lentur=2e-5, tebal=0.0052)
    for j in range(nv):
        p.pegang(p.id(0, 0, j), 0, 99, [0.05], [X0[0, j]])
        # lapisan atas ditahan sekejap di bahu sementara lipatannya jatuh, kemudian beberapa titik sahaja
        g = X0[k0, j]
        p.pegang(p.id(0, k0, j), 0, 99 if j % 9 == 4 else 0.9, [0.6], [g - [0, 0, 0.030]])
    Pn, _ = p.lari("rida", med, int(sys.argv[5]) if len(sys.argv) > 5 else 130, sub=20, every=26, thick=0.0052, skin=0.0045, mu=0.75, muc=0.55, drag=20.0, damp=0.9)
    Xs = np.array([p.ambil(q, 0) for q in Pn])
    print("rida", Xs.shape, "di dalam badan", int((med(Xs[-1]) < 0).sum()))
    return X0, Xs


if APA == "izar":
    med = K.Medan(B["sd_bawah"])
    h, pusing = 0.0095, 1.30
    top, bawah = WAIST + 0.012, HEM
    phi0 = np.radians(-28)
    nv = int(round((top - bawah) / h)) + 1
    v = np.linspace(0, 1, nv)
    nu = int(round(1.30 * pusing / h)) + 1
    u = np.linspace(0, 1, nu)
    phi = phi0 + u * pusing * 2 * np.pi
    z = top + (bawah - top) * v
    luar = np.clip((u * pusing - 1) / 0.03, 0, 1) * 0.013  # belitan kedua di luar yang pertama
    r_top = nd.gaussian_filter1d(keliling(med, phi, np.full(nu, top - 0.02), 0.004), 4, mode="nearest")
    # di pinggul kain mengikut badan yang paling lebar, di bawahnya jatuh lurus dan kembang sedikit
    r_max = np.max([keliling(med, phi, np.full(nu, zz), 0.004) for zz in np.arange(WAIST - 0.30, top - 0.02, 0.03)], 0)
    r_max = np.maximum(nd.gaussian_filter1d(r_max, 9, mode="nearest"), r_top)
    f = smooth(0, 0.20, v)
    kembang = 1 + 0.16 * smooth(0.15, 1, v)
    R = (r_top[:, None] * (1 - f) + r_max[:, None] * f) * kembang[None] + luar[:, None] + 0.004
    # lipatan lembut supaya kain tidak jatuh seperti paip
    R = R + 0.010 * smooth(0.1, 0.9, v)[None] * np.sin(9 * phi)[:, None]
    X = np.stack([R * np.sin(phi)[:, None], YC - R * np.cos(phi)[:, None], np.broadcast_to(z, R.shape)], -1)
    ru = np.linalg.norm(np.diff(X, axis=0), axis=2)
    ru = np.concatenate([ru, ru[-1:]]).mean(0)[None] * np.ones((nu, 1)) * 1.02
    p = K.Pakaian()
    p.tambah(X, ru, np.full((nu, nv), (top - bawah) / (nv - 1)), lentur=3e-5, tebal=0.0058)
    for i in range(nu):
        for j in (0, 1):
            p.pegang(p.id(0, i, j), 0, 99, [0.05], [X[i, j]])
    Pn, _ = p.lari("izar", med, 90, sub=18, every=45, thick=0.0058, skin=0.0045, mu=0.4, muc=0.3, drag=18.0, damp=0.6)
    Xn = p.ambil(Pn[-1], 0)
    np.savez(OUT, X=Xn, X0=X)
    print("izar", Xn.shape, "di dalam badan", int((med(Xn) < 0).sum()), "kelim z %.3f..%.3f" % (Xn[:, -1, 2].min(), Xn[:, -1, 2].max()))
else:
    # badan + izar yang sudah jatuh menjadi satu isi
    I = np.load(sys.argv[4])["X"]
    C = isi_kain(np.zeros(K.DIM, bool), I, lambda q: q[:, 2] > 0.5) | (B["sd_atas"] < 0)
    if APA == "rida":
        X0, Xs = rida(K.Medan(K.jarak(C)), J)
        np.savez(OUT, X=Xs[-1], X0=X0, Xs=Xs)
    else:
        # badan simetri: lapisan bahu kanan = kain bahu kiri yang dicermin (susunan titik dibalikkan supaya muka kekal menghadap luar)
        bawah = rida(K.Medan(K.jarak(C)), J, 0.14, 0.03)[1][-1][:, ::-1] * [-1, 1, 1]
        rs = J["r-shoulder"]
        C2 = isi_kain(C, bawah, lambda q: (q[:, 0] > rs[0] + 0.035) | (q[:, 2] > rs[2] - 0.03))
        X0, Xs = rida(K.Medan(K.jarak(C2)), J)
        np.savez(OUT, X=Xs[-1], X2=bawah, X0=X0, Xs=Xs)
