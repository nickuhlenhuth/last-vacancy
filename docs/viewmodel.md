# Viewmodel study

See [Bringing Last Vacancy artwork into 3D](asset-workflow.md) for the reusable modeling, rigging and print workflow.

[Watch the 11.5-second motion study](art/viewmodel.mp4) or open **Viewmodel Study.html** in a WebGL 2 browser. The clip is silent. The standalone scene loads its assets offline. In the playable courtyard Nick carries this pistol and [four more props](loadout.md) with his own hand.

![First-person view of the revised glove and prop](art/viewmodel.jpg)

## Controls

| Input | Action |
| --- | --- |
| Drag, scroll or pinch | Orbit, zoom |
| Shift-drag or right drag | Pan |
| R or double-click | Clear the orbit, pan and zoom offsets |
| 1, 2, 3, 4 | Switch between idle, walk, run and inspect |
| Space or Fire | Start the shot animation. While paused, show its first frame |
| P, period | Pause or resume, advance one frame at 60 Hz |
| S | Cycle through normal speed, quarter speed and tenth speed |
| B, V | Cycle backdrops, switch between comic and base shading |
| T | Open scene tuning, including individual fingers and wrist bend |
| H | Hide or show the interface. Tap the scene to bring it back on a touch screen |

Tilt down over the model to see the [upward-facing thumbnail](art/viewmodel-thumb.jpg). Orbit to the opposite side to check the [four knuckle openings](art/viewmodel-knuckles.jpg). The cutouts are modeled as rimmed skin insets. Each follows the weights of its own finger root. The glove surface on the thumb side stays continuous.

In **Tune**, **Line weight** defaults to 2.6. The grain moves with the model, and the halftone dots on metal fade into an even tone when they get too small to draw individually.

**Save JSON** exports the tuning values. **Load JSON** validates them before applying a preset. **Defaults** restores the starting setup. Orbit offsets and the current frame are temporary. The quality selector changes the render scale, multisampling and procedural texture resolution. High and Ultra use a 2048-square tile.

## Build and edit

Run `npm ci` once and `npm run build:study` to bundle the study. Run `npm run test:study` for offline browser checks and screenshots in `.test/study/`. The existing Three.js and Playwright packages are sufficient.

The [Blender source](../pulp/models/viewmodel.blend) holds the weighted hand, forearm, prop and two animation tracks. [The GLB](../pulp/models/viewmodel.glb) ships with the project. In Blender, the material colors are a base preview. The browser adds the ink, halftone, surface wear and lighting.

To regenerate both files, run `blender -b --factory-startup --python-exit-code 1 -P tools/viewmodel.py` with Blender 5.3. Save manual edits separately before regenerating. Keep the exported node names and active vertex colors. The red vertex channel carries baked contact occlusion and green marks beveled surfaces.

- [model.js](../pulp/study/model.js) blends the movement states, wrist and finger poses in the rest axes of the skeleton.
- [effects.js](../pulp/study/effects.js) plays both Blender tracks together and layers on the recoil, flash and pooled casing animation. Keep the `CaseFX` marker parented to the moving artwork when editing in Blender. It guides the initial reveal. The viewer samples the release pose before starting the independent tumble.
- [print.js](../pulp/study/print.js) shades static and skinned meshes. Its material factory accepts optional tiled base, detail, normal, material and print maps. Color maps use display values. The material channels carry occlusion, roughness, curvature and wear. The print channels control halftone, hatch and emission.
- [stage.js](../pulp/study/stage.js) draws the hand with an independent camera. It uses view-space normals and depth for ink contours over the [motel walkway](../pulp/study/lot.js). During slow movement, the renderer aligns the preceding frame to the wrist to stabilize fine lines. It discards old samples on rapid motion, depth changes and bursts.
