# Max

![Max in the offline study, from both sides of his letter jacket and running](art/max.jpg)

Max wears a cardinal letter jacket with cream sleeves, navy knit, gold piping and a large felt M under a star on the back. These are original costume choices. The raised collar, leather bag, seams, boots and folds come from Nick. The panels and lettering are painted into the original UVs. The sleeve, cuff and waistband silhouettes are shaped in the mesh.

Max has a ginger-blond close crop, brows, mustache and chinstrap. Zack has auburn waves with golden highlights. Max’s crown sits at 1.780 m in the bind pose, compared with 1.810 m for Nick and Zack. The cheek paint feathers into the temples above the old beard line. Blended normals keep the old ridge from throwing a stripe across the cheek in three-quarter light. The beard follows the jaw to the underside of the chin and stops clear of the throat.

The mustache curves over the upper lip and drops straight into the chinstrap on both sides. The paint and the slight raised contour follow the same outline on the original face mesh. The offline check samples the export along both connections and checks that the cheeks stay clear.

[Compare all three portraits](art/survivors-portraits.jpg) · [See the full lineup](art/survivors-lineup.jpg)

## Rebuild and inspect

Open [the packed Blender file](../pulp/models/max.blend) for hand edits. [The build script](../tools/max.py) starts from the packed Nick-v2 rig and uses [the shared costume exporter](../tools/survivor_skin.py) to bake UV paint, contact and wear. Make changes to the script for a repeatable rebuild. Regenerating archives the existing pair in the ignored max-history folder. It does not merge manual edits.

From the repository root with Blender 5.3 and the project dependencies installed, run

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/max.py -- --replace
npm run test:max
cp .test/max/portrait.png pulp/art/max-portrait.png
cp .test/max/turnaround.jpg docs/art/max.jpg
```

Open **Max Study.html** offline to orbit, zoom, pan, compare with Nick and change the lighting or backdrop. Use H for clean view, P to pause, S for slow motion and the period key to step. The test loads [the exported GLB](../pulp/models/max.glb), checks the 65-joint skin, foot and chin clearance through five clips, and saves both profiles, jaw, hands, bag, motion poses and a phone view under `.test/max/`. Check the walking three-quarter view in `look.jpg` as well as the still portrait when changing the cheek paint.

To refresh both comparisons, rebuild the three offline studies with `npm run build:nick-v2`, `npm run build:zack` and `npm run build:max`, then run `node tools/survivor-lineup.mjs`. Each panel uses the same camera and idle frame.
