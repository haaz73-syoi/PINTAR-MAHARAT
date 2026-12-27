"""Normalize degenerate tangent vectors and unused skin indices on imported scans."""
import numpy as np
from skeleton import normalize
from rig_glb import DT, SIZE


def safe_tangents(tangents, normals):
    out = tangents.copy()
    invalid = abs(np.linalg.norm(out[:, :3], axis=1) - 1.) > 1.e-4
    if np.any(invalid):
        n = normalize(normals[invalid])
        u = np.eye(3)[np.abs(n).argmin(axis=1)]
        out[invalid, :3] = normalize(u - n * (n*u).sum(1, keepdims=True))
    return out


def safe_joints(indices, weights):
    out = indices.copy()
    out[weights == 0] = 0
    return out


def clean_arrays(s):
    if 'tangents' in s:
        s['tangents'] = safe_tangents(s['tangents'], s['normals'])
    s['skin_index'] = safe_joints(s['skin_index'], s['skin_weight'])
    return s


def write_accessor(glb, index, values):
    a = glb.j['accessors'][index]
    view = glb.j['bufferViews'][a['bufferView']]
    dt = np.dtype(DT[a['componentType']])
    offset = a.get('byteOffset', 0) + view.get('byteOffset', 0)
    width = SIZE[a['type']]
    stride = view.get('byteStride', dt.itemsize*width)
    target = np.ndarray((a['count'], width), dt, glb.bin, offset, (stride, dt.itemsize))
    target[:] = values


def clean(glb):
    """Repair attribute values in place without changing any data layout."""
    for mesh in glb.j['meshes']:
        for p in mesh['primitives']:
            attrs = p['attributes']
            if 'TANGENT' in attrs:
                t = attrs['TANGENT']
                write_accessor(glb, t, safe_tangents(glb.acc(t), glb.acc(attrs['NORMAL'])))
            if 'JOINTS_0' in attrs:
                j = attrs['JOINTS_0']
                write_accessor(glb, j, safe_joints(glb.acc(j), glb.acc(attrs['WEIGHTS_0'])))
    return glb
