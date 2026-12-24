"""RAWI: gerak watak (Idle, Walk, Brisk, Run) dengan jubah yang jatuh dari pinggang seperti jubah NPC.

Langkah kaki dan tangan: gait() Hamzah (animate_v2.py). Jubah: openings()/soften()/bake2() NPC (warga_gerak.py).
Kedua-dua skrip itu tidak diubah. Hasil: fail gerak sahaja; cantum.py memindahkan klip ke fail watak.

Guna: python -I gerak.py <nama>-rangka.glb <keluar.glb> <nama>.json <animate_v2.py> <warga_gerak.py>
"""
import sys
SRC, DST, INFO, WALKER, WARGA = sys.argv[1:6]
code = open(WARGA).read().split('\nbake2("Idle"')[0]
def tukar(a, b):
    global code
    assert code.count(a) == 1, a
    code = code.replace(a, b)
tukar('o = next(m for m in MESHES if m.name.startswith("L0"))', 'o = max(MESHES, key=lambda m: len(m.data.vertices))')
tukar('set_world(f"finger.{s}", hq @ Quaternion(Vector(info["genggam"][s]), math.radians(g)))', 'pass')  # watak tiada tulang jari
tukar('ORDER + ["finger.L", "finger.R"] + SKIRTS + TALI', 'ORDER + SKIRTS + TALI')
sys.argv = [WARGA, SRC, DST, INFO, WALKER]
exec(compile(code, WARGA, "exec"))
TIGA = True  # jubah sempit dan lembut: buka di depan dan belakang sahaja
import os
NEAR, HAD = 0.24, float(os.environ.get("had", 42))


BASE = [0.0] * SKIRT


def openings():
    """Jubah watak sempit: dibuka cukup-cukup supaya paha, lutut dan betis kekal di dalam kain.
    Setiap titik kaki membuka dua tulang jubah di kiri kanannya. Tapak kaki kelihatan di bawah kelim."""
    bpy.context.view_layer.update()
    o = pb["hips"].matrix @ rig.data.bones["hips"].matrix_local.inverted() @ Vector((0, BY, PIVOT))
    out = [0.0] * SKIRT
    for s in ("L", "R"):
        h, k, a = pb[f"thigh.{s}"].head.copy(), pb[f"shin.{s}"].head.copy(), pb[f"foot.{s}"].head.copy()
        for p, r in [(h.lerp(k, t), 0.085) for t in (0.5, 0.75)] + [(k.lerp(a, t), 0.090 - 0.02 * t) for t in (0, 0.2, 0.4, 0.6, 0.75, 0.9)]:
            q = p - o
            if -q.z < 0.12 or p.z < HEM - 0.02:
                continue
            for i in range(-3, 4):  # keliling betis
                t = math.atan2(q.y, q.x) + i * 0.22
                need_r = q.x * math.cos(t) + q.y * math.sin(t) + r
                if need_r <= 0:
                    continue
                for n, d0 in enumerate(DIRS):
                    d = upright() @ d0
                    off = abs((t - math.atan2(d.y, d.x) + math.pi) % (2 * math.pi) - math.pi)
                    if off > math.radians(38):
                        continue
                    rr = rest_radius(n, p.z)
                    if need_r > rr:
                        out[n] = max(out[n], math.degrees(math.atan2(need_r - 0.15, -q.z) - math.atan2(rr - 0.15, -q.z)))
    return [a * ease((a - b) / 7) for a, b in zip(out, BASE)]


pose(idle_params(0))
pose(idle_params(0), ground_offset())
BASE = openings()  # semasa berdiri kain kekal seperti bentuk asal
print("asas", [round(b, 1) for b in BASE])
W = dict(B=16, elbow0=9, elbow1=20, arm_out=9, turn=6, sway=2.0, arm_bias=-5, arm_lag=0.05, cross=6, hand_drop=8, hand_in=12, foot_x=0.085)
bake2("Idle", 90, idle_params, sway=0.35)
bake2("Walk", 32, gait(D=1.6, beta=0.60, lift=0.05, bob=0.032, h_mid=0.955, lean=2.5, **W), sway=1.2)
if "ringkas" not in os.environ:
    bake2("Brisk", 28, gait(D=2.1, beta=0.54, lift=0.07, bob=0.04, h_mid=0.925, lean=5, **{**W, "B": 24, "elbow1": 30}), sway=1.4)
    bake2("Run", 24, gait(D=3.2, beta=0.30, lift=0.20, bob=0.045, h_mid=0.89, B=40, elbow0=72, elbow1=35, arm_out=10, lean=13, turn=10,
                          arm_bias=-24, sway=1.5, run=True, toe_up=6.0, toe_down=20.0, back=0.1, rise=2.0, fall=1.5, arm_lag=0.03,
                          cross=20, hand_drop=20, hand_in=10, foot_x=0.07), sway=2.0)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_image_format="NONE", export_animations=True, export_animation_mode="NLA_TRACKS", export_skins=True)
