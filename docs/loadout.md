# Last Vacancy loadout

[Rifle magazine exchange and brass](art/rifle-reload.mp4) · [Four-shot reload](art/charge.mp4) · [Earlier first-person motion](art/support-motion.mp4) · [Watch all five slots with sound](art/loadout.mp4) · [Inspect the throw](art/loadout-throw.jpg) · [ElevenLabs effects](effects.md#loadout-sounds)

Open **Last Vacancy 3D.html** offline in Chrome. In Survival, you start with the pistol equipped and a knife in slot **4**. The register opens when wave one begins. The fixed courtyard study (`#study`) makes all five slots available at once. The starting counts below refer to that study. Use **1–5**, the wheel or the on-screen strip. The wheel wraps both ways. Each gun retains its own count across switches. **R** reloads the selected gun, an empty gun reloads automatically and switching interrupts a reload.

| Slot | Item | Courtyard start (loaded / reserve) | Primary action |
| --- | --- | --- | --- |
| 1 | Pistol | 8 / 32 | Fires one precise shot per press. Each body hit deals 1 damage. |
| 2 | Shotgun | 4 / 16 | A wide spread can hit several infected. Each takes up to 5 damage up close. |
| 3 | Assault rifle | 24 / 96 | Hold left click, Enter or Fire. Each body hit deals 1 damage. Spread grows during continuous fire and settles during a pause. |
| 4 | Knife | Unlimited | Slashes the nearest infected in reach for 2 damage. A backstab kills instantly. |
| 5 | Grenade | 2 | Bursts on impact for 6 damage near the center, 3 in the middle and 1 at the edge. |

The fixed courtyard starts with full reserves. [Survival](survival.md#finding-ammo) starts each gun with two spare magazines. Reloading stops when the reserve runs out.

Aim works with slots 1–3 and tightens the shotgun and rifle spread. The knife and grenade share the primary action button and leave **V** available for a non-damaging shove. Cover blocks damage. Grenades affect only infected. After the last throw the previous slot returns and the wheel skips the spent slot. **T** resets the encounter.

## Damage and range

| Infected | Starting HP | Extra HP every four waves | Pistol or rifle headshots from full health | Damage per strike |
| --- | ---: | ---: | ---: | ---: |
| Clerk and Waitress | 9 | 3 | 3 | 40 |
| All others | 3 | 1 | 1 | 20 |

The fixed courtyard uses the starting values. In Survival the first increase comes on wave five. For the Clerk and Waitress, a headshot with any gun removes one third of that wave's full health. A shotgun blast counts once per target, even if several pellets hit the head. The yellow 2× pickup boosts damage for 15 seconds. A single gunshot against either of these two still tops out at one third of full health.

The shotgun's [four curved marks](art/courtyard-shotgun.jpg) show the outer spread. Each of the 13 pellets that connects adds 1 damage. The following distance limits apply before the 2× bonus to body hits and to all hits on regular infected. Those regular infected take one extra point for a head hit within the distance limit.

| Distance to nearest contact in game units | Maximum shotgun damage |
| --- | --- |
| Under 3.5 | 5 |
| 3.5 to under 5.5 | 3 |
| 5.5 to under 7.5 | 2 |
| 7.5 to under 10 | 1 |
| 10 or more | 0 |

The knife checks the infected's facing at the moment of contact. A hit from the rear 120° arc earns **BACKSTAB!** and kills even a late-wave infected. A front or side hit shows **SLASH!**. Backstabs count as kills and leave the headshot count unchanged.

![Backstab feedback during a courtyard run](art/courtyard-backstab.jpg)

![Nick carrying the rifle with the five slots below](art/courtyard-rifle.jpg)

## Team status

Hold **Tab** or tap the skull counter to check the team while the encounter continues. The fixed courtyard study lists Nick alone. Survival also shows the AI partner’s health, kills, cash and upgrades. His row shows health and condition. The board tracks elapsed play time, equipped item, kills, headshots, accuracy and remaining infected. Accuracy counts each gunshot that hits at least one infected once, even when a single spread hits several. A dash means no gunshots yet. Knife and grenade kills count toward the total.

![Team status after a grenade burst](art/courtyard-team.jpg)

## Art and motion

Open **[Loadout Study.html](../Loadout%20Study.html)**. Press **F** or **POV** for the player camera. **G** returns to the orbit view with hands. Another **G** isolates the prop. Try **5** and scrub frames 25–40 to inspect the hand opening and the grenade leaving the palm. Press **1–5** to select, drag to orbit, scroll or pinch to zoom and right-drag or Shift-drag to pan. **R** or double-click resets framing. **B** swaps the paper and blue backdrops. **H** toggles the interface. On touch, tap the scene to restore it. **Space** plays or pauses the motion loop, **S** toggles quarter speed and **.** advances one frame. The slider scrubs the action.

![Four original Blender props rendered by the offline study](art/loadout.jpg)

The [sidearm illustration](../art/sidearm.webp) and [approved study](art/viewmodel.jpg) set the scale, blue shadows, twin yellow stripes and chipped edges. The original pistol stays in [viewmodel.glb](../pulp/models/viewmodel.glb). The four additions use original silhouettes. Rust panels and ribs distinguish the shotgun, and a teal frame with an open rear distinguishes the rifle. The knife has a broad two-tone face. A gold band wraps the grenade's curved enamel tiles. The reverse faces continue those accents and the same beveled edges.

The [editable Blender file](../pulp/models/loadout.blend) contains the four props with their wrist pivots and editable animation curves. The moving colored panels and their parent poses have separate tracks. The [runtime export](../pulp/models/loadout.glb) carries UVs, normals and the baked contact and wear masks in the red and green vertex channels. The [loader](../pulp/loadout/kit.js) restores the materials from the [comic print study](../pulp/study/print.js). Use the study for the final lighting, grain and ink.

### First-person framing

In the study press **F** for POV, select **2** or **3**, then press **Q** or tap **Aim** to compare the two poses at the same frame. The dot marks the center of the game screen. **H** hides the dot along with the controls.

![Rifle above shotgun, at rest on the left and raised on the right](art/loadout-framing.jpg)

The [slot settings](../pulp/loadout/kit.js) position the whole [foreground rig](../pulp/player.js) relative to the camera. At rest both models lead toward the dot as the hands move. When raised, the dot sits inside the teal frame or just above the gold tabs. These adjustments leave the original meshes, pistol pose, game camera and hit calculations unchanged.

Run `npm run test:loadout` to check projected positions at rest, while strafing and when raised. Run `npm run test:controls` for desktop and touch captures in `.test/controls/`. The comparison above uses the same crop of each gameplay frame.

## Hand poses and throw

[Nick’s foreground pose](../pulp/player.js) uses two wrist meshes from [the packed Blender file](../pulp/models/grips.blend) and its [GLB export](../pulp/models/grips.glb). Both derive from Nick’s painted right hand and cuff. His original full-body rig and the prop geometry are unchanged.

### Support arm and firing motion

The two supplied first-person screenshots guide the framing. The thumb leads into the middle of the frame and the jacket enters from the lower left. The bare hand, brown leather, stitching and ink follow Nick's portrait and hand study. The hidden elbow, thumb web and far-side finger curls are interpretations. The camera shows only the foreground arms. The character's full-body animations remain unchanged.

**Wide** fits the [shotgun](art/courtyard-shotgun.jpg) and **Narrow** fits the [rifle](art/courtyard-rifle.jpg). The hand and forearm share the support mesh. `SupportPalm` follows the colored panel and `SupportSleeve` turns around the wrist toward a lower-left elbow target. The joint weights blend across the cuff. The sleeve preserves the scan's wrist-to-elbow length with a rounded return at the end. [Inspect the thumb](art/support-thumb.jpg), [the charge pose](art/charge.jpg) and [the tilted rifle pose](art/rifle-wrist.jpg).

#### Left hand silhouette

[Switch between poses](../comparisons/left-hand/index.html) · [Player view](art/support-pose-player.jpg) · [Profile](art/support-pose-profile.jpg) · [Front angle](art/support-pose-angle.jpg)

![Matching crops of the player camera before and after the wrist revision, with the rifle above the shotgun](art/support-pose-detail.jpg)

The player sees the thumb and a narrow strip of skin above the brown cuff. The side reference guided the extended thumb. The first-person reference guided how much of the palm remains visible. Nick keeps his bare hand and the original player camera. Close-up crops a higher-resolution render of that camera.

In [the Blender source](../tools/grips.py), the wrist pivot and cuff sit higher. `cradle` keeps the web full through the turn and `seat_palm` rounds the little-finger side together with the heel. The print coordinates follow the inner palm so the creases stop before the outer edge. Both shapes keep the [outward nail](art/support-nail.jpg) and the pistol retains its original pose.

At rest in the 1696 × 990 player view, the visible area of the original palm patch fell from 10,931 to 2,887 pixels for the rifle and from 11,793 to 3,218 pixels for the shotgun. To isolate the pose change, both renders used the previous export’s `_PALM.z` mask at a threshold of 0.5 on matching vertices. These counts describe that camera and pose only.

#### Left palm

![Original palm on the left and revised sculpt on the right](art/palm-comparison.jpg)

The [Blender pass](../tools/grips.py) rounds the pad below the thumb and the outer heel, with a shallow fold between them. The creases and the hidden web are interpretations. After smoothing, `seat_palm` lifts the inner palm to meet the underside of the artwork and leaves room for the web at the corner. Both shapes keep the original UVs, wrist weights and sleeve motion.

The exporter includes the armature's layout offset in the mesh positions. The old shading missed the palm because it assumed those positions were still local to the hand. The [new ink pass](../pulp/loadout/grips.js) uses `_PALM`, a point attribute with two local coordinates in millimeters and a mask. It keeps the tapered creases on the skin through the wrist motion. The packed Blender file contains the sculpt and textures. Open the [Loadout Study](../Loadout%20Study.html) for the final shading. Press **2** or **3**, then **G** to orbit the hand or **F** for the player view.

#### Motion

The [motion authoring script](../tools/loadout_motion.py) retains the existing modeled surfaces, splits off the colored panels with their UVs and masks and keys the two poses at 60 Hz. The [runtime](../pulp/loadout/firing.js) samples those curves on the game clock. Each shot moves the model back, then raises and settles it. The shotgun has a longer recovery. The rifle plays a short, repeating motion. The pistol uses the original two study tracks. All three reuse the study’s dimensional flash. The shotgun adds its own spent cell. These are visual effects. The movement of the foreground model has no effect on camera aim, damage or game timing.

To inspect the motion, press **2** or **3**, then **F** and **Space**. Use **S** for quarter speed and **.** to step. The first shot starts at frame 15. On the shotgun compare frame 19 with frames 35 and 45. The rifle repeats through frame 28 and plays a single shot near frame 74. Scrub back and forth to check the hand contact and gesture. **G** lets you orbit the same models.

### Rifle magazine exchange

[Watch the courtyard replay with sound](art/rifle-reload.mp4) · [Falling magazine](art/rifle-drop.jpg) · [Brass in flight](art/rifle-brass.jpg) · [Open the loop](../Loadout%20Study.html#rifle)

![The left hand brings the new striped magazine into frame](art/rifle-reload.jpg)

In **Loadout Study.html**, choose **3** and press **L** for the exchange. Press **M** or tap **Sound off** to hear the rifle in isolation. **L** switches back to the burst. **Q** compares the raised view in the shot loop. Use **Space** to pause, **S** for quarter speed, **.** to step, **G** to orbit and **F** to return to the player camera. **B** changes the backdrop and **H** hides the controls. The slider seeks silently.

| Study frames | What to look for |
| --- | --- |
| 17–36 in the shot loop | Each piece of brass spins away independently, including during the next shot. The fourth shot is isolated near frame 74. |
| 25–35 in Reload | The old magazine tumbles out of the raised silhouette while the left palm opens. The reload label moves to the ammo counter in the game. |
| 42–60 | The new magazine sweeps in from the left. The fingers curl against the teal end and the wrist turns into the upward push. |
| 61–85 | The impact lifts both hands together. The left hand lets go and sweeps forward as the right settles. |

The game fits this performance to the existing 1.16 seconds, or about 0.77 seconds with Quick hands. A partial refill and an empty reload use the same gesture. The game commits only the available ammo at completion. Switching earlier cancels the transfer. The loose magazine and brass are first-person effects. They leave the frame without collecting on the ground. Room and teammate copies keep the seated magazine.

The [packed Blender scene](../pulp/models/rifle.blend) and [runtime GLB](../pulp/models/rifle.glb) use the saved [loadout](../pulp/models/loadout.blend) as their source. The [generator](../tools/rifle.py) separates the curved silhouette with its original paint coordinates and baked colors. The hidden edge, twin heel marks, hollow brass and release arc are interpretations. The four editable tracks animate the wrist, the outgoing and incoming magazines and the free left hand. The [runtime](../pulp/loadout/rifle.js) derives two extra finger poses from the existing Narrow sculpt. During contact the palm follows the moving artwork, including the portrait adjustment. Use the study to see the skinned sleeve, print, lighting and [pooled casing animation](../pulp/loadout/firing.js) together.

Run these commands from the project root with Blender 5.3, the installed Node dependencies and FFmpeg. The first command is only needed to regenerate the art. It archives the previous rifle pair under `pulp/models/loadout-history/`. To keep hand edits to the rifle scene, export it directly with animations, active vertex colors and the existing node names. Regeneration starts from the saved loadout.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/rifle.py
npm run test:loadout
npm run test:ammo
npm run test:3d
node tools/preview-loadout.mjs --rifle
```

[Rifle checks](../tools/check-rifle.mjs) compare the exported hand and prop triangles at selected poses, sample the whole loop and test sound, seeking, camera angles and four screen sizes. Review `.test/rifle/`, `.test/controls/` and `.test/ammo/`. The preview records 7.5 seconds at 60 fps with player dialogue muted. It checks 28 shots, 28 brass sounds and both contacts in each of the two reloads against the video clock.

### Four-shot reload

[Watch four shots and an automatic reload with sound](art/charge.mp4) · [See the spent cell](art/spent-cell.jpg) · [Open the offline loop](../Loadout%20Study.html#reload)

![The four lights on the pack in the courtyard](art/charge.jpg)

The screenshot supplied for this pass guided the close framing, raised hands and paired gold highlights. The prop keeps its original silhouette. The ribbed orange panel doubles as a fictional power pack. The hidden face, blue enamel badge, lightning mark and four lamps are original details. In portrait framing, the hands separate vertically so both rows stay in view.

In **Loadout Study.html** choose **2** and press **L** or **Reload**. **Space** pauses, **S** slows playback, **.** steps one frame and **G** lets you orbit the paused pose. **F** returns to the player camera. **B** changes the backdrop, **H** hides the controls and **R** resets the study. Press **L** again to review the shot. The shotgun study is silent.

| Study frame | What to check |
| --- | --- |
| 33–45 in the shot loop | The red and gold spent cell tumbles to the right as the hand moves. It leaves the foreground and disappears. It has no world collision or floor debris. |
| 15–44 in Reload | The right wrist lifts while the left hand brings the pack into view. The grip and fingers move together. |
| 49 and 60 | The two rows flash in turn. Each pair has its own note in the game. |
| 77–96 | The hands meet, absorb the impact and settle. The meter on top shows the loaded count. |

One light represents one shot. Existing charges stay lit during a partial reload. The lights preview the available refill while the HUD waits for completion. Switching cancels the transfer. The regular animation lasts 1.35 seconds and Quick hands takes 0.9 seconds. The four-shot capacity also sets the [Survival reserves and pickup amounts](survival.md#finding-ammo). Damage, shot spacing and camera aim are unchanged. The performance is first-person. Room pickups and remote players keep the original silhouette.

The [Blender scene](../pulp/models/charge.blend) includes the saved prop as a posing reference. The [GLB](../pulp/models/charge.glb) contains the new geometry, UVs, contact and wear colors, plus the ReloadWrist and ChargeSwing curves. The [animation code](../pulp/loadout/charge.js) attaches the new detail to the existing moving panel. The [grip solver](../pulp/loadout/grips.js) follows its full transform and bends the sleeve independently. The original loadout and hand sources are unchanged.

To regenerate the add-on from the saved loadout, use Blender 5.3 in the project root. The [generator](../tools/charge.py) archives the previous pair under `pulp/models/loadout-history/`. To retain hand edits to the charge scene, export its selected objects with animations and active vertex colors, omitting the two context meshes.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/charge.py
npm run test:loadout
npm run test:ammo
npm run test:3d
node tools/preview-loadout.mjs --charge
```

[Charge checks](../tools/check-charge.mjs) sample the full loop, the wrist alignment, both light pulses, partial refills and the cell arc. Inspect the reverse, sides, close-ups and four screen sizes in `.test/charge/`. [Survival checks](../tools/check-ammo.mjs) cover automatic reload, pause, late cancellation, Quick hands and a manual top-up. The preview command uses FFmpeg and records the game mix with player dialogue muted.

### Throw

The right hand blends **Ball**, **Uncurl** and **Spread**. The [wrist animation](../pulp/loadout/toss.js) pulls back and accelerates, then releases the grenade 295 ms into a 760 ms gesture. The [game](../pulp/loadout/combat.js) matches the position, orientation and apparent size as the grenade moves into the world camera. A switch requested during the wind-up waits for the release. Pausing freezes the motion and the airborne prop.

![Wind-up, release and follow-through](art/loadout-throw.jpg)

The [runtime material](../pulp/loadout/grips.js) reuses Nick’s color and normal maps. The two UV sets and the relaxed wrist coordinates keep details fixed to moving skin. The green vertex channel carries edge wear and red stores contact occlusion. These are first-person sleeve sections. Orbiting behind the player camera can still reveal the end of the right sleeve.

## Rebuild and check

Run `npm ci` once. The included GLBs are sufficient for the HTML builds.

| Command | Result |
| --- | --- |
| `npm run build:loadout` | Bundle the standalone viewer |
| `npm run build:3d` | Bundle the playable courtyard |
| `npm run test:loadout` | Render the five items and both hands from multiple angles, sample the throw and check phone framing. |
| `npm run test:3d` | Check the controls, keyboard and wheel selection, damage, reloading, pause, team status, touch input, camera studies and the complete encounter |

The offline Chrome tests save renders in `.test/loadout/`, `.test/grip/` and `.test/controls/`. [The control checks](../tools/check-gear.mjs) cover swapping during reload, holding fire through pause and running out of grenades. `npm run test:controls` also runs [damage checks](../tools/check-balance.js) against the posed infected models at fixed distances and angles.

To regenerate the four additions from [the generator](../tools/loadout.py), use Blender 5.3 from the project root.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/loadout.py
```

The generator runs the motion pass automatically. For the existing animated file, edit the four Fire actions in Blender and export the animation tracks along with the meshes. The generator archives any previous pair in a timestamped folder under `pulp/models/loadout-history/` before replacing it. To keep manual edits active, export from the edited Blender file with the same object names, origins, UVs and active vertex colors. Regeneration uses the procedural shapes and does not merge hand edits. Rebuild both HTML files after export.

To rebuild the hand poses, run `blender -b --factory-startup --python-exit-code 1 -P tools/grips.py`. [The hand generator](../tools/grips.py) reads `nick-tripo.blend`, retains its atlas, bakes the masks and saves the new pair in `pulp/models/`. Earlier hand exports are archived in `pulp/models/grip-history/`. Keep the shape key names, UV layers, active colors, `_REST` on both meshes and `_PALM` on Support when exporting hand edits. Rebuild the study and game after export.


The [hand checks](../tools/check-grips.mjs) sample the position and orientation of the painted nail and check the palm and thumb pad against their contact planes in both exported shapes. On desktop and phone the projected joint must stay within 0.7% of the image height of the midpoint between the base and nail along the horizontal axis. Run `npm run test:hands` to refresh the [comparison study](../Nick%20Hand%20Study.html) and check the current left hand for triangle crossings in the resting Narrow pose. Review the motion captures for contact during the rest of the loop.

To repeat the [pose comparison](../tools/compare-support.mjs), rebuild the loadout study and run `node tools/compare-support.mjs pulp/models/grip-history/20261213-204655-082635/grips.glb` with the archived pre-revision export. The script swaps only the embedded hand mesh in a temporary copy. Review `detail.jpg`, `profile.jpg`, `angle.jpg` and `player.jpg` in `.test/left-pose/`. Copy approved sheets to `docs/art/` with the prefix `support-pose-` to update the toggle.

Run `npm run test:survival` for a wave playthrough, `npm run test:study` for the original pistol and `npm run test:nick` for Nick's full-body study. With FFmpeg installed, `node tools/preview-loadout.mjs --hands` regenerates the focused 60 fps replay with the game audio. Omit the flag to regenerate the five-slot preview.
