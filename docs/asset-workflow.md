# Bringing Last Vacancy artwork into 3D

Use this workflow for a character, costume, prop or landmark. Start with one strong pose in a small offline scene. The goal is to recognize the same drawing after walking around it and while it moves.

[Viewmodel study](viewmodel.md) · [Infected](#infected) · [Survivor study](nick.md) · [Project art direction](../ART_DIRECTION.md)

![The approved first-person study at player scale](art/viewmodel.jpg)

## 1. Decide what has to survive translation

Choose a primary drawing and record its filename. Separate references for the subject, lighting and environment. For a character, choose one quiet pose for proportion and a second pose that reveals how the silhouette changes. List three things a player should still see at 160 pixels tall.

- Identify the line of action, shoulder and hip angles, negative spaces, overlapping forms and main blocks of value. Trace the outer silhouette first.
- Mark the centerline and joint centers. Compare the head, forearm, palm and shoe lengths across poses. A hand near the lens will look larger. Build left and right from a common measure, then recreate the difference with the arm position and camera.
- Record what the drawing hides. Give the unseen side a plausible construction and inspect it before polishing the front. For the glove, this meant rolling the thumbnail upward and placing the four openings over the knuckles on the reverse. See the [thumb](art/viewmodel-thumb.jpg) and [knuckles](art/viewmodel-knuckles.jpg).
- Set the target lens, camera height, crop and distance early. Check a neutral turntable and the player view. A pose can look right in one frame even when its wrist or elbow is twisted.

## 2. Build the forms in passes

**Blockout.** In Blender, put the origin at a useful pivot and check dimensions in metres. The character generators use millimetres internally, Y up and positive Z toward the viewer, then convert to Blender axes and export in metres. The first-person scene uses its own camera scale. Keep the scale conversion in one place.

**Silhouette.** Sweep changing cross sections to describe the brow, cheek, jaw, hand, cuff and shoe. Use a few asymmetric sections to carve the planes before adding resolution. Rotate through side and rear views. If an edge needs to catch light, add thickness, a turnback or a bevel. If it defines the gesture, model it. A painted seam can stay on the surface.

**Construction.** Look at [the viewmodel generator](../tools/viewmodel.py) for tapered sections, bevels, stitching and fitted patches. [Figure](../tools/figure.py) provides character equivalents. Use `loft` for changing cross sections, `line` for a tapered stroke or lock, and `join` to bridge rings. Derive trim positions and weights from the surface under them. Share vertices across continuous skin. Inspect a collar from underneath and confirm the opening stays clear all the way down to the fastener.

**Finer marks.** Group hair into masses, then layer narrower locks and sparse flyaways. Alternate wide, dark cloth valleys with thin highlights. Place wear at seams, cuffs, projecting edges and stress points. Save the finest drawn strokes for the eye sockets, fingers and focal edges. Check the result with texture and color turned down.

## 3. Rig before finishing the print

Pose both extremes while the geometry is still cheap to change. Position pivots inside the actual joints. Distribute spinal and neck rotation across several joints and record rest axes for the runtime. Blend weights across folds. A sliding detail usually needs the underlying surface's weights. Keep four or fewer influences per vertex for this exporter.

- A mouth needs a perimeter opening, recessed sides, palate, floor and throat. Seat upper teeth on the skull and lower teeth and tongue on the jaw. Carry the corners into the cheek and roll the lips together at rest. Inspect both profiles at closed, half and full opening.
- Rotate eyelids across the eye and test a complete blink. At the closed extreme, suppress any exposed light from the eye beneath. Check for a sliver of white from the side.
- Work from planted feet to hips and shoulders, then hands. Add a delayed response to hair, fabric and hanging accessories. Use transfer to physics for unpredictable falls in the game. Keep a reproducible set of posed frames for visual review.

## 4. Print, light and stabilize

The visual starting point lives in [print.js](../pulp/study/print.js). Near-black ink `#090b12`, blue shadows `#111c2b`, cream paper `#fff1cd`, cyan `#00e5ef` and orange `#ff7424` establish the contrast. Start with broad shadow groups and a narrow colored rim. Keep reflected light in shadow planes so the form turns in profile.

| Layer | How to build it | Failure to look for |
| --- | --- | --- |
| Contact | Bake short rays across the assembled rest mesh. Keep direct lighting dynamic. | Loose-looking seams, a floating strap or a painted shadow left behind by moving parts |
| Wear | Bake curvature on exposed edges and vary the response by material. | Every edge outlined with the same bright stripe |
| Ink | Use the [study contour pass](../pulp/study/stage.js) on view-space normals and depth. Reserve thick lines for silhouette and overlaps. | Heavy black bars across a face or seams that vanish against the sky |
| Grain and hatch | Sample in UV or undeformed object coordinates. Use mipmaps, anisotropic filtering and derivative-based coverage. Fade fine patterns before they become subpixel. | Crawling dots at idle, sliding grain or stretched stripes as the jaw opens |
| Motion | Compare a still frame, a one-pixel camera move, slow idle and fast motion in Chrome. | A clean compressed video can hide live shimmer. Check at native display density. |

The first-person study starts at four light bands and line weight 2.6. Full figures need thinner lines. The infected study adjusts line width with the viewport and portrait crop. The hand renderer can stabilize slow motion relative to a common wrist. A whole character has many independent moving frames, so the infected use filtered surface marks and multisampling without wrist history.

The first-person bake uses red for occlusion and green for bevel wear. The infected use red for ambient visibility, green for exposed edges and blue for the hand-authored value of the fold or skin. The [infected shader](../pulp/infected.js) wraps facial grain around the skull in the bind pose and removes directional hatching through the moving cheek. Preserve those channels during export. An ordinary GLB viewer interprets vertex data as color, so use the study to judge the final art.

## Infected

These four sheets define the clerk and waitress. The six drawings on each sheet show different moments. For the [two generic infected](infected-bases.md), use the matching [front and back drawings](../art/infected-bases/README.md) of each standing figure.

| Character | Pose sheets | Features to preserve |
| --- | --- | --- |
| Clerk | [Standing and reactions](../art/clerk.webp) · [Run](../art/clerk-run.webp) | Swept dark hair, tilted head, exposed throat, crumpled cream sleeves, loose scarlet tie, torn charcoal trousers and brown lace-ups |
| Waitress | [Standing and reactions](../art/waitress.webp) · [Run](../art/waitress-run.webp) | Chestnut ponytail, red scarf, open teal uniform, light sleeve cuffs, torn tied apron, pleated skirt, damaged tights and red sneakers |

![Painted clerk and live rig](art/infected-clerk.jpg)

![Painted waitress and live rig](art/infected-waitress.jpg)

### Courtyard scale

The [Clerk](tripo-clerk.md) and [Waitress](tripo-waitress.md) use the same packed Blender scenes and motion GLBs as before. [Infected stats](../pulp/infected-stats.js) enlarges both by 20% at the root. This preserves the original proportions, facial animation, UVs and hand edits. The game uses that transform for the skinned hit surface, stride and fall colliders. Both keep their original pursuit speed and attack range.

Open [Infected Study at courtyard scale](../Infected%20Study.html?court#motion). Switch between characters in **Motion** for a fixed viewing distance. The ordinary study still uses a common height for comparing the artwork. For a [side-by-side view](art/strong-infected.jpg), the Survival test places the first four rigs on one line in the courtyard.

Run `npm run test:infected` to rebuild the viewer, `npm run test:3d` to check the poses, hits and falls, and `npm run test:survival` to capture `.test/survival/strong-infected.jpg` and verify both strikes. Run `npm run test:coop` for the web build and guest damage checks.

### Inspect the builds

Open **Infected Study.html** in a WebGL 2 browser. For the clerk or waitress select **Poses** and a sheet, then click a thumbnail or press **1–6**. **Sheet** saves the original painting. **Color**, **Grayscale**, **Silhouette**, **160 px** and **Paper** help compare values and proportions. For **Male**, **Female** and any of their six outfits, use **Back view** to compare with the underlying body’s rear drawing.

| Input | Action |
| --- | --- |
| Drag, wheel or pinch | Orbit and zoom |
| Shift-drag, right drag or two fingers | Pan |
| F, Profile | Focus on the face and switch to a side view |
| Mouth, Blink, Auto | Set jaw opening, hold a blink, restore animated expressions |
| Space, period, S | Play or pause, step 1/60 second, cycle speed |
| B, H, R | Change background, toggle the clean model view, reset camera and expression |

For the [clerk](tripo-clerk.md), [waitress](tripo-waitress.md) and [two bases](infected-bases.md), **Tripo** shows the full-resolution master. Switch to **Motion** to inspect the animated copy at rest with the same camera. Check the walk, lunge, finger curls and expressions before integration. The [courtyard](../pulp/court-infected.js) loads all ten Motion exports, including [Garage and Varsity](infected-bases.md#garage-and-varsity) and [Tourist, Rosie, Punk and Jogger](infected-bases.md#tourist-rosie-punk-and-jogger). Keep the illustrated rigs available in **Poses** for comparison. For the player, follow [Nick’s build notes](nick.md) to check one skinned model at full length and at first-person distance.

Run cycles continuously. The six painted poses are matched to the nearest phase by gesture. Reactions isolate a selected beat, with three hand-posed collapse keys for comparison. The encounter uses [Rapier falls](../pulp/falls.js) instead of replaying those keys. In **Last Vacancy 3D.html**, press **B** to orbit the body, **J** to study the face, **Space** to hold a study pose and **C** to return.

The [body and wardrobe](../tools/characters.py), [heads](../tools/heads.py) and [mesh helpers](../tools/figure.py) build the two rigs. The [clerk](../pulp/models/clerk.blend) has a three-part tie. The [waitress](../pulp/models/waitress.blend) has separate hem, scarf and ponytail controls. The illustrated [clerk GLB](../pulp/models/clerk.glb) and [waitress GLB](../pulp/models/waitress.glb) contain weighted geometry and bones. [cast.js](../pulp/cast.js) supplies motion at runtime. The paintings appear only on the study's reference side and in the original 2D game.

The hidden back of each costume, depth of the face, shoe construction and spacing of the hair are interpretations. The skirt and tie use bones, so inspect extreme bends and falls for clipping. The meshes target this two-character study. Profile frame cost and create lower-detail variants before populating a horde.

### Rebuild and verify

Run from the repository root. Install dependencies with `npm ci` if needed. The exported rigs are sufficient for browser work. Regeneration overwrites both Blender files and both GLBs. Save hand edits separately first.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/characters.py
npm run test:infected
npm run test:3d
```

Blender 5.3 produces both pairs. Use `npm run build:infected` or `npm run build:3d` to bundle only. [Study checks](../tools/check-infected.mjs) verify paired hand lengths, facial controls, offline playback and phone framing. [Game checks](../tools/check3d.mjs) include [neck and fabric intersections](../tools/check-collar.js), frozen poses, camera controls, falls and reset. Review captures in `.test/infected/` and `.test/`. Run `npm run test:study` after changes to shared rendering and `npm run test:nick` for the survivor study.

### Starter brief for the next asset

> Build an editable 3D **[subject]** using **[approved drawings]**. Preserve **[three silhouette cues]** at **[player distance]**. Match the palette and print treatment of the first-person study. Check the unseen side and proportions in profile. Rig **[moving parts]** and compare **[quiet pose]** and **[action pose]** in an isolated offline viewer with orbit, zoom, pose controls and a clean view. Show the original drawing beside the exported rig. Include the Blender source, GLB, build command, browser checks, representative captures and notes on inferred details.
