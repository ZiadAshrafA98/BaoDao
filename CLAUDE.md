# Bao Dao 饱到 ordering site

Ordering website for Bao Dao, a Chinese cloud kitchen in Egypt (delivery only, prices in EGP).
No backend: customers build a cart, fill in delivery details, and the site opens WhatsApp with a formatted order message the customer sends to the kitchen.

## Run

```
npm install
npm run dev      # local preview, also reachable from phones on the same network
npm run build    # production build to dist/
```

## Structure

- `index.html` page markup (header, hero, menu grid, how-it-works, dish sheet, cart drawer)
- `src/style.css` all styles. Design tokens at the top in `:root`
- `src/kit3d.js` the 3D kit: procedural textures, geometry, piling, `RECIPES` (one per dish, each a list of ingredient layers), plate, lighting, renderer
- `src/motion.js` the interaction kit, ported from the X n O game (github ZiadAshrafA98/X-n-O): window open/close, phone bottom sheets with drag to dismiss, rolling numbers (`tick`), melting words (`blurSwap`), sliding segmented switches (`seg`), stagger, row collapse
- `src/bag3d.js` the order finale's paper bag. `tools/blender/bag.py` takes the body of the owner's downloaded model (`tools/blender/src/paper_pack_2.obj`, kept out of git, licence to confirm before launch), cuts off its rolled top at 1.62 and grows "Top", a regular paper sleeve standing open from the cut edge (deckled top edge, light crumples). Kraft paper is generated in object space and baked (colour, roughness, normal) for body and sleeve, so it runs on across the join; exported as `public/models/bag.glb` (Draco). In the browser the sleeve is moved vertex by vertex from its open rest shape by `place()`: fold (gussets tuck in, walls flatten onto a plane a little forward) then roll (rolled toward the front, top edge innermost). The order drops in through the open top, then it folds, rolls, presses, and the 饱到 sticker (bent around the roll) seals it; Edit order runs it back open. 饱到 / Bao Dao are printed in the browser onto the Print layer. The camera frames the open bag from a little above. In the browser the sleeve's deckled top is cut straight and the sleeve squeezed to half its modelled height before anything is measured, so the open bag is not a tall tower (roll radius 0.075). Its modelled crumples are pulled two thirds of the way back onto straight walls (and its normal map softened to 0.4), so the open sleeve is as smooth as the body. The camera frames the bag with room around it (1.95 x its height). The seal is the big round 饱到 sticker (cream rim, black face, red steam, Bao Dao; diameter 0.78, about half the bag's width), draped along the sealed shape: its top edge starts up on the face of the roll, it crosses the folded top and its bottom laps over the edge onto the bag's face, above the printed 饱到, so it visibly holds the roll down (the user asked for it round and big, like their real sticker; a label strip was rejected). It settles on with a small press and fade. Copy order text is a full-width tertiary button under Send and Edit. The bag is prepared in the background when the order window opens (`prepBag`: model, textures uploaded, shaders compiled), so Pack my order never waits on it. This Blender install lacks its Draco library (extern_draco.dll), so its export silently writes plain geometry: after every re-export run `node tools/draco-glb.cjs public/models/bag.glb public/models/bag.glb`, which compresses the meshes with the Draco encoder that ships in three.js (edgebreaker; 1.4 MB to 0.69 MB, the rest is the paper textures). The flying dish photos are hidden until their staggered turn (`fill: both`). Renders only while the finale is open.
- `src/main.js` everything else:
  - `D` array: the 6 dishes (names, Chinese names, prices, base, meat weight, spice, description, nutrition, allergens, photo)
  - `WHATSAPP` constant: kitchen WhatsApp, digits only, international format (201032800465, the restaurant's number, the only one the site shows; the footer's WhatsApp icon uses it too, next to Instagram and Facebook @baodao.eg)
  - App: hero swatch picker, menu filters, cards, dish sheet with exploded view, cart, checkout form, WhatsApp message builder
- `src/hdri.js` Poly Haven studio HDRI (CC0, from @pmndrs/assets) as base64
- `public/photos/` dish photos supplied by the owner (2000 px originals, Dec 2026; they replaced the low-resolution crops from `menu-source.pdf`). The site uses the `*-square.jpg` versions: 1200 px square crops centred on the plate, plate filling the frame. `<id>.jpg` is the whole photo at 1600 px.
- `menu-source.pdf` the restaurant's printed menu, source of truth for dishes and prices

## Design decisions

