# Architecture

Vite builds a static client. Strict TypeScript modules separate data and local commerce from DOM views and WebGL. No server application or payment integration is required.

- The catalog owns product identity, geometry profiles, variants, stock, camera and component metadata.
- The scene owns a rotating shelf with individually counter-rotated mounts. Independent model pivots allow a selected mount to advance along the camera axis. A camera controller owns framing and OrbitControls. DOM annotations use projected world positions.
- A state machine gates the intro, orbit, inspection, parts, transitions and fallback. Time-based damping and one interruptible camera transition prevent competing input. Use GSAP for coordinated reveals.
- The same product panel and cart store operate in the static-image fallback. Persist validated variant and EU size lines, deriving prices from the catalog.
- Procedural models are replaceable stand-ins. Use local assets with documented rights. Normalize geometry at load and enable separation only for verified component groups.

## Module map

| Location | Responsibility |
| --- | --- |
| index.html and src/styles | Semantic navigation, campaign, controls, responsive inspector, gallery and native dialog |
| src/main.ts | Bind events, manage shoe URLs and scroll restoration, coordinate the state machine and drive visible frames |
| src/core | Transition guards, motion preferences, renderer lifecycle, asset cache and optional glTF path |
| src/world | Procedural lasts and fabrics, materials, lighting, platform, product mounts and software rendering |
| src/controllers | Orbital physics, pointer capture, camera, part transforms, occlusion and color selection |
| src/data | Typed products, variant stock, hotspot anchors, prices and validation |
| src/ui and src/commerce | DOM presentation, opt-in audio, cart persistence and validation |
| public/assets | Local thumbnail images and notices, plus decoder files staged by scripts/decoders.mjs |
| tests | Node unit tests and two Chromium integration harnesses |

## Lifecycle

The initial HTML includes the lead WebP. The 3D module loads asynchronously. The scene creates original stand-ins synchronously and can upgrade them individually as model files arrive. Each upgraded model has its own material clones. Missing optional models keep the current shoe available. A fault during WebGL startup or context loss switches to the image gallery.

The main state sequence is LOADING → INTRO → SHOWROOM → TRANSITION_TO_FOCUS → PRODUCT_FOCUS. Reduced motion goes straight from loading to the showroom. Detail and exploded views return to product focus. Back reverses the focus transition, restores the previous scroll position and returns keyboard focus to the originating control. ERROR_FALLBACK can enter the same product UI. A native modal dialog traps focus for the cart.

Position is tracked in continuous product steps. The shelf converts each step to 2π divided by product count, counter-rotates each mount, and changes height and scale by alignment with the camera. A focused mount advances independently. Its base lowers outside the viewing area so the outsole can be seen. Reparenting is unnecessary. The camera uses an off-axis projection to reserve inspector space. OrbitControls runs only during independent inspection. Preset transitions interpolate spherical coordinates so opposite viewpoints do not pass through the model.

## Inspection and commerce

- Each inspection pushes a single history entry. Comparing designs replaces the active slug. The entry stores the selected color and previous scroll position. On return the original control gets focus when it still exists. A direct deep link closes to the showroom.
- `Viewer.ts` coordinates projected pins, keyboard controls and the product panel. Numbered callouts share actions with the panel buttons. `CameraController` measures the control bars before framing the model. Mobile uses a shorter drawing surface above the purchase panel. The ground dial and contact shadow fade on rotation toward the outsole.
- `ProductControls` separates verified groups using their saved origins and offsets. Hidden shank and core inserts appear during separation. Each procedural layer owns its tint, with shared texture maps. Selecting a layer attenuates the others. Procedural shoes change color behind a light front that travels from toe to heel. Supplied GLBs and the software path blend by layer, spaced by 45 ms.
- `Sizing.ts` maps the EU stock keys to the requested display units. The cart always persists EU values. Its dialog checks the clicked element and pointer coordinates before a backdrop dismissal. The undo state and simulated receipt stay local to the open drawer.

## Scroll story

