# SOLE Studio release verification

## Measurements

One headless Chromium run used SwiftShader software WebGL at 1280 × 800 and device scale 1, with a two-CPU quota. Measurements below came from the development renderer. Texture and geometry counts include resources retained from earlier views.

| View | Draw calls | Triangles | Textures | Geometries |
| --- | ---: | ---: | ---: | ---: |
| Settled showroom | 150 | 87,820 | 9 | 105 |
| Orbit during drag | 151 | 93,280 | 10 | 109 |
| Velocity X in focus | 21 | 30,476 | 11 | 112 |
| Velocity X separated | 24 | 34,316 | 12 | 115 |

Renderer initialization took 503 ms. Twelve scripted pointer movements with animation-frame waits took 2,737 ms. The renderer sampled 5 FPS during this software-rendered drag. Software motion is visibly slow here. These figures do not predict hardware GPU performance or page load time.

Development builds expose the last sample in `window.soleMetrics`. A stationary scene retains the last FPS sample. The production build omits this object. Vite issued a size advisory for the deferred Three.js experience module, 640.21 kB minified and 168.47 kB gzipped. The separate 138.51 kB model loader is requested only when a model URL is configured.

## Footwear geometry

The same initial showroom previously rendered 191,008 triangles in 150 calls. Using a second index range for the four distant models cut the initial triangle count by 54.0% while preserving the draw call count. The drag sample stayed at 5 FPS on SwiftShader. The following counts exclude pedestals, inspection shadows and hidden inserts.

| Model | Previous full | New full | Distant |
| --- | ---: | ---: | ---: |
| Velocity X | 46,574 | 30,468 | 9,232 |
| Court 01 | 35,014 | 34,246 | 7,552 |
| Street 90 | 33,926 | 28,930 | 6,970 |
| Drift | 10,144 | 13,504 | 3,740 |
| Terrain | 34,990 | 32,850 | 8,730 |

The molded slide gained geometry for the footbed and traction ribs. The inspection model keeps that detail. All five GLBs round-tripped through Three.js with named layers, matching index counts and embedded resources. Khronos glTF Validator 2.0.0-dev.3.10 reported zero errors and zero warnings. It noted unused UVs on the two solid-color core meshes in each of the four closed shoes. The live showroom builds the same shapes procedurally. The exported files remain outside the web build.

## Checks

- `npm run build` checks strict TypeScript and produces the static Vite site in `dist/`.
- `npm test` covers navigation math, camera state transitions, idle movement, catalog and image integrity, variant availability, conversion labels, alternative stock, cart validation, undo and persistence in ten tests.
- `npm run test:models` creates an uncompressed GLB in memory. It checks request reuse, independent materials, separation, reassembly, hidden insert visibility, missing groups and a failed request. It also checks the five generated models in both lighting modes, all colorways, finite attributes, index bounds, per-mesh color attributes, distance budgets and restoration after separation.
- `npm run test:browser` exercises the production build in Chromium. It checks picking, dragging, preset and keyboard views, feature selection, layer controls, comparison, slider reset, URL history, reload, material samples, size conversion, stock suggestions, cart persistence, keyboard quantity and removal, undo, demo dispatch, reduced motion, repeated activation, context loss and the image gallery.
- A 390 × 844 touch test checks that the crimson Court 01 model is visible in a composited screenshot. It also checks the purchase bar, tap targets and projected labels. A separate 21-viewport regression check measures the six Velocity X callouts and surrounding controls at full separation. It covers widths from 320 to 1920 CSS pixels, including compact landscape layouts. The desktop and mobile showroom, inspector, layers, Acid Lime annotations, gallery, receipt and materials screens were visually reviewed.

## Before a commercial launch

The five procedural shoes, sample materials, prices, size conversions and stock are fictional. Replace them with approved designs and product data. Test compressed assets, camera framing, touch behavior, GPU memory and frame pacing on physical phones and laptops, including Safari and Firefox. Real Draco, Meshopt and KTX2 shoe files and physical-device profiles were unavailable here. The browser tests use software WebGL. The demo receipt clears local lines without submitting an order. Real fulfillment would require authoritative inventory and pricing, an order service and a payment integration.
