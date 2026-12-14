# Clerk comparison · Tripo Studio

![Standing clerk drawing, game rig and Tripo’s static preview](art/clerk-comparison.jpg)

The starting point was the upper-left standing pose in [clerk.webp](../art/clerk.webp). The center figure is the local [illustrated rig](../pulp/models/clerk.blend). The right column is Tripo’s rendered preview of one static H3.5 generation with 2K texture. Its folded shoulders, tapered trousers, hair and shirt shadows follow the drawing closely. The original Tripo export stays intact. The motion study and the courtyard share the animated copy.

## Compare the meshes

![Matched cameras on the 1.92M and 50K exports](art/tripo-density.jpg)

Both panels use the same orthographic framing and the exported 2K base color. At full-body size the folds, facial scars, striped tie and outline hold up well. Look at the hair tips and lower teeth in the enlarged crops for the clearest losses. This compares the original with the raw rig, before local facial work. Both 2K maps remain in the rigged files. The study uses the painted color and geometric normals so the baked lighting stays legible.

## Play the motion study

Open **Infected Study.html** and select **Clerk** and **Motion**. The [waitress](tripo-waitress.md) uses the same controls. The `#motion` fragment starts the walk directly. Switching from **Tripo** to **Motion** holds the camera and selects **Rest** for a comparison. **Idle**, **Walk** and **Lunge** play the three loops. Drag the cyan timeline to pause at any point. Space toggles playback, period steps one frame at 60 Hz, and S changes speed. Use **Face** or **Hand** to track the moving joint. Try **Mouth**, **Blink** and **Curl**, then **Auto** to resume the clip’s own animation.

[Ten-second motion preview](art/clerk-motion.mp4) · [Animated GLB](../comparisons/tripo/clerk-motion.glb) · [Packed Blender file](../comparisons/tripo/clerk-motion.blend) · [Raw Tripo rig](../comparisons/tripo/clerk-rig.glb)

1. Tripo remeshed the original to 49,996 triangles and fitted a 65-bone Mixamo biped. There were no animation clips or facial controls. The source pose has both hands hanging beside the legs. Check the inner fingers and trousers for transferred weights before trying a large reach.
2. The [Blender build](../tools/rig-clerk.py) welds UV splits, removes stray hand weights from the trousers and smooths the sleeve transition. Both source meshes lack a separate right pinky. The study adds one using the adjacent finger’s geometry and UVs, with an overlapping root and its own bone chain. Two more bones swing the tie.
3. Small subdivisions around the eyes and mouth bring the working mesh to **53,018 triangles**. `Clench` and `Snarl` deform the existing recessed mouth around a hinge below the ears. `BlinkL` and `BlinkR` close the two eyes separately. Teeth and eyelids share the skin surface. Extreme close-ups can expose stretching and a sliver of the painted eyes or teeth. Speech would need more mouth shapes.
4. Blender builds `Idle`, `Shamble` and `Lunge` locally at 30 fps. Each GLB clip includes finger curls and facial weights. Idle and walk include blinks. The walk uses an in-place two-bone leg solve. The lunge coils, reaches, spreads the fingers and recovers. Blender opens on the shamble. To change clips, enable the matching pair of NLA tracks on the armature and shape keys and mute the previous pair.

Rebuild with `blender -b --factory-startup --python-exit-code 1 -P tools/rig-clerk.py` in Blender 5.3. This replaces both `clerk-motion` files, so save hand edits separately. Run `npm run test:infected` to rebuild the offline page, inspect the animation tracks, exercise overrides and capture desktop and mobile views. The hand fit, facial coordinates and tie selection depend on this Tripo export and need fresh measurements for another character.

## Courtyard

Open **Last Vacancy 3D.html**, choose Nick and enter the lot. [Watch the encounter](art/nick-tripo.mp4). The [shared animation code](../pulp/court-infected.js) drives the walk from actual distance, blends in the lunge and maps the Mixamo skeleton to the [shared fall simulation](../pulp/falls.js). On defeat, Rapier takes over from the current animated pose. The floor and courtyard obstacles redirect the fall. Press **C** to freeze and inspect a landing, then **T** to return to character selection.

Run `npm run test:3d` to check the transition, reset and both outcomes in offline Chrome. [Fall tests](../tools/check-fall.js) also start from four different poses, check that the head stays continuous during handoff and verify ground contact and limb lengths.

## Inspect the export

Open **Infected Study.html** and select **Tripo**. Drag the right panel to orbit. Try **Back view**, then **Face**, **Profile** and **Clay** to distinguish painted highlights from the actual surface. Switch to **Clerk** for the corresponding pose of the illustrated rig.

![Tripo mesh rendered by the offline study](art/tripo-clerk.jpg)

- [Original compressed GLB](../comparisons/tripo/clerk-tripo.glb) · 11,681,220 bytes, 1,918,858 triangles, one UV layer and one 2048 × 2048 JPEG. The GLB includes meshopt compression and quantized mesh attributes.
- [Packed Blender scene](../comparisons/tripo/clerk-tripo.blend) · Imported into Blender 5.3 and rotated to face the front view. The original GLB faces positive X and stands one metre tall. The study displays it at 1.7 metres.
- [Import script](../tools/import-tripo.py) · Run `blender -b --factory-startup --python-exit-code 1 -P tools/import-tripo.py` to recreate the packed scene from the GLB. This overwrites the comparison Blender file. Save any edits separately.

The rear and profile were inferred from a single drawing. Treat the baked lighting as part of the texture when judging the clay view.

## Generation and export record

| Tripo Studio record | Value |
| --- | --- |
| Created | 13 December 2026 at 15:32 CST, 21:32 UTC |
| Model | `01a27152-332c-7847-9733-7009aa0744ab` |
| Generation task | `01a27150-2511-768b-a4dd-d24277b98681` |
| Version | `v3.5-20261108` |
| Export task | `01a2715c-82d8-7eac-b7aa-6242d131fb73` |
| Successful GLB export | `01a2715c-de07-7ab7-8f02-180469415bde` |
| Original GLB SHA-256 | `8fe148fa9e4647d54e714f5620c766c34cf934f2f193cee15d3705096227b738` |
| Triangle remesh task | `01a27162-5bee-7248-8398-d37131b7740a` |
| Remeshed model | `01a27163-4d73-7e1d-ae18-49e62008c2eb` |
| Rigging task | `01a27163-d07f-7552-ba77-812e48887783` |
| Rigged model | `01a27163-fdbf-719b-8c60-0e45a37a76e3` |
| Rig GLB export | `01a27164-4b14-76dc-a6dd-888162facb6b` |

This job used the official Tripo Studio MCP integration and its personal Studio account. [Tripo documents separate web and agent asset lists](https://www.tripo3d.ai/help/mcp/getting-started-with-tripo-studio-mcp). Retrieve the asset through the same connected account. A fresh lookup by model ID supplies a new preview link. [H3.5 export eligibility](https://www.tripo3d.ai/blog/tripo-h3-5) depends on the account plan.

The original generation ran on Free. Export succeeded after switching to Pro. [Tripo’s licensing guide](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially) distinguishes the rights of free and paid users. Confirm commercial rights for this earlier generation before shipping it in a paid game.

To bring the model into the web workspace, use **Upload 3D Model** in [Studio](https://studio.tripo3d.ai/workspace/generate) with the original GLB, as described in [Tripo’s retrieval guide](https://www.tripo3d.ai/help/mcp/tripo-studio-mcp-troubleshooting-and-usage-tips). For another local copy, ask the connected agent for the recorded export. A new generation is unnecessary.
