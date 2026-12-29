"""Whole-body motion measurements for one character per panel.

Coordinates are pixel centers from each panel's top left. "Left" means the character's
anatomical left. Time and view are always the two leading dimensions, even for stills.
No per-character training. Optional RTMW3D depth is a soft cue, not ground truth.
"""

from __future__ import annotations
from pathlib import Path
import argparse
import os
import time

ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "models"
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import cv2 as cv
import numpy as np
import onnxruntime as ort
from scipy.ndimage import gaussian_filter1d, median_filter
from scipy.linalg import solveh_banded

cv.setNumThreads(1)
PARTS = ["nose"] + [
    s + "_" + j for j in "eye ear shoulder elbow wrist hip knee ankle".split() for s in ("left", "right")
]
PARTS += [s + "_" + j for s in ("left", "right") for j in ("big_toe", "small_toe", "heel")]
PARTS += ["face_" + str(i) for i in range(68)]
for s in ("left", "right"):
    PARTS.append(s + "_hand_root")
    PARTS.extend(
        s + "_" + digit + str(i)
        for digit in ("thumb", "index", "middle", "ring", "pinky")
        for i in range(1, 5)
    )
FLIP = np.array(
    [
        PARTS.index(n.replace("left", "right") if n.startswith("left") else n.replace("right", "left"))
        for n in PARTS
    ]
)
FLIP[23:91] = 23 + np.array(
    list(range(16, -1, -1))
    + list(range(26, 16, -1))
    + [
        27,
        28,
        29,
        30,
        35,
        34,
        33,
        32,
        31,
        45,
        44,
        43,
        42,
        47,
        46,
        39,
        38,
        37,
        36,
        41,
        40,
        54,
        53,
        52,
        51,
        50,
        49,
        48,
        59,
        58,
        57,
        56,
        55,
        64,
        63,
        62,
        61,
        60,
        67,
        66,
        65,
    ]
)
assert len(PARTS) == 133 and (FLIP[FLIP] == np.arange(133)).all()
PAIRS = [
    (5, 6),
    (11, 12),
    (5, 11),
    (6, 12),
    (1, 2),
    (0, 1),
    (0, 2),
    (1, 3),
    (2, 4),
    (5, 7),
    (7, 9),
    (6, 8),
    (8, 10),
    (11, 13),
    (13, 15),
    (12, 14),
    (14, 16),
    (15, 17),
    (15, 18),
    (15, 19),
    (17, 18),
    (17, 19),
    (18, 19),
    (16, 20),
    (16, 21),
    (16, 22),
    (20, 21),
    (20, 22),
    (21, 22),
]
for root in (91, 112):
    for d in range(5):
        chain = [root] + [root + 1 + d * 4 + n for n in range(4)]
        PAIRS.extend(zip(chain, chain[1:]))
COLOUR = [
    (138, 245, 242)
    if p.startswith("face") or p == "nose"
    else (211, 244, 37)
    if p.startswith("left")
    else (31, 126, 255)
    for p in PARTS
]
SIZE = np.array([288.0, 384.0], np.float32)
MEAN = np.array([123.675, 116.28, 103.53], np.float32)
STD = np.array([58.395, 57.12, 57.375], np.float32)


def abbr(n):
    return Path(n).name


def session(name, device):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    options.log_severity_level = 3
    options.enable_mem_pattern = False
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    providers = ["CPUExecutionProvider"]
    if device != "cpu" and "DmlExecutionProvider" in ort.get_available_providers():
        providers.insert(0, "DmlExecutionProvider")
    if device != "cpu" and "CUDAExecutionProvider" in ort.get_available_providers():
        providers.insert(0, "CUDAExecutionProvider")
    path = MODEL_DIR / (name + ".onnx")
    if not path.is_file():
        raise FileNotFoundError(f"Missing model {path.name}. Run fetch.py first")
    return ort.InferenceSession(str(path), sess_options=options, providers=providers)


