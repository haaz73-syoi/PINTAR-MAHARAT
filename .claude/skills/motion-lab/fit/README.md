# Fit a performance

The Python tools create a textured 22-joint GLB with keyed body animation. Use the guided runs to see what pose constraints and a second view buy you, or track a short video from scratch. The output includes a local review page when you pass `--review`.

Use Python 3.12 in a fresh virtual environment. The commands below run from the **motion-lab project root** after activating the environment. On Windows, test with a graphics driver that supports desktop OpenGL 3.3 or higher. The pixel passes and image reports create a standalone OpenGL context. All examples use the local files in `dist`.

## First experiment

```sh
python -m venv .venv
# PowerShell
.venv\Scripts\Activate.ps1
# macOS or Linux in bash
# source .venv/bin/activate
python -m pip install -r fit/requirements.txt
python fit/solve_clip.py mira --front --review
python fit/solve_clip.py mira --review
python fit/depth.py --interactive
python fit/solve_clip.py ash --review
```

These three fits run on saved observations, without trained weights, a network connection or a generation account. Choose an empty output folder with `--out` to repeat a run. `--joints-only` skips rendering and pixel optimization. Leave it off for the depth comparison.

1. Open `results/depth/Depth.html` directly in a browser. Start at frame 51. One fit puts Mira’s feet almost on top of each other in profile. The front camera hides the error. Scrub the rest of the shot, especially through the high kick.
2. Open `results/mira-front/review/index.html`. Click **Side · withheld** to see the camera the solver never measured in this run. Drag the model and inspect the space between the feet. Try B for bones, R to restore the camera, arrow keys to step or V for both views.
3. Compare `results/mira/review/index.html` with both cameras guiding the pose. Open `results/ash/review/index.html` for a spinning kick from a single camera. The curved path behind the performer is partly directed.
4. Import `results/mira/Mira.glb` in Blender. Scrub the action, then rotate around the character and check the pivot leg. Use the same clip with the [Three.js helper](../examples/rig.mjs).

![Mira’s pose viewed from two directions](../shots/depth.jpg)

### What changes when a second view is available?

| Guided run | Observations used | Mean front mask IoU | Mean side mask IoU |
| --- | --- | ---: | ---: |
| Mira, front only | Front | 92.4% | 63.7% |
| Mira, both views | Front and side | 89.7% | 90.2% |
| Ash, spin | One camera and a depth estimate | 88.2% | — |

IoU is the area where two masks overlap divided by the area of their union. These are averages of individual frames at 540 pixels high, including the difficult transitions. Each clip has 121 frames. The side measurements enter the front-only run **after** optimization for scoring. The runs share artistic pose guidance and a known camera setup. This is a controlled example on a single generated kick, with no measured ground-truth skeleton. A near-perfect outline can still have an elbow reversed, fingers passing through cloth or an implausible path in depth.

`solve_clip.py` uses saved tracks, mattes, cameras and hand-authored pose guidance in `solve/takes.py` and `solve/tuning.py`. It fits those observations to a rig with fixed bone lengths over time. `solve/pixels.py` refines the pose with local contours and surface appearance. The studies in the player have additional work on retiming, contact, materials, weights and shape corrections. Expect differences between these example outputs and the curated gallery.

## Try a new human performance

Use a single visible person, a level stationary camera, a consistent light grey studio backdrop and a clear view of the feet. Start upright, roughly facing the front camera for the first few frames. Keep the entire character in frame. A long lens or orthographic render helps. Use a constant-rate MP4, ideally 24 fps, at least 300 pixels high and between 5 and 720 frames. H.264 is the tested format. Start with five seconds. Long, high-resolution clips can use substantial memory.

Use **one panel** for a locked frontal shot or **two equal-width panels** for synchronized front and side views of one action. The default second camera uses +90° yaw. Use the supplied `dist/inspector/assets/combo.mp4` for the orientation. Check which leg actually moves, how the ground lines match, and whether the cameras agree about the contact frames. Two independent generated takes generally do not make a stereo pair.

Install the extra dependencies and fetch the [optional weights](../NOTICES.md). The two 2D models total about 405 MB. `--depth` includes a third model, about 369 MB, for a one-camera depth estimate. The download step checks lengths and SHA-256 hashes. It sends no video. Once the dependencies and weights are on disk the remaining steps run locally.

