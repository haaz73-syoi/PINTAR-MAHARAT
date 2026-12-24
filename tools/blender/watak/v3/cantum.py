"""Pindahkan klip gerak ke fail watak. Bentuk, muka dan tekstur disalin tanpa disentuh.
Guna: python cantum.py <nama>-rangka.glb <nama>-gerak.glb <keluar.glb>"""
import sys, numpy as np
from baca import G, simpan
a, b, o = sys.argv[1:4]; A, B = G(a), G(b); na = {n.get('name'): i for i, n in enumerate(A.j['nodes'])}; nb = [n.get('name') for n in B.j['nodes']]
beza = 0
for n in B.j['nodes']:
    if n.get('name') in na and n['name'] in [A.j['nodes'][k]['name'] for k in A.j['skins'][0]['joints']]:
        m = A.j['nodes'][na[n['name']]]; q, r = np.array(n.get('rotation', [0, 0, 0, 1])), np.array(m.get('rotation', [0, 0, 0, 1])); beza = max(beza, 1 - abs(q @ r), abs(np.array(n.get('translation', [0, 0, 0])) - m.get('translation', [0, 0, 0])).max())
assert beza < 2e-3, f'rangka tidak sama: {beza}'
A.j['animations'] = []; memo = {}
def sal(i, t):
    if i not in memo: x = B.acc(i); memo[i] = A.tambah(x.astype(np.float32), t, mm=t == 'SCALAR')
    return memo[i]
for an in B.j['animations']:
    n = dict(name=an['name'], channels=[], samplers=[])
    for c in an['channels']:
        if c['target']['path'] == 'scale' or nb[c['target']['node']] not in na: continue
        s = an['samplers'][c['sampler']]; n['samplers'].append(dict(input=sal(s['input'], 'SCALAR'), output=sal(s['output'], B.j['accessors'][s['output']]['type']), interpolation=s.get('interpolation', 'LINEAR'))); n['channels'].append(dict(sampler=len(n['samplers']) - 1, target=dict(node=na[nb[c['target']['node']]], path=c['target']['path'])))
    A.j['animations'].append(n)
for m_ in A.j['meshes']:  # nama khas, supaya pemampat (gltf-transform) tidak mencampurkan dua set berat
    for p_ in m_['primitives']:
        A_ = p_['attributes']; A_['_SENDI_B'], A_['_BERAT_B'] = A_.pop('JOINTS_1'), A_.pop('WEIGHTS_1')
simpan(A, o); print('U|', o, 'beza rangka %.5f' % beza, [(x['name'], len(x['channels'])) for x in A.j['animations']])
