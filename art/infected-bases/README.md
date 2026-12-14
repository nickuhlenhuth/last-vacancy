# Last Vacancy · Infected base references

Both characters are playable enemies in the 3D courtyard. See the [rigs, Tripo records and wardrobe plan](../../docs/infected-bases.md).

Use each row as a separate character. For a single input, choose the front. For multiple views, pair the front with the back in the same row.

| Character | Front | Back |
| --- | --- | --- |
| Male · oatmeal tank and long shorts | [Front](male-front.png) | [Back](male-back.png) |
| Female · teal tank and short shorts | [Front](female-front.png) | [Back](female-back.png) |

The four transparent 1024 × 1536 PNGs are the original outputs of the built-in OpenAI image generation tool. The two front views take their facial planes, pale eyes and print treatment from the clerk and waitress drawings. Both characters stand upright with bald scalps and separated fingers to leave room for hair and to keep the hands clear of clothing. The backs of the shirts, shoes and heads are interpretations. The front governs joint placement if the views differ.

## Review

Checked all four images at full size and as small silhouettes. The faces, bare arms and difference in hem length read at about 160 pixels tall. Each figure fits within the canvas. The front and back heights differ by 12 pixels for the man and 3 pixels for the woman at half opacity. The woman's hands sit about 20 pixels farther out on each side in the rear view. The views are drawing guides and may differ in small folds and spots.

## Preparing interchangeable pieces later

These drawings include fitted clothing. Expect to establish the final garment boundaries and rig in Blender. Fit one shared scalp surface per head, then build hairstyles against it. Parent the roots to the head and add motion only where hair hangs free. Match the waist boundary and skin weights across tops and bottoms for each body. Keep a dress as a single option that replaces both. Check each combination in a crouch, reach, turn and fall before using it in the game.

## Generation record

The source images and exact prompts follow in generation order. The shorter shorts revision is the front used in the table. All five calls requested transparency.

### Male front

Input — `../clerk.webp`

```text
Use case: stylized-concept
Asset type: SINGLE transparent full-length front elevation for image-to-3D, Last Vacancy infected male base.
Edit the UPPER LEFT man from the supplied original clerk art into ONE isolated, straight-on, upright neutral A-pose wearing simple base garments. Discard all the other poses and the grid. Keep his distinctive inked horror comic style, human proportions, bone-pale mottled skin, hollow cheeks and baleful ivory eyes. Redraw the entire man in this new pose, bald and free of all work attire. Only ONE man in the whole image.
Design: infected human man about 42, lean working man's build, moderately broad shoulders, wiry forearms, narrow hips, knobby knees, seven and a half heads tall. Natural anatomy. Fully bald scalp with both ears clear, no beard. Planar cheekbones, heavy furrowed brow, warm ivory pupil-less eyes deep in black sockets, long nose, squared jaw, lips drawn back slightly to show a thin row of dirty teeth in a tense restrained snarl. Chin distinct above long sinewy neck. Grimy dry parchment bone-beige skin, bruised umber planes, a few faded scratches and small flat flecks of oxide red at temple and forearms. Intact skin and limbs.
Wardrobe: plain weathered light oatmeal sleeveless cotton undershirt with wide shoulder straps, shallow round neckline, fitted to torso, neatly tucked into plain muted charcoal petrol-blue close-fitting cotton shorts ending just above both knees. Unbroken straight horizontal waistband at natural waist. Bare shins. Plain low dark brown canvas slip-on shoes with thin worn tan rubber soles, bare ankles visible. Just a few sharp compression folds and worn edges. No tie, hair, sleeves, buttons, belt, pockets, dangling fabric, logos, patterns or props.
Silhouette is crucial. Portrait format, head to soles, perfectly frontal symmetrical low A-pose, level shoulders and hips, spine vertical, head level and facing viewer, feet flat shoulder-width apart with visible space between legs, both feet on same baseline. Both arms slope diagonally out and down about 32 degrees away from vertical, elbows very slightly relaxed, palms toward viewer, thumbs on outer edges. Fingers straight but relaxed, separated by clean slivers of air, exactly 4 distinct fingers and one thumb each hand, equal hand sizes, no foreshortening. Large clear space between wrists and hips. No movement, tilt, hunch, or perspective. Fill the height leaving a small transparent safety margin around ALL edges, every fingertip and both shoes fully in frame.
Match the artwork's mature American pulp horror comic finish, sculptural planes in two to three broad cel tones, variable near-black brush contours, sparse fine directional ink hatching and restrained vintage halftone on shadow shapes, soft warm frontal key over skin with subtle cool edge glints at left and a touch of amber on right. Clear legible midtones, high detail at face and hands. No photorealism, no 3D render, no glossy superhero muscles, no green skin. Absolutely transparent outside the silhouette, no floor, shadow, backdrop, text, panels, measuring marks, cut-ins, extra views or other figures.
```