class Locate:
    def __init__(self, device):
        self.net = session("yolox_s", device)
        self.key = self.net.get_inputs()[0].name
        self.grid = np.concatenate([np.mgrid[:n, :n].reshape(2, -1)[::-1].T for n in [80, 40, 20]])
        self.stride = np.repeat([8, 16, 32], [6400, 1600, 400])[:, None]

    def __call__(self, im):
        h, w = im.shape[:2]
        r = min(640 / h, 640 / w)
        dh, dw = round(h * r), round(w * r)
        x = np.full((640, 640, 3), 114, np.float32)
        x[:dh, :dw] = cv.resize(im, (dw, dh))
        pred = self.net.run(None, {self.key: x.transpose(2, 0, 1)[None]})[0][0]
        scores = pred[:, 4] * pred[:, 5]
        k = np.where(scores > 0.1)[0]
        if not len(k):
            return np.zeros(5)
        xy = (pred[k, :2] + self.grid[k]) * self.stride[k] / r
        wh = np.exp(pred[k, 2:4]) * self.stride[k] / r
        merit = scores[k] * np.sqrt(np.clip(wh.prod(axis=1) / (w * h), 0.0, 0.4)) ** 0.48
        merit *= np.exp(-np.sum(np.square(xy / [w, h] - 0.5), axis=1))
        i = np.argmax(merit)
        return np.r_[xy[i], wh[i], scores[k[i]]]


def decode_axis(values):
    """Sub-bin peak and normalized logit intensity for an RTMW SimCC axis."""
    i = values.argmax(axis=1)
    rows = np.arange(len(i))
    a = values[rows, np.maximum(i - 1, 0)]
    b = values[rows, i]
    c = values[rows, np.minimum(i + 1, values.shape[1] - 1)]
    di = 0.5 * (c - a) / np.maximum(1.0e-6, 2 * b - a - c)
    return (i + np.clip(di, -0.5, 0.5)) * 0.5, np.maximum(0, b)


class Reader:
    def __init__(self, device="auto", depth=False):
        self.net = session("rtmw-x-384", device)
        self.znet = session("rtmw3d-x-384", device) if depth else None

    @staticmethod
    def run(net, img, mirror, cxy, scale):
        norm = (img - MEAN) / STD
        if mirror:
            norm = norm[:, ::-1, :]
        data = np.ascontiguousarray(norm.transpose(2, 0, 1)[None])
        out = net.run(None, {net.get_inputs()[0].name: data})
        vals, conf = map(np.stack, zip(*[decode_axis(x[0]) for x in out]))
        if mirror:
            vals[0] = SIZE[0] - 1 - vals[0]
            vals = vals[:, FLIP]
            conf = conf[:, FLIP]
        xy = (vals[:2].T - SIZE * 0.5) * scale + cxy
        score = np.sqrt(np.prod(conf[:2], axis=0))
        if len(out) == 3:
            z = (vals[2] / 144.0 - 1) * 2.1744869
            z -= z[11:13].mean()
            return xy, score, z, conf[2]
        return xy, score

    def __call__(self, im, bbox, passes=2):
        center = bbox[:2]
        extent = max(bbox[2:4] / SIZE)
        poses = []
        depths = []
        for p, (flip, pad) in enumerate(((False, 1.19), (True, 1.23), (False, 1.36), (True, 1.11))):
            if p >= passes:
                break
            scale = extent * pad
            mat = np.eye(2, 3) * scale
            mat[:, 2] = center - 0.5 * SIZE * scale
            crop = cv.warpAffine(
                im,
                mat,
                (288, 384),
                flags=cv.INTER_LINEAR | cv.WARP_INVERSE_MAP,
                borderMode=cv.BORDER_CONSTANT,
            )
            poses.append(self.run(self.net, crop, flip, center, scale))
            if self.znet is not None and p < 2:
                xyz = self.run(self.znet, crop, flip, center, scale)
                depths.append(xyz)
        xy, q = map(np.stack, zip(*poses))
        err = max(bbox[2:4])
        sz = np.full(133, 0.026 * err)
        sz[23:] = 0.014 * err
        sz[7:11] *= 1.45
        sz[13:23] *= 1.45
        # Prefer a consistent mode instead of averaging ankles that have split to different limbs.
        sep = np.linalg.norm(xy[:, None] - xy[None], axis=-1)
        cons = np.exp(-0.5 * np.square(sep / sz))
        merit = (cons * q[:, None, :]).sum(axis=0) * q
        best = merit.argmax(axis=0)
        weight = cons[best, :, np.arange(133)].T * q**2
        weighted = weight / np.maximum(weight.sum(axis=0), 1e-6)
        location = (xy * weighted[:, :, None]).sum(axis=0)
        base = (q * weighted).sum(axis=0)
        spread = np.sqrt(np.mean(np.sum((xy - location) ** 2, axis=-1), axis=0))
        quality = np.clip((base - 0.12) / 0.67, 0, 1) * np.clip(
            (cons.mean(axis=(0, 1)) - 0.2) / 0.8, 0.2, 1
        )
        result = dict(raw=location, confidence=quality, score=base, spread=spread)
        if depths:
            xy3, q3, z, zq = map(np.stack, zip(*depths))
            dz = np.std(z, axis=0)
            agreement = np.exp(-0.5 * np.square(np.linalg.norm(location - xy3, axis=2) / (sz * 1.5)))
            zq = np.clip(zq * 3, 0, 1)
            w = (agreement + 0.05) * q3 * (zq + 0.1)
            w = w / np.maximum(w.sum(axis=0), 1.0e-6)
            zr = (z * w).sum(axis=0)
            zr -= zr[11:13].mean()
            qz = (
                np.sqrt(quality * agreement.mean(axis=0))
                * np.clip(1.0 - dz / 0.35, 0.1, 1)
                * np.clip(zq.mean(axis=0) * 2, 0.1, 1)
            )
            result.update(
                score3=(q3 * w).sum(axis=0),
                raw_depth=zr,
                depth_confidence=qz,
                depth_spread=dz,
                raw3=(xy3 * w[:, :, None]).sum(axis=0),
            )
        return result


