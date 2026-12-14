# Waitress · Tripo Studio motion study

[Watch the 12-second preview](art/waitress-motion.mp4) · [Open the offline study](../Infected%20Study.html#waitress-motion) · [Packed Blender scene](../comparisons/tripo/waitress-motion.blend) · [Animated GLB](../comparisons/tripo/waitress-motion.glb)

![The standing drawing, static model, full reach and facial detail in the study](art/waitress-comparison.jpg)

## Inspect the waitress

Open **Infected Study.html** in a WebGL 2 browser. Select **Waitress** and **Motion** to start the walk. The local URL fragment `#waitress-motion` also starts it directly. **Poses** keeps the original illustrated rig and both sheets available. **Tripo** shows the high-resolution static model. Switch from **Tripo** to **Motion** to compare at rest without moving the camera.

Use **Idle**, **Walk** and **Lunge** to change clips. Drag the cyan timeline to hold a pose. At 44% of the lunge, the hands are fully extended. Try **Hand** and **Curl**, then **Face**, **Mouth** and **Blink**. **Auto** restores the expression and finger animation. **Texture** and **Clay** separate the painted shadows from the underlying folds.

Drag to orbit, shift-drag to pan and scroll to zoom. Press **Space** to pause, **.** for a 60 Hz step and **S** to cycle speed. **B** switches backdrops, **H** hides the controls and **R** resets the view and overrides. On touch screens use two fingers to zoom and pan.

## Play the courtyard

Open [Last Vacancy 3D.html](../Last%20Vacancy%203D.html), select Nick and enter the lot. The waitress starts on the right. To see the full reach from the selection screen, press **B** five times. Press **Space** to hold the pose, **B** again to change angle and **C** to return. Press **J** four times from selection for her first face view.

![The waitress reaching in the playable courtyard](art/waitress-courtyard.jpg)

The [courtyard animation code](../pulp/court-infected.js) uses the same 70-bone Motion export as the study. It advances the walk by distance traveled, blends into the lunge and passes the current pose to [Rapier](../pulp/falls.js) on defeat. The waitress keeps her original position, delay and pursuit speed. Her face camera, stride, accessories and ground shadow are independent of the clerk’s.

Run `npm run test:3d` to rebuild the offline demo, verify the bundled models and check the reach, contact, falls, reset and both endings. Use `npm run build:3d` for the HTML alone.

## Source and fit

The [input PNG](../comparisons/tripo/waitress-standing.png) is the upper-left pose of [waitress.webp](../art/waitress.webp), cropped at (56, 0) to 304 × 648. The upper-right grab and [run sheet](../art/waitress-run.webp) guided the forward lean and opening hands. At 160 pixels the red scarf and high chestnut curls, pale apron over the torn teal hem, and red sneakers are the strongest cues. The back of the apron, hair volume, face depth and hidden palms are interpretations of one drawing.

| File | Geometry and use |
| --- | --- |
| [Tripo H3.5 GLB](../comparisons/tripo/waitress-tripo.glb) · [Packed master](../comparisons/tripo/waitress-tripo.blend) | 1,961,604 triangles and 2K painted color. The GLB retains meshopt compression and its original orientation. |
| [Raw Mixamo rig](../comparisons/tripo/waitress-rig.glb) | 49,990 triangles, 65 bones, 2K color and normal maps. No clips or facial controls. |
| [Motion GLB](../comparisons/tripo/waitress-motion.glb) · [Blender source](../comparisons/tripo/waitress-motion.blend) | 61,112 triangles, 70 bones, four facial shapes and three looping actions at 30 fps. Both 2K maps and the original UV layout are retained. The Blender scene also packs the pose drawing. |

The [Blender build](../tools/rig-waitress.py) welds split vertices and separates the narrow bridges between the hands, stockings and skirt. Each contact is closed on both sides. The right wrist was inside the knee. Both wrists and all ten finger chains were fitted to their own geometry. The hands measure within half a millimetre of each other at the study's 1.7 m display scale. Native GLB height is about 1 m with positive X forward.

The ponytail, loose curls, scarf ends, apron tie and rear hem have their own joints. The leg solver levels the sneakers and moves each planted foot backward at constant speed during the in-place walk. The **Walk** clip is called `Shamble` in the GLB. To supply world travel, move the character forward 0.176 model units over 54% of each 46-frame stride, about 0.36 m/s at study scale.

`Snarl` and `Clench` move the lower arch and lips. `BlinkR` and `BlinkL` roll the skin across the bright eyes. The eyes and teeth share the textured facial surface. A clench still shows teeth. Very close views can reveal texture stretching near the mouth and simplified shading where the palms touched the legs. The hair and skirt use authored follow-through without a cloth simulation.

The [print shader shared by the study and courtyard](../pulp/tripo-print.js) uses the original color, geometric normals, a cavity tint, and visibility and wear baked to the second UV layer. The halftone and palm creases use rest coordinates. The shared [print and contour pass](../pulp/study/stage.js) adds fine ink. A standard GLB viewer shows the base material.

## Rebuild and verify

Use Blender 5.3 from the project root. Save hand edits separately before using `--replace`. Omit that flag to prevent overwriting existing waitress files. The original exports require no further Studio jobs. For an initial dependency install use `npm ci`.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/import-tripo.py -- waitress --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-waitress.py -- --replace
npm run test:infected
node tools/preview-waitress.mjs
```

Blender opens on the walk. For another action, enable the matching NLA tracks on the armature and the shape keys, mute the previous pair and set the end frame to 108 for Idle, 46 for Shamble or 61 for Lunge. The action starts at frame 0. The final frame repeats the first.

The [geometry test](../tools/check-waitress.mjs) samples 120 times per clip, including both foot contacts. Maximum planted-foot drift was 0.316 mm after canceling walk travel. Maximum sole height error was 0.098 mm. The test also checks weight sums, finger separation, loop endpoints and accessory tracks. The [browser checks](../tools/check-infected.mjs) run offline on both characters and save views under `.test/infected/`. Inspect both profiles, the underside of the jaw, rear hem, fingers, reach and 160 px silhouette. The study was checked at 1360 × 900, 390 × 844 and 320 × 640. Use `npm run build:infected` to bundle only.

## Tripo Studio record

The connected personal Studio account generated this asset on 13 December 2026 at 22:14 UTC. Generation used HD `v3.5-20261108` with standard geometry, 2K color and retained lighting. The triangular remesh requested 50,000 faces. Both exports are GLBs. Use the recorded export IDs for retrieval.

| Stage | Task ID | Result ID |
| --- | --- | --- |
| Image to model | `01a27179-26a1-7230-83bb-e1d60c764464` | `01a2717b-2c49-7e77-bc18-b3035c9dde08` |
| Original export | `01a2717b-4fae-7a5d-aee0-69d08e7d8b8d` | `01a2717b-de5c-7a8c-9bd4-04534ccf3aaf` |
| Triangle remesh | `01a2717b-f161-7b4f-a76e-1f2423e29ac2` | `01a2717c-a6f1-7e79-8267-0f7c1431974a` |
| Biped rig | `01a2717c-c20a-7805-a54d-c8acc395b93d` | `01a2717d-0667-7b8c-a755-084d43c1e254` |
| Rig export | `01a2717d-1c4f-71ec-9e69-306114535ebd` | `01a2717d-51ac-72b5-a5ae-bae315816422` |

Original GLB SHA-256 is `a6c3bd1fe178d282633a3471e62735d2e5491508d71e44e2bf6916fa3fd7a9a7`. Raw rig SHA-256 is `eb73fcf9057a7998c7f591e4c98b27be75c479ddd078e6828accf2311d1ea529`. Account licensing and final credit charges were not independently verified.