### Female front, initial pass

Input — `../../comparisons/tripo/waitress-standing.png` and `male-front.png`

```text
Use case: stylized-concept
Asset type: SINGLE transparent full-length front elevation for image-to-3D, Last Vacancy infected female base.
Edit image 1, the adult infected woman, into the exact upright neutral A-pose, scale, framing, basic garment shapes and print finish of image 2. Image 2 (bald man) is the technical matching guide ONLY. The sole subject of the output is ONE adult FEMALE zombie, a counterpart to that male base designed to share the same type of rig. Redraw the entire woman from head to soles. Replace her hair and waitress outfit with the plain base layers below. Keep the original woman's vivid inked horror comic character, her ashen bone-pale skin, sharp raised cheekbones and baleful white eyes. Single figure only.
Design: infected human woman about 36, lean sinewy build, natural adult female proportions, narrower shoulders and slighter arms than image 2, natural hips, defined knees, seven and a half heads tall. Plain bald scalp and both ears visible for fitting future hair meshes. Distinct female face from image 1, oval cranium, thin dark arched brows pinched in a scowl, pale ivory pupil-less eyes sunk in black sockets, angular high cheekbones, hollow cheeks, compact nose and tapered jaw. Lips parted slightly to show a thin row of stained teeth in a restrained snarl. A clear chin above a sinewy neck. Dry pale parchment skin with muted cool gray olive undertones, bruised umber planes, a few faded scratches and flat rusty flecks on temple and forearms. Intact skin and limbs.
Wardrobe: ordinary opaque matte faded light desaturated sea-glass teal sleeveless cotton tank top with wide shoulder straps and a modest high round neck, fitted and tucked into plain charcoal petrol-blue close-fitting cotton shorts ending just above both knees. Clearly defined straight horizontal waistband, same position, cut and length as in image 2. Bare shins, plain low dark brown canvas slip-on shoes with thin worn tan rubber soles, bare ankles. Just a few sharp folds and worn edges. No visible midriff. No hair, headband, apron, skirt, sleeves, buttons, belt, pockets, loose fabric, logos, patterns, jewelry, or props.
Keep image 2's exact frontal symmetrical A-pose. Portrait format, level shoulders and hips, vertical spine, head level facing viewer, feet flat shoulder-width apart with space between legs, soles on same baseline. Both arms angled diagonally out and down about 32 degrees away from vertical, elbows very slightly relaxed. Both palms face viewer, thumbs on outer edges. Fingers straight but relaxed, separated by clean slivers of air, exactly four distinct fingers and one thumb on each hand, equal hand sizes, no foreshortening. Large gaps between wrists and hips. No movement, tilt, hunch, or perspective. Fill the height leaving a small transparent safety margin around ALL edges. Keep every fingertip, both shoes and top of scalp fully in frame.
Match the artwork's mature American pulp horror comic finish, sculptural planes in two to three broad cel tones, variable near-black brush contours, sparse fine directional ink hatching and restrained vintage halftone on shadow shapes, soft warm frontal key with subtle cool edge glints at left and a touch of amber on right. Clear legible midtones, high detail at face and hands. No photorealism, no 3D render, no beauty glamour or pinup, no green skin. Absolutely transparent outside the silhouette, no floor, shadow, glow, backdrop, text, panels, measuring marks, cut-ins, extra views or other figures.
```

### Female front, shorter shorts

Input — The initial female front from the previous step

```text
Use case: precise-object-edit
Edit ONLY the shorts length in this single original full-body illustration of an adult female zombie for a 3D modeling reference. Shorten the existing charcoal shorts to MID-THIGH shorts. Raise each leg opening and stitched cuff halfway from its current hem toward the crotch seam to expose the lower half of each thigh, well above the kneecaps. They should look like regular practical mid-thigh athletic shorts, slightly loose through the leg. Retain the original fabric color, texture, seams, folds and same high waistband at the exact same height. Paint the newly visible lower thighs in the same pale, mottled ashen skin tones and restrained stippled ink finish as her knees and shins, with natural thigh anatomy flowing into the existing knees.
Lock every other part of the image: same adult woman's face, bald head, proportions, neck, muted teal tank, arms, palms, five separated fingers on each hand, shins, brown slip-on shoes, frontal A-pose, ankle spacing, linework, lighting, framing, scale and small clear margins above the head and below the soles. Maintain the full 1024x1536 portrait composition, all fingertips and soles visible. Preserve true transparent background and isolated silhouette. No shadow, props, lettering or additional views.
```

### Female back

Input — `female-front.png` after shortening the shorts