def panels(width, height, cols, rows, custom):
    if custom:
        boxes = np.array([list(map(int, b.split(","))) for b in custom.split(";")])
        assert boxes.ndim == 2 and boxes.shape[1] == 4
    else:
        x = np.rint(np.linspace(0, width, cols + 1)).astype(int)
        y = np.rint(np.linspace(0, height, rows + 1)).astype(int)
        boxes = np.array(
            [[x[i], y[j], x[i + 1] - x[i], y[j + 1] - y[j]] for j in range(rows) for i in range(cols)]
        )
    for l, t, w, h in boxes:
        if min(l, t) < 0 or min(w, h) < 32 or l + w > width or t + h > height:
            raise ValueError("Panel outside image")
    return boxes


def split(image, boxes):
    return [image[t : t + h, l : l + w] for l, t, w, h in boxes]


def video(path, limit=0):
    path = Path(path)
    if path.suffix.lower() in (".jpg", ".png", ".jpeg", ".webp", ".bmp"):
        img = cv.imread(str(path), cv.IMREAD_COLOR)
        if img is None:
            raise IOError(path)
        yield 0, img
    else:
        stream = cv.VideoCapture(str(path))
        if not stream.isOpened():
            raise IOError(path)
        for frame in range(limit or 9999999):
            ok, img = stream.read()
            if not ok:
                break
            yield frame, img
        stream.release()


def locate(path, det, boxes, limit):
    r = []
    for t, im in video(path, limit):
        r.append([det(view) if det else np.zeros(5) for view in split(im, boxes)])
    b = np.array(r)
    for v, (_, _, w, h) in enumerate(boxes):
        roi = b[:, v]
        ok = (roi[:, 4] >= 0.23) & (roi[:, 2] > 0.06 * w) & (roi[:, 3] > 0.12 * h)
        if not np.any(ok):
            roi[:, :4] = [w / 2, h / 2, min(w, h * 0.75) * 0.92, h * 0.92]
        else:
            for j in range(4):
                u = np.interp(np.arange(len(roi)), np.flatnonzero(ok), roi[ok, j])
                roi[:, j] = gaussian_filter1d(median_filter(u, 3), 0.67)
            # Include rapid leg sweeps that would have been clipped by box smoothing.
            roi[ok, 2:4] = np.maximum(roi[ok, 2:4], np.array(r)[ok, v, 2:4] * 0.97)
    return b