- Light mode only, Apple-inspired: warm off-white page `#f8f6f3`, cards a step darker with a faint red undertone `#f0ebe8` (radius 28px, no shadow), windows on `--sheet` `#fcfbf9`, ink `#1d1d1f`. The header is a floating frosted island; on phones the Order button hides (the bottom order bar does that job).
- Dishes carry `opts` (first is the default, `fee` adds to the price): rice dishes offer noodles +20, dumplings offer chicken or meat. A cart line is `{id, o, q, n}`; a note belongs to one portion, so noting one of several splits it into its own line. Card Add morphs into a stepper; Add in the dish sheet keeps the sheet open. Allergens are tags on every card plus "free from" filter chips. Spice is a word with chili marks. A dish without `model` shows its photo instead of 3D. `build(id, opt)` takes the dish's choice: `noodles` swaps the rice dome for a noodle nest (`toNoodles`), `meat` changes the dumpling wrapper; models are cached per view as `id|opt`. Dumplings are procedural (pleated crescents with vertex-coloured fried bottoms on a matte lace skirt; glossy materials facing straight up mirror the studio light and turn white, so keep flat food surfaces matte).
- Each view caches one 3D model per dish (`cache.hero/card/dish`); never rebuild per render or per filter.
- Hero picks dishes with round photo swatches (like choosing a finish; one row, shrinking on phones). Under them, in this order: brush Chinese name, English name, two-line description, then the price on its own line (large, EGP small), then Add to order and See what's inside. Every line has a fixed height and never wraps, so nothing shifts on a swap; the text block slides out, is repainted only while invisible, and slides in from the side the plate comes from. The 3D stage spans the full browser width. The first plate rises from below; picking another works like a carousel: the plates are a whole view apart, so the old one leaves the frame completely as the new one comes in from outside it (direction follows menu order).
- Card plates: 3D / Photo is a small two-option switch under the plate (dark thumb slides; the photo fades in over the plate). In the dish window the photo and the 3D slide side by side, and Take it apart slides back in when the 3D returns.
- Key light: from (-2.2, 7, -2.4), soft VSM shadow (radius 12, 16 samples, frustum ±3.6). Lower and harder, the plate's raised rim cast a swept shadow with a straight hard edge on the left that read as cropped.
- Footer: notes left, Instagram / Facebook / WhatsApp right on the same line; stacked and left aligned on phones.
- Filters re-lay the grid inside a View Transition (each card has its own `view-transition-name`), so cards glide to their new places.
- Closing a card window: the plate shrinks onto the card's plate (480 ms, soft landing; the card's hover spin is held meanwhile so both plates stop at the same turn), the card's title and details stay hidden (`.m-back`) until it lands, then fade and rise in. The other hero plates are built and uploaded to the graphics card in idle time after load.
- "Chef recommends" uses orange `#b64400`, like Apple's "New" label. Focus rings are blue `#0071e3`.
- Menu cards use CSS subgrid so names, plates, facts and prices line up across a row. Never put `contain: layout` on a card: it breaks the subgrid and the plate covers the title.
- Dish sheet info is a bento grid, one fact per tile with the number as the hero: calories with a bar split by share of calories from protein, carbs and fat; spice; protein, carbs, fat (grams plus share of calories, colour dot matching the bar); meat portion; allergens (peanuts in red). No % daily value bars.
- Real photos are never generated or reshaped to fake a different angle. Consistency comes from cropping, framing and colour matching only.
- Brand red `#d0101e` used sparingly: primary actions, prices of attention, the brush-lettered Chinese names. Never as large background fields.
- Type: Onest (UI) + Zhi Mang Xing (Chinese brush names). Self-hosted via @fontsource.
- Each dish is a live 3D plate. "Take it apart" lifts ingredient layers with labels. Every plate has a "Real photo" toggle.
- Copy style: plain, short, sentence case. No em dashes in any copy.
- Interactions follow the X n O game, same rules everywhere:
  - Easing tokens `--out`, `--spring`, `--spring-soft`. Buttons press to 96%; disabled buttons dim to 40% and never react.
  - Windows spring open (480ms) and close fast (180ms). The dish sheet becomes a bottom sheet under 820px, the cart under 620px (a right-side drawer above). Sheets have a grab handle and drag down to dismiss (past 120px or 30%, or a flick), otherwise spring back; the backdrop fades with the drag. Esc and backdrop clicks close with the same motion; focus returns to the opener.
  - Numbers roll (`.tk`, tabular digits): quantity, prices, subtotal, cart count. Words melt in place (`blurSwap`): Add becomes Added, titles, toggles. Content rises in with a stagger when a window opens or the cart switches between order and form (old content fades out first).
  - Segmented switches slide one highlight; tapping the picked option does nothing.
  - The dish sheet's quantity and Add stay pinned at the bottom. In the cart, minus turns into a red bin at 1, and a removed row folds shut before the rest moves.
  - Fields: soft fill, inset hairline, label floats up on focus or when filled. Errors appear after the first send attempt, then re-check as you type and melt away once fixed; the first wrong field gets a small shake. "Remember my details" is an iOS-style switch.
  - The phone order bar slides up when the first dish is added and away when the order empties. It sits above everything on the page; the toast never takes taps and on phones shows above the bar, not on it.
  - On phones and small tablets the hero's price is centred on its own line and Add to order and See what's inside share the full width in two equal buttons. Card Add (with a plus) and its stepper are 46 px tall on phones.
  - Opening a card (desktop only; phones get the plain bottom sheet): only the card's surface grows, through a clip from the card's rectangle, with the window's content hidden (`.m-hide`) until it is nearly full size, so nothing is ever seen cut off. The window's live plate itself travels: its canvas starts transformed so its plate sits exactly over the card's plate (both projected through their cameras, `platePair` in main.js), and moves home on the same curve as the clip, so there is only ever one plate and no picture to cross-fade (`openWin(d, btn, {card, media, target, live, plate, scroller})`). The plate view (grey stage) stays visible while the text side and controls wait; the text side stays white. A flying picture (`land`) is only the fallback for the photo view. The window is exactly as tall as the plate view (no strip under it); closing runs it back. Never scale the window itself. The dish window's 3D is built and prepared on the graphics card ahead (on card hover, and once after load) so opening never stalls.
  - The plate view's controls share one line: Take it apart on the left, 3D / Photo on the right.
  - Every page load: 饱到 is drawn large in red as vector strokes (the brush glyphs are inline SVG paths, so nothing waits for the font), fills, then glides into its place above the title; only then the nav slides down, and then the hero plate and the rest rise in. The steps run from an inline script at the end of index.html on one clock (Web Animations, each step starts when the previous one finishes, after the first paint), so a slow load can delay it but never put it out of order. The glide measures the kicker's svg, not its full-width row. The 3D is set up once the strokes are drawn (`window.__introGate`; everything after that is transform and opacity, which the compositor runs even while the main thread is busy), and the hero plate waits for `window.__introBuild` so it rises in with the rest of the page, never after it; a 9 s fallback in the head removes `.intro` if anything fails. Any tap, key or scroll skips it. A link to a section (#menu) still gets the intro: the # is set aside so the browser does not jump mid-intro, then restored and scrolled to. With reduce motion on, the same intro plays without movement (饱到 fades in whole, rests, the page fades in). The dish window and its canvas never change size while morphing (no visible scrollbar on desktop; `fit()` only resizes on a real change and redraws at once), and its surface starts in the card's colour.
  - "Take it apart" is a toggle: white frosted glass when off, filled ink with white text when on ("Put it together"), with a layers icon; both labels share one grid cell so the width never changes. The 3D / Photo highlight slides and its labels change colour with it.
  - Windows clip their own corners (`overflow:hidden`); phone sheets extend below the screen with a box-shadow skirt. "Take it apart" is a timed 0.9 s ease in and out, labels fade in one after another.
  - Nothing may be wider than the phone: a real phone zooms the whole page out to fit it (the preview pane does not, so test overflow with `scrollWidth`). `blurSwap` text wraps except inside buttons and links; `html` and `body` clip horizontal overflow.
  - While any window is open the page behind does not scroll (`html:has(dialog[open])`), and scrolling inside a window never passes through. Phone sheets use `height:fit-content` so they hug their content (a window pinned top and bottom with `height:auto` stretches to fill).
  - The finale's receipt scrolls on its own if it must; Send on WhatsApp, Edit order and Copy order text stay pinned under it. A ✕ (top right) appears once sealed and closes the finale, keeping the order. On phones the bag takes the top 28%, the receipt the rest.
  - The toast is a manual popover so it shows above open windows. Copy buttons swap stacked labels in place over a fixed width.
  - Filters: one dish-type chip at a time; free-from chips (peanut, egg, sesame) stack.
  - Checkout ends in the bag finale: "Pack my order" validates, the window opens as the bag scene alone ("Packing your order…"), the dish cards drop into the top of the bag, it presses and the sticker seals it; then the whole scene glides left as one transform (the canvas never resizes; on phones it moves up and scales down) while the receipt is wiped in from the right edge with a clip (it stays `visibility:hidden` until sealed so nothing inside can take focus and scroll the window), followed by the title, receipt, Send on WhatsApp and Edit order, and Copy order text centred under them.
  - "How ordering works" has three small isometric scenes (`.ill`, generated as flat polygons: faces in the card's warm greys, no outlines, red only for the key object), with no floor under them: a dumpling drops into an open takeout box with a red seal, the box squashes and a +1 badge pops; a red pin drops onto a house and a soft ring spreads; the order bubble rises out of a phone, ticks draw in, the kitchen's reply appears. Keep them free of line work. Still under reduced motion. The finale's right side is a receipt: reference, name and phone, address, every line with choice, note and price, subtotal, delivery, total. Edit reverses the seal and returns to the form with items, notes and typed details kept.
- Use the taste skill for visual decisions.

## 3D rendering notes

- three.js 0.160, ACES filmic tone mapping (AgX was tried; it turns glazes and sauces salmon), studio HDRI reflections, warm back key light, cool front fill, hemisphere light, VSM soft shadows.
- Direct rendering, no EffectComposer. The old GTAO + multisampled half-float chain drew a blank frame on Intel integrated GPUs. Ambient occlusion is baked instead: contact-shadow decals under each pile, and per-piece darkening based on how many pieces rest on top.
- Piling uses a height map (2 cm grid) of everything already on the plate: plate profile, sauce pool, sauce bed, rice dome, and every placed piece write their real top surface into it (`hPut`/`hMesh`). Pieces from all layers are shuffled and dropped one by one; each is lowered until one of its own surface points touches the map, then sinks slightly into the sauce (`o.sink`). A piece landing on a slope steeper than about 35 degrees slides downhill first (`slide()`), so heaps taper naturally. Pieces of the main pile never land on the rice (`p.avoid`). Garnish layers (`top:1`) drop last. Noodle strands follow the same map and are capped to a dome shape.
- Sauce = glossy pool with a soft meniscus plus a sauced "bed" dome that gives the pile body. Rice = molded dome with 2,800 grains oriented along its surface. Noodles = strands that wander and pile into a nest over a noodle-coloured bed.
- Cameras pull back on narrow aspect ratios (`cam.userData.minAspect`) so the whole plate stays in frame on phones.
- Cards share one offscreen renderer and draw on demand (turn only on hover). Hero and dish sheet render live; the hero's idle spin draws every other frame. Pixel ratio is capped at 1.5 and the key light's soft shadow map is 1024 with 12 blur samples (2048/20 cost the GPU most of each frame).
- Models are procedural. The next step is photoreal GLB models, see below.

## Next steps

**Start with `docs/NEXT.md`**: the owner's full change list in phases, with the reference photos and video in `docs/refs/`.

1. 3D models are built in Blender 4.3 (`C:/Program Files/Blender Foundation/Blender 4.3/blender.exe`), driven by Python in background mode, never by clicking the UI. `tools/blender/dish.py` builds a dish (rigid-body physics for the pile), `tools/blender/export.py` bakes colour and contact shading and exports `public/models/<id>.glb` (Draco). `kit3d.js` loads the GLB when one is listed in `GLB` and falls back to the generated plate otherwise. Done: Kung Pao. Scanning the real dishes (`SCANNING.md`) is still an option for later.
2. Get the kitchen's WhatsApp number and original photos. Photo brief so the set matches: all six shot straight down from directly above, same plain white round plate, same neutral light-grey surface, soft daylight from one side, plate filling about 85% of a square frame, no props or chopsticks over the food, at least 2000 px square.
3. Arabic version with a language toggle and RTL layout.
4. Kitchen to confirm nutrition values and allergens (current values are estimates).
5. Code-split three.js so the menu text paints before the 3D loads. Add a low-power fallback (photos) for weak phones.

## Before launch: legal

- Privacy notice for Egypt's Personal Data Protection Law 151/2020: what's collected (name, phone, address), that orders go through WhatsApp, that "remember my details" stores data only in the customer's browser.
- No third-party trackers or session replay. If analytics are added, use a cookieless option and say so in the notice.
- Fonts and libraries are self-hosted (done). Check licences of any 3D assets or textures (prefer CC0).
- Nutrition and allergen info labelled as estimates until confirmed. Peanut warning on Kung Pao Chicken.
- State whether prices include VAT and service. Delivery fee is confirmed on WhatsApp.
- Accessibility: keyboard access, focus states, alt text, reduced motion (in place; re-test after GLB swap).

## Before launch: security audit

Remove unused packages, check git for secrets, update dependencies, environment variables for any config, debug mode off, no exposed files in dist, security headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy) on the host, HTTPS only.
User input only goes into the WhatsApp message via `encodeURIComponent` and is escaped with `esc()` wherever it is shown; keep it that way. No backend, so rate limiting, auth, admin routes and DB access are not in scope until one is added.
