# Issue one artwork

Built-in OpenAI image generation produced the [cover](../../art/issue-one.png), [desk](../../art/desk.png), Survival button panel and three panels for the [opening comic](#opening-comic). The bundled cover and desk use cwebp quality 91 and 87 respectively.

## Opening comic

[Full page](brothers-page.jpg) · [Two-page spread](survival-menu.jpg) · [Phone](brothers-phone.jpg)

The last bus out pulls into the motel lot at 11:58 PM. Nick and Zack give their seats to a mother and her son. The view flips around as the brothers turn to face the horde. Nick shouts back to the driver while Zack holds up the flare.

| Panel | Master PNG | Runtime WebP |
| --- | --- | --- |
| The last bus | [1807 × 870](../../art/brothers/last-bus.png) | [brothers-last-bus.webp](../../pulp/art/brothers-last-bus.webp) |
| Two seats | [2098 × 749](../../art/brothers/two-seats.png) | [brothers-two-seats.webp](../../pulp/art/brothers-two-seats.webp) |
| Hold the line | [1536 × 1024](../../art/brothers/hold-the-line.png) | [brothers-hold-the-line.webp](../../pulp/art/brothers-hold-the-line.webp) |

The captions and the speech balloon stay editable in [shell.html](../../pulp/shell.html). The [book](../../pulp/survival/book.js) loads the art for both builds. The [page styles](../../pulp/survival/style.css) position the lettering relative to the panels. The bus and flare appear only in the comic. Survival still opens in the motel courtyard.

### Build and review

Run these commands from the project root with cwebp and the project dependencies installed.

```sh
cwebp -m 6 -q 88 -sharp_yuv art/brothers/last-bus.png -o pulp/art/brothers-last-bus.webp
cwebp -m 6 -q 88 -sharp_yuv art/brothers/two-seats.png -o pulp/art/brothers-two-seats.webp
cwebp -m 6 -q 88 -sharp_yuv art/brothers/hold-the-line.png -o pulp/art/brothers-hold-the-line.webp
npm run build:3d
npm run build:web
node tools/check-survival.mjs
```

Open **Last Vacancy 3D.html** and click the cover. On a narrow screen choose **Read comic**, then **Menu** to return. Review `.test/survival/spread.jpg` and `.test/survival/phone-comic.jpg`. Keep the bus destination, the child's face, the two brothers and the flare clear of lettering. Nick's dialogue should fit inside the burst at the lower left.

### The last bus

This panel uses the [motel exterior](../../art/motel.webp) as its reference.

Edit the supplied illustrated motel artwork for a new opening scene in a horror comic. Draw this same exact location at the moment the last evacuation bus roars into the parking lot. One single borderless, landscape 2.08:1 widescreen illustration, edge to edge. No captions, speech balloons, frames, branding, borders, or page mockup. Preserve the classic American pulp brush-ink rendering, the geometry of the diagonal motel balcony on the right, slender palms, the red neon vertical MOTEL sign with its little orange star on the left, a sliver of the rusted teal muscle car at the lower left and those pools of wet reflective midnight blue. No zombies yet. No protagonist closeups.

Change the focal point. From a very low three-quarter angle, a battered big old American yellow school bus repurposed for evacuation is sweeping across the center of the lot toward the lower right, bus side and long row of windows visible to us, front grille aimed diagonally toward the viewer. Make it unmistakably a yellow school bus with black horizontal stripes and a dark folding passenger door just behind the front wheel. Punchy warm headlights, red running lights, glossy highlights, wheels carving dramatic rolling white spray, vivid reflections on the wet asphalt. The little black destination strip above the windshield reads exactly EVAC in cream block letters, no other bus lettering. Silhouettes of seated adult evacuees against warm light in the bus windows. The bus fills about 55 percent of the image width from x=30 to x=85 percent with the top of its roof at least one third of the way down the frame. Keep the motel visible, the bus large, the upper leftmost band of sky quiet to allow the game to overlay a caption later. Strong depth and momentum. Diagonal rain, lightning over midnight tropical palms, a distant town glowing red beyond the palms with a few tall pillars of black smoke. Scratchy shadows, forceful black ink silhouettes, restrained Ben-Day dots, sharp rain in white ink, handsome limited colors of golden yellow against black, turquoise, cobalt and scarlet. Hand-drawn vintage horror graphic novel. Absolutely no photo, 3D, margin, crop marks or labels.

### Two seats

The references were the [previous close-up](../../art/brothers/check-in.png) and [the last bus](../../art/brothers/last-bus.png).

Redraw the first panoramic graphic novel illustration to tell a DIFFERENT story beat at the yellow evacuation bus from reference 2. Keep the two brothers’ exact likenesses, costumes and dramatic illustrated style. This is the intense moment when the two brothers give up their seats to a mother and her little boy and choose to stay and face the storm. Show this in one continuous ultra-wide 2.8:1 landscape panel, edge-to-edge, with no lettering of any kind. No frame, no caption, no typography.

Stage a striking CLOSE-UP of the two brothers outdoors in pouring rain in front of the stopped yellow bus. Put both men's expressive heads large in the foreground at opposite sides of frame like bookends, their gazes turned OUTWARD in different directions. On the LEFT Nick in brown first reference, recognizable dark waved short hair, short full dark beard, tan satchel strap, brown trucker jacket, white tee, his resolute three-quarter face is turned toward camera left watching the distant danger, tight brows, jaw set. On the RIGHT Zack with short ginger blond swept waves and ginger short full beard, cool grey eyes, teal jacket with cream and orange shoulder stripes and tan shoulder strap, looking sharply toward the driver offscreen right, jaw tense and speaking with urgency. They are brothers with the same browline and strong features. Neither man looks at the other. Visible wet hair, rain on eyebrows and collars, amber edge highlights on their cheekbones, blue ink shadows. Keep the brothers' eyes 36% down and chins above 68%, both men's identifying jackets visible. No hands needed for the brothers.

IMPORTANT IN THE MIDDLE, in the warmly lit open door of the big yellow school bus behind them, put a dark-haired mother in a muted dark red coat carrying her small boy in a yellow rain hood on her hip UP into the bus. She is turned away from us boarding the bus, the fully clothed little boy clearly looking back wide-eyed over her shoulder at the brothers. One warm oval of light on his small face. Their heads and shoulders form one compact shape clearly visible in the middle third of the panel. Frame this small family with the slim black rails of the bus entry. Warm yellow school bus body, black stripes, rain-streaked windows, and amber cabin lights in the background. The faces of the two MEN are nearest and largest. No other people in the foreground. No zombies here. No face or important visual in the bottom 25% of the illustration where the game will later print a caption.

Match the exceptionally detailed hand-drawn pulp crime comic artwork of reference 1. Bold dry brush black contour, hard planes of warm amber light, thick sculpted shadows with precise pen hatching, distinct sharp eyes at small size. Slanted white ink rain and deep petrol-blue night with a restrained halftone grain. Absolutely no photorealism, vignette, collage, split panels or blank margins.

### Hold the line

The references were the supplied screenshot of the [earlier page](brothers-check-in-page.jpg), [two seats](../../art/brothers/two-seats.png), [Nick](nick-v2.jpg) and [Zack](zack-leather.jpg).

Replace the bottom scene in the first reference with the climactic last stand of Nick and Zack. Deliver just ONE new full-bleed landscape 3:2 image edge-to-edge with NO captions, speech bubbles, page, frame, or book UI. The supplied old page establishes the location and printed American horror comic look only. The second reference is what these two brothers look like in the previous moment. Reference 3 is Nick's costume from front and back, reference 4 is Zack's. Translate the models into the ink style of reference 2.

THE REVEAL. Epic reverse shot ACROSS THE TWO BROTHERS' BACKS at what they see. There are hundreds of undead storming the rain-flooded motel courtyard straight at them. The brothers stand their ground to buy time for an evacuation bus that is already BEHIND the camera and out of the picture. No bus, no other survivors in the image. We are looking slightly up from behind the brothers at waist level. Two large asymmetrically staged silhouettes from mid-thigh up bracket the image at left and right, a wide open space between them filled with the oncoming horde. We must see the luminous red neon vertical MOTEL sign crowned with an orange star in the middle distance, palm trees bending, a rusting teal classic car, the flaming orange wreck on the left and an army of ink-black heads pouring from the walkways of the two-story motel across the right. A huge white lightning bolt rips the turbulent dark blue sky and backlights the running figures. Explosions of white water around their ankles and neon red reflections on the pavement. Give the leading infected faces, ragged clothes, active poses and reaching hands, gaunt discolored skin, blank bone-white eyes. A snarling dead motel clerk in a dirty white shirt with windblown red necktie is at the front of the mob. No gore. The horde streams toward the camera, but only the two brothers are in the foreground.

LEFT FOREGROUND: Nick in tobacco brown trucker jacket with plain yellow armband on right bicep, plain tan shoulder strap, charcoal jeans and short, swept-back wavy dark hair. His BODY is facing away from us into the horde. He has twisted his head to look back over his left shoulder in a fierce, readable three-quarter profile SHOUTING to the bus driver behind the camera. Mouth open, dark beard. A glow of fire on his cheek and coarse rain streaks. He is closest to us. One fist clenched low by his side. The lower left corner should be mostly dark jacket and hip where we will letter the dialogue later.

RIGHT FOREGROUND: Zack is seen from the back in a wide planted stance bracing toward the horde, short swept ginger-blond waves. His brilliant teal racing jacket has a cream yoke, thin orange stripes, and the big yellow-white lightning bolt in a dark roundel across his back just like reference 4, tan strap over right shoulder and small brown leather pouch at hip. Zack's right arm is raised high and out to his right with a blazing RED RESCUE FLARE, unmistakably throwing a spectacular ribbon of scarlet red smoke and a spray of sparks across the top right corner. Crisp, dynamic bent elbow and readable silhouette. The red light rakes over his shoulders. Both heroes are standing firm in the downpour, facing AWAY from us and TOWARD the monsters. Clear space between them. No handholding, no running away.

A beautiful, ferocious ink drawing worthy of an oversized splash panel. Extreme contrast, chunky black brushwork with slender etched highlights and precise pen hatching, rain in white ink, slashes of rich amber and vermilion on deep midnight and petrol blue, razor cyan rim light, restrained Ben-Day print grain. Graphic shapes read at a thumbnail. Match the illustration of reference 2. No photographic rendering, no CGI, no anime, no lettering except the neon MOTEL sign.

## Earlier inside cover

The [earlier page](brothers-check-in-page.jpg) paired a close-up at the office with a chase through the rain. The original drawings and prompts are kept here for reference.

| Panel | Master PNG | Earlier WebP |
| --- | --- | --- |
| Check-in | [2100 × 749](../../art/brothers/check-in.png) | [brothers-check-in.webp](../../pulp/art/brothers-check-in.webp) |
| Escape | [1536 × 1024](../../art/brothers/escape.png) | [brothers-escape.webp](../../pulp/art/brothers-escape.webp) |

The earlier prompts used the [Nick model sheet](nick-v2.jpg), [Zack model sheet](zack-leather.jpg) and a screenshot of the original inside cover. The chase also used the initial check-in illustration. A lettering pass restored the neon sign in the check-in shot.

### Check-in

Illustrate a replacement for just the middle panel in reference 3, now showing BOTH brothers together. Return only the new standalone, full-bleed artwork for this one panel as a very wide panoramic landscape, aspect ratio 2.8:1. No lettering, frames, shadows of paper, captions, type, interface, or surrounding book. The two model sheets (reference 1 Nick and reference 2 Zack) control the characters, and the third reference controls the ink, colors, weather and location.

A tense quiet beat in a hand-inked American crime graphic novel. Outside the motel office on a stormy tropical night, two brothers in their early thirties stand shoulder to shoulder under an awning at the check-in window. They have just heard something behind them and exchange an alarmed, knowing sideways look. Close-up two-shot with a distinct asymmetry. On the LEFT at x=30%, Nick slightly nearer, in three-quarter view facing right, dark eyes cutting to his brother, tight jaw, a crease between brows. On the RIGHT at x=68%, Zack turns back to Nick with raised brow, gray eyes and lips slightly parted. A thin gap of rainy midnight-blue sky, palm silhouettes, the red glow of a vertical neon sign and amber motel lights can be seen between and around them. No other figures. Strong family resemblance, rugged warm olive skin, matching brow line and straight nose. Nick has dark espresso brown swept-back short wavy hair, closely tapered sides, neat short full dark beard, open tobacco brown trucker jacket over white crew-neck shirt with a tan bag strap on his right shoulder. Zack has short swept wavy ginger-blond hair with tapered sides, copper-blond eyebrows, neat slightly fuller ginger beard, cool gray eyes, bright deep teal vintage racing jacket with a cream shoulder yoke and orange sleeve band, white crewneck, plain tan bag strap over his right shoulder. No hats. Damp locks and beads of rain on their faces.

Compose for a horizontal strip. Both whole faces including brows, eyes, mouths and jawlines must sit in the central horizontal band of the image so that it crops well at 2.8:1. Keep their eyes at 43% from the top and chins at 68%, leaving plenty of jacket chest area below for a caption the game overlays. No visible hands. Give them vivid, believable eyes. Distinct expressive brush-pen outlines, bold spotted blacks, angular pools of midnight ink shadow, small scratchboard cuts on the beards, warm amber motel lamp key on cheeks with sharp cyan rims from the storm, slanting rain streaks and restrained newsprint halftone stipple. Flat blocks of rich petrol blue and burnt orange with ivory highlights. A beautifully drawn, gritty, traditionally printed comic panel like the bottom panel of reference 3. Avoid photographic skin, overly smooth 3D rendering, glossy modeling shots, symmetrical posing, anime, typography and decorative edges.

### Escape

Draw the very next scene after reference 4. Replace the bottom chase panel of reference 3, now starring BOTH brothers from reference 4 escaping together. Return only ONE standalone full-bleed 3:2 landscape illustration. The two model sheets (1 Nick and 2 Zack) control their clothes. The open book (3) gives the location only. Match exactly the fresh hand-inked American crime comic art, faces, colors and costumes in reference 4. No page, no frames, no captions, no typography, no speech balloons, no game interface.

An explosive, frozen-in-motion low-angle wide shot. Two brothers sprint toward us through ankle-deep puddles in the stormy parking lot of the two-story roadside motel at midnight. On the LEFT, slightly closer and larger, dark-haired Nick is running hard toward the lower left with his head turned back to his right on the page, urgently shouting for his brother to move. His brown-jacketed left arm reaches back across the middle of the picture and his bare hand is tightly GRIPPING his brother Zack’s blue sleeve just above Zack’s right wrist, pulling Zack along. One simple, very legible rescue gesture. On the RIGHT, Zack in teal, half a step behind Nick, surges forward with a look of alarm and determination, off balance, one knee high. His free arm is pumping backward. Forceful natural running poses. Keep each hand well formed and the forearms distinct. Their jackets fly open and the rain whips across them. Faces unmistakable and large, hair to thigh or knee in frame, dynamic foreshortening. The brothers are the two dominant, warmly lit figures against strong cold blue backlight. Leave the bottom right 15 percent of the picture as legs and splashing water, clear of faces or important gestures.

Through the gap behind them a whole CROWD of dozens of unmistakably undead townspeople in ragged everyday clothes is charging after them, ghostly blue-gray faces, reaching out, backlit by bright car headlamps. A great arc of branching white lightning, silhouetted palms, receding motel balcony and glowing red vintage vertical neon MOTEL sign at upper right, an old rusted teal car and flaming wreck on the left. White ink explosions of water and long red reflections across wet blacktop. No gore. No weapons. No other foreground people.

Nick, on the LEFT, dark brown swept-back short waves, dark brows and neat dark short beard, worn tobacco brown trucker jacket with ONE plain yellow band around his right upper arm, cream-white tee, silver dog tag, charcoal jeans. Zack, on the RIGHT, short ginger-blond swept-back waves, gray eyes and slightly fuller ginger beard, bright petrol teal racing jacket with cream yoke across the shoulders, small round lightning emblem over his left chest and orange arm stripes, white tee, navy jeans. Each has a plain tan satchel strap over his right shoulder, like reference 4. Same strong brows, straight noses, warm olive skin as in 4, brothers around thirty.

Use the same bold expressive pen contours, carved folds, chunky pools of near-black ink, graphic cel-like planes, warm amber highlights against deep petrol-blue shadows and sharp cyan rain-lit rims as reference 4. Fine pen hatching and restrained printed dots on the shadows, dramatic diagonal action, clear readable faces even as a small comic panel. Avoid photographic rendering, smooth 3D, anime or glossy superhero costumes.

### Check-in lettering pass

Edit this exact ultra-wide 2.8:1 illustrated comic strip. Make just one tiny local lettering correction on the empty red sign in the background between the two brothers.

Inside the existing thin red rectangular neon border below the orange star, add the five small warm cream-red glowing neon letters of the English word MOTEL, stacked from top to bottom, each letter upright, one letter on each line in this exact order:

```
M
O
T
E
L
```

The letters fit the existing narrow distant sign and follow its slight perspective angle. Keep the red glow, the orange star and the rain over the letters. No other text.

Preserve the original wide composition, original crop, character designs, precise expressions, gaze directions, poses, colors, fine ink hatching, jackets and every part of the scene outside that tiny sign. Do not zoom or add margins. Output only the same full-bleed panoramic illustration with this one lettering detail corrected.

## Cover

Create a portrait 2:3 full bleed flat graphic novel front cover illustration. Fill the image EXACTLY to the four corners with the printed graphic, straight on, no perspective, no frame, no borders, no mockup, no real book or background. Striking iconic retro American horror comic, extremely polished hand drawn heavy near-black brush inks, scratchy crosshatching, slight distressed analog print texture and offset halftones, punchy tight palette petrol midnight blue and turquoise, bone ivory and scarlet red with hits of amber. Stunning dynamic composition readable as a thumbnail. Enormous, beautifully custom hand lettered pulpy horror masthead occupying the upper third of the page, spanning edge to edge, angled upward with fat black extrusion and battered edges: exact title "LAST" in ochre yellow brush lettering above "VACANCY" in huge warm cream block brush letters with thick red drop shadow. Small vintage cream corner price box top left containing a black skull emblem and "#1" and "75¢". Underneath: terrifying expressive zombie motel clerk in ruined ivory button down shirt, flying scarlet necktie and dark swept disheveled hair, glowing ivory eyes, lunging out from the lower right toward viewer with ONE dramatically foreshortened clawing hand reaching to the bottom left. Detailed contorted face in three-quarter view with deep inky shadows and slashing amber rim light. In the middle distance behind, on the left a vivid vertical red neon "MOTEL" sign topped with a glowing orange star, stormy cyan lightning splits the night, swaying black palm trees, two storey roadside motel with hot yellow lamps, driving rain and silhouettes of the horde on wet glowing pavement. Tiny classic comic barcode box at bottom left. No other text. Absolutely no CGI or photorealism.

## Desk

Wide 16:9 edge-to-edge environment art for a graphic novel game. Straight overhead flat lay of a moody dark, old beat-up wooden motel desk surface in a storm at night, long horizontal wood grain, scratches and subtle old coffee rings. Keep the entire MIDDLE 67% of image completely EMPTY uninterrupted dark textured flat wood surface, so a book can be laid on top later. Extreme left and right edges have a few atmospheric props, partially cropped off. At the far left edge a corner of a folded stained cream paper road map beneath an old brass room key with a vintage elongated red diamond motel key fob marked "13" in ivory on a metal ring in the amber desk light. At the far upper right corner bottom of a clear whiskey tumbler, condensation drips and dramatic diagonal cool blue light from venetian blinds over the dark edges. Lower right corner has a few scattered small splashes of dark blood and the corner of a tilted black and white instant photo of palm trees. Very rich hand-drawn American pulp comic book interior illustration, painterly woodcut strokes and near-black brush pen hatching, restrained fine halftone and printed grit. Highly dimensional dramatic light, cool petrol dark blue shadow vs pool of warm amber from upper left. Low key, deep shadows. No lettering except "13". No book, no characters, no interface, no border.

## Survival panel

[Panel master](../../art/survival.png) bundled at quality 89.

A wide, horizontal 16:9 single action panel for the interior of an original printed American horror graphic novel. Full bleed artwork, no frame, absolutely NO text, captions or speech balloons. Frenzied smash cut to a closeup of two snarling zombies surging toward the reader with outstretched hands, tilted heads and glowing bone-white eyes, faces filling the upper two thirds of the image. Left is the iconic motel clerk, male with dark disheveled swept quiff, scarlet tie and torn ivory dress shirt. Right is a zombie diner waitress, chestnut ponytail flying out to the side, teal uniform, red neck scarf, white cuffs. Dark inky silhouettes of a charging horde visible in the gap between their faces. Graphic background of red-orange sunset with cream radial speed lines, burst of golden light and slashes of rain. Stark near-black shadow shapes, teal bounce light, angular warm bone highlights. Slightly distressed vintage comic ink and subtle halftone screens. Hand-inked, very dynamic and punchy, spot color, readable as a thumbnail. No CGI, no photo, no visible writing.