def assign_sides(p, q, size, fps, ids):
    """Resolve isolated left/right inversions by scoring three-frame paths."""
    n = len(p)
    if n < 3:
        return np.zeros(n, bool)
    ids = np.asarray(ids)
    a = np.stack([p[:, ids], p[:, FLIP[ids]]], 1)
    qq = np.stack([q[:, ids], q[:, FLIP[ids]]], 1)
    # Velocities of the limbs may be high. Abrupt reversing jumps are less plausible.
    accel_scale = max(size * 0.019 * (24 / max(12, fps)) ** 1.5, 2)
    speed_scale = max(size * 0.09 * (24 / max(12, fps)), 4)
    cost = np.zeros((n, 2, 2, 2))
    for i in range(2):
        for j in range(2):
            for k in range(2):
                v = a[1:, k] - a[:-1, j]
                acc = v[1:] - (a[1:-1, j] - a[:-2, i])
                loss = np.minimum(np.log1p(np.sum(acc**2, axis=-1) / accel_scale**2), 5)
                reliab = (qq[2:, k] * qq[1:-1, j] * qq[:-2, i]) ** (1 / 3)
                cost[2:, i, j, k] = ((0.3 + 0.7 * reliab) * loss).mean(axis=-1)
                cost[1:, i, j, k] += 0.38 * np.minimum(np.sum(v**2, axis=-1) / speed_scale**2, 5).mean(
                    axis=-1
                )
                # Asymmetric labels from a good model are the default, not a hard constraint.
                cost[:, i, j, k] += k * (0.53 + 0.36 * qq[:, k].mean(axis=1)) + 0.68 * (j != k)
    dp = np.zeros((2, 2))
    dp[:, 1] = 1.0
    back = np.zeros((n, 2, 2), np.int8)
    for t in range(1, n):
        cand = cost[t] + dp[:, :, None]
        dp = cand.min(axis=0)
        back[t] = cand.argmin(axis=0)
    path = np.zeros(n, np.int8)
    path[-2:] = np.unravel_index(dp.argmin(), dp.shape)
    for t in range(n - 1, 1, -1):
        path[t - 2] = back[t, path[t - 1], path[t]]
    return path.astype(bool)


def regularize(y, w, lam):
    n = len(w)
    if n < 3 or lam == 0:
        return y
    # Symmetric pentadiagonal normal matrix for a weighted data term and D2 penalty.
    m = np.zeros((3, n), np.float64)
    m[0] = w
    m[0, :-2] += lam
    m[0, 1:-1] += 4 * lam
    m[0, 2:] += lam
    m[1, :-2] -= 2 * lam
    m[1, 1:-1] -= 2 * lam
    m[2, :-2] = lam
    return solveh_banded(m, w[:, None] * y, lower=True, check_finite=False)


def denoise(x, q, fps, scale, amount, mask):
    result = np.copy(x)
    newq = q.copy()
    lam = 0.095 * (np.clip(fps / 24, 0.6, 2.5) ** 3) * amount
    if len(x) < 3 or not amount:
        return result, newq
    for j in range(x.shape[1]):
        w0 = np.maximum(q[:, j] ** 1.55, 0.010)
        y = x[:, j]
        w = w0.copy()
        for _ in range(2):
            trend = regularize(y, w, lam)
            deviation = np.linalg.norm(trend - y, axis=-1)
            damp = 1 / (1 + (deviation / (scale * (0.95 + 0.6 * w0))) ** 3)
            w = np.maximum(0.002, w0 * damp)
        result[:, j] = regularize(y, w, lam)
        newq[:, j] *= np.sqrt(w / w0)
    return result, newq


