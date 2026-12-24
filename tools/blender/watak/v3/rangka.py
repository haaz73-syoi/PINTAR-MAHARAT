"""RAWI: jubah watak bergerak seperti jubah NPC, dan bahu Hamzah dibentuk semula.

Bentuk, muka, tekstur dan tulang watak tidak diubah (kecuali bahu Hamzah). Yang ditambah: sepuluh tulang jubah
keliling pinggang (seperti tools/blender/npc/warga.py). Kain di bawah pinggang mengikut tulang itu, bukan lagi lutut.
Berat asal (kain ikut kaki) disimpan sebagai set kedua, dipakai semasa berlari dan menunggang (cantum.py memberi nama akhirnya).

Guna: python rangka.py <nama> <asal.glb> <keluar.glb> <info.json>
"""
import json, sys
import numpy as np
from baca import G, simpan

NAMA, SRC, DST, INFO = sys.argv[1:5]
#        pinggang (engsel kain), julat peralihan ke kain (atas, bawah)
CFG = dict(hamzah=(1.05, 1.10, 0.90), idris=(1.05, 1.14, 0.84), umar=(1.10, 1.14, 0.95), asiah=(1.05, 1.16, 0.86))[NAMA]
SKIRT, TARIK = 10, .22
g = G(SRC); j = g.j; sk = j['skins'][0]; nama = [j['nodes'][k]['name'] for k in sk['joints']]; ix = {n: i for i, n in enumerate(nama)}
IB = g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); RW = np.linalg.inv(IB)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
prims = [p for m in j['meshes'] for p in m['primitives']]


def berat(p):
    J, W = g.acc(p['attributes']['JOINTS_0']).astype(int), g.acc(p['attributes']['WEIGHTS_0']).astype(float)
    M = np.zeros((len(J), len(nama))); np.add.at(M, (np.arange(len(J))[:, None], J), W); return M / M.sum(1, keepdims=True)


def jiran(F, n):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); return np.concatenate([e, e[:, ::-1]])


def cantumkan(V):
    """Bucu sama kedudukan (dipisah oleh sambungan tekstur) dikira satu."""
    _, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); return inv.ravel()


def warna(p, uv):
    import io; from PIL import Image
    t = j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]; i = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source')); v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0)
    I = np.asarray(Image.open(io.BytesIO(bytes(g.b[o:o + v['byteLength']]))).convert('RGB')).astype(float); h, w = I.shape[:2]; return I[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]


DATA = []
for p in prims:
    A = p['attributes']; DATA.append([p, g.acc(A['POSITION']).astype(float), g.acc(A['NORMAL']).astype(float), g.acc(p['indices']).reshape(-1, 3).astype(int), berat(p)])

for q in DATA:  # kain badan yang tersalah ikut tangan (cebisan mencucuk di perut): ikut badan semula
    V, W = q[1], q[4]; la = [ix[f'{n}.{s}'] for s in 'LR' for n in ('forearm', 'hand')]; d = np.full(len(V), 9.)
    for s in 'LR':
        a, b, c = (RW[ix[f'{n}.{s}'], :3, 3] for n in ('upperarm', 'forearm', 'hand')); h = c + (c - b) * .8
        for u, v in ((a, b), (b, h)): t = np.clip(((V - u) @ (v - u)) / ((v - u) @ (v - u)), 0, 1); d = np.minimum(d, np.linalg.norm(V - u - t[:, None] * (v - u), axis=1))
    m = (W[:, la].sum(1) > .02) & (abs(V[:, 0]) < .20) & (d > .10); print('U|', NAMA, 'bucu perut dibetulkan', int(m.sum()))
    if m.any(): W[m] = np.where(np.isin(np.arange(W.shape[1]), la), 0, W[m]); W[m, ix['spine']] += 1 - W[m].sum(1)
