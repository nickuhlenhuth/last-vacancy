# Nick and Zack

## Nick-v2

Open [Last Vacancy 3D.html](../Last%20Vacancy%203D.html) in Chrome, open the cover and choose **Survival**. Choose [Nick](art/nick-v2-selection.jpg) with **1** or [Zack](art/zack-selection.jpg) with **2**. Drag to rotate. The Nick card uses the Nick-v2 model. Nick starts with 120 HP. Zack starts with 100 HP and moves 15% faster. Solo play assigns the other survivor to the AI. In co-op, each player picks independently.

Choose **Enter the lot**. Press **G** to freeze and [look at Nick in the courtyard](art/nick-v2-lot.jpg). Press **G** again to resume. The selected portrait appears on the health meter and team panel. Press **T** to restart at selection.

![Nick-v2 in profile, at rest, from behind and running](art/nick-v2.jpg)

[Tripo master](../comparisons/tripo/nick-v2-tripo.glb) · [Packed Blender file](../pulp/models/nick-v2.blend) · [Animated GLB](../pulp/models/nick-v2.glb) · [Offline study](../Nick-v2%20Study.html)

## Zack

[Front and back](art/zack-leather.jpg) · [Selection preview](art/zack-selection.jpg) · [Phone](art/zack-phone.jpg) · [In the lot](art/zack-lot.jpg) · [Offline study](../Zack%20Study.html) · [Packed Blender file](../pulp/models/zack.blend) · [Animated GLB](../pulp/models/zack.glb) · [Build script](../tools/zack.py)

![Zack in profile, at rest, from behind and running](art/zack.jpg)

Zack shares Nick’s facial features, satchel and 65-joint skeleton. [Zayhawk voices Zack](zack-lines.md). Zack has auburn waves with golden highlights. His beard and brows pick up a subtler shade of gold. [Max](max.md) has a ginger-blond close crop. The [gray irises](art/zack-eyes.jpg) share the corrected eye UVs. His striped teal racing jacket and navy jeans distinguish him from Nick across the lot. A winged lightning patch on the back repeats on the chest so teammates can recognize the outfit from either side.

The [front strap](art/zack-strap-front.jpg), [rear strap](art/zack-strap-back.jpg), buckles and pouch retain Nick’s leather finish. The script traces their edges in the rest pose and restores the original texels after applying all the jacket graphics. The study test samples the exported strap color at both shoulder panels, the top of the shoulder and the back emblem.

Zack’s [slightly fuller beard](art/zack-beard.jpg) adds about 4 mm at the chin and up to 2 mm on either side of the jaw. The extra volume tapers away at the lips, ears and throat. [Compare the profiles](art/zack-beard-profiles.jpg) with the earlier beard on the left.

The Blender script reshapes the beard, jacket hem and cuffs on a copy of Nick’s continuous mesh. It uses the original UVs, folds and sleeve weights to wrap the fabric pattern, bakes it into a packed 2K texture and rebuilds the contact and wear masks. Both bodies use the same five motion clips and print shader. The AI has independent bones and wears the other survivor’s mesh and material. The game test checks joint order and inverse bind matrices for both outfits.

