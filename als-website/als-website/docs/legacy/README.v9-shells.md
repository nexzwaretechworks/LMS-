# ALS public website: 3D Education Universe

This is the public homepage for Athena Learning Solutions (ALS). It's a real-time Three.js universe: one central learning globe and three public portal gateways (Student, Teacher, Parent Connect) linked by a learning network. As you scroll, a GSAP ScrollTrigger camera flies through 9 sections, the gateways appear one by one, and the ALS hedgehog mascot flies alongside.

It is a **standalone project**. No portal code (Primary, Middle, High School, Higher Secondary, Teacher, School Admin, Super Admin, Content Creator, Parent) was changed.

## Run it

You need Node 20 or newer.

```bash
npm install
npm run dev       # http://localhost:5180  (5173 is left free for the portals)
npm run build     # production build in dist/
npm run preview   # serve the build on http://localhost:4180
```

`dist/` is a static site, so you can host it anywhere that serves static files. It has two pages: `/` (homepage) and `/student/` (the Student Login gateway).

## Connect the portals: one file

All links live in **`src/config/portals.js`**. Nothing else needs editing.

The public site offers only **Teacher, Student and Parent** logins. Super Admin, School Admin and Content Creator are internal portals: they keep their own separate login URLs in their own applications and are not shown, linked or bundled anywhere on this site. Their entries are kept in `docs/internal-portals.js`, outside the site's source, so they are never built or shipped.

| Setting | What to put there |
|---|---|
| `ALS_BASE_URL` | The one common deployed ALS URL, e.g. `https://als.yourdomain` |
| `LOGIN_ROLES[].path` | Each role's login route on that URL, e.g. `'/login?role=teacher'`. Use only routes that really exist |
| `STUDENT_LEVELS[].path` | The route of each student portal (Primary, Middle, High, Higher Secondary) |
| `STUDENT_AUTH.sessionEndpoint` | The student account API that returns `{ "classId": "class-7" }` for the signed-in student |
| `STUDENT_AUTH.loginPath` | Where a signed-out student signs in |
| `CONTACT` | Public email, phone and address |

A login option becomes a working link **only when both `ALS_BASE_URL` and that role's `path` are set**. Until then it stays visible in the dropdown with a **"Not connected"** badge. Clicking it shows an explanation and does not navigate. There are no fake links, demo logins or simulated sign-ins anywhere.

After editing, run `npm run build` again.

### Student Login: one login for Classes 1–12

There is **one** Student Login and **one** Student Portal gateway. Primary, Middle, High School and Higher Secondary appear on the homepage as information only. They are never separate logins, gateways or choices.

Student Login stays **Not connected** in the dropdown and in the Student section until `STUDENT_AUTH.sessionEndpoint` (and `ALS_BASE_URL`) is set. After that it opens `/student/`, which routes each signed-in student by the class already stored on their account:

- `class-1`…`class-5` → Primary School
- `class-6`…`class-8` → Middle School
- `class-9`, `class-10` → High School
- `class-11`, `class-12` → Higher Secondary

The `classId` format is the one defined in `adminlms/docs/primary-portal-integration.md`. The class always comes from the account session, never from the address bar.

- **With `sessionEndpoint` set:** the gateway asks the account service who is signed in and redirects. If they are signed out, they are sent to `loginPath`. If their level's `path` isn't set yet, the page says so.
- **Without it (today):** `/student/` only says that Student Login is not connected. There is **no manual level picker**.

## Integration status, found during inspection

| Item | Status |
|---|---|
| Deployed portal URLs | **None found** in any repository, config, README or `.env`. Every portal only runs on `localhost:5173` |
| Common URL | You said all portals share one common URL. **It was not provided**, so `ALS_BASE_URL` is empty |
| Role-specific login routing | **Not available.** The Parent portal's common `/login` has a role selector, but for every role other than Parent it says *"This role signs in on its own ALS portal"* |
| Super Admin, Content Creator, Parent | Have `/login` pages, but sign-in is **mock data** (MSW) per their READMEs |
| Teacher, School Admin | **No login screen** in their code |
| Student portals | Only High School has real accounts (Express + PostgreSQL), and its `server/.env` has `OPEN_STUDENT` set, which skips login. Middle has a demo account picker. Primary and Higher Secondary have no login |
| Shared student account service | **Does not exist yet**, so automatic level routing is wired but cannot run |
| Contact details | All contact data in the portals is demo data (`als.example`, `+91 90000…`), so the Contact section shows a neutral "being finalised" note |

