# Generic infected in the courtyard

Open **Last Vacancy 3D.html** offline in Chrome and choose **Enter the lot**. Clear all ten infected to win. The clerk and waitress move first, followed by the two bald bases at 2.7 and 3.55 seconds. Garage and Varsity move at 4.25 and 4.8 seconds. In the [back row](art/courtyard-four-looks.jpg), Tourist and Punk approach from the outer lanes while Rosie and Jogger take the middle. Turn to see the outer lanes on a narrow screen.

![Tourist, Rosie, Punk and Jogger in the animation study](art/infected-four-looks.jpg)

[All ten in the courtyard](art/courtyard-ten.jpg) · [Front and back drawings](../art/infected-bases/README.md) · [Encounter settings](../pulp/court-infected.js)

## Tourist, Rosie, Punk and Jogger

These four costumes use the existing packed base projects. The new hair, accessories and garment backs were designed locally for the motel. No further Tripo generations were needed.

| Look and base | Design | First step | Packed Blender project | Animated GLB |
| --- | --- | --- | --- | --- |
| Tourist · male | Silver hair, amber sunglasses, a teal hibiscus shirt, camera and khaki shorts | 6.25 s | [tourist-motion.blend](../comparisons/tripo/tourist-motion.blend) | [71,718 triangles](../comparisons/tripo/tourist-motion.glb) |
| Rosie · female | High bun with a red knotted bandana, striped tee and patched denim overalls with brass clasps and crossed straps | 6.8 s | [rosie-motion.blend](../comparisons/tripo/rosie-motion.blend) | [72,974 triangles](../comparisons/tripo/rosie-motion.glb) |
| Punk · male | Red mohawk, studded vest with a large skull on the back, purple tee and ripped jeans with red stripes | 7.15 s | [punk-motion.blend](../comparisons/tripo/punk-motion.blend) | [71,590 triangles](../comparisons/tripo/punk-motion.glb) |
| Jogger · female | Copper curls, turquoise sweatband, pink chevron jacket, short running shorts and leg warmers | 7.62 s | [jogger-motion.blend](../comparisons/tripo/jogger-motion.blend) | [87,722 triangles](../comparisons/tripo/jogger-motion.glb) |

The [hairstyles and head accessories](../tools/infected_hair.py) follow the head bone. The [garment prints](../tools/infected_prints.py) wrap around the fitted panels. The [raised details](../tools/infected_trim.py) include the snaps, zipper and camera. Tourist’s camera stays rigid on the middle spine bone while its straps bend with the shirt. The camera and earrings have no independent swing.

## Editable models

| Base | Original Tripo mesh | Packed Blender project | Animated game mesh |
| --- | --- | --- | --- |
| Male | [1,004,060 triangles](../comparisons/tripo/male-tripo.glb) | [male-motion.blend](../comparisons/tripo/male-motion.blend) | [52,946 triangles](../comparisons/tripo/male-motion.glb) |
| Female | [974,002 triangles](../comparisons/tripo/female-tripo.glb) | [female-motion.blend](../comparisons/tripo/female-motion.blend) | [51,820 triangles](../comparisons/tripo/female-motion.glb) |

Each Blender file packs both drawings and the original 2K paint. Tripo inferred the profile, including the nose, jaw depth, shirt folds and sides of the shoes, from the front and back views. Only the shorter shorts revision went into the female model.

The [Blender build](../tools/rig-bases.py) welds and simplifies each mesh, adds detail around the face and fits 64 bones with Mixamo names to that body's proportions. It keeps the painted UVs and [bakes contact and wear](../tools/infected_masks.py) into the second UV set. The [print shader](../pulp/tripo-print.js) uses those masks and vertex colors for shading and pale eyes. Use the study to judge the ink and lighting.

Both files open on **Shamble**. In Blender's NLA editor, enable the same track on the armature and the mesh shape keys, muting the other two tracks. At 30 fps, **Idle** spans frames 0–108, **Shamble** 0–44 and **Lunge** 0–47. The face uses Clench, Snarl, BlinkL and BlinkR. The teeth and lids deform with the painted surface. At extreme close range the teeth can stretch and the shoulders can compress during the reach.

## Garage and Varsity

Choose **Garage** or **Varsity** in **Infected Study.html** to see the [first two outfits](art/infected-wardrobe.jpg) in motion.

| Look | Details to check from across the lot | Editable source | Runtime |
| --- | --- | --- | --- |
| Garage | Dark quiff and sideburns, red service shirt with cream stripes, winged lightning emblem on the back, dark work trousers | [garage-motion.blend](../comparisons/tripo/garage-motion.blend) | [74,108 triangles](../comparisons/tripo/garage-motion.glb) |
| Varsity | Side-parted blond bob, gold and navy 13 jersey, cuffed denim shorts and striped knee socks | [varsity-motion.blend](../comparisons/tripo/varsity-motion.blend) | [80,654 triangles](../comparisons/tripo/varsity-motion.glb) |