Use Blender 5.3 to regenerate Zack from `pulp/models/nick-v2.blend`. The script leaves Nick untouched. It stops if Zack already exists unless you pass `--replace`, which archives the previous pair in `pulp/models/zack-history/`. Rebuilding starts from Nick, so keep any manual changes to Zack in a separate copy or incorporate them into the script.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/zack.py -- --replace
npm run test:zack
npm run build:nick-v2
node tools/check-nick-v2.mjs
cp .test/zack/portrait.png pulp/art/zack-portrait.png
cp .test/nick-v2/portrait.png pulp/art/nick-portrait.png
npm run build:3d
node tools/check-nick-v2-game.mjs
```

The two studies render the portraits from the actual exports. The [offline checks](../tools/check-nick-v2.mjs) capture both profiles, the underside of the jaw, front and rear views, motion extremes and a narrow phone view. Zack’s minimum chin projection beyond the throat was 51 mm across the five loops. Press **C** in Zack’s study to compare the original Nick drawing.

## Hands and motion

Compare both thumbs in the survivor menu for [Nick](art/nick-v2-thumbs.png) and [Zack](art/zack-thumbs.png). Brown lines ran from the cuffs toward the nails in the original paint. [Nick’s build](../tools/nick_v2.py) maps those strips to clean skin from his left hand. [Zack’s build](../tools/zack.py) inherits the corrected UVs and excludes exposed skin under the angled cuffs when baking the navy trim. Each survivor uses the same full-body export in the menu and courtyard.

Run `npm run test:nick-v2` and `npm run test:zack` to check six color samples from each wrist to the thumbnail. The studies save `thumb-right.jpg` and `thumb-left.jpg` in `.test/nick-v2/` and `.test/zack/` respectively. Drag each survivor in the selector to check both hands against the motel lights. At extreme zoom the boundary near the nail can still look angular.

The [new hands](art/nick-v2-hand.jpg) have separate finger geometry and controls at all ten fingertips. They flex with the full-body animation. The 2K texture covers the whole person, so the nails and joints look soft at close range. Nick and Zack share the original first-person hand meshes and poses. The two rigs have different wrist and finger rest axes. The local player’s frozen third-person body shows empty hands. The first-person equipment is rendered separately. Nick-v2’s expression and gaze are painted.

[Zack’s first-person sleeves](art/zack-sleeves.jpg) match his teal jacket. The [wrist shader](../pulp/nick/detail.js) fits the cream and orange stripes between the existing cuff seams. It uses the same resting wrist coordinates on the main, support and throwing arms. Nick keeps the original brown leather.

Open [Zack in the Loadout Study](../Loadout%20Study.html#zack). Press **Z** to switch jackets without changing the pose, **G** to orbit and **H** for a clean view. Rebuild with `npm run build:loadout` and `npm run build:3d`. Run `node tools/check-nick-v2-game.mjs` to sample the support sleeve for both survivors in the first wave on desktop and touch.

Open [Nick-v2 Study](../Nick-v2%20Study.html) or [Zack Study](../Zack%20Study.html) for **1–5** (Idle, Walk, Run, Creep and Jump). Press **G** to toggle Carry. Choose **6** for the pistol, **7** for the shotgun or **8** for the rifle. Drag to turn, Shift-drag to pan, scroll to zoom, and press **R** to reset. Use **F** for the face, **C** for the front drawing, **B** to change the backdrop and **H** for clean view. Pause with **Space**, slow down with **S** and step with **.**.

### Teammate pose

[Zack in the courtyard](art/teammate-zack.jpg) · [Nick in the courtyard](art/teammate-nick.jpg) · [Runtime pose](../pulp/nick/teammate.js)

![Zack from the palm side and Nick from the knuckle side](art/teammate-hands.jpg)

The solo partner and remote players share the hand pose from frame 60 of **Curl** in the [packed Blender hand study](../pulp/models/nick-v2-hand.blend). The [export tool](../tools/teammate-pose.mjs) reads its [GLB](../pulp/models/nick-v2-hand.glb), captures the wrist offset and 15 finger rotations, and matches the **Contact** shape to both full-body meshes by rest position. This preserves the newer skin paint and includes duplicate vertices along UV seams. The unseen knuckles follow the existing study. The raised arm keeps the top of the prop upright as the sleeve turns. Each actor releases the pose independently when helping or downed.

#### Two-handed co-op poses

![Nick and Zack in the two-player courtyard](art/teammate-coop.jpg)

[Both profiles](art/teammate-paired.jpg) · [Arm animation](../pulp/nick/paired.js) · [Shotgun hand study in Blender](../pulp/models/nick-v2-wide.blend) · [GLB](../pulp/models/nick-v2-wide.glb) · [Rifle hand study in Blender](../pulp/models/nick-v2-arms.blend) · [GLB](../pulp/models/nick-v2-arms.glb)

The two-hand studies supply both wrist poses, sleeve rotations, 30 finger joints and separate surface corrections. The full-body animation uses two-bone inverse kinematics to keep both wrists in the same frame as the artwork. The torso turn and elbow arcs are interpretations for the full-body view. The existing gait drives the shoulder height. Both arms release when a teammate climbs, helps someone or goes down. The solo partner still carries the pistol. First-person poses and inventory rules are unchanged.

To regenerate the wide hand study, keep any manual Blender edits in a separate copy first. Run `blender -b --factory-startup --python-exit-code 1 -P tools/nick_hand.py -- --shotgun` with Blender 5.3. Use `--replace` only to rebuild an existing pair. Use `--rifle` in place of `--shotgun` for the narrow study.

Run `npm run test:teammate` after changing a hand or body export. It rebuilds [the pose data](../pulp/models/teammate-pose.json), both studies and the offline game. The [check](../tools/check-teammate.mjs) tests wrist and fingertip stability through all five clips and saves profile, phone and gameplay frames in `.test/teammate/`. Both characters had zero body triangles crossing the artwork in the three tested idle poses. Run `npm run test:coop` to check the remote poses from all three seats.

### First-person hand comparison

[Open the offline hand study](../Nick%20Hand%20Study.html) · [Watch the rifle comparison](art/nick-rifle-study.mp4) · [Player view](art/nick-rifle-player.jpg) · [Left hand](art/nick-rifle-left.jpg) · [Right hand](art/nick-rifle-right.jpg)

![Current first-person arms beside both fitted Nick-v2 arms](art/nick-rifle-study.jpg)

**Keep the current hands for first person.** Nick-v2 has a fuller left palm and a more continuous silhouette across the knuckles. At player distance, the current nail beds, creases and cuff stitching read more clearly. The separate arm exports in this comparison predate the full-body thumb correction. His existing finger joints still needed a different surface correction for each pose. The study leaves the game and full-body models unchanged.

The [viewer](../pulp/hands/game.js) opens on the rifle with matched lighting, artwork and camera. **A** uses the [authored right hand](../pulp/nick/hand-fit.js) and the [current left-hand sculpt](../pulp/loadout/grips.js) with its Narrow shape and printed palm. **B** uses the actual Nick-v2 skin, paint, contact masks and joints. **Fit B** switches the extra Blender shape key off and on.

| Artwork | Nick-v2 study export | Skin triangles intersecting the artwork with bones alone | With Fit B |
| --- | --- | ---: | ---: |
| [Rifle](art/nick-rifle-study.mp4) | [Both arms in Blender](../pulp/models/nick-v2-arms.blend) · [GLB](../pulp/models/nick-v2-arms.glb) · 46 joints, 22,102 triangles | 755 | 0 |
| [Sidearm](art/nick-hand-study.mp4) | [Right arm in Blender](../pulp/models/nick-v2-hand.blend) · [GLB](../pulp/models/nick-v2-hand.glb) · 23 joints, 10,874 triangles | 604 | 0 |

These counts include the cuffs. Each row compares B to itself in the held pose. The test detects crossings and cannot measure small gaps or establish how another pose will look.

| Control | Action |
| --- | --- |
| **Q**, **W** | [Sidearm](art/nick-hand-study.jpg) or rifle |
| **1–4** | Pair or close, player camera, reverse and underside views |
| **5**, **6** | Left and right close-ups in the rifle comparison |
| **A only**, **B only**, **Compare** | Switch between full width and linked views |
| **C**, **G** | Toggle B’s correction or hide the artwork |
| **I**, **T**, **F** | Idle, turn both wrists or flex the empty hands |
| **Space**, **S**, **.** | Play or pause, change speed or advance one frame |
| Drag, wheel, Shift-drag, **R** | Orbit, zoom, pan or reset the camera |
| **B**, **H** | Switch backdrop or hide the interface. Tap the scene to restore it |

The [Blender build](../tools/nick_hand.py) duplicates the packed body and closes the cut sleeves with a dark sample from the jacket. The hidden elbow positions and wrist rotations are interpretations of the current poses. The 60-frame **Curl** action drives the fingers. The **Contact** shape key stores the fitted surface separately. The [browser](../pulp/hands/models.js) drives that key with the curl. During **Flex**, A’s left hand keeps its authored shape while the right hand interpolates between its two surface states. Both of B’s hands open. The turn and flex loops are study motions.

Run `npm run test:hands` to bundle the study and check the exported surfaces, synchronized poses and touch layouts offline. [The test](../tools/check-hands.mjs) writes frames to `.test/hands/`. To regenerate B, save any edits to the study arm before running the following commands. These leave both full-body sources intact.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/nick_hand.py -- --replace
blender -b --factory-startup --python-exit-code 1 -P tools/nick_hand.py -- --rifle --replace
npm run test:hands
```