```sh
python -m pip install -r fit/tracking/requirements.txt
python fit/tracking/fetch.py --depth
python fit/from_video.py dist/inspector/assets/combo.mp4 --cols 2 --rig mira --out results/combo --review
python fit/from_video.py dist/inspector/assets/slip.mp4 --rig ash --out results/slip --review
```

Replace the input MP4 with your own. Choose `--rig ash` or `--rig mira` for the closest body proportions. The output uses that template’s geometry and clothing. It does not build a new avatar, transfer a face or solve individual fingers, loose clothing or arbitrary creatures.

This path estimates landmarks and a matte anew. It initializes limb directions from the projected joints, fits body motion across the sequence, checks for slow foot contacts and runs five pixel passes at 480 pixels high. On the supplied two-view **combo** clip, a CPU tracking run with these defaults produced mean mask IoU of **91.7% and 90.5%** using both views. This run did not read the finished animation or the guided kick’s pose curves. Other footage may fail, especially through turns, fast foreshortening or crossed limbs.

Open `results/combo/fit/review/index.html`. The score is a 2D measurement at the fitted camera. Drag to see where the solve guessed wrong. The review folder includes a **copy of the original MP4**, including its audio, as well as the rig. Keep private footage local.

- `--cols 2` only requires the two smaller weights combined. Fetch without `--depth` if you never use a single panel.
- `--models path/to/models` overrides the directory for both the fetch and tracking commands. Use `python fit/tracking/fetch.py --check --depth` for an offline check.
- `--passes 1` runs one tracking pass. `--iterations 0` keeps the matte and report but bypasses the pixel refinements. `--joints-only` skips the matte and image reports as well. `--device cpu` is the tested default.
- `--review` is optional. To add a page later, run `python fit/make_review.py results/combo/fit --video dist/inspector/assets/combo.mp4 --frame 51` on a result without a review folder.

## Refine a take

The expensive measurements are reusable. `tracks.npz` contains pose observations and `alpha.npz` contains the foreground mask. Review the first solve before changing pose constraints.

For example, for a front and profile take with a flat left foot at frames 0 through 5, save this as `results/adjust.json`. These contact intervals are **illustrative**. Replace them with your own observations. An explicit list replaces automatic contacts.

```json
{
  "cameras": [{"yaw": 0}, {"yaw": 90}],
  "angles": {"yaw": [[0, 0], [12, 5], [24, 10]]},
  "contacts": [["Left", 0, 5, "whole"]]
}
```

```sh
python fit/custom.py results/combo/tracks.npz --matte results/combo/alpha.npz --video dist/inspector/assets/combo.mp4 --rig mira --config results/adjust.json --out results/adjusted
python fit/make_review.py results/adjusted --video dist/inspector/assets/combo.mp4
```

- Camera `x` and `y` set the center in the rotated camera plane. `height` is the vertical span in metres. `yaw` and `pitch` are degrees. Provide `height` and `y` together when the opening stance is too low to estimate scale.
- Use increasing `[frame, degrees]` pairs for soft angular guidance. Examples are `yaw`, `turn`, `Lknee` and `Relbow`. See `param_names` in `motion.npz`. Times and frame numbers start at zero. Unspecified parts use the measured initialization.
- Contacts use anatomical `Left` or `Right`, inclusive first and last frame, and `whole`, `tip`, `toe` or `heel`. A planted foot sliding in 3D can indicate the wrong camera scale or a bad ankle observation.
- Use `--out` for a fresh comparison. `custom.py --replace` allows writing over solution files. Any existing review page is a snapshot of the previous solve.

### File conventions

The tracker writes panel-local pixels from the top left, x right and y down. To use another detector, provide `xy[T,V,133,2]`, `confidence[T,V,133]`, a scalar `fps` and panel rectangles `box[V,4]` in x, y, width, height order. T is the number of frames, V is one or two, and the landmark order follows COCO WholeBody. The solve mainly uses indices 0–22. Set confidence to zero for missing points. Optional `depth` and `depth_confidence` share the confidence shape. Depth is hip-relative, positive away from the camera. A custom matte uses `alpha[T,H,W]`, uint8 over the entire source frame, with 255 for the foreground.

Each fit writes the animated GLB, joint trajectories in `motion.npz` and cameras in `view.json`. Runs with silhouettes add frame-by-frame `scores.csv`. The outline distance is symmetric and reported in original pixels. Image reports can include `compare.png` and guided runs add `metrics.json`. Browser rendering needs WebGL 2. The optional local review uses gzip decompression and requires a recent browser.

