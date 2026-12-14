# Skyway Motel arrivals

[Watch the in-game preview](art/arrivals.mp4)

In Survival, each complete group of 12 includes nine room exits, two climbs over the rear gate and one roof drop. The first six have one gate climber. The first roof drop is in wave two. Each wave starts with a pair sharing a doorway, alternating which floor goes first. The remaining rooms are picked independently across the two wings. Four end bays have doorways beyond the playable walks.

The eight furnished rooms stay open. The other rooms have a recessed interior, a numbered hinged door and a permanent movement boundary. Only the zombies assigned to that doorway walk across it. The door swings inward in half a second, stays open until the last living member clears the threshold, then swings shut in 0.625 seconds. The movement is timed to the group. The hands do not manipulate the knob. The host sends the moving door positions with the co-op world updates.

The rear gate faces the gap behind the bridge. Roof arrivals vault a low parapet onto either bridge or drop into the gap between the stairs. The gate and roof share the existing animated vault and landing. The gate gets a longer pull-up. The director skips occupied entrances and checks both ends of each route against survivors. It can use another room if a special entrance is blocked. If no route is clear, the wave waits. Collectibles from a fall during an entrance are placed at the reachable exit.

## Directional audio

[Listen in stereo](art/entrances.mp3) to a door opening and shutting on the left, a gate rattling on the right and a landing just left of center. The preview raises the in-game levels by 2 dB.

The door sounds once at the beginning of the swing and once when the latch returns to the frame. The gate rattles at hand contact. The roof thud replaces the ordinary landing step and plays at the actual landing point, including on a bridge. The host sends the cue and its location once over the reliable channel. Each client renders the sound from the active camera, including when spectating. The mix uses Web Audio HRTF spatialization, extra left-right separation and distance attenuation. The gameplay cues follow the main sound and pause controls and remain audible with environmental ambience disabled.

The three variations each of the opening, closing and gate sounds are [ElevenLabs recordings](../public/audio/entrances/). Receipts in the [manifest](../public/audio/manifest.json) total 63 credits. The landing combines the existing boot recordings with two low impacts. All sounds play locally.

### Pursuit and teammates

[Listen with headphones](art/pursuit.mp3). The sequence starts with footsteps behind the left shoulder. A zombie growls as it crosses behind the listener. A teammate moves on the upper walkway to the right, followed by three reports across the courtyard.

Each footstep stays at the contact point. A growl follows the moving zombie at head height. The infected call again at staggered intervals of roughly 7–12 seconds. Sounds behind the camera lose some treble, and footsteps on the floor overhead carry a stronger low-mid thump. Sprinting and crouching change the volume of teammate steps. The AI partner's footfalls follow the walk and run animations. Your own sounds keep their existing mix.

Co-op shares footfall and growl counts with the movement snapshots. Receiving the same frame twice stays quiet. After a gap, only the latest contact plays. Teammate gunfire uses the location sent with each event. The renderer uses the camera you are watching, including in spectator mode. These cues reuse the existing recordings.

### Future work on sound occlusion

- [ ] Muffle sounds that pass through walls, floors and closed doors. A zombie’s footsteps and growls should sound muffled from inside a closed room, grow clearer as the door swings open and soften again if it closes between the zombie and the player. Preserve directional cues throughout.

## Model and study

The door uses the proportions and red paint of the old painted facade. The unseen back repeats the raised panels, hardware and kick plate. The origin is on the left hinge. The packed [Blender file](../pulp/models/motel-door.blend) includes the swing. The [runtime mesh](../pulp/models/motel-door.glb) uses the same pivot with the motion driven by the game. Rebuilding archives the prior files under the ignored motel-door-history directory. Preserve hand edits there before replacing the working model.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/motel-door.py
npm run build:motel
```

Open `Motel Study.html` offline and press 4 for the door. Drag to orbit, Shift-drag to pan and scroll to zoom. Space pauses, the period key advances a frame and the speed button toggles quarter speed. B changes the backdrop, R resets the view and H hides the controls.

## Verification

```sh
npm run test:motel
npm run test:skyway
npm run test:survival
npm run test:coop
node tools/check-entrance-audio.mjs
```

Add `--preview` to the audio check to regenerate both MP3s with FFmpeg. The test measures both channels before and after turning mid-rattle, distance falloff, silence when muted or paused, moving growls, upper-floor steps and teammate gunfire.

The Skyway test checks the mix, occupied entrances, early cancellation, both floors, a shared opening and closing, the player boundary, both vault routes and a reachable reward. It also walks through all eight public rooms and checks pursuit on both flights of each wing. After a 3D build, run `node tools/check-skyway.mjs --movie` with FFmpeg installed to regenerate the preview from the game camera.