### Source and build

Tripo HD 3.5 (`v3.5-20261108`) used the [front](../art/nick/nick-front.png) and [back](../art/nick/nick-back.png) drawings with a standard 2K texture and no PBR. See the [reference notes](../art/nick/README.md) for the design of the rear yoke, boot heels and bag. Tripo inferred the profiles, jaw depth and finger thickness. The armband and single bag strap stay on Nick’s right.

| Tripo record | ID |
| --- | --- |
| Generation task | `01a27216-95b7-79f1-9193-107455a56bd1` |
| Model | `01a27217-b4c8-75dc-a8ec-a77728f52d45` |
| Export task | `01a27217-e59e-7bee-9485-c5433ab9ccc5` |
| GLB export | `01a27218-2c97-7950-9ef7-e5ff4ceb07b1` |

The [Blender build](../tools/nick_v2.py) welds the 1,223,526-triangle master and simplifies it to 94,000 triangles, retaining extra detail around the face and hands. The 1.81 m figure has 65 bones including a satchel joint. The first UV set carries the original paint. A second holds [contact and wear masks](../tools/infected_masks.py) for the [comic shader](../pulp/study/print.js). Both reference PNGs and the texture are packed. In Blender’s NLA editor leave one track enabled at a time. The file opens on Walk at 60 fps.