def fuse_anatomy(data, p, q, idx, extent):
    """Reject distal landmarks drawn onto a different limb or onto the face.

    Keep all original detections in raw/raw3 for traceability. The long-distance
    test is intentionally lenient for cartoon legs and perspective foreshortening.
    """
    alt = data["raw3"][:, idx] if "raw3" in data else None
    # size from the whole clip. A bent pose can temporarily halve the frame's bbox.
    source = data["source"][:, idx]
    for side in range(2):
        for anchor, group, rmax, threshold in [
            (15 + side, list(range(17 + 3 * side, 20 + 3 * side)), 0.205, 0.045),
            (9 + side, list(range(91 + 21 * side, 112 + 21 * side)), 0.16, 0.058),
        ]:
            for j, point in enumerate(group):
                limit = rmax
                if anchor >= 15 and j == 2:
                    limit = 0.12
                if anchor < 15 and j == 0:
                    limit = 0.075
                d = np.linalg.norm(p[:, point] - p[:, anchor], axis=1) / extent
                wrong = d > limit
                if alt is not None:
                    b = alt[:, point]
                    d2 = np.linalg.norm(b - p[:, anchor], axis=1) / extent
                    sep = np.linalg.norm(b - p[:, point], axis=1) / extent
                    qa = data["score3"][:, idx, point] if "score3" in data else np.full(len(d), 0.70)
                    replace = (d2 < limit) & (
                        wrong | ((q[:, point] < 0.32) & (sep > threshold) & (qa > 0.38))
                    )
                    if anchor >= 15 and j != 2:
                        # Feet must stay on their own ankle. A toe very far from
                        # the other toe is usually a known SimCC failure.
                        other = group[1 - j]
                        toeGap = np.linalg.norm(p[:, point] - p[:, other], axis=1) / extent
                        near = np.linalg.norm(b - alt[:, other], axis=1) / extent
                        replace |= (d2 < limit) & (near < 0.075) & (toeGap > 0.105) & (sep > threshold)
                    p[replace, point] = b[replace]
                    q[replace, point] = np.minimum(
                        q[replace, anchor], np.clip((qa[replace] - 0.1) * 0.98, 0.1, 0.75)
                    )
                    source[replace, point] = 1
                    if "depth_confidence" in data:
                        data["depth_confidence"][replace, idx, point] = 0.61 * q[replace, point]
                    wrong &= ~replace
                if wrong.any():
                    q[wrong, point] = 0.015
                    p[wrong, point] = p[wrong, anchor]
                    source[wrong, point] = 2
            if anchor < 15:
                # Never let fingers on an invisible hand pull a wrist across the body.
                lost = q[:, anchor] < 0.22
                q[np.ix_(lost, group)] *= 0.27


def finish(data, fps, amount, swap):
    n, v = data["raw"].shape[:2]
    data["source"] = np.zeros((n, v, 133), np.uint8)
    data["xy"] = data["raw"].copy()
    data["confidence_raw"] = data["confidence"].copy()
    data["swap"] = np.zeros((n, v, 2), bool)
    if "raw_depth" in data:
        data["depth"] = data["raw_depth"].copy()
        data["depth_confidence_raw"] = data["depth_confidence"].copy()
    for i in range(v):
        extent = float(np.median(data["roi"][:, i, 2:4].max(axis=1)))
        p = data["xy"][:, i]
        q = data["confidence"][:, i]
        fuse_anatomy(data, p, q, i, extent)
        if swap:
            for branch, (score, group) in enumerate(
                [
                    ([7, 8, 9, 10], [7, 8, 9, 10] + list(range(91, 133))),
                    ([13, 14, 15, 16, 17, 20], list(range(13, 23))),
                ]
            ):
                flip = assign_sides(p, q, extent, fps, score)
                data["swap"][:, i, branch] = flip
                if flip.any():
                    for key in ["xy", "confidence", "depth", "depth_confidence", "source"]:
                        if key in data:
                            a = data[key][:, i]
                            a[np.ix_(flip, group)] = a[np.ix_(flip, FLIP[group])]
        data["xy"][:, i], data["confidence"][:, i] = denoise(
            p, q, fps, max(extent * 0.023, 2.0), amount, None
        )
        if "depth" in data:
            z, zq = denoise(
                data["depth"][:, i, :, None],
                data["depth_confidence"][:, i],
                fps,
                0.085,
                amount * 7,
                None,
            )
            data["depth"][:, i] = z[:, :, 0] - np.mean(z[:, 11:13, 0], axis=1, keepdims=True)
            data["depth_confidence"][:, i] = zq


