# Spray and sound effects

[Watch the courtyard with sound](art/blood-spray.mp4) · [Impact close-up](art/impact-mark.jpg) · [Sound manifest](../public/audio/manifest.json) · [Nick’s lines](nick-lines.md)

## Inspect the spray

Open **Blood Study.html** offline in Chrome with WebGL 2. Drag to orbit, right-drag to pan and scroll or pinch to zoom. The same burst repeats so you can compare angles.

| Input | Action |
| --- | --- |
| 1, 2, 3 | Body, finisher, critical |
| Space, period | Pause or resume, step one frame at 60 Hz |
| S | Cycle through normal, quarter and tenth speed |
| B | Switch between the courtyard and paper |
| C | Compare the same burst in scarlet, green and purple |
| H | Hide or restore controls. Tap the canvas to restore them on touch screens |
| R or double click | Reset the camera |

[The four ink stamps and the motion](../src/blood.js) are procedural. Each jet stretches along the arc between a leading drop and an earlier point on its path. A second pulse breaks away into smaller drops. The larger ones leave wet marks, which last until the encounter resets. The stars, hit lettering and misses remain separate.

Both games use scarlet. The study offers the alternate colors. Body hits and finishers now have a quarter of the original launch speed and stroke width. Headshots have half. Both keep their original particle counts, so the smaller fans still look dense.

[The 3D renderer](../pulp/blood.js) places the effect at the hit point in the scene and uses the courtyard’s depth, reflection and ink passes. Flying strokes face the camera. The stains lie flat. Only the ground catches drops, so walls and cars can obscure the spray but do not collect stains. [The illustrated game](../src/blood-canvas.js) projects the same arcs at the depth of the struck cel. These are painted particle effects with no new character geometry or changes to damage.

## Inspect the stain

In **Last Vacancy 3D.html**, let a body hit settle for a second or two. Press **G** to freeze the action, **H** for a clean view and **V** to inspect four angles. **B** cycles through the walk and reach study, with **Space** to hold a pose. Press **G** to resume or **T** to reset.

[The wound shader](../pulp/wounds.js) places a dark ink center on the struck triangle. The wet edge spreads and two short trails develop over 1.5 seconds. The stain follows the original surface through movement and falls. Each infected carries up to three marks until reset, with one per direct hit per character. The effect simulates depth with paint and leaves the mesh intact. There is no ongoing fluid simulation or extra damage. The illustrated game keeps its original character cels.

## Listen offline

The [manifest](../public/audio/manifest.json) holds 27 sound prompts, three variations each, with paths, request settings, generation times, byte counts, SHA-256 hashes and the credits reported by ElevenLabs. The six infected sounds are grunts and growls. [Nick’s manifest](../public/audio/nick/manifest.json) holds 84 Neehawk2 recordings. [Zack’s manifest](../public/audio/zack/manifest.json) holds 84 Zayhawk recordings. [The shared dialogue logic](../src/banter.js) remembers what actually played and follows the action for 17 possible callbacks.

[The build](../tools/audio-bank.mjs) includes only verified MP3s. The browser never requests files from ElevenLabs. [Web Audio](../src/audio.js) decodes the samples while the game loads, trims leading quiet during playback, balances levels and avoids consecutive repeats. The rising victory notes use the original synthesis. Missing sound effects fall back to synthesis. Missing voice lines are skipped. The mix lowers other sounds during dialogue. The 3D game includes both voices. The illustrated game includes Nick’s 64 solo recordings. The [20 two-person exchanges](team-lines.md) use the same ID for both voices. The [director](../pulp/survival/dialogue.js) picks who speaks first. The [voice controller](../src/player-voice.js) waits for the first take to finish before starting the reply.

## Courtyard ambience

[Listen to the motel at night](art/motel-ambience.mp3). The preview plays each sound once, adds 20 dB and shortens the pauses. **Pause → Ambience** controls these sounds and thunder in both games. The browser saves the setting separately from dialogue when storage is available.

[Web Audio](../src/ambience.js) shuffles a light breeze, a low rolling gust, a whistle past the eaves and a double gust. Each plays once before the next shuffle, with no consecutive repeats. The first gust starts about 1.6 seconds into play. Gusts typically come 11–12 seconds apart, with longer gaps up to 16 seconds. Every gust fades to silence.

A car passes between gusts, with a two-tone honk on alternate passes. Distant zombie moans and horns each recur about every 25 seconds. Thunder and dialogue can shift the timing, but each sound returns within 30 seconds of active play with ambience on. Gutter drips, rain on metal and crickets fill some of the quieter gaps.

For the zombie moan, the game layers a slowed recording from the [infected growls](../public/audio/infected/) over a wavering vowel. Passing cars shift in pitch and direction. Filtering and longer echoes place these sounds beyond the courtyard. In Survival, shelter and open party mics soften the environment.

Run `node tools/check-ambience.mjs` to simulate an hour of timing under different speech and thunder conditions and measure gaps, playback levels and mute controls in offline Chrome. Add `--preview` to rebuild the listening sample with FFmpeg. All sounds work offline.

## Loadout sounds

[Compare the original teammate cue with three new takes](art/teammate-shots.mp3). The first second contains the old synth pulse. The AI teammate now uses the same three pistol recordings as the player. Co-op uses the recording for the slot each teammate fired. Each listener hears those sounds pan as they turn, with less volume and treble at a distance. The comparison uses the game mix without other sounds.

