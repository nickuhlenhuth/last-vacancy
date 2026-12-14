# Last Vacancy · Lost & found

[Open the pickup study](../Pickup%20Study.html) · [Play Survival](../Last%20Vacancy%203D.html) · [Rescue controls](survival.md#rescuing-a-survivor)

![First aid, double damage and cash in the courtyard](art/pickups.jpg)

| Find | How to spot it | What it does |
| --- | --- | --- |
| [First aid](art/pickup-aid.jpg) | Red travel case, ivory cross, paired brass clasps | Restores up to 40 HP. It stays in place at full health. |
| [Double damage](art/pickup-power.jpg) | Yellow power pack, slanted 2× plate, side bolt | Doubles damage for 15 seconds. Another pickup resets the timer. |
| [Cash](art/pickup-cash.jpg) | Mint bills, gold band, black dollar sign | Each infected has a 1 in 3 chance to drop a stack. Each survivor earns $15 when someone collects it. |
| [Ammo](art/pickup-ammo.jpg) | Blue case, three ivory marks, gold clasps | Adds one magazine to each owned gun's reserve. [Smaller cases on bodies](art/ammo-drop.jpg) give half, rounded up. [Amounts and limits](survival.md#finding-ammo) |
| [Shield](art/pickup-shield.jpg) | Turquoise shield with a raised gold star | Prevents damage for 12 seconds. Its model belongs to the [motel study](../Motel%20Study.html). |

Look for mint stars over the [open motel rooms](skyway.md). Shield and double damage can be active together. Both timers pause between waves.

The [garage illustration](art/garage.png) sets the heavy handle, chipped yellow enamel and bold marking. The [supply counter](art/counter.jpg) supplies the corner hardware, petrol shadows and illuminated mint accents. The cases, seals, side plates and reverse faces are original interpretations. The power pack carries the same bolt as the register. The raised symbols repeat on the backs. The gold cash band wraps the short sides of the bundle. Store upgrades use [matching small illustrations](../pulp/pickups/stamps.js).

The ammo case repeats the three bright marks from the HUD on both faces. The folded handle and paired side chevrons are original interpretations. The light blue lid and blue burst distinguish it from first aid and double damage at a distance.

## Inspect and build

In the study, press **1–4** to switch. **4** selects the ammo case. Drag to orbit, use Shift-drag or right drag to pan and scroll or pinch to zoom. **R** resets the view and pose. **B** changes the backdrop and **H** hides the controls. **Space** plays or pauses the float, **S** toggles quarter speed and **.** steps by one frame at 60 Hz.

[Blender source](../pulp/models/pickups.blend) · [Runtime GLB](../pulp/models/pickups.glb) · [Generator](../tools/pickups.py) · [Print materials and motion](../pulp/pickups/model.js) · [Comic bursts](../pulp/pickups/flare.js)

The case, pack and bundle each move as one rigid object about their own origin. The in-game items turn slightly toward the player to keep their symbols legible. The study shows the unassisted views. UVs and contact and edge masks are baked on each object independently. Red stores ambient visibility and green stores bevel wear. The game combines the parts into one mesh per pickup and uses the printed color palette from the Blender materials. The screened burst behind each pickup is a separate depth-tested illustration.

Run these commands from the project root. The existing exports are sufficient for the browser tests.

```sh
npm run test:pickups
npm run test:ammo
npm run test:survival
```

To regenerate the props with Blender 5.3, run `blender -b --factory-startup --python-exit-code 1 -P tools/pickups.py`. It archives the previous files under `pulp/models/pickup-history/`. To keep manual edits active, export the edited file with the existing names, local origins, UVs and active Contact colors. The generator rebuilds from its source. Rebuild the HTML files with `npm run build:pickups` and `npm run build:3d`.

The [study tests](../tools/check-pickups.mjs) check exported masks and color variation, then capture both sides, front, rear, close and distant views and phone framing. The [Survival checks](../tools/check-rescue.mjs) exercise collection, revive interruptions, both rescue directions, timeouts, touch controls and wave transitions in the built game. Captures go to `.test/aid/`.

The [ammo tests](../tools/check-ammo.mjs) cover interrupted and partial reloads, running dry, all four cash and ammo outcomes, cash collected by a partner, pickups on both floors, purchases, capacity and reset. Captures go to `.test/ammo/`.
