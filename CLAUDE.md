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
- `src/main.js` everything else:
  - `D` array: the 6 dishes (names, Chinese names, prices, base, meat weight, spice, description, nutrition, allergens, photo)
  - `WHATSAPP` constant: kitchen number, digits only, international format (still empty; ask the owner)
  - App: hero swatch picker, menu filters, cards, dish sheet with exploded view, cart, checkout form, WhatsApp message builder
- `src/hdri.js` Poly Haven studio HDRI (CC0, from @pmndrs/assets) as base64
- `public/photos/` real dish photos cropped from `menu-source.pdf` (low resolution, about 430 px wide; replace with originals from the kitchen)
- `menu-source.pdf` the restaurant's printed menu, source of truth for dishes and prices

## Design decisions

- Light mode only, Apple-inspired: grey stage `#f5f5f7`, white tiles (radius 28px), ink `#1d1d1f`, secondary `#6e6e73`, hairlines `#d2d2d7`. Frosted 52px nav with a hairline.
- Hero picks dishes with round photo swatches (like choosing a finish), dish name and brush name underneath.
- "Chef recommends" uses orange `#b64400`, like Apple's "New" label. Focus rings are blue `#0071e3`.
- Menu cards use CSS subgrid so names, plates, facts and prices line up across a row.
- Brand red `#d0101e` used sparingly: primary actions, prices of attention, the brush-lettered Chinese names. Never as large background fields.
- Type: Onest (UI) + Zhi Mang Xing (Chinese brush names). Self-hosted via @fontsource.
- Each dish is a live 3D plate. "Take it apart" lifts ingredient layers with labels. Every plate has a "Real photo" toggle.
- Copy style: plain, short, sentence case. No em dashes in any copy.
- Use the taste skill for visual decisions.

## 3D rendering notes

- three.js 0.160, ACES filmic tone mapping (AgX was tried; it turns glazes and sauces salmon), studio HDRI reflections, warm back key light, cool front fill, hemisphere light, VSM soft shadows.
- Direct rendering, no EffectComposer. The old GTAO + multisampled half-float chain drew a blank frame on Intel integrated GPUs. Ambient occlusion is baked instead: contact-shadow decals under each pile, and per-piece darkening based on how many pieces rest on top.
- Piling: pieces from all layers are shuffled and dropped onto a mound one by one. Each tries a few spots and settles where it rests lowest on the pieces below (`support()`/`placeAll()`), so stir-fries form heaps instead of floating scatter. Garnish layers (`top:1`) drop last.
- Sauce = glossy pool with a soft meniscus plus a sauced "bed" dome that gives the pile body. Rice = molded dome with 2,800 grains oriented along its surface. Noodles = strands that wander and pile into a nest over a noodle-coloured bed.
- Cameras pull back on narrow aspect ratios (`cam.userData.minAspect`) so the whole plate stays in frame on phones.
- Cards share one offscreen renderer and draw on demand (turn only on hover). Hero and dish sheet render live.
- Models are procedural. The next step is photoreal GLB models, see below.

## Next steps

1. Replace procedural plates with photoreal GLB models: build each dish in Blender (scanned food textures, baked lighting, Draco compression), export to `public/models/<id>.glb`, load with GLTFLoader. Keep the ingredient layer split as separate named nodes so the exploded view keeps working. Keep each model under about 3 MB.
2. Get the kitchen's WhatsApp number and original photos.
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
