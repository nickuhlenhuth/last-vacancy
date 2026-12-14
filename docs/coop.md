# Last Vacancy · Online co-op

Two or three friends can play Survival on separate internet connections. Use Chrome with WebGL 2. Each person opens the same version of [Last Vacancy 3D.html](../Last%20Vacancy%203D.html) or the hosted site. Solo **Survival** still works offline.

## Start a run

1. Open the book and choose **Online co-op**. One person selects **Host a room**.
2. On a site, **Copy invite** copies a link. From a local file, **Copy code** copies the eight-character room code. Share it privately. Anyone with the code can request a seat.
3. Guests follow the invite and select **Join room**, or enter the code under **Online co-op**. The three seats default to Nick, Zack and [Max](max.md), in that order. Anyone can pick any survivor. Duplicates are fine. P1, P2 and P3 identify players even when they look alike.
4. Guests select **Ready up**. The host waits for everyone they want to invite, then selects **Enter the lot**. New players can join again at the next lobby.
5. Everyone enters with a pistol equipped. The host starts a shared **5-second countdown** automatically. The register opens for purchases when wave one arrives. Click the scene if your browser needs permission to capture the mouse.

![Three players in the lot during the shared countdown](art/coop.jpg)

## Party audio

Press **K** or tap the mic in the upper right to talk. Allow microphone access when prompted. Your mic starts off each time you join a room. You can hear your friends without granting access. A mint mic means enabled and a slashed mic means off. Look beside each name in the lobby, above teammates in the lot or on the **Tab** team panel.

Everyone in the room can hear an open mic regardless of distance, including while shopping, in settings, spectating or waiting for a rematch. **M** and the speaker button mute what you hear, including voice chat. **K** turns your own mic off and releases it. Leaving the room also releases it.

While any mic is on, the party skips recorded survivor lines and conversations. After the last mic turns off, the game follows your saved **Dialogue** setting again. This is the same switch as **Player voice** in solo play.

If the browser blocks the mic, check the site's microphone permission and your input device, then press **K** again. Use HTTPS or localhost for web play. Each speaker sends audio over WebRTC to each other player using the room's connection settings. If one pair can't hear each other, try turning the speaker's mic off and on or use the [optional relay](#connections-and-optional-relay).

## Playing together

- The squad faces the same infected. **Tab** or the skull shows teammates’ health, kills, cash and upgrades. Each zombie has a **1 in 3 chance** to drop cash for the team. Collecting it pays every surviving player $15. Everyone shops independently. Gear, ammo and power-ups go to the person who collects them.
- The game keeps running during shopping and settings. Use **P** or **Esc** for settings. The solo restart and camera-study shortcuts are disabled during a shared run.
- Get close to a downed teammate and hold **E** or the revive button for two seconds. Each rescue has its own 20-second deadline. If both teammates are down, move toward the one you want to help. If your timer expires, you watch a survivor until the run ends.
- When nobody is standing, the host can choose **Back to room** for a rematch. Guests can leave through settings. If a guest disconnects the remaining players keep going. If the host leaves or reloads, the room closes. There is no host migration or rejoining mid-wave.

## Hosting on Vercel

[Play at realitynick.com/zombie](https://realitynick.com/zombie). The personal site adds the trailing slash and proxies the game, assets and optional relay to the Last Vacancy production deployment. Keep browser requests relative to the page so the same build works at the deployment root and under `/zombie/`.

Run `npm ci`, then `npm run build:web`. The deployable site is in **dist/**. For a local web preview run `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist` and open [localhost](http://127.0.0.1:8080/). Invite links use the current site address. For a local preview share the code with another copy of the game.

For a Git-based Vercel project, [vercel.json](../vercel.json) specifies the build and output directory and caches hashed assets. For a static CLI upload, deploy the built **dist/** folder. This keeps Blender sources and study files out of the upload. See [Vercel's build settings](https://vercel.com/docs/project-configuration/vercel-json#outputdirectory) and [CLI upload limits](https://vercel.com/docs/limits#static-file-uploads). The web build compresses models losslessly and fetches them in parallel. The standalone build uses `npm run build:3d` and embeds all the assets.

## Connections and optional relay

The game uses [PeerJS Cloud](https://peerjs.com/server/cloud) for room discovery and WebRTC data channels between the host and each guest. Direct play needs no server keys. Only hosting or joining starts a connection. Use it with trusted friends. Peer connections can reveal network addresses, and the game trusts guest movement and hit tests. Keep the host's tab visible and the computer awake. A hidden host tab can stall the wave.

If a room fails to connect, check that both copies are current and the host is still in the lobby. Try a different host or network. Some routers block direct connections. [PeerJS retired its free relays](https://github.com/orgs/peers/discussions/1172), so the game uses Google and Cloudflare STUN for direct play. A TURN relay can carry traffic between players when a direct connection fails.

To enable a private relay for friends on Vercel, deploy the project with [api/ice.js](../api/ice.js) included. A static upload of **dist/** alone supports direct play only.

1. Create a [Cloudflare Realtime TURN key](https://developers.cloudflare.com/realtime/turn/generate-credentials/). Check the provider's usage and pricing before enabling it.
2. Add `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` to the Vercel project's environment variables. Keep both private. Set `COOP_RELAY_PASS` to a separate random string, for example the output of `openssl rand -hex 16`. Use 16–128 letters, numbers, dashes or underscores. Redeploy to enable the field.
3. Share only the relay pass privately with the other players. Enter it under **Online co-op** before hosting or joining. The [Vercel function](https://vercel.com/docs/functions/runtimes/node-js) checks the pass and exchanges the server key for two-hour credentials. Anyone with the pass can consume relay traffic. Rotate it if shared outside the group. For ordinary direct play, leave the field empty.

## Implementation and testing

The [room code](../pulp/coop/room.js) assigns seats. The [host](../pulp/coop/squad.js) resolves enemy health, kills, pickups, purchases, rescues and wave timing. Each player runs local movement and checks contacts against their visible pose. World updates target 24 per second. Recycled enemies get new spawn numbers so late hits cannot damage the next occupant. Cosmetic physics and weather can differ.

Run `npm run test:coop` to exercise the web build in separate Chrome contexts with local discovery and real WebRTC data channels. For the live discovery check, build both versions and run `node tools/check-coop.mjs --cloud --standalone --latency`. That puts one guest on the local file and the others on the web version. The optional `--latency` flag adds 55 ms of delay in each direction. The test covers invites, capacity, readiness, the shared countdown, starting equipment, shared combat, payouts, individual purchases, rescues, spectating, defeat and a two-player rematch. It runs on one computer. It does not measure latency between households.

The [party audio check](../tools/check-party.mjs) substitutes distinct tones for each microphone and measures the decoded mix in Chrome. It checks permission handling, listen-only players, late joins, guest-to-guest audio, overlapping voices, playback mute, mic indicators, recorded dialogue and cleanup. It does not use your hardware microphone.

For the optional relay check, install a test-only server with `npm install --prefix .test/turn --ignore-scripts node-turn@0.0.6` and run `node tools/check-coop.mjs --relay --latency` after the web build. This forces every connection through a temporary TURN server bound to loopback. It exercises the credential endpoint, including rejection of a wrong pass, with a simulated Cloudflare response. No provider account is used.
