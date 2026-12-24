"""Bahu Hamzah: kurang lebar dan menurun dari leher, seperti Idris dan Umar. Muka, leher dan badan kekal."""
import numpy as np
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
MASUK, TURUN = .022, .016


def bahu(DATA, RW, ix):
    arm = [ix[f'{n}.{s}'] for s in 'LR' for n in ('upperarm', 'forearm', 'hand')]; J = RW[ix['upperarm.L'], :3, 3]; xs, ys = J[0], J[1]; out = []
    for p, V, N, F, W in DATA:
        badan = 1 - np.clip(W[:, [ix['head'], ix['neck']]].sum(1) * 4, 0, 1)  # kepala dan leher tidak disentuh langsung
        P = V.copy(); x = abs(V[:, 0]); y = V[:, 1]; a = np.clip(W[:, arm].sum(1), 0, 1); sg = np.sign(V[:, 0])
        r = ss(.07, xs + .02, x) * badan; f = ss(ys - .26, ys - .04, y); d = a + (1 - a) * r * f
        P[:, 0] -= sg * MASUK * d; P[:, 1] -= TURUN * d
        # hujung bahu dibulatkan: bonjol di atas sendi diratakan ikut lereng leher ke lengan
        q = (P - [0, 0, J[2]]); X = abs(P[:, 0]); atas = np.interp(X, [.05, .10, .14, .18, .22, .25, .28, .32], [1.72, 1.683, 1.660, 1.636, 1.603, 1.563, 1.512, 1.444]); tebal = np.sqrt(np.clip(1 - ((P[:, 2] - J[2]) / .17) ** 2, 0, 1))
        had = ys - .05 + (atas - (ys - .05)) * (.35 + .65 * tebal); lebih = np.maximum(P[:, 1] - had, 0) * badan * ss(.06, .13, X) * (1 - ss(.30, .36, X)); P[:, 1] -= lebih * .9
        # licinkan kawasan bahu (garis tajam di hujung lengan baju)
        _, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; Q = np.zeros((n, 3)); Q[inv] = P; e = inv[np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])]; e = np.concatenate([e, e[:, ::-1]]); e = np.unique(e[e[:, 0] != e[:, 1]], axis=0); g = np.bincount(e[:, 0], minlength=n)
        bd = np.zeros(n); bd[inv] = badan; m = bd * ss(.11, .17, abs(Q[:, 0])) * (1 - ss(.30, .38, abs(Q[:, 0]))) * ss(1.40, 1.50, Q[:, 1])
        for _ in range(40):
            for l in (.5, -.52):
                A = np.stack([np.bincount(e[:, 0], Q[e[:, 1], c], n) for c in range(3)], 1) / np.maximum(g, 1)[:, None]; Q += (l * m)[:, None] * (A - Q)
        P = Q[inv]; T = Q[inv[F]]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); S = np.zeros((n, 3)); [np.add.at(S, inv[F[:, c]], fn) for c in range(3)]; S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-12)
        u = (np.linalg.norm(P - V, axis=1) > 1e-4)[:, None]; k = ss(.0003, .004, np.linalg.norm(P - V, axis=1))[:, None]; Nn = N * (1 - k) + S[inv] * k; N2 = np.where(u, Nn / np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9), N); out.append([p, P, N2, F, W])
        for (p, V, *_), (_, P, _, _, W) in zip(DATA, out): assert np.abs(P - V)[W[:, ix['head']] > .3].max() < 1e-4, 'kepala berubah'
    RW = RW.copy()
    for s, g_ in (('L', 1), ('R', -1)):
        for n in ('upperarm', 'forearm', 'hand'): RW[ix[f'{n}.{s}'], :3, 3] += [-g_ * MASUK, -TURUN, 0]
    return out, RW


def ratakan_benjol(V, F, N):
    """Dua benjolan tajam di perut (cacat bentuk asal) diratakan ikut kain di kelilingnya."""
    import scipy.sparse as sp, scipy.sparse.linalg as sl
    _, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; Q = np.zeros((n, 3)); Q[inv] = V
    f = inv[F]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; A.setdiag(0); A.eliminate_zeros()
    pilih = np.zeros(n, bool)
    for s in (1, -1):
        pilih |= (((Q - [s * .097, 1.338, .165]) / [.050, .088, .075]) ** 2).sum(1) < 1
    # benjol = bahagian yang bersambung dengan hujungnya sahaja
    L = sp.diags(np.asarray(A.sum(1)).ravel()) - A; i, o = np.nonzero(pilih)[0], np.nonzero(~pilih)[0]
    P = Q.copy(); K = L[i][:, i].tocsc(); P[i] = np.stack([sl.spsolve(K, -L[i][:, o] @ Q[o, c]) for c in range(3)], 1); print('U| benjol', len(i), 'bucu; bergerak maks %.3f' % np.linalg.norm(P - Q, axis=1).max())
    T = P[f]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); S = np.zeros((n, 3)); [np.add.at(S, f[:, c], fn) for c in range(3)]; S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-12)
    dekat = pilih | (np.asarray(A @ pilih.astype(float)).ravel() > 0); return P[inv], np.where(dekat[inv][:, None], S[inv], N)


