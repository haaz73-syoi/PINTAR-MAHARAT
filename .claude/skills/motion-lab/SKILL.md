---
name: motion-lab
description: Turn a short local video of ONE person moving into a 3D skeletal animation (GLB) with the Motion Lab "fit" tools. Use when the owner supplies footage of a real movement (walking, sitting, praying, mounting) and wants a RAWI character to move the same way, or asks to use Motion Lab.
---

# Motion Lab (video → 3D motion)

`fit/`, `examples/rig.mjs`, LICENSE and NOTICES.md are the original MIT source by blendi (patch.gg/blendi/motion-lab, tag v1.0.0, commit 7fc0425), unchanged. This SKILL.md was written for RAWI. Read `fit/README.md` before a run.

## What is and is not here

- In this folder: the solver code only.
- **Not in this repository:** the example characters (`fit/rig/mira3`, `fit/rig/ash3`) and their measurements (`fit/pose`). They contain Meshy/generated artwork whose terms are separate from the MIT licence, so `.gitignore` keeps them out. Fetch them to this machine only with `bash tools/skill/pasang.sh motion-lab` (about 750 MB is downloaded, 42 MB is kept). Never ship them in the game.
- Model weights for tracking a new video (405–774 MB, `fit/tracking/fetch.py`) are not installed. Check the upstream terms and tell the owner the size before downloading.

## Rules for RAWI

- The owner's footage stays on the machine that runs the tool. Never upload it, never commit it, never commit a `review/` folder (it copies the video). Film an adult who agreed; do not use footage of pupils.
- No footage from the web, films or other games.
- The output drives Motion Lab's own 22-bone body, not a RAWI character. Use it as measured motion: read the joint angles, then rebuild the clip on RAWI's rig with `tools/blender/gerak/` (feet planted with each character's own leg length) and swap clips with `tampal.mjs`. Keep every face, body and garment untouched.
- One camera cannot see depth. Two synchronised views (front and side) are far more reliable; look at the result from the camera it did not use.

## Run

```bash
python -m pip install -r .claude/skills/motion-lab/fit/requirements.txt
python -B .claude/skills/motion-lab/fit/solve_clip.py mira --joints-only --out /path/outside/the/repo   # self-check on saved data
python -B .claude/skills/motion-lab/fit/from_video.py film.mp4 --cols 2 --rig mira --out /path/outside/the/repo --review
```

Afterwards measure the finished RAWI clip with `tools/gerak/audit.py` (foot slip, joint jolts) and compare it with the clip it replaces.