if NAMA == 'hamzah':
    # Bahu: sendi masuk dan turun sedikit supaya lereng leher-bahu-lengan sama seperti Idris dan Umar.
    from bahu import bahu, licin_lengan, ratakan_benjol
    import io; from PIL import Image
    q = DATA[0]; q[1], q[2] = ratakan_benjol(q[1], q[3], q[2]); im = j['images'][0]; bv = j['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
    I = licin_lengan(np.asarray(Image.open(io.BytesIO(bytes(g.b[o:o + bv['byteLength']]))).convert('RGB')), q[1], q[3], g.acc(q[0]['attributes']['TEXCOORD_0']).astype(float), q[2], q[4], RW, ix); f_ = io.BytesIO(); Image.fromarray(I).save(f_, 'WEBP', quality=94, method=5)
    g.b += b'\0' * (-len(g.b) % 4); im['bufferView'] = len(j['bufferViews']); j['bufferViews'].append(dict(buffer=0, byteOffset=len(g.b), byteLength=len(f_.getvalue()))); g.b += f_.getvalue()
    DATA, RW = bahu(DATA, RW, ix)

kaki, leg = {}, [ix[n] for n in nama if n.startswith(('thigh', 'shin', 'foot'))]
semua = np.concatenate([d[1] for d in DATA]); W0 = np.concatenate([d[4] for d in DATA])
lengan = [ix[n] for n in nama if n.startswith(('shoulder', 'upperarm', 'forearm', 'hand'))]
jubah_kah = []
for p, V, N, F, W in DATA:
    # kaki (kasut dan buku lali) yang kelihatan di bawah kelim: isi dari tapak ke atas sepanjang paksi betis
    inv = cantumkan(V); n = inv.max() + 1; e = inv[jiran(F, len(V))]; P = np.zeros((n, 3)); P[inv] = V
    dekat = np.zeros(n, bool)
    for s in 'LR':
        a, b = RW[ix[f'foot.{s}'], :3, 3], RW[ix[f'shin.{s}'], :3, 3]; t = (P[:, 1] - a[1]) / (b[1] - a[1]); c = a + np.clip(t, 0, 1)[:, None] * (b - a)
        d = np.hypot(P[:, 0] - c[:, 0], P[:, 2] - c[:, 2]); dekat |= (d < .050) & (P[:, 1] < .30)
    f = P[:, 1] < (.15 if NAMA != 'asiah' else -1)
    while True:
        k = f.copy(); np.logical_or.at(k, e[:, 0], f[e[:, 1]]); k &= dekat | (P[:, 1] < .15)
        if (k == f).all(): break
        f = k
    jubah_kah.append(~f[inv])
kain = np.concatenate(jubah_kah) & (W0[:, lengan].sum(1) < .5)
Yk = semua[kain & (semua[:, 1] < .5), 1]; KELIM = float(np.percentile(Yk, 1)); by = float(np.mean([semua[kain & (abs(semua[:, 1] - .8) < .03), 2].min(), semua[kain & (abs(semua[:, 1] - .8) < .03), 2].max()]))
PIN, ATAS, BAWAH = CFG; arah = [np.array([np.sin(2 * np.pi * k / SKIRT), 0, np.cos(2 * np.pi * k / SKIRT)]) for k in range(SKIRT)]  # 0 = depan (+Z)
RAD = {}
for k, d in enumerate(arah):
    r = []
    for f in (0, .25, .5, .75):
        y = KELIM + .02 + (PIN - KELIM) * f; q = semua[kain & (abs(semua[:, 1] - y) < .04)] - [0, 0, by]; q = q[:, [0, 2]]; l = np.hypot(*q.T); c = (q @ d[[0, 2]]) / np.maximum(l, 1e-6); m = (c > .95) & (l > .10); r.append(float(np.percentile(l[m], 12)) if m.sum() > 2 else .2)
    RAD[k] = r
print('U|', NAMA, 'kelim %.3f pusat z %.3f' % (KELIM, by), 'jejari kelim', [round(RAD[k][0], 2) for k in range(SKIRT)], 'bucu kaki', int((~np.concatenate(jubah_kah)).sum()), 'daripada', len(semua))

# tulang jubah: anak hips, paksi dunia (pusingan rehat = tiada pusingan dalam ruang model)
hips = next(i for i, n in enumerate(j['nodes']) if n.get('name') == 'hips'); H = RW[ix['hips']]; Hi = np.linalg.inv(H)
from scipy.spatial.transform import Rotation as Ro
for k, d in enumerate(arah):
    T = np.eye(4); T[:3, 3] = np.array([0, PIN, by]) + d * .15; y_ = np.array([0, KELIM, by]) + d * RAD[k][0] - T[:3, 3]; y_ /= np.linalg.norm(y_)
    x_ = np.cross(y_, d); x_ /= np.linalg.norm(x_); T[:3, :3] = np.stack([x_, y_, np.cross(x_, y_)], 1); L = Hi @ T
    j['nodes'].append(dict(name=f'skirt.{k}', translation=L[:3, 3].tolist(), rotation=Ro.from_matrix(L[:3, :3]).as_quat().tolist())); i = len(j['nodes']) - 1
    j['nodes'][hips].setdefault('children', []).append(i); sk['joints'].append(i); nama.append(f'skirt.{k}'); RW = np.concatenate([RW, T[None]])


def empat(M):
    o = np.argsort(-M, 1)[:, :4]; w = np.take_along_axis(M, o, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); o[q == 0] = 0; return o.astype(np.uint8), q.astype(np.uint8)


for (p, V, N, F, W), jub in zip(DATA, jubah_kah):
    M = np.concatenate([W, np.zeros((len(W), SKIRT))], 1); lama = M.copy(); m = jub
    milik = M[:, leg].sum(1) + M[:, ix['hips']]; s = 1 - ss(BAWAH, ATAS, V[:, 1]); u = (np.arctan2(V[:, 0], V[:, 2] - by) % (2 * np.pi)) / (2 * np.pi) * SKIRT; a = np.floor(u).astype(int) % SKIRT; f = u - np.floor(u); r = np.arange(len(V))
    kiri = ss(-.13, .13, V[:, 0]); bw = 1 - ss(.46, .66, V[:, 1]); tarik = np.zeros_like(M); IKUT = TARIK * ss(.95, .55, V[:, 1])[:, None]
    for sd, k_ in (('L', kiri), ('R', 1 - kiri)): tarik[:, ix[f'shin.{sd}']] = k_ * bw; tarik[:, ix[f'thigh.{sd}']] = k_ * (1 - bw)
    B = M.copy(); B[:, leg] = 0; B[:, ix['hips']] = milik * (1 - s); B[r, len(ix) + a] += milik * s * (1 - f); B[r, len(ix) + (a + 1) % SKIRT] += milik * s * f; M[m] = (B * (1 - IKUT) + tarik * IKUT)[m]  # sedikit tarikan lutut dan betis, supaya kelim beralun
    UV = g.acc(p['attributes']['TEXCOORD_0']); k3 = jub[F].sum(1); F = F[(k3 == 0) | (k3 == 3)]
    if NAMA != 'asiah':
        F = F[~((~jub[F]).all(1) & (V[F, 1].max(1) > .182))]  # bibir koyak di atas buku lali: betis bersih mengambil alih
        # kelim: kulit luar jubah dipotong lurus pada satu garis; bahagian bawah kain yang menghadap tanah dibuang
        def hadap(F):
            fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
            t = V[F].mean(1); q = t[:, [0, 2]] - [0, by]; q /= np.linalg.norm(q, axis=1, keepdims=True); return (fn[:, [0, 2]] * q).sum(1), t
        h_, t_ = hadap(F); jf = jub[F].all(1); az = ((np.arctan2(t_[:, 0], t_[:, 2] - by) + np.pi) / (2 * np.pi) * 72).astype(int) % 72; lu = jf & (h_ > .45) & (t_[:, 1] < .5)
        bawah = np.array([V[F[lu & (az == c)], 1].min() if (lu & (az == c)).any() else 9. for c in range(72)]); GARIS = float(np.percentile(bawah[bawah < 9], 85)) + .004
        print('U| garis kelim', NAMA, round(GARIS, 3), 'julat', bawah.min().round(3), np.sort(bawah)[-6:].round(3))
        F = F[~(jf & (t_[:, 1] < GARIS + .045) & (h_ < .10))]
        import scipy.sparse as sp, scipy.sparse.csgraph as cg
        _, iv = np.unique(V.round(4), axis=0, return_inverse=True); iv = iv.ravel(); fj = F[jub[F].all(1)]; e = iv[fj]; nn = iv.max() + 1
        _, lb = cg.connected_components(sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 2]])), (nn, nn)), False); bz = np.bincount(lb[e[:, 0]], minlength=lb.max() + 1); kecil = jub[F].all(1) & (bz[lb[iv[F[:, 0]]]] < 400) & (V[F, 1].max(1) < GARIS + .2); print('U| cebisan terpisah', int(kecil.sum())); F = F[~kecil]
        F = F[~(jub[F].all(1) & (V[F, 1] < GARIS).all(1))]; po = jub[F].all(1) & (V[F, 1] < GARIS).any(1); memo, baru = {}, []; tamb = [[] for _ in range(5)]
        def titik(a, b):
            if (a, b) not in memo:
                t = (GARIS - V[a, 1]) / (V[b, 1] - V[a, 1]); memo[a, b] = len(V) + len(tamb[0])
                for L_, X in zip(tamb, (V, N, UV, M, lama)): L_.append(X[a] * (1 - t) + X[b] * t)
            return memo[a, b]
        for tri in F[po]:
            o = []
            for a, b in zip(tri, np.roll(tri, -1)):
                if V[a, 1] >= GARIS: o.append(a)
                if (V[a, 1] >= GARIS) != (V[b, 1] >= GARIS): o.append(titik(a, b) if V[a, 1] < V[b, 1] else titik(b, a))
            baru += [(o[0], o[i], o[i + 1]) for i in range(1, len(o) - 1)]
        F = np.concatenate([F[~po], np.array(baru)]); V, N, UV, M, lama = [np.concatenate([X, np.array(Y)]) for X, Y in zip((V, N, UV, M, lama), tamb)]; jub = np.concatenate([jub, np.ones(len(tamb[0]), bool)])
    if NAMA != 'asiah':  # betis penuh di dalam jubah, supaya kaki bersambung bila tumit terangkat
        for sd in 'LR':
            f_, b_ = RW[ix[f'foot.{sd}'], :3, 3], RW[ix[f'shin.{sd}'], :3, 3]; kk = np.nonzero(~jub & (np.sign(V[:, 0]) == np.sign(f_[0])) & (abs(V[:, 1] - .165) < .02))[0]
            ct = (V[kk].max(0) + V[kk].min(0)) / 2; jr = float(np.median(np.hypot(V[kk, 0] - ct[0], V[kk, 2] - ct[2]))); ww_ = warna(p, UV[kk]); terang = kk[np.argsort(np.abs(ww_ - np.median(ww_, 0)).sum(1))[0]]
            n_, P_, N_, M_, La_ = 14, [], [], [], []
            for t, rr in ((0, .92), (.12, .92), (.3, .88), (.55, .80), (.8, .75), (1., .7)):
                c_ = np.array([ct[0], .150, ct[2]]) * (1 - t) + b_ * t
                for q_ in range(n_): z_ = 2 * np.pi * q_ / n_; P_.append(c_ + jr * rr * np.array([np.cos(z_), 0, np.sin(z_)])); N_.append([np.cos(z_), 0, np.sin(z_)]); w_ = np.zeros(M.shape[1]); w_[ix[f'shin.{sd}']] = 1; La_.append(w_); kn = float(np.interp(t, [0, .25, .50, .80], [0, .06, .45, 1 - TARIK])); u_ = (np.arctan2(c_[0], c_[2] - by) % (2 * np.pi)) / (2 * np.pi) * SKIRT; a_ = int(u_); w2 = w_ * (1 - kn); w2[len(ix) + a_ % SKIRT] += kn * (1 - u_ + a_); w2[len(ix) + (a_ + 1) % SKIRT] += kn * (u_ - a_); M_.append(w2)  # di atas buku lali betis ikut kain, jadi tidak menembusinya
            v0 = len(V); fr = [(v0 + i * n_ + q_, v0 + i * n_ + (q_ + 1) % n_, v0 + (i + 1) * n_ + q_, v0 + (i + 1) * n_ + (q_ + 1) % n_) for i in range(5) for q_ in range(n_)]
            F = np.concatenate([F, [t for a_, b__, c__, d_ in fr for t in ((a_, c__, b__), (b__, c__, d_))]]); jub = np.concatenate([jub, np.zeros(len(P_), bool)]); V = np.concatenate([V, P_]); N = np.concatenate([N, N_]); M = np.concatenate([M, M_]); lama = np.concatenate([lama, La_]); UV = np.concatenate([UV, np.repeat(UV[terang][None], len(P_), 0)]); print('U| betis', sd, 'jejari %.3f' % jr)
    j1, w1 = empat(M); j0, w0 = empat(lama); A = p['attributes']
    A['TEXCOORD_0'] = g.tambah(UV.astype(np.float32), 'VEC2', 34962); p['indices'] = g.tambah(F.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)
    A['POSITION'] = g.tambah(V.astype(np.float32), 'VEC3', 34962, True); A['NORMAL'] = g.tambah(N.astype(np.float32), 'VEC3', 34962)
    A['JOINTS_0'], A['WEIGHTS_0'], A['JOINTS_1'], A['WEIGHTS_1'] = g.tambah(j1, 'VEC4', 34962), g.tambah(w1, 'VEC4', 34962, norm=True), g.tambah(j0, 'VEC4', 34962), g.tambah(w0, 'VEC4', 34962, norm=True)
sk['inverseBindMatrices'] = g.tambah(np.linalg.inv(RW).transpose(0, 2, 1).reshape(-1, 16).astype(np.float32), 'MAT4')
for n, q in enumerate(nama):  # sendi yang dialih (bahu Hamzah): kedudukan nod ikut sendi baharu
    i = sk['joints'][n]; ib = next((k for k, x in enumerate(j['nodes']) if i in x.get('children', [])), None)
    if ib in sk['joints']: j['nodes'][i]['translation'] = (np.linalg.inv(RW[sk['joints'].index(ib)]) @ RW[n])[:3, 3].tolist()
simpan(g, DST)
json.dump(dict(pinggang=PIN, kelim=KELIM, y=-by, jejari=RAD, genggam=dict(L=[0, 0, 1], R=[0, 0, 1])), open(INFO, 'w'))