`src/core/story.ts` turns a scroll position into camera angles, layer separation, X-ray and stride. It has no side effects, so each moment looks the same in both scroll directions. `src/ui/Story.ts` measures the chapters, smooths the position and switches the text. `Experience.setStory` applies a moment to the shoe in front, and `transition` starts or ends the inspector from it.

`#home` is sticky inside `#journey`, so its own position is not the top of the page. Use `scrollToSection` for links. Links that would pass several chapters jump instead of scrolling. With reduced motion each chapter is a still pose. Without WebGL the chapters are plain text.

## Sharing and AR

- `scripts/share-pages.ts` copies the built page to `/shoe/<slug>/` with metadata for that shoe. The copy first moves to the matching `#shoe` address, so the app keeps a single router. `shareUrl` builds these links, and a custom build follows as `#b=`.
- `scripts/usd-scene.js` writes USD for Quick Look. It draws each shoe from 90 directions to keep only the visible sides of its faces, then groups faces by occlusion, since the preview material has no vertex tint. `scripts/usdz.mjs` packs the result. AR models use the first colorway at life size.

## Rendering budget

- The GPU path uses Three.js physical shoe materials with sheen or clearcoat and separate roughness and normal maps. PMREM filters an original five-panel studio environment, with RoomEnvironment as a fallback. Directional lights, hemisphere fill, ACES filmic tone mapping and sRGB output complete the rig. Soft procedural contact shadows stay on the platforms. Where quality allows real shadows, only the leading shoe casts and receives them, and the map is redrawn only when something moves. No bloom or full-screen artistic effects are needed.
- Static metal parts and shoe surfaces are merged by material. Repeated marks use instancing. The drawing buffer adapts to frame time, device pixel ratio and capability. The scene redraws on change and suspends rendering off screen or when the document is hidden.
- Shoe parts share a few shader variants: soft with sheen, coated, and plain. `ShaderWarmup` compiles them in the background before the intro, and the hologram shortly after, so the first inspection does not stall. Brand bars pulse while the page waits. Opening a shoe early skips the wait.
- `World.aimLights` keeps the rim light behind the inspected shoe and raises the fill light when the camera leaves the key light's side, so the heel and outsole stay readable.
- `ShoeEffects` patches the procedural shoe materials once for the color sweep and the X-ray hologram. It never edits material colors for the hologram. Supplied GLBs use the earlier transparent X-ray finish.
- Opening and closing move each layer on its own curve from `layerTravel`, outer layers first out and last back. The slider still sets one shared value. Edge light and a pulse through the shank and core accompany the separation.
- Flex runs in the vertex shader. Foam compresses under heel, midfoot and forefoot loads, the shoe bends behind the ball of the foot, and a matching depth material keeps the shadow aligned. Pins and picking use the shape at rest, so opening Technology stops Flex. Supplied GLBs and software rendering keep the simpler whole-shoe motion. Reduced motion shows one loaded pose.
- `Atmosphere` adds the light shaft, dust and floor halo as small additive meshes. `FloorMirror` renders only the lead shoe at half resolution into its pedestal, or into the studio floor in Dark and Light, after its programs compile in the background. Both follow `effects` in the quality settings. That is off for Eco, for software rendering and for Auto on devices with four cores or fewer.
- The showroom redraws at up to 30 frames per second while dust moves. Reduced motion keeps every effect static and redraws only on change. `FrameMeter` drives adaptive resolution from frames that follow a draw, so idle time does not count as slowness.
- SwiftShader and llvmpipe use a lighter vertex-lighting approximation for procedural surfaces and a reduced-resolution, single-sample buffer during orbit motion. The settled view returns to antialiased native resolution up to 1×. This path retains actual geometry, raycasting and camera interaction.
- Projected DOM annotations use local anchors, world transforms, perspective projection, viewport limits, pairwise spacing and ray occlusion. The panel lists every feature even when a pin is hidden.
- On final page exit the app disconnects observers, stops animations and disposes geometries, material maps, controls, decoder workers, environment and render targets. A browser back/forward cache entry retains its live scene.
