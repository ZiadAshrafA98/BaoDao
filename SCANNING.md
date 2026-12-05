# Scanning the dishes in 3D

The website shows every dish as a 3D plate customers can turn. We want those to be the real food, so we're scanning each dish with a phone. It takes about 5 minutes per dish.

## What you need

- A phone with a scanning app. **Scaniverse** (free, iPhone and Android) works well. Polycam and RealityScan also work. Before you start, check that the app lets you export a **GLB** or **OBJ** file without paying.
- The six dishes, plated exactly as a customer receives them: Yuxiang Chicken, Sweet & Sour Chicken, Kung Pao Chicken, Chicken Lo Mein, Bao Dao Hotcracker, Beijing Beef.
- The same plain white round plate for every dish (the Hotcracker in its bowl).
- A table you can walk all the way around, with a plain mat or cloth that isn't white.

## Light

- Soft daylight from a window, or the kitchen's normal lights. No direct sun, no flash.
- No strong shadows across the plate. If one side is much darker, turn on another light.
- Turn off the hot lamps right above the pass: they make glossy sauce flare.

## Plating

- Plate it fresh and scan it straight away, before the sauce settles or the rice dries.
- No chopsticks, cutlery, garnish leaves or props on or touching the plate.
- Wipe the rim: drips show up in the scan.
- Leave at least a hand's width of empty table around the plate.

## Scanning

1. Put the plate in the middle of the table. Don't move it until you're done.
2. In the app, choose the object or "small object" mode.
3. Hold the phone about 30 to 40 cm from the food.
4. Walk slowly around the plate three times:
   - once low, phone at the height of the plate rim, tilted slightly down
   - once at chest height, tilted about 45 degrees down
   - once from above, looking almost straight down
5. Move slowly and keep the whole plate in the picture. Each lap should take about 30 seconds.
6. Let the app finish processing, then check the result: turn it around and make sure there are no holes in the food and the plate edge is round.
7. If something looks melted or has a hole, scan it again. It's normal to need two tries.

## Optional: scan the parts separately

On the website, each dish can "come apart" to show its ingredients. To make that real as well, also scan the main parts of a dish on their own, each on the same white plate: for example the rice on its own, the chicken on its own, the vegetables on their own. Skip this if time is short; the full plate matters most.

## Sending the files

- Export each scan as **GLB** (or OBJ with its texture images), at the highest quality the app offers.
- Name the files after the dish: `yuxiang.glb`, `sweetsour.glb`, `kungpao.glb`, `lomein.glb`, `hotcracker.glb`, `beijing.glb`. Name part scans like `kungpao-rice.glb`, `kungpao-chicken.glb`.
- Send them in a shared folder (Google Drive or similar), not through WhatsApp, which shrinks files.

## What happens next

The scans get cleaned up in Blender (background removed, plate made round and clean, file size reduced to load quickly on phones) and replace the current 3D plates on the website.