```text
Use case: stylized-concept
Edit this exact full-body character reference to its matching BACK VIEW for an orthographic image-to-3D pair. Draw ONE illustration of the identical bald adult infected woman viewed from DIRECTLY BEHIND. Orbit camera exactly 180 degrees horizontally, same height, same centered framing and scale. Freeze all bones in this precise A-pose. The silhouette of this rear drawing should overlay the horizontally mirrored silhouette of the reference. Show only the back of the bald skull, rear of both ears, nape, back of the shirt, backs of arms and hands with fingernails visible, back of shorts, backs of knees, calves, Achilles tendons and shoe heels. No face, nose, chest front, palms or kneecaps visible. Absolutely straight rear view, no turn of head or torso.
Critical matching details: Keep crown at 1% and baseline of soles at 98.7% of portrait composition. Keep the same build and body weight, head size, shoulders, length of arms, waist and leg proportions. Shoulders level, arms angled equally diagonally out and down, wrists level with upper hips and middle fingertips about 56.5% of the image height. Identical separated hands with backs of hands facing viewer and thumbs on OUTSIDE edges. Exactly five digits on each hand (four gently spread fingers with small transparent gaps plus thumb), each fully visible with nails, hands kept far clear of hips. Feet flat, heels shoulder-width apart, toes turned out just slightly as in front ref. All limbs and all fingertips fully within frame.
The same plain fitted muted dusty sea-glass teal cotton tank top, high round back neckline with same broad straps, natural cloth creases at lower back tucked into plain wide straight waistband at 39% height of canvas. The same dark charcoal blue cotton SHORT athletic shorts with a short inseam and narrow stitched hems high above knees, EXACT SAME SHORT LENGTH as input, hem at 54% of total canvas height aligned with finger joints. Lower thighs visible like reference with simple rear center seam, NO pockets. Same low brown slip-on canvas shoes, small heel seams and worn tan rubber soles. Bare ankles. Mirror the placement of the forearm scuff marks in this rear view. No accessories, hair, logos or new features.
Same mature graphic novel linework and palette, same intensity of near-black contour ink, restrained halftone and crisp anatomical cel shading on mottled parchment skin, subtle warm key, faint cool edge glints. Keep identical portrait aspect 2:3, tightly framed full body with small clear margins around head and soles. Single isolated figure on true transparent background. NO additional figures, panels, text, lines, floor, ground shadows or surroundings.
```

### Male back

Input — `male-front.png`

```text
Use case: stylized-concept
Edit this exact full-body character reference to its matching BACK VIEW for an orthographic image-to-3D pair. Draw ONE illustration of the identical bald adult infected man viewed from DIRECTLY BEHIND. Orbit camera exactly 180 degrees horizontally, same height, same centered framing and scale. Freeze all bones in this precise A-pose. The silhouette of this rear drawing should overlay the horizontally mirrored silhouette of the reference. Show only the back of the bald skull, rear of both ears, nape, back of the shirt, backs of arms and hands with fingernails visible, back of shorts, backs of knees, calves, Achilles tendons and shoe heels. No face, nose, chest front, palms or kneecaps visible. Absolutely straight rear view, no turn of head or torso.
Critical matching details: Keep crown at 1% and baseline of soles at 98.7% of portrait composition. Keep the same build and body weight, head size, shoulders, length of arms, waist and leg proportions. Shoulders level, arms angled equally diagonally out and down, wrists level with upper hips and middle fingertips about 56.5% of the image height. Identical separated hands with backs of hands facing viewer and thumbs on OUTSIDE edges. Exactly five digits on each hand (four gently spread fingers with small transparent gaps plus thumb), each fully visible with nails, hands kept far clear of hips. Feet flat, heels shoulder-width apart, toes turned out just slightly as in front ref. All limbs and all fingertips fully within frame.
The same plain fitted oatmeal cream cotton tank top, high round back neckline with same broad straps, natural cloth creases at lower back tucked into plain wide straight waistband at 39% height of canvas. The same dark charcoal blue cotton knee-length shorts with hem just above both knees, hem at 62% of total canvas height with simple rear center seam, NO pockets. Same low brown slip-on canvas shoes, small heel seams and worn tan rubber soles. Bare ankles. Mirror the placement of the forearm scuff marks in this rear view. No accessories, hair, logos or new features.
Same mature graphic novel linework and palette, same intensity of near-black contour ink, restrained halftone and crisp anatomical cel shading on mottled parchment skin, subtle warm key, faint cool edge glints. Keep identical portrait aspect 2:3, tightly framed full body with small clear margins around head and soles. Single isolated figure on true transparent background. NO additional figures, panels, text, lines, floor, ground shadows or surroundings.
```