All three public dropdown options, and each section's Login button, are therefore currently **Not connected**. That includes **Student Login**, which waits for the shared student account service.

## What's in the project

```
index.html                 Homepage: navbar, login dropdown, 9 sections, footer
student/index.html         Student Login gateway
src/main.js                Smooth scroll (Lenis), ScrollTrigger camera progress, reveals, lazy 3D, fallback
src/scene/universe.js      Orchestrator: renderer, globe, gateways, network, cinematic camera shots, section moods, reveal/highlight, mascot anchor + 3D sparkle trail, adaptive quality, hover/click
src/scene/cosmos.js        Universe backdrop: baked nebula sky + reflection env map, 3 star layers, sun, galaxy, 8 planets and moons, rings, asteroid belt, nebula clouds, light trails, meteors, foreground bokeh; quality tiers
src/scene/gateways.js      The three gateways: Student (cyan ring, symbols), Teacher (violet arch, hologram board, books), Parent (gold house, family lights, heart)
src/scene/campus.js        Floating education campus (lazy chunk): glass hall, spire, tower, library, satellite islands, bridges, holograms
src/scene/post.js          Bloom post-processing (lazy chunk; off on mobile)
src/scene/realm.js         Student Portal learning realm (lazy chunk): the realm side of the Student gateway, four learning planets that open at the equator (Primary, Middle, High School, Higher Secondary) with golden energy streams, nebulae and a light route
src/scene/journey-timeline.js  Timeline and layout of the Student Portal journey, shared by the page and the scene
src/scene/worlds.js        The four illustrative learning campuses revealed on the lower half of each opening planet
src/scene/fx.js            Shared palette, noise and shader materials (planet, ring, atmosphere, portal, hologram, particles, sky bake)
docs/legacy/               Pre-upgrade copies of universe.js, main.js, mascot-flight.js and main.css
src/ui/mascot-flight.js    Superman-style flight: scroll path, spring motion, pose, turns, bank, trail
src/ui/hero-rig.js         Layered 2D rig of the superhero mascot (cape flutter, forward arm, logo-safe flip): the fallback
src/scene/hero3d.js        The rigged 3D superhero mascot: attitude, clip blending, its own transparent canvas
public/models/als-hero.glb 3D mascot (Blender, Draco + WebP, 32 bones, 9 clips, about 47k triangles, 1.07 MB)
public/draco/              Draco glTF decoder (copied from three/examples/jsm/libs/draco/gltf)
tools/hero3d/              Blender build of the 3D mascot: build_hero.py, emblem.png, renders/, viewer.html
src/config/hero-rig.json   Rig layer offsets and pivots (generated by tools/layers.py)
tools/                     Asset pipeline for the superhero rig (Python + Pillow + NumPy)
src/ui/login-menu.js       Accessible Login dropdown (keyboard, Esc, outside click, mobile sheet)
src/ui/icons.js            Inline SVG icons
src/config/portals.js      All URLs, routing rules and contact details
src/student.js             Gateway logic (classId -> level)
src/styles/main.css        Brand tokens, sections, responsive, reduced motion, poster fallback
src/styles/student.css     Gateway styles
public/brand/              Official ALS logo and hedgehog mascot, copied unchanged
public/brand/hero/         Superhero mascot rig layers: cape, body, arm, logo (.webp + .png)
```

**Brand assets** were copied unchanged from the portals:

- `als-logo.png`, from `adminlms/assert/branding/als-official-logo.png`
- `als-mascot.png`, from `High-school/public/brand/als-mascot-transparent.png`
- The `.webp` copies are lossless and pixel-identical (verified).

**Dependencies** (all free and open source): `three`, `gsap` (with ScrollTrigger), `lenis`, `@fontsource-variable/lexend`, `@fontsource-variable/inter`, and `vite` for development. The fonts are the same ones the Super Admin and Parent portals use.

## Student Portal learning journey

After the Student Portal section comes a tall scroll track (`#student-journey` in index.html, about 9.2 screens; 7.8 on phones). Its progress (0..1) drives the journey, set out in `src/scene/journey-timeline.js`:

1. The mascot flies into the exact centre of the Student gateway (it shrinks and fades at the disc); the camera follows.
2. A warp of light streaks peaks as the camera crosses the portal into the learning realm.
3. The camera and mascot visit the four learning planets, in order: Primary (Classes 1–5), Middle School (6–8), High School (9–10), Higher Secondary (11–12). All four share one design. Each is one complete glowing blue globe with a latitude and longitude grid and glowing continents. As the mascot approaches, a gold line lights its equator and ribbons of flowing golden light, with small gold sparks, travel over its surface, following its curve. The planet then opens: it is made of two spherical shell halves with a visible thickness and gold edges. The upper half moves up and back, tipping back to show its dark inside. The lower half moves down and slightly forward. Nothing joins them, and the gold ribbons flow faster while the planet opens and closes. The top of the lower half is a gently domed lawn. A campus rises on it (`src/scene/worlds.js`): a large school (main building, two wings and an entrance tower with a clock, the level sign, a canopy, steps and an ALS flag), landscaped grounds (plaza and path, hedges, flowerbeds, lamps, benches and trees) with soft contact shadows, and that level's own learning zones:
   - Primary: a playground with a slide, ABC and 123 blocks, hopscotch, shapes and a picket fence.
   - Middle School: a telescope, desk globe, atom model, flasks, microscope, a geometry board, a robot and a coding station.
   - High School: a columned building, Newton's cradle, Physics, Chemistry, Biology and Mathematics books, a DNA helix, lab equipment and a board-exam prep stand.
   - Higher Secondary: a building with glass wings, a glass lab with a DNA hologram, Science, Commerce and Humanities zone panels, a business-simulation hologram, and a research desk with an exam-preparation laptop.

   The camera keeps the whole planet framed in the free part of the screen: between the navigation bar and the progress bar, beside the card on wide screens and above it on phones and portrait tablets. Closed, it frames the sphere. Open, it frames both halves with the campus between them. It then moves a little closer to explore the campus, and backs out before the planet closes and the journey moves on. While one planet is open, the others are hidden. The overview card is shown while the planet is open. Cards alternate sides on wide screens and sit below the planet on phones and portrait tablets. They always stay between the navigation bar and the progress bar, scroll inside themselves if a screen is too short, and respect the device's safe areas. A small progress bar names the four levels.
4. They fly back through the realm side of the same gateway and the camera pulls back out of the Student gateway as the mascot emerges.

Scrolling up plays it in reverse. The cards are illustrative only: no real lessons, questions, marks or student data. With reduced motion the scene cuts straight to each planet, already open (no flying, no warp, no opening animation). Without WebGL the cards still appear over the poster. The campuses are illustrations only: no real school, lesson, textbook page, question, account or student data. The realm and its campuses are one lazy chunk (about 15 KB gzipped) placed far outside the main universe, so only one of the two is drawn at a time.

## The flying mascot

The mascot flies as the **superhero ALS hedgehog**: blue and gold suit, orange cape, ALS chest logo. It's a layered 2D rig drawn on a `<canvas>`, built from the approved superhero artwork (`tools/mascot-hero-reference.jpg`). No pixel of the character is repainted or AI-regenerated. The face, eyes, spikes, suit, chest logo and cape are the original artwork, only cut into layers.

**Asset pipeline** (`tools/`, run with `python tools/matte.py && python tools/layers.py`, which needs Pillow and NumPy):

1. `matte.py` removes the white studio background and the floor shadow. Background means bright, low-saturation, slightly cool pixels connected to the image border. Warm near-white fur highlights are kept. Edge pixels get a soft alpha and are colour-decontaminated, so the spikes and the cape hem look clean on the dark site.
2. `layers.py` cuts the matte into four layers at half resolution: **cape** (the flowing part, anchored at the shoulders), **body**, **arm** (the raised arm, pivoting at the shoulder) and **logo** (the white chest disc). It writes `public/brand/hero/*.webp|png` and `src/config/hero-rig.json`. The layers recombine to the original image.
3. `pose_preview.py` renders still poses for tuning angles (optional).

**Rig** (`src/ui/hero-rig.js`):

- **Hover pose:** standing, tilted about 12°, waving. **Flight pose:** the whole figure rotated to about 80°, so it's horizontal, head first, with the legs trailing. The arm rotates about 42° at the shoulder to reach forward past the head, and the cape swings about 55° back to stream behind. The poses blend continuously.
- **Cape flutter:** only the cape is warped. It's drawn in thin strips with a travelling wave and a billow that grow from the shoulders to the free end. Amplitude and frequency grow with speed. The body is never distorted.
- **Turning:** the rig flips horizontally through edge-on (about 0.45 s). When mirrored, the chest disc is drawn un-mirrored on top, so **ALS always reads correctly**.