def draw(im, p, q, threshold=0.23):
    mul = np.clip(max(im.shape[:2]) / 720, 0.8, 3.5)
    pos = np.rint(p).astype(np.int32)
    for i, j in PAIRS:
        if min(q[i], q[j]) > threshold:
            cv.line(
                im, pos[i], pos[j], COLOUR[j], max(1, round(mul * (2 if i < 91 else 0.8))), cv.LINE_AA
            )
    for k, (pt, score) in enumerate(zip(pos, q)):
        if score <= threshold * 0.35:
            continue
        detail = k >= 23
        r = max(1, round(mul * (1 if detail else 2.9)))
        if score < threshold:
            cv.circle(im, pt, r, (51, 48, 255), 1, cv.LINE_AA)
        else:
            if not detail:
                cv.circle(im, pt, r + 1, (8, 8, 8), -1, cv.LINE_AA)
            cv.circle(im, pt, r, COLOUR[k], -1, cv.LINE_AA)
    return im


def overlay(video_path, output, data):
    Path(output).parent.mkdir(exist_ok=True, parents=True)
    writer = None
    boxes = data["box"]
    for t, im in video(video_path, len(data["xy"])):
        for v, panel in enumerate(split(im, boxes)):
            draw(panel, data["xy"][t, v], data["confidence"][t, v])
        if Path(output).suffix.lower() in (".png", ".jpg", ".webp"):
            if not cv.imwrite(str(output), im):
                raise IOError(output)
            break
        if writer is None:
            writer = cv.VideoWriter(
                str(output), cv.VideoWriter_fourcc(*"mp4v"), float(data["fps"]), im.shape[:2][::-1]
            )
            if not writer.isOpened():
                raise IOError(output)
        writer.write(im)
    if writer is not None:
        writer.release()


def load_alpha(path):
    with np.load(path, allow_pickle=False) as data:
        alpha = data["alpha"]
    if alpha.ndim != 3 or alpha.dtype != np.uint8:
        raise ValueError("Expected alpha shaped (frames, height, width), uint8")
    return alpha


def segbox(m):
    x, y, w, h = cv.boundingRect((m > 140).astype(np.uint8))
    if w < 5 or h < 5:
        raise ValueError("Empty silhouette in a panel")
    return np.array([x + 0.5 * w, y + 0.5 * h, w, h, 1.0], np.float32)


def target_boxes(alpha, boxes):
    roi = np.array([[segbox(m) for m in split(a, boxes)] for a in alpha])
    smoothed = gaussian_filter1d(roi, 0.45, axis=0)
    smoothed[:, :, 2:4] = np.maximum(roi[:, :, 2:4], smoothed[:, :, 2:4])
    return smoothed


