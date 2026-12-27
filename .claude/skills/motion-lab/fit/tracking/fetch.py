"""Fetch and SHA-256 verify model files. No media or credentials are sent."""

from __future__ import annotations

import argparse
import hashlib
import tempfile
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parent
FILES = {
    "yolox_s.onnx": (
        "https://huggingface.co/hr16/yolox-onnx/resolve/a124b32c3b7c5cebda1c7cd96178f0f9d2050125/yolox_s.onnx",
        35858002,
        "c5c2d13e59ae883e6af3b45daea64af4833a4951c92d116ec270d9ddbe998063",
    ),
    "rtmw-x-384.onnx": (
        "https://huggingface.co/bukuroo/RTMW-ONNX/resolve/75637d7f68fe333239f0e9e4a582e4b24ed13b33/rtmw-x-384.onnx",
        368653488,
        "b2dd00cce207d3c1503e35cc77a82ecd7092dcbdfe4a3c692ec4cdc3cf40c804",
    ),
    "rtmw3d-x-384.onnx": (
        "https://huggingface.co/bukuroo/RTMW3D-ONNX/resolve/2fbb1f7850f045f4dfa3769d805e16eb98cc950b/rtmw3d-x-384.onnx",
        369330857,
        "4a289c0e99d47eb595e99679d9d4a2d1def1b4241f9adcbafba44b9ff585ebcd",
    ),
    "heavy.task": (
        "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task",
        30664242,
        "64437af838a65d18e5ba7a0d39b465540069bc8aae8308de3e318aad31fcbc7b",
    ),
}


def check(path: Path, length: int, expected: str):
    if path.stat().st_size != length:
        raise ValueError(f"{path.name} has an unexpected length")
    with path.open("rb") as fp:
        actual = hashlib.file_digest(fp, "sha256").hexdigest()
    if actual != expected:
        raise ValueError(f"{path.name} has unexpected SHA-256 {actual}")


def retrieve(name, root, offline=False):
    url, length, expected = FILES[name]
    path = root / name
    if not path.exists():
        if offline:
            raise FileNotFoundError(f"Missing {name}")
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=root) as tmpdir:
            tmp = Path(tmpdir) / name
            print(f"Getting {name} ({length / 1e6:.1f} MB)", flush=True)
            with urllib.request.urlopen(url, timeout=120) as response, tmp.open("wb") as fp:
                while chunk := response.read(1024 * 1024):
                    if fp.tell() + len(chunk) > length:
                        raise ValueError(f"Oversize response for {name}")
                    fp.write(chunk)
            check(tmp, length, expected)
            tmp.replace(path)
    else:
        check(path, length, expected)
    print("Verified", name)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--models", type=Path, default=ROOT / "models")
    ap.add_argument("--depth", action="store_true", help="Include the optional RTMW3D model")
    ap.add_argument("--blaze", action="store_true", help="Include the optional MediaPipe Heavy model")
    ap.add_argument("--check", action="store_true", help="Only check existing files, offline")
    arg = ap.parse_args()
    for model in FILES:
        if model == "rtmw3d-x-384.onnx" and not arg.depth:
            continue
        if model == "heavy.task" and not arg.blaze:
            continue
        retrieve(model, arg.models, arg.check)