[Hear the rifle reload and brass at 60 fps](art/rifle-reload.mp4). The [rifle cues](../pulp/loadout/rifle-sounds.js) follow elapsed game time. The [mix](../src/audio.js) cuts two separate impacts out of the three existing ElevenLabs `rapid-load` takes and blends in cloth, a low thump and a quieter return to grip. Each shot has a short metallic tick followed by a right-panned piece of the `rattle` recordings with two ringing overtones. This edit uses the existing recordings and spends no additional credits. If you replace those recordings, check the cut points in `edits` against each new take.

The casing impacts share a gain of 0.2 (−14 dB). [Listen to the rifle and casings alone](art/rifle-casings-clean.mp3) or [watch the replay without zombie voices](art/rifle-no-growls.mp4). The [comparison](art/rifle-casings-ab.mp3) opens with isolated clinks, then plays the burst with soft landings at 1 second and muted landings at 4 seconds.

Open **Loadout Study.html**, press **3**, **L** and **M** to listen without the courtyard. Press **L** again to hear the burst. Run `node tools/preview-loadout.mjs --rifle` after building the 3D game to record both manual and automatic exchanges with the game mix.

[Hear all five slots in the courtyard](art/loadout.mp4). The 3D game uses [42 ElevenLabs clips](../public/audio/loadout/) across 14 cues. The generation receipts total 345 credits. The original illustrated game keeps its own pistol and reload cues.

The shotgun pairs an outdoor tail with a second dry report. The first reload request produced three strong shots, so those takes became the report layer and a separate mechanical Foley prompt supplied the reload. The knife combines a swish and a metallic ring, with a short cut sound on contact. For the grenade, a metal rattle leads into the moving sleeve and the burst plays on impact. One burst has one impact sound regardless of how many infected fall. The guns each have a distinct reload, which fades out if the player switches slots.

Run `node tools/preview-loadout.mjs` after building the courtyard to regenerate the video. It runs five short encounters at 30 fps, verifies playback of each new cue, renders the browser's Web Audio mix on the same clock and encodes it with FFmpeg. The isolated test browser switches player dialogue off for the preview. The player's preference in the game is unchanged.

## Generate or replace a sound

Use Node 22.16 or newer. The [sound](../tools/generate-audio.mjs) and [voice](../tools/generate-voice.mjs) generators read `ELEVENLABS_API_KEY` from the project-root `.env.local`. Keep this ignored file private and outside `public/`. Game builds and tests work without a key. Never put the key in a prompt or pass it as a command-line argument.

1. Edit the desired prompt or duration in `public/audio/manifest.json` or a spoken line in `public/audio/nick/manifest.json` or `public/audio/zack/manifest.json`. Leave the existing asset records intact. The generators preserve local files even after a prompt edit.
2. Run a dry estimate. The commands below make no generation requests.
3. Review the plan and obtain approval before spending credits. To execute the reviewed plan, repeat the same command with `--approve-credits N`, replacing N with the exact printed estimate. A different total cancels the run. Use a fresh estimate after interruptions.
4. Run `npm run build` and `npm run build:3d` to include saved clips in both offline pages.

| Command | Result |
| --- | --- |
| `npm run audio` | List missing variations and estimate the cost |
| `npm run audio -- --only hit,kill` | Estimate missing impact sounds only |
| `npm run audio -- --only grunt --regenerate` | Estimate replacement of all grunt variations |
| `npm run audio -- --only kill --variation 2 --regenerate` | Estimate replacement of one take |
| `npm run audio -- --balance` | Read the included credit balance over the network if the key has User Read access |
| `npm run voice` | Estimate the cost of missing lines for Nick |
| `npm run voice -- --character zack` | Estimate the cost of missing lines for Zack |
| `npm run voice -- --character zack --only H2 --regenerate` | Estimate a new take of Zack’s jacket line |
| `npm run voice -- --only A1,B1,B15` | Check the three-part aim joke |
| `npm run voice -- --only B1 --regenerate` | Estimate replacement of one spoken line |

The CLI uses the [Sound Effects API](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert) with fixed durations. It estimates conservatively at the [published rate](https://elevenlabs.io/docs/overview/capabilities/sound-effects) of 40 credits per second. This account’s first 45 seconds cost 450 credits in total, confirmed by the API receipts and the balance change. Future charges can vary.

The [speech generator](https://elevenlabs.io/docs/api-reference/text-to-speech/convert) requires Voices Read and Text to Speech access. It looks up an exact voice name and estimates one credit per character, including delivery cues. Nick’s 64 solo lines used 1,150 credits. Zack’s 64 solo lines used 1,064 credits, including the first four takes. The 40 team recordings used 600 more credits (297 for Nick and 303 for Zack). Check the [current pricing](https://elevenlabs.io/pricing) before approving a new batch.

Generation runs serially, checkpoints the manifest after each file and never retries an ambiguous request automatically. Check usage before repeating a failed request. If interrupted between saving a clip and updating the manifest, the next run preserves the file and warns about the discrepancy. Recovery from a hard stop may require removing `public/audio/generate.lock` once no generator is running.

## Build and verify

Run `npm ci` once. `npm run build:blood` creates the isolated study. `npm run test:effects` builds the study and both games, checks local audio, character selection, nearby partner playback, the voice switch and the three-part aim joke, and captures the spray, wounds, four orbit angles and phone layout in `.test/effects/`. `npm run test:audio` exercises both generators with a simulated API in a disposable directory. `npm run test:voice` checks the saved takes, callback timing and all 20 team exchanges. The co-op test also verifies the downed call and reply on both guest devices. These tests spend no credits.

Run `npm test` and `npm run test:3d` for full offline playthroughs, including touch controls.
