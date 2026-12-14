# Last Vacancy

## Build from GitHub

With Node.js 22 and npm installed, run `npm ci` and `npm run build:3d` in the project folder. Open the resulting `Last Vacancy 3D.html` in Chrome. The repository includes the models and audio needed to play. For web hosting, `npm run build:web` creates `dist/`. See the [Vercel setup guide](docs/coop.md#hosting-on-vercel).

## Play online with friends

Open [Last Vacancy 3D.html](Last%20Vacancy%203D.html) in Chrome and choose **Online co-op** for **2–3 players**. Select **Host a room** and share the code, or copy an invite link on the hosted site. Guests choose **Join room** and **Ready up**. The host selects **Enter the lot**. Everyone starts with a pistol. Wave one arrives after a shared **5-second countdown**.

Press **K** or tap the mic to talk to the whole party. Your mic starts off. While anyone’s mic is on, recorded survivor dialogue goes quiet. **M** mutes playback, including the party, and leaves your mic unchanged.

[Co-op guide, party audio and Vercel build](docs/coop.md) · [The co-op countdown](docs/art/coop.jpg)

## Play solo Survival

Open **[Last Vacancy 3D.html](Last%20Vacancy%203D.html)** in Chrome with WebGL 2. The game works offline. Open the book, choose **Survival**, then select [Nick](docs/art/nick-v2-selection.jpg), [Zack](docs/art/zack-selection.jpg) or [Max](docs/art/max-selection.jpg) and enter the lot. You start with a pistol equipped. The first wave arrives **5 seconds** after you enter the lot.

Each balcony has two staircases. One leads to the office end and the other to the rear gate end. Watch both directions for infected. Two bridges connect the wings, so you can circle the courtyard upstairs. Look for **mint stars** over eight open rooms and walk inside for gear, shields or double damage. [Watch the climb to room 205](docs/art/skyway.mp4) · [Room guide and map notes](docs/skyway.md)

Each zombie has a **1 in 3 chance** to drop cash. When either survivor collects it, you each get $15 to spend independently. Hold **Tab** for your partner's balance and upgrades. Use **E** to shop and **Esc** to go back. You have 15 seconds between waves, and the clock stops while shopping.

The ammo counter shows **loaded / reserve**. Each gun starts with two spare magazines. Walk over [blue ammo cases](docs/art/pickup-ammo.jpg) in the lot or on the bridges, or press **E** then **9** at the counter to buy one for **$15**. Each zombie has a separate **10% chance** to [drop extra ammo](docs/art/ammo-drop.jpg). [Ammo amounts and limits](docs/survival.md#finding-ammo)

[Watch the opening and first wave](docs/art/survival.mp4) · [Controls, balance and build notes](docs/survival.md) · [Supply counter study](Counter%20Study.html)

![Last Vacancy opened to the Survival menu](docs/art/survival-menu.jpg)

## Blood spray and sound

[Hear the motel at night](docs/art/motel-ambience.mp3). Four different gusts sweep through the courtyard. Between them you might hear a distant zombie moan, a car passing on the road, an occasional horn, gutter drips, rain on metal or crickets. The preview raises the volume and shortens the pauses. In **Pause**, switch **Ambience** off to silence the environment, including thunder, while keeping voices and gameplay sounds.

[Listen to Nick and Zack](docs/art/nick-zack.mp3) trade compliments, yell for help and argue over the honeymoon suite. Their [20 conversations](docs/team-lines.md) play in solo Survival and co-op.

Press **P** or tap **Pause** and switch **Player voice** off to silence recorded survivor dialogue, including nearby teammates. The browser remembers this preference when local storage is available. **M** mutes all playback independently.

[Watch Nick brag, miss three times and recover](docs/art/blood-spray.mp4) or [inspect the stain on the clerk’s shirt](docs/art/impact-mark.jpg). Open **Blood Study.html** offline to orbit a burst, step through the motion and press **C** to compare red, green and purple. The sound bank includes 39 original effects, [42 loadout takes](docs/art/loadout.mp4) and 84 lines each for [Nick](docs/nick-lines.md) and [Zack](docs/zack-lines.md). [Hear Zack’s voice](docs/art/zack-voice.mp3). See the [build and generation notes](docs/effects.md).

## Inspect the survivors

Press **1** for Nick, **2** for Zack or **3** for [Max](docs/max.md) and drag to turn the model. In solo play, press **G** to freeze the scene and inspect your survivor, then **G** again to resume. All three use the [Nick-v2 rig](docs/nick.md#nick-v2). Compare their five movement loops in [Nick-v2 Study.html](Nick-v2%20Study.html), [Zack Study.html](Zack%20Study.html) and [Max Study.html](Max%20Study.html).

Open [Nick Hand Study.html](Nick%20Hand%20Study.html) to compare both first-person arms with Nick-v2’s body rig. Select **Rifle** or **Sidearm**, then toggle **Fit B** to see the effect of the extra pose correction. Watch the [rifle comparison](docs/art/nick-rifle-study.mp4) or [sidearm comparison](docs/art/nick-hand-study.mp4), or read the [hand study notes](docs/nick.md#first-person-hand-comparison).

Open **Nick Comparison.html** offline in Chrome to [compare the original Tripo model and revised face](docs/art/nick-detail.jpg). Select **50K rig** to see the intermediate remesh. The viewer keeps the same camera angle as you switch models. Use **Clay** to check the shape of the eyes and nose.

Open **Nick Study.html** to inspect the animation and [the rebuilt hand](docs/art/nick-hand.png). Drag to rotate, scroll to zoom and use **1–5** to switch motions. **G** toggles Carry, including while walking and running. Try **C** and **F** together to compare the face with the drawing. The [study notes](docs/nick.md) cover the Tripo source, editable rig, controls and rebuild commands. [AGENTS.md](AGENTS.md) records the asset workflow.

## Inspect the new first-person model

Open **Viewmodel Study.html** in Chrome or [watch the motion preview](docs/art/viewmodel.mp4). The study retains its original gloved hand. The 3D game pairs the same prop with Nick’s own hand. Drag to orbit, scroll to zoom, press **Space** to preview the animation and press **S** to slow it down. See the [controls and build notes](docs/viewmodel.md) for the Blender source, hand poses and rendering settings.

Open **Loadout Study.html** to inspect [the four new props](docs/art/loadout.jpg) alongside the pistol. Press **F** for the [first-person motion](docs/art/support-motion.mp4), **G** to orbit the hands, **1–5** to switch, **Space** to play or pause and **.** to step through the motion. Press **2** then **L** for the [four-shot reload](docs/art/charge.mp4). Try **5** and **S** to slow down the throw. See the [loadout notes](docs/loadout.md) for the editable Blender file, viewer controls and tests.

[Watch the rifle reload and flying brass with sound](docs/art/rifle-reload.mp4). In the study, press **3** then **L** for the magazine exchange, **M** for sound and **L** again for a burst.

## Compare the infected

Open **Infected Study.html** to compare all ten characters. **Male** and **Female** show the bald bases. Garage, Tourist and Punk use the male rig. Varsity, Rosie and Jogger use the female rig. See the [four latest outfits](docs/art/infected-four-looks.jpg) or open the [editable models and build notes](docs/infected-bases.md).

Open the [courtyard scale comparison](Infected%20Study.html?court#motion) to see how large each character looks at the same camera distance. Switch between Clerk, Waitress and the two bases, or [view them side by side](docs/art/strong-infected.jpg).

**Tripo** shows the static master. **Motion** plays idle, walk and lunge with animated fingers and expressions. Switch from **Tripo** to **Motion** to compare at rest from the same angle. For the two bases and their variants, **Back view** also switches the drawing. **Poses** is available for the clerk and waitress, who have illustrated run and reaction sheets.

Drag to orbit, scroll to zoom and use **Face** or **Hand** to follow a joint. Press **Space** to pause and **H** for a clean view. Run `npm run test:infected` to build and check the offline viewer.

[Waitress motion preview](docs/art/waitress-motion.mp4) · [Waitress build and exports](docs/tripo-waitress.md) · [Clerk motion preview](docs/art/clerk-motion.mp4) · [Clerk build and exports](docs/tripo-clerk.md) · [Asset workflow](docs/asset-workflow.md)

## Revisit the original Pulp 3D test

Open [the fixed encounter](Last%20Vacancy%203D.html#study) or append `#study` to the game URL and reload. Drag to rotate Nick. Click his model, his card or **Enter the lot** to start the encounter. **Enter** and **Space** work too. The larger [Clerk and Waitress](docs/art/strong-infected.jpg) move first. Each takes three headshots or nine pistol body hits and deals 40 damage per strike. The other eight take one headshot or three pistol body hits and deal 20 damage. Clear the courtyard to win. Hold **Tab** to see how many remain. **T** resets the courtyard and restores character selection.

The [ten infected in the courtyard](docs/art/courtyard-ten.jpg) start moving in stages. [Tourist, Rosie, Punk and Jogger](docs/art/courtyard-four-looks.jpg) approach last from the back row.

![Choose Nick](docs/art/choose-nick.jpg)

![Nick's rifle and the five weapon slots in the playable courtyard](docs/art/courtyard-rifle.jpg)

### Courtyard controls

Select **1** pistol, **2** shotgun, **3** assault rifle, **4** knife or **5** grenade. The mouse wheel cycles in either direction. Each gun keeps its own ammo count. Switching cancels a reload. After the second grenade, Nick goes back to his previous slot and the wheel skips grenades until the next run.

Hold **Shift** to sprint forward, then hold the right mouse button to [aim](docs/art/courtyard-aim.jpg). Aiming narrows the field of view and slows movement and turning. **V** pushes back nearby infected in front of you and interrupts their lunges. It deals no damage and works during a reload.

| Input | Action |
| --- | --- |
| WASD, mouse | Move and look around. If mouse capture is blocked, drag or use the arrow keys to look. |
| Hold Shift while moving forward | Sprint, including forward diagonals. Crouching, aiming, firing, shoving and reloading interrupt the sprint. |
| C or hold Ctrl | Toggle crouch with C or hold Ctrl to crouch temporarily. C avoids browser shortcuts. |
| Space or Jump | Jump and release a toggled crouch. In Survival, [climb onto cars or beds and vault over rails or the supply counter](docs/skyway.md#climbing-and-vaulting) by pressing toward them as you jump. |
| 1–5 or mouse wheel | Select a slot or cycle through the loadout |
| Hold right click or Q | Aim with a gun. Keep holding to resume aiming after a reload. |
| Left click or Enter | Fire, slash or throw. Hold for continuous rifle fire. |
| R or click the ammo counter | Reload. An empty magazine reloads automatically if you have rounds in reserve. |
| V or middle click | Shove. Allow just under a second between shoves. |
| Hold Tab | View [live team status](docs/art/courtyard-team.jpg). The encounter keeps running. |
| Esc or P | [Review the controls](docs/art/courtyard-controls.jpg) and adjust look speed, ink or halftone while paused. Look speed lasts until the page closes or reloads. |
| M, F | Toggle audio or fullscreen |
| T | Reset to character selection |

On touch screens, drag the scene to look and tap a slot to switch. Tap the action button or hold **Fire** with the rifle. Drag **Move** farther upward to sprint. **Aim** and **Crouch** are toggles. Tap the ammo counter to reload and the skull to show or hide team status.

### Camera and art shortcuts

| Input | Action |
| --- | --- |
| G | Freeze the action and enter the free camera. Press again to return. C still opens the camera from selection and exits it from any study. |
| B | Preview the walk and reach. Press B again to cycle through four angles per living character. |
| J | Start an animated face study. Press again to cycle through the front, three-quarter and profile views of each living character. |
| Space during either study | Freeze or resume the animation. Use B while frozen to rotate around a held body pose. |
| V in free camera | Cycle through four angles on each living zombie |
| WASD, Q and E in free camera | Fly, lower and raise the camera |
| H | Toggle a clean view |
| 1, 2, 3 outside live play | Compare Storm, Pulp and Noir |

### Rebuild the 3D test

Run `npm ci` and `npm run build:3d`. The included GLBs are enough to build and play. Run `npm run test:controls` to check keyboard, mouse and emulated touch input offline. The test captures each action and the pause menu in `.test/controls/`. Run `npm run test:3d` for those checks plus the camera studies and a full Chrome playthrough.

The [clerk](docs/tripo-clerk.md), [waitress](docs/tripo-waitress.md) and [two bases and their variants](docs/infected-bases.md) use their Motion study meshes and clips in the courtyard. [court-infected.js](pulp/court-infected.js) sets each stride length, binds the face camera and blends the animations. [pursuit.js](pulp/pursuit.js) handles movement and timing. [Nick’s notes](docs/nick.md) include his Blender source and regeneration steps.

The [illustrated rigs](pulp/models/) are available for comparison in the Infected Study. The [wardrobe and body generator](tools/characters.py) and [head generator](tools/heads.py) regenerate these assets with Blender 5.3. Keep hand edits safe before regenerating. See the [rebuild and review notes](docs/asset-workflow.md).

On defeat [falls.js](pulp/falls.js) transfers the current pose to Rapier. Eleven connected bodies simulate the torso, head and limbs against the ground and simplified courtyard obstacles. Simulation stops when the bodies sleep or after 3.5 seconds, leaving the last pose on screen. The single-player test has no recovery from a ragdoll.

The face study has a separate clock, so it plays without advancing the encounter.

[player.js](pulp/player.js) shares Nick’s skeleton, textured skin and jacket across character selection and gameplay. The [carry pose](pulp/nick/carry.js) attaches the selected prop to his wrist. The [support and throwing hands](docs/loadout.md#hand-poses-and-throw) use separate Blender poses with the same painted skin and cuff.

The courtyard and cars use procedural Three.js geometry. The wet surface uses a mirrored camera with ripples and contact shadows. The sky is an illustrated panorama. See [the artwork and prompts](docs/art/pulp-3d-prompts.md) and the [art notes](ART_DIRECTION.md) for the references and design choices. The HTML bundles Three.js, Rapier, the fonts, the art and the code with licenses for the libraries and fonts.

## Original illustrated test

Open **Last Vacancy.html** in a desktop browser to play. It includes the images, code, sound effects and fonts and runs offline.

This first-person art study puts one player in a motel lot with a pistol and two infected. Click a zombie to open fire immediately, or use **Click to start** to watch them approach. Each takes three ordinary hits or one critical hit. Clearing both ends the encounter.

### Controls

| Input | Action |
| --- | --- |
| Mouse and left click, or tap | Aim and fire |
| WASD or arrows | Move a short distance within the lot |
| R or right click | Reload. An empty magazine reloads automatically. |
| H | Freeze the scene and hide the HUD. Press again or click to return. |
| 1, 2, 3 | Compare Storm, Pulp and Noir, including on a frozen frame |
| Esc or P | Pause and open the palette controls |
| M, F | Toggle sound or fullscreen |
| T | Reset the scene |
| Enter after a round | Play again |

### Visual test

The backdrop is an original painted plate. Two sets of twelve illustrated cels move in perspective over the wet ground. A single projection places each character, its contact shadows and its hit regions. Their animations use individual running, reaching, flinching and falling drawings. This is a fixed-facing 2.5D shooting gallery with limited movement. The test focuses on the readability of characters in rain and how the colors, action lettering and hit feedback feel during play.

This earlier 2D test has one encounter. For escalating waves, a partner and the supply counter, open the 3D game above.

### Rebuild

With Node.js and npm, run `npm ci` and `npm run build`. The latter writes a new standalone **Last Vacancy.html**. Run `npm test` for an offline desktop and touch playthrough with Playwright. It uses installed Chrome on macOS or Playwright Chromium elsewhere. The tests place screenshots in `.test/`.

The [art notes](ART_DIRECTION.md) and [generation prompts](docs/art/prompts.md) record the visual direction and six original images made with built-in OpenAI image generation. The game uses WebP versions in [art](art/). Web Audio mixes [local effects](public/audio/manifest.json) with the same intermittent courtyard sounds as Survival. The bundled fonts are Anton, Barlow Condensed and Permanent Marker from Fontsource, with their licenses embedded in the HTML.
