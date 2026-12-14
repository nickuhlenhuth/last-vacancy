# Last Vacancy thumbnails

[Game render · 1920 × 1080](last-vacancy.jpg) · [Comic cover · 1600 × 900](last-vacancy-comic.jpg)

Zack holds the shotgun on the left, Nick carries the pistol in the center and Max has the rifle on the right. The clerk and waitress flank the brothers. Punk and Jogger close in from the bottom corners, with the other six infected behind the group.

## Artwork

The [layered game render](last-vacancy.svg) contains 13 named groups with embedded WebP images. Each brother and the title have separate layers. The poses and lettering are baked into those layers. Open it in a browser or use an SVG editor that supports WebP and screen blending.

The source layers use the project's [survivors and props](../../pulp/models), [ten animated infected](../../comparisons/tripo), [motel painting](../motel.webp) and [study shaders](../../pulp/study). The camera and poses were staged for this cover. The near-black outlines and amber and cyan rims separate the faces from the horde. The lettering uses the game's Anton typeface from Fontsource.

The [comic master](last-vacancy-comic.png) is a flat illustration made with OpenAI's built-in image generation. It redraws the game render with heavier ink, more distant zombies and the lettering style of the first issue. The references in order were the game render, [Hold the Line](../brothers/hold-the-line.png), [Survival](../survival.png), the [issue cover](../issue-one.png) and the [three portraits](../../docs/art/survivors-portraits.jpg).

## Export and review

With the project dependencies and Chrome or Playwright Chromium installed, run `node art/thumbnail/export.mjs` from the repository root. This exports both JPEGs from their masters offline and makes 384 × 216 previews in `.test/thumbnail/`. Neither image is loaded by the game.

Review the JPEGs at full size and the previews at phone size. Check that all three faces, the different props and the entire title read clearly. Keep the comic's lower left lettering inside the crop when sharing.

<details>
<summary>Comic cover prompt</summary>

```text
Use case: style-transfer
Asset type: one landscape 16:9 video game thumbnail, full bleed, high resolution.
Re-ink the FIRST image as a spectacular, tense, hand-illustrated cover in the exact style of the game's comic (references 2, 3 and 4). The first image is the actual in-game render to be illustrated. Preserve its cast, their placement, ages, hair colors, outfits, color-coded props, and the big title below. The last image is the in-game portraits for likeness (there the order is Nick, Zack, Max). NO other heroes. These are three adult brothers in their early 30s, a strong family resemblance, warm complexions, sharp determined eyes. In this cover the left to right order MUST be Zack, Nick, Max, just as in image 1. All three are equally heroic and visible, shoulder-to-shoulder looking OUT at the surrounding undead. Give them the urgency and vitality of the comic panel in reference 2. Hands, faces and the separate silhouettes of all three held props must read at a glance.
CENTER foreground Nick has short dark espresso waves, dark eyes and neat dark short beard, brown leather jacket, tan satchel strap, yellow armband, white tee. He is leaning forward and holding only the game's blue-gray pistol with two little yellow stripes, as in the first image. His intense eyes are the focal point. On the LEFT Zack in vivid teal racing jacket with cream yoke and orange stripe, white tee, swept AUBURN hair with golden highlights, short reddish full beard and gray blue eyes, twisting towards the left holding only the reddish wood and black shotgun, its end fully visible. On the RIGHT Max holding only the teal and black rifle angled out to the right, its end fully visible. Max wears the cardinal red M letterman jacket with cream sleeves and navy shirt. His close cropped strawberry-blond buzz cut, green eyes, and distinctive ginger moustache going straight down into a narrow chinstrap with clean cheeks are essential. Fierce determination, brows furrowed, bodies braced, one brother shouting. Keep faces big, handsome, and unobstructed. No hats. No extra props. Keep their hands distinct and anatomically sound.
Surrounded on all sides by surging undead, the glowing-eyed clerk with dirty white shirt and red tie on left, ponytailed waitress in teal on right, horde filling gaps behind them, clawing shadows in bottom corners. Give the figures striking separation from the blue-black rain-soaked motel courtyard under a bolt of forked white lightning, orange firelight, sharp cyan rims, vertical red neon MOTEL sign crowned with an orange star at upper left, distant two-story motel balcony with yellow lamps on right. Punchy graphic shapes, hot amber faces, beautiful heavy pools of black brush ink, razor-thin sharp pen hatching and controlled printed grain. Driving rain, sparks, dramatic diagonal energy, as in reference 2. No gore. No 3D look, photography, anime, empty borders or interface.
Set the exact title "LAST VACANCY" as a single giant hand-lettered line in the lower quarter across the three torsos like image 1. Angle it upward slightly like the real cover in image 4 with ragged slashing edges to the letters. LAST in golden yellow and VACANCY in warm ivory, heavy black outline, thick scarlet drop shadow. Ultra legible on the phone. Keep comfortable margin all around the title. No overlap with faces or props. No other writing except the distant vertical neon MOTEL. No price box, no barcode. Return just this one thrilling widescreen cover.
```

</details>