## Editing the wardrobe

All six outfits inherit the base’s face, 64 joints, foot placement and three actions. The [wardrobe build](../tools/rig-wardrobe.py) cuts and reshapes the clothed surface at the neckline, sleeves, waist and hems. This keeps fabric weighted to the same body through reaches and falls. The belt, buckle, hair, shirt collar and buttons use extra geometry. In Blender, select the vertex groups beginning with **Fit |** to edit these regions.

The [fabric generator](../tools/infected_fabric.py) draws the front and back prints, seams, wear and hair streaks in a 1024-pixel strip beside the 2K base paint. The packed 3072 × 2048 atlas retains the original skin details. The second UV set carries a new contact and wear bake across the assembled mesh. The study adds the final ink and lighting. At high magnification the print can stretch along deep creases, especially around the shoulders.

Each look currently ships as one skinned mesh. Hair and clothing are editable in Blender. Independent in-game selection of garments, hairstyles and colors remains future work.

### More combinations

Keep the clerk and waitress as distinct characters. Reuse the body rigs and their motion for crowd variants.

1. Fit short hair to each scalp and attach it to the head bone. Add bones only for loose lengths that need to swing. Leave bald as an option.
2. For runtime swaps, split the clothed mesh into sections, match the waist loops and copy the seam weights. Replace covered sections so the old shirt or shorts cannot show through. A dress replaces both sections. Keep the joint names shared and fit the pieces to each body's proportions.
3. Give hair, tops and bottoms separate color masks. Keep ink, stains, skin and eye values intact. Pair a few approved palettes with different hair silhouettes and walk timing.
4. Prove one complete swap in the study and the courtyard before expanding the set. Check the neck, waist, shoulders and hems in a turn, crouch, reach and fall. Profile several simultaneous figures before scaling up the crowd.

## Inspect and rebuild

In **Infected Study.html**, choose one of the six outfits or **Male** and **Female** for the bald bases. **Tripo** shows the untouched base mesh. Switch to **Motion** for the rigged model and **Back view** for the base’s rear drawing. Drag to orbit, Shift-drag to pan and scroll to zoom. **R** resets the view, **B** changes the background and **H** hides the interface. Use **Space** to pause, **S** for slow motion and **.** to advance a frame.

The supplied GLBs work without Blender or a Tripo connection. Run from the project root with dependencies installed via `npm ci`. Each test rebuilds its offline HTML file.

```sh
npm run test:infected
npm run test:3d
```

To rebuild just the variants with Blender 5.3, start with the two existing base projects and run the wardrobe commands below. The first two commands are only needed to regenerate the bases themselves. Each Blender command with `--replace` overwrites its named project and game mesh, so save hand edits separately first.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/rig-bases.py -- male --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-bases.py -- female --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-wardrobe.py -- garage --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-wardrobe.py -- varsity --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-wardrobe.py -- tourist --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-wardrobe.py -- rosie --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-wardrobe.py -- punk --replace
blender -b --factory-startup --python-exit-code 1 -P tools/rig-wardrobe.py -- jogger --replace
npm run build:infected
npm run build:3d
node tools/preview-wardrobe.mjs
```

The [preview script](../tools/preview-wardrobe.mjs) captures the four posed GLBs from the offline study. Review covered the front, rear, both profiles, jaw from below, hands, blinks, walk, full reach and phone layout. The [animation checks](../tools/check-waitress.mjs) measured under 0.4 mm of planted-foot drift for each new walk. The [courtyard checks](../tools/check3d.mjs) cover all ten characters, hits, falls, camera cycling, reset, victory and defeat. In a separate playthrough, the first six fell before the back row moved. All four remaining characters closed the gap and the player took damage.

## Tripo record

Each two-view request used HD 3.5 (`v3.5-20261108`) with standard 2K texture and no PBR. Rigging and animation were done locally.

| Record | Male | Female |
| --- | --- | --- |
| Generation task | `01a2718b-6ad0-790d-b640-bb5997c606dc` | `01a2718b-64f0-74c4-8599-1fb15f196e2e` |
| Model | `01a2718c-4f8c-7516-b330-e92d4e2d1d6a` | `01a2718c-5697-79b8-b7ac-979c7b3af316` |
| Export task | `01a2719c-1273-7a53-8268-25d02f907d98` | `01a2719c-13b6-7a81-89ba-dcfd0726051a` |
| GLB | `01a2719c-8871-7863-aabf-9f22a1524d49` | `01a2719c-4f56-7bb6-9c95-20cb38320811` |
