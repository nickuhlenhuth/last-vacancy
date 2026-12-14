# Skyway Motel arrivals

[Watch the in-game preview](art/arrivals.mp4)

In Survival, each complete group of 12 includes nine room exits, two climbs over the rear gate and one roof drop. The first six have one gate climber. The first roof drop is in wave two. Each wave starts with a pair sharing a doorway, alternating which floor goes first. The remaining rooms are picked independently across the two wings. Four end bays have doorways beyond the playable walks.

The eight furnished rooms stay open. The other rooms have a recessed interior, a numbered hinged door and a permanent movement boundary. Only the zombies assigned to that doorway walk across it. The door swings inward in half a second, stays open until the last living member clears the threshold, then swings shut in 0.625 seconds. The movement is timed to the group. The hands do not manipulate the knob. The host sends the moving door positions with the co-op world updates.

The rear gate faces the gap behind the bridge. Roof arrivals vault a low parapet onto either bridge or drop into the gap between the stairs. The gate and roof share the existing animated vault and landing. The gate gets a longer pull-up. The director skips occupied entrances and checks both ends of each route against survivors. It can use another room if a special entrance is blocked. If no route is clear, the wave waits. Collectibles from a fall during an entrance are placed at the reachable exit.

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
```

The Skyway test checks the mix, occupied entrances, early cancellation, both floors, a shared opening and closing, the player boundary, both vault routes and a reachable reward. It also walks through all eight public rooms and checks pursuit on both flights of each wing. After a 3D build, run `node tools/check-skyway.mjs --movie` with FFmpeg installed to regenerate the preview from the game camera.
