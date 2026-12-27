"""Subject-only alpha estimation against the neutral studio capture backdrop.
Use the frame colors at original resolution. No estimated skeleton data enters
these masks, so they also give an independent check of the joint measurements.
"""

from pathlib import Path
import argparse
import time
import os

ROOT = Path(__file__).resolve().parent
import cv2 as cv
import numpy as np

cv.setNumThreads(1)
kernel = lambda r: cv.getStructuringElement(cv.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
K1, K2, K3, K4, K5, K6 = map(kernel, range(1, 7))


def close(a, k):
    return cv.morphologyEx(a, cv.MORPH_CLOSE, k)


def open_(a, k):
    return cv.morphologyEx(a, cv.MORPH_OPEN, k)


def select(a):
    n, labels, z, _ = cv.connectedComponentsWithStats(a, 8)
    if n <= 1:
        raise ValueError("No foreground")
    keep = z[1:, 4].argmax() + 1
    return (labels == keep).astype("uint8")


def fill(a, s, limit=14, thresh=4):
    """Suppress trapped compression holes where there is a weak but
    persistent color shift, leaving spaces between the limbs open."""
    n, labels, z, _ = cv.connectedComponentsWithStats(1 - a, 8)
    for i, (x, y, w, h, area) in enumerate(z[1:], 1):
        if x * y == 0 or area > 14000:
            continue
        m = labels[y : y + h, x : x + w] == i
        if area < limit or np.median(s[y : y + h, x : x + w][m]) > thresh:
            a[y : y + h, x : x + w][m] = 1
    return a


def studio(frame, character, left=False, right=False, debug=None):
    h, w = frame.shape[:2]
    if h != 1080 or w < 800:
        raise ValueError("This studio matte is calibrated to 1080-line video")
    # A per-line median estimates even vertically varying gray skies.
    bg = np.median(frame[:, 16:-16:11], axis=1).astype("float32")
    bg = cv.GaussianBlur(bg, (1, 19), 4)
    border = np.hstack([frame[:, 24:84, :], frame[:, -84:-24, :]])
    prior = cv.GaussianBlur(np.median(border[:, ::7, :], axis=1).astype("float32"), (1, 35), 10)
    bg = np.clip(bg, prior - 4, prior + 4)
    # Decode 4:2:0 chroma separately from luma to avoid clipping pale fabric.
    b, g, r = cv.split(frame)
    b = b.astype("float32") - bg[:, 0:1]
    g = g.astype("float32") - bg[:, 1:2]
    r = r.astype("float32") - bg[:, 2:3]
    y = 0.114 * b + 0.587 * g + 0.299 * r
    sat = np.maximum(np.maximum(b, g), r) - np.minimum(np.minimum(b, g), r)
    # High-contrast material marks support. The chroma signal helps maintain
    # a contiguous mask through pale jersey fabric and skin in partial shadow.
    mag = np.maximum(abs(y), np.maximum(sat - 2, 0) * 1.32)
    band = slice(873, None)
    D = mag[band]
    if character == "vesper":
        # Pearl limbs stay warm against the cool-gray studio, including
        # the hand on the left arm. Neutral shoe shadows are much darker.
        mag[:] = np.maximum(np.abs(y) - 1, (sat - 3) * 1.2)
        D[:] = np.maximum(np.maximum(-y[band] - 81, y[band] - 2), (sat[band] - 6) * 1.2)
    elif character == "mira":
        mag[:] = np.maximum(-y - 5, (sat - 13) * 1.4)
        D[:] = np.maximum(-y[band] - 118, np.minimum(sat[band] * 3.0 - 10, -y[band] - 54))
    elif character == "volt":
        D[:] = np.maximum(np.maximum(-y[band] - 90, y[band]), sat[band] * 1.4 - 6)
    else:
        D[:] = np.maximum(np.maximum(-y[band] - 21, y[band]), (sat[band] - 1) * 1.7)
        # In these takes pale shirt and sole chroma run a few code
        # values warmer than the set even when brightness is identical.
        warmth = cv.GaussianBlur(r - b, (5, 5), 1)
        mag = np.maximum(mag, (warmth - 1.8) * 3.4)
        mag[band] = np.maximum(np.maximum(-y[band] - 22, (y[band] - 1) * 1.4), (warmth[band] - 2) * 2.2)
    if character == "volt":
        # Thin drawn, achromatic speed lines and the oval grounding shadow
        # are artwork outside the silhouette.
        mag[(sat < 14) & (mag < 66)] = 0
        metal = np.maximum(-y[band] - 100, sat[band] * 2 - 16)
        mag[band] = np.maximum(mag[band], metal)
    if left:
        mag[:, :9] = 0
    if right:
        mag[:, -9:] = 0
    support = (mag > 9.0).astype("uint8")
    if character == "volt":
        # Keep the dark rubber sole connected through the narrow white stripe.
        support[band] = close(support[band], K4)
    if character == "ash":
        # The pale ball of the raised sneaker can be cleanly separated
        # from the dark uppers by a neutral, blurred strip several px wide.
        light = ((y > 4.2) & (y < 44)).astype("uint8")
        keep = open_(light, K2)
        force = cv.dilate(open_((mag > 32).astype("uint8"), K3), np.ones((61, 61), np.uint8))
        support |= keep & force
        ctr = select(close(open_(support, K1), K4))
    else:
        ctr = select(close(open_(support, K1), K1))
    x, y0, ww, hh = cv.boundingRect(ctr)
    dst = np.zeros((h, w), np.uint8)
    box = np.s_[max(y0 - 36, 0) : y0 + hh + 36, max(x - 36, 0) : x + ww + 36]
    m = ctr[box].copy()
    s = mag[box]
    m |= support[box] & cv.dilate(m, K4)
    if character == "ash":
        m = fill(close(m, K2), s, 50)
        holes = close(m, kernel(10)) - m
        changed = holes & cv.dilate((s > 4).astype("uint8"), K1)
        m = fill(close(changed | m, K3), s, 140)
    elif character == "vesper":
        m = fill(close(m, K2), s, 130)
    elif character == "volt":
        m = fill(close(open_(m, K2), K3), s, 180)
    else:
        m = fill(close(m, K1), s)
    # The gray backdrop gives a linear alpha estimate where nearby cloth is
    # darker. Chroma adds coverage at bright highlights and thin red strands.
    dark = -y[box]
    hue = sat[box]
    rows = (np.arange(m.shape[0]) + box[0].start)[:, None]
    near = cv.dilate(m, K2)
    fg = cv.dilate(dark, K5)
    linear = np.clip((dark - 2) / np.maximum(fg - 8, 48), 0, 1)
    chroma = np.clip((hue - 7) / np.maximum(cv.dilate(hue, K3) - 9, 33), 0, 1)
    bright = np.clip((90 - dark) / 70, 0, 1)
    if character == "ash":
        # Estimate foreground contrast locally, then use the original soft
        # transitions along the skin and darker clothing. The white tank
        # and soles need a separate low-contrast estimate.
        floor = rows > 854
        rim = 1 - cv.erode(m, kernel(12))
        cold = np.maximum(dark - 2, 0)
        lab = cv.magnitude(cold, np.maximum(hue - 3, 0) * 0.88)
        high = cv.dilate(lab, np.ones((17, 17), np.uint8))
        smooth = np.clip(lab / np.maximum(high - 18, 57), 0, 1)
        pale = np.maximum(np.abs(dark) - 2, (warmth[box] - 2) * 1.6)
        white = np.clip((pale - 0.5) / 7, 0, 1)
        high_bright = cv.dilate(np.maximum(-dark - 3, 0), K2)
        allow = np.clip((high_bright - 4) / 7, 0, 1)
        saturated = np.clip((high - 27) / 32, 0, 1)
        # Artifacts in the light backdrop must have a connection into
        # the actual garment, even where saturation turns unreliable.
        shaped = cv.GaussianBlur(m.astype("float32"), (5, 5), 1.06)
        rescue = np.clip((shaped - 0.6) / 0.4, 0, 1) * 0.72
        local = np.maximum(np.maximum(white, rescue) * (1 - saturated) * shaped, smooth)
        bright_shape = cv.GaussianBlur(((dark < -4) & (m > 0)).astype("float32"), (7, 7), 1.5)
        local = np.maximum(local, allow * bright_shape)
        # In the lower strip a bright stripe sits between the upper and
        # a dark rubber outline. Fill across it without adding floor shade.
        foot = np.clip((np.maximum(np.abs(dark) - 2, (warmth[box] - 3) * 1.8)) / 10, 0, 1)
        dark_under = cv.dilate((dark > 33).astype("uint8"), np.ones((13, 3), np.uint8), anchor=(1, 0))
        dark_over = cv.dilate((dark > 63).astype("uint8"), np.ones((15, 5), np.uint8), anchor=(2, 14))
        sole = (dark_under * dark_over) * 0.98
        tone = np.maximum(foot, sole)
        # Where the upper meets the ground, dark shadows are softer than
        # the shoe outline and lack a white stripe above.
        soleregion = (
            cv.dilate((dark > 50).astype("uint8"), np.ones((10, 5), np.uint8), anchor=(2, 9)) > 0
        )
        footedge = np.maximum(smooth, np.minimum(tone, shaped) * soleregion)
        footedge = np.maximum(footedge, sole * shaped)
        local = np.where(floor, footedge, local)
        a = np.maximum(local * near, 1 - rim)
        # A convex fold of white fabric is occasionally exactly backdrop
        # RGB. Complete short gaps only next to a substantial pale patch.
        white_seed = (
            ((warmth[box] > 3.4) | (dark < -4.2) | ((dark > 10) & (warmth[box] > 3.0)))
            & (dark < 47)
            & (hue < 21)
            & (m > 0)
        ).astype("uint8")
        dense = open_(white_seed, K3)
        hulls = np.zeros_like(dense)
        broad = np.zeros_like(dense)
        for contour in cv.findContours(close(dense, K4), cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)[0]:
            if cv.contourArea(contour) < 140:
                continue
            xx, yy, ww, hh = cv.boundingRect(contour)
            patch = np.s_[yy : yy + hh, xx : xx + ww]
            whites = (dark[patch] < -4.0) & (dense[patch] > 0)
            if whites.sum() < 36 and cv.contourArea(contour) < 550:
                continue
            cv.fillConvexPoly(hulls, cv.convexHull(contour), 1)
            cv.drawContours(broad, [contour], 0, 1, cv.FILLED)
        garment = cv.dilate(broad, np.ones((25, 25), np.uint8))
        patch = hulls & garment
        edge = cv.dilate(broad, K3)
        cloth = (patch | (m & edge)).astype("float32")
        cloth = cv.GaussianBlur(cloth, (5, 5), 1.1)
        a = np.maximum(a, cloth)
        # Bridge fine low-contrast gaps between bright and dark materials.
        a = np.maximum(a, close(a, K4) * cv.dilate(broad, K6))
        # The sneaker heel is a pale rounded cap. Its sides have a
        # negative gradient and its center can match the set exactly.
        # Extend only into the heel shadow enclosed by the upper and lower.
        lo = max(866 - box[0].start, 0)
        if lo < len(a):
            f = np.s_[lo:, :]
            evidence = (
                np.maximum.reduce([-dark[f], dark[f] - 11, (warmth[box][f] - 1) * 2.0]) > 5.4
            ).astype("uint8")
            evidence |= (a[f] > 0.68).astype("uint8")
            proposal = close(evidence, K6) & close((a[f] > 0.62).astype("uint8"), kernel(18))
            proposal = close(proposal, K6)
            prop = np.maximum(cv.GaussianBlur(proposal.astype("float32"), (5, 5), 0.93), 0)
            back = cv.dilate((dark[f] > 88).astype("uint8"), np.ones((43, 17), np.uint8), anchor=(8, 42))
            a[f] = np.maximum(a[f], prop * back)
            # Bridge the low-contrast heel interior between the upper
            # and the bottom outsole. The opening excludes floor shadows.
            support = (a[f] > 0.60).astype("uint8")
            closed = close(support, np.ones((39, 1), np.uint8))
            arc = close(support, kernel(22))
            rounded = cv.GaussianBlur((arc & cv.dilate(closed, K3)).astype("float32"), (5, 5), 1.1)
            a[f] = np.maximum(a[f], rounded)
        # Fall off toward neutral when the boot shadow lacks a dark sole.
        a = np.where(
            floor & (dark > 0) & (dark < 22) & (hue < 6) & (sole < 0.5) & (broad == 0), a * 0.88, a
        )
    else:
        # A short transparency band keeps painted outlines intact.
        hard = cv.erode(m, K3)
        a = np.maximum(linear, chroma * bright * 0.89)
        if character == "vesper":
            # The suit features black edging and gold filigree. Composite
            # a narrow transition by estimating contrast against the local
            # darker or pale regions independently.
            pearl = np.clip((-dark - 2) / np.maximum(cv.dilate(-dark, K3) - 5, 17), 0, 1)
            chromatic = np.clip((hue - 5) / np.maximum(cv.dilate(hue, K2) - 6, 18), 0, 1)
            a = np.maximum(np.maximum(linear, pearl), chromatic)
            foot = np.clip((dark - 65) / 48, 0, 1)
            a = np.where(rows > 880, np.maximum(np.maximum(foot, pearl), chromatic), a)
            a = np.maximum(a, cv.GaussianBlur(m.astype("float32"), (5, 5), 1.1) * 0.62)
        elif character == "mira":
            a = np.maximum(a, chroma * np.clip((hue - 16) / 23, 0, 1))
            # Ground contact shadows on the side take are gray and soft,
            # in places almost as dark as the soles themselves.
            foot = np.clip((dark - 114) / 40, 0, 1)
            a = np.where(rows > 875, np.maximum(foot, np.minimum(linear, chroma)), a)
        else:
            # Pale inked regions and sole stripes are brighter than backdrop.
            light = np.clip((-dark - 2) / 12, 0, 1)
            a = np.maximum(a, np.maximum(light, chroma))
            a = np.where(
                rows > 855, np.maximum(a, cv.GaussianBlur(m.astype("float32"), (5, 5), 1.0) * 0.87), a
            )
        a = np.maximum(a, hard) * near
    # Compression ringing must never become a secondary silhouette.
    solid = select((a > 0.5).astype("uint8"))
    adjacent = cv.dilate(solid, K2)
    if character == "ash":
        # A gentle opening suppresses detached desaturation rings.
        smooth = cv.morphologyEx(a, cv.MORPH_OPEN, K1)
        solid = select((smooth > 0.5).astype("uint8"))
        adjacent = cv.dilate(solid, K3)
        a = 0.75 * smooth + 0.25 * a
    interior = fill(solid.copy(), s, 73, 300)
    a = np.maximum(a, interior - solid)
    a *= adjacent
    a = np.where((solid == 0) & (interior == 0) & (a > 0.5), 0, a)
    if character == "ash":
        a = cv.GaussianBlur(a, (3, 3), 0.72)
        a *= cv.dilate(select((a > 0.5).astype("uint8")), K5)

    dst[box] = np.rint(255 * np.clip(a, 0, 1)).astype("uint8")
    if debug is not None:
        debug["mag"] = np.clip(mag, 0, 255).astype("uint8")
        debug["ctr"] = ctr * 255
    return dst


def mask(frame, name, profile=None, cols=None):
    character = profile or name.split("-")[0].rstrip("0123456789")
    if character not in ("ash", "volt", "vesper", "mira"):
        raise ValueError("Provide an Ash, Volt, Mira, or Vesper profile")
    if cols == 2 or (cols is None and ("-ortho-" in name or "-stereo-" in name)):
        return np.hstack(
            [studio(f, character, left=i > 0, right=i == 0) for i, f in enumerate(np.hsplit(frame, 2))]
        )
    return studio(frame, character)


def process(source, target, profile=None, cols=None):
    source = Path(source)
    name = source.stem
    cap = cv.VideoCapture(str(source))
    if not cap.isOpened():
        raise IOError(source)
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    t = time.perf_counter()
    frames = int(cap.get(cv.CAP_PROP_FRAME_COUNT))
    h, w = int(cap.get(cv.CAP_PROP_FRAME_HEIGHT)), int(cap.get(cv.CAP_PROP_FRAME_WIDTH))
    if frames < 1:
        raise ValueError("Input has no frames")
    alpha = np.zeros((frames, h, w), np.uint8)
    for i in range(frames):
        ok, f = cap.read()
        if not ok:
            raise ValueError(f"Could not decode {name} frame {i}")
        alpha[i] = mask(f, name, profile, cols)
    cap.release()
    tmp = target.with_suffix(".partial.npz")
    np.savez_compressed(tmp, alpha=alpha)
    os.replace(tmp, target)
    print(name, alpha.shape, "seconds", round(time.perf_counter() - t, 1), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Neutral studio silhouette masks for Ash, Mira, Volt and Vesper"
    )
    parser.add_argument("sources", nargs="+", type=Path)
    parser.add_argument("-o", "--output-directory", type=Path, default=ROOT / "mattes")
    parser.add_argument("--profile", choices=["ash", "mira", "volt", "vesper"])
    parser.add_argument("--cols", type=int, choices=[1, 2])
    args = parser.parse_args()
    for video in args.sources:
        process(video, args.output_directory / (video.stem + ".npz"), args.profile, args.cols)
