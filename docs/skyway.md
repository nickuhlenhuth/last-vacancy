# Last Vacancy · Skyway Motel

[Play Survival](../Last%20Vacancy%203D.html) · [Watch the 20-second climb to room 205](art/skyway.mp4) · [Open the motel study](../Motel%20Study.html)

![The far bridge leads straight to the lit door of 202](art/skyway-balcony.jpg)

## Finding a room

Open **Survival**. You can move as soon as you enter the lot. Room supplies unlock when the five-second countdown ends. Walk over a reward to claim it. The **mint star** above the room number goes dark when the room is empty. All eight rooms refill at the start of waves 3, 5, 7 and every other wave after that.

For a short first trip, face the rear gate from the starting spot. Walk diagonally right to the [gap between the stairs](art/skyway-stairs.jpg). Turn right and climb toward the office. At the top, turn left onto the balcony. The lit doorway of **205** is just to your left.

| Rooms | Reward |
| --- | --- |
| [202](art/skyway-room.jpg) | Assault rifle for this run |
| 212 | Shotgun for this run |
| 103, 112, 214 | Double damage for 15 seconds |
| 105, 115, [205](art/skyway-shield.jpg) | Protection from damage for 12 seconds |

An item you already own in 202 or 212 becomes double damage. The shield and double damage can run together. Taking the same power again resets its timer. Both timers count down only while a wave is active, including for power packs found outside.

![The two staircases on the east wing lead to opposite ends of the balcony](art/skyway-stairs.jpg)

Each wing has two staircases. The flights rise from the middle of the wing to landings by the office and rear gate bridges. Your partner and the infected can use all four flights. When a pack pursues you upstairs, a follower can take the open staircase while another climbs the nearer one. Watch both ends of the balcony.

Cross either bridge to reach the opposite wing. Each room has a single exit. The [original fixed encounter](../Last%20Vacancy%203D.html#study) and the illustrated 2D game keep their original layouts.

## Climbing and vaulting

Move into a car and press **Space** or tap **Jump**. Approach the doors to get onto the roof, or take a bumper to get onto the hood or trunk. You can walk across the car and step off any clear edge. Under a bridge, your survivor ducks automatically.

Use the same control to climb onto beds or vault a railing or the short way across the supply counter. Push toward your exit, or face it if standing still. A balcony vault lands on the stairs below when they pass under you. Walls, posts and the lot boundary can block the move. In open space you still jump normally.

Your partner and the infected can follow you over obstacles. The heights work both ways on cars and beds. A balcony vault goes down only, so the pack still needs the stairs to get upstairs.

[Watch the climb and vault](art/traversal.mp4) in first person, from the side and as the infected follow. In solo play, press **G** during either move to freeze the pose. Use **WASD** and **Q/E** to move the camera, **H** to toggle the HUD and **G** to resume.

The [motion curves](../pulp/traversal.js) drive the body, eye height and landing. The [pose layer](../pulp/traversal-pose.js) places wrists and feet on the existing rigs. The near view draws just the arms from the same pose. In co-op, each active update includes the start, contact, destination and time. Hand and foot contact on angled glass and thin rails is approximate.

Run `npm run test:traversal` to check pursuit routes, rebuild the offline game and capture first-person, observer, infected and phone views in `.test/traversal/`. Run `npm run preview:traversal` with FFmpeg installed to rebuild the silent 24 fps video. The [offline test](../tools/check-traversal.mjs) advances the simulation on a fixed clock and keeps the individual frames for close inspection. Run `npm run test:coop` to check a guest's climb and landing from two other seats.

![The shield beside the bed in 205](art/skyway-shield.jpg)

## Artwork and construction

The [balcony drawing](art/balcony.png) sets the blue shadows, long rail silhouette and warm doorways. The [painted room](../pulp/art/room.webp) supplies the stucco, window and closed door. The open fronts use separate pieces of that artwork around a full opening. The illuminated star, gold edges and mint strip lights borrow their colors from the [register](art/counter.jpg).

The unseen interiors are an interpretation of a roadside motel. A repeated 4.65 m bay has a wood dado, upholstered bed, bedside lamp and rug. Four travel posters vary the back walls. Closed steel panels and vents fill the space below the landings. The stairs climb 3.08 m in 18 treads. The camera follows a continuous slope to avoid jolts. Foot placement on sharp turns and contact with thin rails during falls are approximate.

[Packed Blender source](../pulp/models/motel.blend) · [Runtime GLB](../pulp/models/motel.glb) · [Generator](../tools/motel.py) · [Print materials](../pulp/motel/model.js)

The room origin sits at the center of the front wall on the floor. The stair origin is at the foot of the flight. The two-sided shield floats as a rigid piece about its center in the game. The export retains UVs, contact shading in red and edge wear in green. The generator bakes 32 rays per vertex with the furniture assembled. The study uses the shared print and contour passes. The game combines parts by module and adds warm lamp light in room coordinates.

The [floor plan](../pulp/motel/layout.js) defines the openings, walkways, rails, landings and rewards. [Scenery](../pulp/motel/scenery.js) adds the connecting architecture, posters and signs at runtime. [Navigation](../pulp/navigation.js) connects the two floors at staircases and clear vaults. Sightlines use the slabs and solid walls. [Supplies](../pulp/survival/lot.js) check floor height, distance and obstructions.

## Inspect and rebuild

Open **Motel Study.html** offline in a WebGL 2 browser. Use **1** for stairs, **2** for the interior and **3** for the shield. Drag to orbit, Shift-drag to pan and scroll or pinch to zoom. **R** resets the camera, **B** changes the background and **H** toggles a clean view. Use Survival to see the assembled wings and floating rewards.

The supplied exports are ready to use. To regenerate the models, run the following from the project root with Blender on the path. The generator copies the previous pair into a dated directory under `pulp/models/motel-history/` before replacing them. To keep hand edits active, export the edited scene directly to `motel.glb` with the same mesh names, applied local transforms, UVs and active vertex colors. Skip regeneration in that case.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/motel.py
```

Use the project dependencies from `npm ci` and a local Chrome or Playwright Chromium. Each npm test below rebuilds its offline HTML. For builds alone run `npm run build:motel` and `npm run build:3d`.

```sh
npm run test:motel
npm run test:skyway
npm run test:survival
npm run test:3d
node tools/preview-skyway.mjs
```

The [study check](../tools/check-motel.mjs) inspects the exported attributes and captures both profiles, rear, detail and phone views. The [map check](../tools/check-skyway.mjs) walks up and down all four staircases and visits all eight rooms using the movement controls. It extends one break to check the whole loop, walls, rewards, refills, timers and partner movement. Fresh waves test pursuit into an upstairs room and onto a balcony from both ends. Screenshots go to `.test/motel/` and `.test/skyway/`. The last command uses FFmpeg to encode a silent 24 fps walkthrough of the first wave at normal game speed.