def save_track(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix.lower() != ".npz":
        raise ValueError("Choose an .npz output")
    tmp = path.with_suffix(".partial.npz")
    for key, value in data.items():
        if np.issubdtype(value.dtype, np.floating):
            if not np.isfinite(value).all():
                raise ValueError(f"Nonfinite track field {key}")
            data[key] = value.astype(np.float32)
    np.savez_compressed(tmp, **data)
    tmp.replace(path)


def main():
    global MODEL_DIR
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("input", type=Path)
    ap.add_argument("-o", "--output", type=Path, required=True)
    ap.add_argument("--models", type=Path, default=MODEL_DIR)
    ap.add_argument("--matte", type=Path, help="Use a native alpha NPZ to bound the subject")
    ap.add_argument("--cols", default=1, type=int)
    ap.add_argument("--rows", default=1, type=int)
    ap.add_argument(
        "--panels", help="Semicolon-separated x,y,w,h panel rectangles, overriding cols/rows"
    )
    ap.add_argument(
        "--fixed",
        action="store_true",
        help="Skip detector, fit a centered portrait around each panel's height",
    )
    ap.add_argument("--depth", action="store_true")
    ap.add_argument("--passes", type=int, choices=range(1, 5), default=2)
    ap.add_argument("--overlay", type=Path)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--device", choices=["cpu", "auto"], default="auto")
    ap.add_argument("--smooth", type=float, default=1.0)
    ap.add_argument("--no-swap", action="store_true")
    a = ap.parse_args()
    MODEL_DIR = a.models
    if min(a.cols, a.rows) < 1 or a.limit < 0 or a.smooth < 0:
        ap.error("Check grid, frame limit and smoothing values")
    if a.matte and a.fixed:
        ap.error("Choose one crop source")
    start = time.time()
    a.output.parent.mkdir(exist_ok=True, parents=True)
    if a.overlay and a.overlay.resolve() in (a.input.resolve(), a.output.resolve()):
        ap.error("Use a distinct overlay path")
    if a.matte and a.matte.resolve() == a.output.resolve():
        ap.error("Use distinct matte and track files")
    image = next(video(a.input))[1]
    h, w = image.shape[:2]
    boxes = panels(w, h, a.cols, a.rows, a.panels)
    fps = 24.0
    if a.input.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp", ".bmp"):
        cap = cv.VideoCapture(str(a.input))
        measured = cap.get(cv.CAP_PROP_FPS)
        if np.isfinite(measured) and measured > 0:
            fps = measured
        cap.release()
    if a.matte:
        alpha = load_alpha(a.matte)
        if alpha.shape[1:] != (h, w):
            raise ValueError("Matte size does not match source")
        roi = target_boxes(alpha[: a.limit or None], boxes)
        del alpha
    else:
        roi = locate(a.input, None if a.fixed else Locate(a.device), boxes, a.limit)
    print(
        abbr(a.input),
        w,
        h,
        "FPS",
        fps,
        "times",
        len(roi),
        "views",
        len(boxes),
        "detection",
        np.round(roi[:, :, 4].mean(axis=0), 3),
        "in",
        round(time.time() - start, 2),
        "s",
        flush=True,
    )
    read = Reader(a.device, a.depth)
    rows = []
    for t, im in video(a.input, a.limit):
        if t >= len(roi):
            raise ValueError("Source longer than bounding data")
        rows.append([read(crop, b, a.passes) for crop, b in zip(split(im, boxes), roi[t])])
        if (t + 1) % 60 == 0:
            print("frame", t + 1, round(time.time() - start, 2), flush=True)
    if not rows or len(rows) != len(roi):
        raise ValueError("Frame count differs from bounding data")
    data = {k: np.array([[x[k] for x in r] for r in rows]) for k in rows[0][0]}
    data.update(roi=roi, box=boxes, names=np.array(PARTS), fps=np.array(fps), size=np.array([w, h]))
    finish(data, fps, a.smooth, not a.no_swap)
    for k, x in data.items():
        if np.issubdtype(x.dtype, np.floating):
            data[k] = x.astype(np.float32)
    print(
        "body mean confidence",
        data["confidence"][:, :, :23].mean(axis=(0, 2)).round(3),
        "weak fraction",
        np.mean(data["confidence"][:, :, :23] < 0.25, axis=(0, 2)).round(3),
        "swap counts",
        data["swap"].sum(axis=0).tolist(),
        "in",
        round(time.time() - start, 2),
        "s",
        flush=True,
    )
    save_track(a.output, data)
    if a.overlay:
        overlay(a.input, a.overlay, data)


if __name__ == "__main__":
    main()
