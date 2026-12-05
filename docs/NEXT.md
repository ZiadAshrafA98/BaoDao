# Next pass: the owner's change list

Read with `CLAUDE.md`. The owner is on a tight credit budget: work in phases, check each phase in the browser, commit and push it before starting the next, and keep tool calls lean (no repeated full-page screenshots, no re-renders in Blender without a reason).

## References (`docs/refs/`)

- `bag-front.jpg`, `bag-front-wide.jpg`: the real delivery bag. Kraft brown paper, top folded over and crumpled, closed by a round sticker (饱到 in white brush type on black with a red cloud motif, "Bao Dao" small underneath). Printed in black on the front: 饱到 in large brush type, "Bao Dao" in brush script, and a phone icon with 01032800465.
- `dumplings-steamed.jpg`: 10 dumplings in a round black takeaway bowl with a clear lid. Pale wrapper, crescent shape, pleated along one edge.
- `dishes-overhead.jpg`: pan-fried dumplings (golden-brown bottoms with a lacy crisp "skirt" lattice between them), steamed rice in its own bowl, sweet and sour chicken (dark glossy mahogany coating, not orange; carrot slices cut into flower shapes, red pepper, onion, sesame), and plain soy-brown thin egg noodles.
- `plates-overview.mp4`: overview of several real plates; the ground truth for later 3D refinements. No ffmpeg on this machine: pull frames with Blender (load it as a movie image, step frames, save PNGs).

What the references change:
- The real food comes in round black plastic takeaway bowls with clear lids. **Decided: the 3D keeps white plates** (presentation); use the references for how the food looks, not the packaging.
- Rice and the main come in separate bowls; the noodles option is its own bowl too.
- Phone numbers: the bag prints 01032800465, but **decided: the site uses only the WhatsApp number +20 11 20776630** (`201120776630`) for orders and anywhere a number is shown. `WHATSAPP` in `src/main.js` is already set.

## The list, in phases

### Phase 1: UI only (no 3D work) — DONE
All of items 1 to 13 are in. Not done in phase 1: the Bencho component ports (none were needed for the items), and a full device test of the flicker fix (cards no longer move on hover and are paint-contained; the 3D models are built once per view and reused).
1. Colour and surfaces: warm off-white page background instead of pure white; menu cards and raised panels a slightly darker soft grey with a faint red undertone, separated without heavy borders or shadows; brand red only on primary actions, active states and key brand accents.
2. Nav: redesign the top bar to feel more refined. On mobile, drop or simplify the top-right `Order 0` counter, since the floating bottom bar already does that job.
3. Hero: plate glides up and settles instead of popping in, and switching dishes feels guided. **Fix the layout jump**: lock the hero action area so price or name length never moves `Add to order`. Show a short dish name plus a one-line description or ingredient hook before the action. Keep the current bold first-screen type.
4. Cards: tapping a card morphs it into the detail sheet (shared-element), not a separate overlay. The card's Add button morphs in place into a `- 1 +` stepper. **Add to order inside the sheet keeps the sheet open.**
5. Allergens: tags on every dish (peanuts, soy, gluten...), and allergen/diet filter chips in the existing chip row (chips, not a search box).
6. Spice: replace the dots with explicit Mild / Medium / Hot labels plus chili icons.
7. New item: **10-piece dumplings**, chicken (default) or meat, with a small understated `New` tag. Price and nutrition: ask the owner.
8. Cart: on desktop a floating panel with equal margins from the top, right and bottom edges and rounded corners. On mobile the sheet hugs its content and sits at the bottom; dragging up never shows the page underneath (add an overscroll skirt), and tune the scrim, handle and button physics.
9. Notes per item: a note can be attached to one item. If 4x of a dish has a note on 1, the cart splits it into `1x dish + note` and `3x dish`.
10. WhatsApp: done, `WHATSAPP` is `201120776630`. Show that number wherever the site gives a contact.
11. Performance and flicker: dispose geometries/textures that are no longer shown; park the render loop when nothing is moving or visible (the hero loop currently runs while visible even when idle); fix flicker in lower sections and state changes on desktop and mobile.
12. Motion polish: subtle scroll-linked depth (gentle parallax) and a few restrained micro-interactions.
13. Splash intro on first load, brief and smooth.

### Phase 2: 3D — DONE (except 17)
Dumplings are built procedurally in `kit3d.js` (`dumplingGeo`, `dumplingPlate`), not in Blender: smooth dough reads right from shape and vertex colour, so Blender's bake adds little. Chicken and meat differ by wrapper tone. Rice dishes show a noodle nest when the noodles option is picked (`toNoodles`, works on the Kung Pao GLB too). Item 17 waits for the kitchen's photos.
14. Leave the existing six models alone for now (later: refine against `plates-overview.mp4`).
15. Build the dumplings in Blender with `tools/blender/` (chicken default, meat variant): pleated crescents, pan-fried golden bottoms with the lacy skirt, as in `dishes-overhead.jpg`.
16. Rice vs noodles: when a rice dish is switched to noodles (+20 EGP), the plate shows noodles instead of rice.
17. Real photos: replace the low-res PDF crops with sharp photos (the owner to supply).

### Phase 3: the bag finale — DONE
`src/bag3d.js` builds the bag (crumpled kraft canvas textures, printed front, two-hinge folded top, sticker). The cart's last step is "Pack my order": dish cards drop in (clipped at the bag's opening), the top folds, the sticker presses on, then Send on WhatsApp / Edit order. Edit unseals and returns to the delivery form with everything kept (`draft` holds typed details even when "remember" is off). The bag shows the brand only, no phone number.
18. After the customer confirms their items and details, the ordered dish cards gather and drop into a 3D kraft paper bag (match `bag-front.jpg`: folded top, round 饱到 sticker sealing it, printed front). The bag folds shut and the sticker seals it.
19. From the sealed bag the customer can still go back and edit everything: add dishes, change quantities or rice/noodles, edit notes, change details. Nothing is lost; ideally the bag unseals back into the cart.
20. Then the WhatsApp handoff with the full order text.

## Components the owner wants as references (Bencho, MIT)

Slide to confirm, Rolling counter (odometer digits), Label input (floating label with a notched outline), Create menu (pill that morphs into a panel). The originals are React + framer-motion; **this site is plain JS**, so port the behaviour and keep their tuning and comments rather than adding React. Map their tokens to this project's (`--ink`, `--card`, `--bg`, Onest). The owner will paste the sources again in the session that builds them. Natural homes: slide to confirm for the final send, the rolling counter for quantities, the label input for the delivery form.

## Brand copy

饱到 (bǎo dào) is the brand's own mark, printed on the bag and the sticker; keep it. It reads as "full, arrived", a pun on the name. 饱足 or 大饱 are not needed.