**Flight** (`src/ui/mascot-flight.js`):

- **Path:** this is scroll-driven. GSAP ScrollTrigger gives a continuous section value. For each section, the 3D scene projects a point beside its subject (the globe or the active portal gateway) and interpolates it along an arc. Without WebGL, layout anchors beside each panel are used.
- **Motion:** a damped spring with an acceleration limit, for a smooth take-off, a cruise, a slight overshoot and a settle. When the scroll stops, the hero **hovers beside the active portal**: upright, waving, with a gentle figure-eight drift, facing the scene. When the visitor scrolls on, it tips forward into horizontal flight again.
- **Attitude:** the body pitches with the climb or dive angle (head up when rising, head down when diving). It turns to face its direction of travel and banks in 3D (`rotateX` from the turn rate, `rotateY` from sideways speed). It dips slightly "into" the scene mid-transition (depth), then comes forward on arrival.
- **Trail:** a soft blue glow with a golden core, behind the body (desktop only). It switches itself off if frames get slow.
- **Never over text:** the mascot sits below the content layer. It also steers out of every visible text panel, the navbar and the open login menu, using its pose-dependent footprint, and shrinks to fit narrow margins. Where a full-width panel leaves no free space (some sections on phones), it fades out.
- **Reduced motion:** no flight, flutter or trail. The hero simply appears, hovering still, beside each section. Without WebGL, it flies between layout positions beside each panel.
- **Tuning:** `POSES` in `hero-rig.js` sets the hover and flight angles. The spring (`k`, damping), the acceleration limit and the turn speed are at the top of `tick()` in `mascot-flight.js`.

## The 3D mascot

When WebGL works, the hero is the **rigged 3D model** `public/models/als-hero.glb`. It was built entirely with free tools: Blender 5.3 run headless, from `tools/hero3d/build_hero.py`. The chest emblem uses the official `als-logo.png`. The 2D rig above stays as the fallback.

- **Rebuild:** `blender -b --factory-startup --python tools/hero3d/build_hero.py -- tools/hero3d/out/als-hero.glb tools/hero3d/renders`, then copy `out/als-hero.glb` to `public/models/`. `HERO_SAMPLES` and `HERO_SHOTS` control the preview renders. `tools/hero3d/viewer.html` (served by `npm run dev`) shows the model with a button per clip.
- **Clips:** Hover, Takeoff, Flight, FastFlight, BankLeft, BankRight, Climb, Dive and Land. The cape has its own 12-bone chain, animated in every clip.
- **Layering:** the model renders into a small transparent canvas inside the same `#flyer` element as the 2D rig. It keeps exactly the same path, text, navbar and login-menu avoidance, and layering (behind the page content).
- **Attitude** (`hero3d.js`): it tilts from upright (hover) to horizontal (flight) and pitches with the climb angle. It rolls about its body axis: face three-quarter while hovering, the side view in flight, plus banking. It turns for real: reversing direction swings it round through a pass toward the viewer, not a mirror flip, so the ALS logo is never mirrored.
- **Clip blending:** Hover and Flight are blended by the flight amount, and FastFlight takes over at high speed. Climb and Dive follow the climb angle. BankLeft and BankRight follow the turn rate and play during reversals. Takeoff plays as a one-shot when it leaves a hover point, and Land when it arrives at one. The cape and flight loops speed up with flight speed.
- **Fallbacks:** the 2D rig is used when WebGL is unavailable, with `?no3d`, in data-saver mode, or with `?hero2d`. It's also used if the model or decoder fails to load, or if the WebGL context is lost later. On a slow connection the 2D hero shows after 12 s and the 3D hero replaces it when it arrives.
- **Reduced motion:** a still 3D hover pose beside each section. It's redrawn only when it turns to face the scene.
- **Cost:** the model is loaded lazily as its own chunk (`hero3d`, about 19 KB gzipped, plus the shared Three.js chunk) and the 1.07 MB GLB. Rendering is one small canvas (pixel ratio capped at 2, or 1.5 on mobile) with 22 draw calls. It doesn't render while the hero is invisible.

## Performance, fallback and accessibility