The Tripo master has a UV seam across Nick’s left iris. After simplification, `align_left_eye` [remaps the left eye](art/nick-v2-eyes.jpg) to the intact right eye’s paint, fitting it to the left eyelids. Both eyes now share that part of the texture. The study checks for a seam through the iris and saves a close-up in `.test/nick-v2/eyes.jpg`.

The [survivor motion curves](../tools/nick_motion.py) drive the new rig with corrections for its square stance, forward-facing head and palms. The [game avatar](../pulp/survival/avatar.js) follows player movement for the free camera and wet pavement reflections. The [study checks](../tools/check-nick-v2.mjs) cover weights, loop seams, jaw clearance, ground contact and mobile framing. The [game checks](../tools/check-nick-v2-game.mjs) cover selection, switching, movement, free camera, a wave start and reset on desktop and touch. Study review included both profiles, the underside of the chin, hand close-ups and the jump landing.

Run `npm ci` once. The shipped GLB suffices for `npm run test:nick-v2`, which rebuilds both offline files and captures previews in `.test/nick-v2/`. To regenerate the Blender source and GLB, first save any hand edits elsewhere. The following command overwrites both Nick-v2 files.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/nick_v2.py -- --replace
npm run test:nick-v2
```

## Original Nick

The original [fixed encounter](../Last%20Vacancy%203D.html#study) still uses Nick’s earlier three-quarter drawing. Append `#study` to the game URL and reload. Drag Nick sideways to inspect him. Select his model, his card or **Enter the lot** to play. Enter and Space also confirm the selection. Press **T** to return to the selector and reset the encounter.