def licin_lengan(img, V, F, UV, N, W, RW, ix):
    """Jalur melintang pada lengan baju (bekas sambungan gambar) dilicinkan sepanjang lengan; warna selempang yang terpalit dibuang."""
    import cv2; from scipy.spatial import cKDTree
    h, w = img.shape[:2]; T = img.astype(np.float32); arm = W[:, [ix[f'{a}.{s}'] for a in ('upperarm', 'forearm') for s in 'LR']].sum(1); pos = np.zeros((h, w, 3), np.float32); nor = np.zeros((h, w), np.float32); ada = np.zeros((h, w), np.uint8); sel = (V[F][:, :, 1].mean(1) > 1.05) & (abs(V[F][:, :, 0]).mean(1) > .15) & (arm[F].max(1) > .15)
    for t in np.nonzero(sel)[0]:
        q = UV[F[t]] * [w, h] - .5; x0, y0 = np.maximum(np.floor(q.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(q.max(0) + 2).astype(int), [w, h]); X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); a, b, c = q; D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-9: continue
        v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; u = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; o = 1 - u - v; k = (v > -.12) & (u > -.12) & (o > -.12)
        if not k.any(): continue
        B = np.stack([o[k], v[k], u[k]], 1); yy, xx = Y[k], X[k]; pos[yy, xx] = B @ V[F[t]]; nor[yy, xx] = np.abs(B @ N[F[t]][:, 0]); ada[yy, xx] = 1
    yy, xx = np.nonzero(ada); P = pos[yy, xx]; C = T[yy, xx]; sg = np.sign(P[:, 0])[:, None]; J0, J1 = RW[ix['upperarm.L'], :3, 3], RW[ix['hand.L'], :3, 3]; ax = (J1 - J0) / np.linalg.norm(J1 - J0); Pm = P * np.concatenate([sg, np.ones((len(P), 2))], 1); s = (Pm - J0) @ ax
    med = np.median(C, 0); beza = np.abs(C - med).max(1); merah = (beza > 52) & (s > .10) & (P[:, 2] < J0[2] + .03); kotor = np.zeros((h, w), np.uint8); kotor[yy, xx] = merah; merah = cv2.dilate(kotor, np.ones((13, 13), np.uint8))[yy, xx] > 0; tepi = cv2.dilate(kotor, np.ones((41, 41), np.uint8))[yy, xx] > 0; kulit = s > np.linalg.norm(J1 - J0) - .02
    ruang = np.concatenate([(P - ax * s[:, None] * np.array([1, 1, 1])) if False else np.stack([sg[:, 0] * 10, ((Pm - J0) - s[:, None] * ax)[:, 0], ((Pm - J0) - s[:, None] * ax)[:, 1], P[:, 2]], 1), s[:, None] / 5], 1)
    nz = nor[yy, xx]; L_ = C.mean(1); kain = (P[:, 2] > J0[2] + .02) & (s > .05) & ~kulit & (nz > .5); ruj = np.median(C[kain], 0); beza = ruj.mean() - L_; kotor[yy, xx] = ((beza > 24) | (np.abs((C[:, 0] - C[:, 2]) - (ruj[0] - ruj[2])) > 30)) & (s > .12) & (P[:, 2] < J0[2] + .03); kotor = cv2.morphologyEx(kotor, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); merah = cv2.dilate(kotor, np.ones((15, 15), np.uint8))[yy, xx] > 0; qz = ((Pm - J0) - s[:, None] * ax)[:, 2]; isi = np.clip((.010 - qz) / .035, 0, 1) * np.clip((s - .12) / .10, 0, 1); ok = ~merah & ~kulit & (np.abs(beza) < 14); print('U| kain rujukan', ruj); print('U| tompok', round(float(merah.mean()), 3)); tr = cKDTree(ruang[ok][::2]); m = np.clip((nor[yy, xx] - .30) / .30, 0, 1) * np.clip((s + .10) / .06, 0, 1); m = np.maximum(np.maximum(m, isi), merah) * ~kulit; k = np.nonzero(m > .01)[0]
    d, i = tr.query(ruang[k], k=96, workers=4); g = np.exp(-(d / .011) ** 2) + 1e-6; R = (C[ok][::2][i] * g[..., None]).sum(1) / g.sum(1)[:, None]; r = np.random.default_rng(3).normal(0, 2.2, (len(k), 1)); T[yy[k], xx[k]] = C[k] * (1 - m[k, None]) + (R + r) * m[k, None]; print('U| lengan', len(k), 'titik tekstur dilicinkan'); return np.clip(T + .5, 0, 255).astype(np.uint8)