- **Lazy 3D.** Three.js and the scene are a separate chunk (about 146 KB gzipped). They load after the page is idle. Text and links work before it arrives.
- **No-WebGL fallback.** If WebGL is missing or fails, a CSS poster (globe and rings) is shown and every section still works. Data-saver mode skips the 3D, and `?no3d` forces the fallback for testing.
- **Quality tiers.** Desktop = high, tablet/touch or under 1100 px = medium, phones (760 px and under) = low: fewer stars, dust, asteroids and clouds, smaller sky bake, and no bloom on low. Force one with `?tier=high|medium|low`. The campus and bloom load as separate chunks on the first idle frame.
- **Adaptive quality.** The frame rate is sampled every 2.5 s. Under 45 fps the pixel ratio drops to 1, under 34 fps bloom is removed, and under 26 fps particle layers are thinned. Rendering pauses when the tab is hidden.
- **Reduced motion.** No smooth scrolling, no reveal or float animations, and the camera cuts between sections instead of flying. The scene only redraws when something changes.
- **Accessibility.** The dropdown uses menu semantics, arrow, Home and End keys, Escape, and "Not connected" announcements through `aria-disabled` and a live region. There's also a skip link, visible focus rings and a section rail.
- **3D interaction.** Moving the mouse tilts the camera and the globe. Hovering a gateway highlights it with a label. Clicking flies to its section. Picking is turned off over text and buttons.
- **Portal journey.** Before its section, each gateway is a small, dim ghost. It grows in as the journey reaches it, and is highlighted (brighter portal, ring, glow and network links) while its section is active.

## Spline and Blender: optional manual steps

The scene is built entirely in code, so **no Spline or Blender work is required**. To swap in custom assets later:

1. **Blender gateway or campus models.** Model at about 1 unit = 1 m and keep each model under 20k triangles. Export **glTF binary (.glb)** with *Apply Modifiers* on, and compress with `npx gltf-transform optimize in.glb out.glb --compress draco --texture-compress webp`. Put the file in `public/models/`. In `universe.js`, load it with `GLTFLoader` (from `three/examples/jsm/loaders/GLTFLoader.js`) and add it to the matching `objects[id].group` in place of the procedural mesh. Positions, hover and camera shots keep working.
2. **Spline scenes.** Design in Spline (free plan), then *Export → Code → Vanilla JS* or *Export → glTF*. Prefer glTF, loaded as in step 1, because a second WebGL runtime costs GPU. If you use the Spline runtime instead (`npm i @splinetool/runtime`), give it its own `<canvas>` and only start it when its section is on screen.
3. **The mascot as 3D.** Done: see "The 3D mascot". The 2D layered rig of the approved artwork remains as the fallback.

## Testing done

Tested with headless Chromium (software WebGL) at 1440×900 (desktop), 820×1180 (tablet) and 390×844 (mobile):

- All 9 sections render, with no page errors, and the production build passes.
- **Login dropdown:** exactly three options: Teacher, Student, Parent (no Super Admin, School Admin or Content Creator anywhere on the public site). All three are currently "Not connected", and clicking one explains why without navigating. Arrow keys, Escape and outside click work.
- **Student consolidation:** the 3D scene has exactly three gateways, with one Student Portal. There is one Student section, and no Primary, Middle, High or Higher Secondary login links anywhere. `/student/` shows "not connected", with no picker.
- **Journey:** in each portal section, that section's gateway is the one highlighted. Gateways appear one by one, and the camera transitions continuously.
- **Mascot:** see "Mascot flight test" below.
- Reduced motion and no-WebGL (`?no3d`) both work, with no errors.
- An earlier sideways-overflow bug on mobile was fixed. The portal panels' slide-in used to widen the page.

### Mascot flight test

Driven in headless Chrome with real mouse-wheel scrolling at 1440×900, 820×1180 and 390×844, with WebGL, without WebGL (`?no3d`) and with reduced motion:

- **Superman pose:** between sections the hero flies horizontally (body about 77–80°, arm forward, legs trailing, cape streaming back). It pitches head-up when climbing and head-down when diving (body about 25–100°).
- **Turns:** when the direction changes, it flips through edge-on with a bank of up to about 17°. The ALS chest logo reads correctly facing either way, checked with high-DPI renders of every pose.
- **Arrive and hover:** it decelerates into an upright hover beside the active subject (the globe or a portal gateway), facing the scene. It takes off again on the next scroll.
- **Cape:** the flutter changes frame to frame. Only the cape strips move.
- **Text:** settled positions keep clear of text panels, the navbar and the login menu. Where there is no free space, the hero fades out. In mid-flight it can pass *behind* a panel (it's below the content layer).
- **Reduced motion:** the hero stays still in its hover pose, beside each section. No page errors were found in any mode.