![Choose Nick](art/choose-nick.jpg)

[Earlier selection and movement preview](art/nick-tripo.mp4) · [Animated GLB](../pulp/models/nick-tripo.glb) · [Editable Blender project](../pulp/models/nick-tripo.blend)

## Inspect the model

Open **Nick Comparison.html** in Chrome. The left view shows the untouched Tripo export. The right view shows the revised game mesh. Both share one camera. Select **50K rig** for the intermediate stage. **Face** and **Full body** reset the framing. Drag to orbit, scroll or pinch to zoom, and shift-drag to pan. **Clay** removes the paint so you can check how the eyelids catch light as you turn the head. **Spin** turns the model until you drag or reset.

![Original Tripo model and revised face at the same scale](art/nick-detail.jpg)

Open **Nick Study.html** offline. Try **Reference** and **Portrait** together to compare the face with the [original sheet](art/survivor-01.png). Rotate a paused pose to check both profiles, arm clearance, boot contacts and the bag. Toggle **Carry** during a loop to see the wrist attachment and the finger pose.

| Input | Action |
| --- | --- |
| Drag, scroll or pinch | Orbit and zoom |
| Shift-drag, right drag or two-finger drag | Pan |
| R or double-click | Return to the initial view |
| A / F / C | Toggle spin, portrait framing or the reference image |
| 1–5 | Idle, walk, run, creep or jump |
| 6 | Inspect the downed survivor as they wait for [a rescue](survival.md#rescuing-a-survivor) |
| G | Toggle Carry on the moving character |
| Space or P | Pause or resume |
| Drag timeline / period | Scrub to a pose or step forward by one frame at 60 Hz |
| S | Cycle normal, quarter and tenth speed |
| B / V | Cycle paper, motel and studio backgrounds or toggle comic shading |
| T | Adjust lighting, print, speed, camera or render quality and save or load a JSON preset |
| H | Hide or restore controls. Tap the scene on a touch screen to restore them |

The study and Survival layer the [kneeling pose](../pulp/nick/kneel.js) over Idle at runtime. The five animation clips in the original GLB stay unchanged.

![Nick in the courtyard](art/nick-lot.jpg)

## From illustration to animated character

1. Take just the standing figure from the high-resolution survivor sheet. The [uploaded image](../comparisons/tripo/nick-standing.png) excludes the separate portrait. This keeps the yellow armband, bag, jacket and boots together on one figure. The unseen side and rear are inferred from that single view. The expression is painted and fixed.
2. Keep the [Tripo HD 3.5 master](../comparisons/tripo/nick-tripo.glb) intact. It has 1,506,910 triangles. Remesh to a 50K triangle target and rig as a humanoid. The [raw rig](../comparisons/tripo/nick-rig.glb) has 49,992 triangles and 65 bones. Save each export locally before working on animation.
3. In [Blender](../tools/tripo-nick.py), align the hips, turn the three-quarter pose forward and set height to 1.81 m. Isolate the cloth, hands and bag when reassigning weights. Give the satchel its own bone for a total of 66. Adapt [Nick's motion curves](../tools/nick_motion.py) to the new limb lengths and solve the knees from the ankle targets. Use the NLA tracks to inspect the five in-place loops.
4. [The study and game](../pulp/nick/model.js) share one loader and the print shader. Preserve the painted lighting, keep the texture attached to the skin, and add a controlled rim. The viewer blends clips and matches stride phase between gaits. [Carry](../pulp/nick/carry.js) adds the existing 3D accessory and a hand pose at runtime. The standalone character file has the five body clips and finger joints. The accessory is separate.
5. [The selector](../pulp/player.js) runs the idle loop on the full mesh. Entering the courtyard moves the same skinned character into the foreground scene. Its triangle list narrows to 38,878 triangles from the right arm, cuff and hand. The camera anchors the carry pose and adds first-person motion. Returning to selection restores the entire character. The [first-person hand study](loadout.md#hand-poses-and-throw) adds a fitted left support hand and a right-hand throw with articulated finger poses. Full-body walking and running are visible in the study. The courtyard uses a first-person camera.

## Close-up work

### Face

The 1,506,910-triangle master already has soft eyes. Its original 2K map covers the whole figure. Adding vertices alone cannot restore brushwork missing from that map. [The detail pass](../tools/nick_detail.py) adds geometry around the head, hand and cuff and conforms the surface to the master. The revised mesh totals 103,112 triangles, including 23,109 in the head above 1.547 m.

Register the painted portrait to the bind pose using landmarks on the lids, brow, nostrils, mouth, beard and temples. Unfold the steep surfaces along the sockets and sample each side of the nose along its depth. Check both profiles for dark streaks extending from an eye onto the nose. Bake this into the color map so the paint follows the skin. The original normal map uses its own UV set. The 3072 × 2304 color atlas preserves the 2K wardrobe and adds two 1024-square head tiles and a strip for the fingers.

Nick’s anatomical left eye is on the viewer’s right in a front view. Shape the lid and eye surface along the portrait camera axis after registration. Check the [left profile](art/nick-left-eye.jpg) and the front view in both color and clay. The gaze is painted and the face has a fixed expression. The portrait supplies only one angle, so the temples and far side of the head still depend on the generated surface and texture.

### Hand

The remesh joined neighboring fingers. Bending the original joints stretched skin across the gaps. [The Blender finger pass](../tools/nick_fingers.py) keeps the palm, thumb, wrist, jacket and skeleton. It removes the fused section and builds four independently weighted, closed finger surfaces that overlap the palm at their roots. Each has its own joints, rounded pads, nail bed, cuticle and printed creases. The painted strips share the same coordinates across the relaxed and Carry poses. Check that the roots blend into the palm, especially when viewing the underside at high magnification.

[The pose correction](../pulp/nick/hand-fit.js) reads the GLB’s `_CARRY` vertex targets in wrist space, fits the palm, and rebuilds the surface normals once. The interactive viewers switch buffers on the same skinned mesh. The thumb rolls through its joints so the nail faces up. [The hand shader](../pulp/nick/detail.js) adds the thumbnail, skin grain and cuff stitching in the relaxed coordinate frame. A generic GLB viewer shows the five animation clips. For the equipped pose and print details, use Nick Study or the courtyard.

Keep the index and middle fingers in proportion as the fingers curl. In `nick_fingers.py`, `index_scale` sets the index width and depth to 97% of the middle finger at corresponding sections beyond the roots. The two poses share that ratio. If the curl needs adjusting, edit the centerline and check the silhouette from both cameras. See the [index finger comparison](art/nick-index.png).

Keep the darkest ink on the finger silhouette. A solid ring around each nail reads as a separate piece at game distance. Vary the width and tilt of the four beds in `paint(d)`, taper the shadow into the cuticle and leave a narrow, uneven light edge at the tip. Use the same treatment in `thumbnail()` for the original thumb. The creases and pigment variation use fixed seeds in the atlas so the marks stay put as the fingers move.

![Finger textures in the courtyard and side study, before and after](art/nick-nails.png)

[Side view](art/nick-fingers.png) · [Thumb from above](art/nick-thumb.png) · [Actual courtyard camera](art/nick-hand.png)

## Rebuild and review

Run `npm ci` once if needed. Run `npm run build:nick` to build both study pages from the saved exports and `npm run build:3d` for the game. Regenerating the editable source and GLB with Blender 5.3 overwrites both `nick-tripo` files in `pulp/models`. Save manual edits separately before running the first command.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/tripo-nick.py
npm run test:nick
npm run test:3d
```

The [study test](../tools/check-nick.mjs) checks weights, loop endpoints, ground contacts, chin clearance, controls and phone framing. It samples the thumbnail surface normal, the ratio of index to middle finger width and the spacing between finger vertices in Idle, Walk and Run and checks the offline comparison modes. Inspect the close-ups for any skin folds or silhouette issues that sampled distances can miss. The [courtyard test](../tools/check3d.mjs) covers selection, the change of mesh visibility, the encounter, falls and reset. Check the resulting images in `.test/nick/` and `.test/`. Run `npm run test:study` after changes to the shared print shader.

## Tripo Studio records

| Stage | Task | Model |
| --- | --- | --- |
| HD 3.5, 2K | `01a27176-9f7e-7f08-9071-b4275b122dc4` | `01a27177-e34f-7180-9d48-7ce25cbfb247` |
| Triangle remesh | `01a27178-0c44-703d-ae65-9b153216381c` | `01a27179-1180-73a6-aed6-090d1cf8e08a` |
| Humanoid rig | `01a27179-29ff-7828-8a5f-d1c6f1ba6d9c` | `01a27179-f31d-75ae-b094-bea08e763d65` |

The master and rig export IDs are `01a27178-7973-7011-b6c3-4d1df70f30af` and `01a2717a-38d7-7af5-9eee-c2eb7a755172`.

## Earlier handmade prototype

The [first version](art/nick.mp4), [Blender source](../pulp/models/nick.blend) and [GLB](../pulp/models/nick.glb) are archived for comparison. The following construction notes describe that version and its 27-joint skeleton.

1. **Measure the drawing.** Use the full figure for proportions and stance. Use the large portrait for feature placement. In [nick_head.py](../tools/nick_head.py), the eye line sets the local coordinate system. Horizontal sections describe the forehead, brow, sockets, nose, lips, chin and skull. Check the contour from both sides before adding surface detail.
2. **Fit the art to the head.** The face UVs put the original brush marks on the sculpt. The study blends the visible temple into the foreshortened side. The ears, sideburns, hairline and locks have their own depth. For another face, replace the landmark rows and UV registration, update the temple blend in [print.js](../pulp/study/print.js) and change the comparison crops in [game.js](../pulp/nick/game.js). Nick's unseen profile, nape and rear clothing details are interpretations. His eyes and expression are painted and fixed.
3. **Build outward from the rig.** [nick.py](../tools/nick.py) uses millimetres, Y up, positive Z forward. Continue the lower jaw back beneath the chin and down into the throat as one surface. Blend the weights from head to neck to chest. Fit the tee, open jacket and sling separately. Trace topstitching, pockets and cuff edges with the same surface functions and weights as their panels. Check the armband, collar and bag at play distance as well as in close-up.
4. **Bake across the assembled character.** [nick_mesh.py](../tools/nick_mesh.py) samples nearby surfaces in the rest pose. Keep the first UV layer for print and portrait placement. The second layer stores occlusion and wear masks in the exported U and V channels. This keeps the ordinary GLB material colors usable outside the study.
5. **Animate in place.** [nick_motion.py](../tools/nick_motion.py) solves the knees from hip and ankle positions. Heel and toe pivots account for sole height. Chest rotation counters the pelvis, fingers curl on the run, and the pendant and pack have their own joints. The browser blends clips and preserves stride phase between gaits. A game controller would supply forward travel.
6. **Review the export.** Compare full figure and portrait, then rotate a held contact pose, a passing pose and a landing. Look for jacket gaps, collar intersections, jumping textures and feet leaving the ground. Check both profiles while the head turns. The tests sample sole height and chin projection beyond the upper throat at 60 positions per clip. They also check loop endpoints and weights, keyboard, touch, preset loading and phone framing. The study uses the detailed mesh throughout. Profile rendering cost and make lower-detail versions before using many characters together.
