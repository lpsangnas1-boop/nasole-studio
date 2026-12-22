# NASOLE.® — Beyond the surface.

An interactive 3D concept footwear flagship showroom by **Nas**, built with vanilla Three.js, GSAP, strict TypeScript and semantic HTML. Features a 6-layer 3D assembly intro, PBR 256×256 anisotropic materials, Dual PMREM Dark/Daylight studio lighting, Clay Sculpt & X-Ray cutaway modes, Bespoke Lab 6-zone customizer, Fit Finder 4-step advisor with 5-axis SVG Radar, Studio Builds gallery, Drops & Lookbook, Journal & Care FAQ, Quick Search (`Ctrl+K`), bilingual `EN / VI` switching, and offline-QR AR preview. All designs, stock, USD prices and EU sizes are portfolio concept demonstrations with no real payment or order service.

## Run

Use Node 22.18+ or Node 24 with npm. From this directory run

```sh
npm ci
npm run dev
```

Open the Vite URL in a modern browser. Development and build scripts stage local Draco and Basis decoders from the pinned Three.js distribution. Serve from the origin root over HTTP or HTTPS. Opening the HTML as a file bypasses module loading.

```sh
npm test
npm run build
npm run preview
```

The build checks strict TypeScript, then emits a static site in `dist/`. The WebGL chunk is deferred. The GLTF loader and compression helpers load only for products with a model URL.

To run the optional integration checks after building, use the system Chromium at /usr/bin/chromium, set CHROMIUM to a browser executable, or run `npx playwright install chromium`.

```sh
npm run test:models
npm run test:browser
npm run test:story
```

The first harness creates a GLB fixture in memory and uses Vite on loopback port 5179. The second serves the production output on loopback port 4173 and tests the showroom, cart, mobile touch, fallback and transitions. The third checks the scroll story on port 4176. The three can run at the same time. Set CAPTURES to a writable directory for PNG captures.

## Publish

Set `SITE_URL` to the public address when building, for example in an uncommitted `.env` file or in the settings of the host. Vercel and Netlify addresses are detected. Link previews need this address, because social networks ignore relative image paths.

```sh
SITE_URL=https://example.com npm run build
```

The build adds a page for each shoe at `/shoe/<slug>/`, with its own title, description and image. Serve `.usdz` files as `model/vnd.usdz+zip`. AR needs HTTPS on a phone.

## Explore

- Scroll down from the showroom for the story of the shoe in front: every angle, its layers, an X-ray and one step. Select a numbered layer to open it in the inspector. Skip to collection passes the story.
- Swipe or drag horizontally, use the arrow keys or choose a segment below the showroom. Inspect opens the featured product directly. View all 5 leads to a gallery of two lead products and three supporting designs on desktop. Select a swatch to preview another color or click the card to inspect it.
- In the inspector, drag to orbit, pinch or scroll to zoom, and use the arrow keys for fine rotation. Keys 1–6 select lateral, medial, front, heel, top and outsole. Key 0 resets the camera. The arrows beside the product number cycle through designs while keeping the camera direction and current layer separation.
- Technology links each numbered annotation to the feature list. Exploded view reveals the carbon shank and two-density core in the four closed shoes. Drift uses four layers. Pick a part in the scene or panel to emphasize it and see its material. Move the slider to zero to reassemble.
- Shoe links use `#shoe/<slug>`, e.g. `/#shoe/street-90`. Back and Forward navigate the inspector. Reload restores the model and current color from that history entry. A copied URL opens the model with its default color. Escape dismisses the dialog, detail or active mode before leaving the inspector.
- Select EU, US or UK sizing. Conversions are illustrative men's sizes. Selecting an unavailable size offers an alternative color where possible. The purchase bar stays visible while the product details scroll. The Size button jumps to the grid.
- Cart lines use EU stock and local storage. If storage is blocked, changes last for the page session. Undo restores the last removal while the cart stays open. Complete demo order displays a temporary receipt and clears the local cart. It makes no purchase, payment or shipping request.
- About includes interactive knit, foam, carbon and rubber samples. The image gallery, feature descriptions, material samples, buying panel and cart also work without WebGL2. Reload to retry 3D after context loss.
- Idle rotation starts after 22 seconds. Reduced motion disables automatic movement, the intro and animated transitions. Sound starts off and uses Web Audio after opt-in.

## Replace a stand-in

1. Supply an original or properly licensed, static, optimized GLB. Put it in `public/assets/models/`. Prefer embedded textures. For external glTF files keep relative buffers and textures beside the file. Keep artwork attribution in the asset register below.
2. In `src/data/products.ts`, set the product's `modelUrl` to an origin-relative URL such as `/assets/models/velocity-x.glb`. An object spread around a call to `shoe(...)` supports per-product overrides. The current catalog omits URLs to avoid speculative requests. A failed request leaves the matching procedural shoe in place.
3. Use Y up, toe toward negative X, lateral side toward positive Z and an origin at the root. Adjust `orientation` in XYZ radians before normalization. The loader centers X and Z, sets the lowest point on the pedestal and scales the longest horizontal dimension to 3 scene units times `scale`. Keep the root transform at identity when exporting.
4. Map glTF material names to `fabric`, `panel`, `trim`, `laces`, `foam`, `rubber`, `accent`, `mark` and `lining` in `materials`. Unmapped materials keep their original colors. Use white or neutral albedo for tinted surfaces. Color changes retain the original maps. Update the palettes, available sizes, prices, copy and stock. Product IDs must stay unique and stable.
5. For separation, export four distinct direct children of the glTF scene named exactly `Upper`, `Insole`, `Midsole` and `Outsole`. Set vertical offsets in `explosion` in scene units. Omit that property for a single mesh. The control also checks the actual model for four populated groups. To expose the two hidden inserts, supply additional direct children named `Shank` and `Core`, with matching offsets. Hide these groups in the assembled pose.
6. Set each hotspot's XYZ coordinates relative to the normalized, centered, sole-level pivot. Calibrate with the lateral, top and outsole views. Optional hotspot targets use the same space. Camera vectors and product preset overrides specify viewing directions relative to the target. Check occlusion with each view and each silhouette.
7. Supply matching transparent images in `public/assets/thumbnails/`. The base URL is the first colorway. Append `-1`, `-2` etc. before the WebP extension for later variants. Use the current 840 × 520 aspect ratio. Keep fallback images available independently of the WebGL path. For the procedural shoes, `npm run render:thumbnails` redraws all 15 images. `npm run export:models` refreshes the AR files in `exports/`, and the next build copies them to `public/assets/ar`. Each shoe has a GLB for Android and a USDZ for iPhone and iPad. The thumbnail command also redraws the link previews in `public/assets/share`.
8. Repeat the checks above, then review the result on target mobile and desktop GPUs. For a substantially larger catalog, group the products into smaller orbits and adjust platform spacing.

## Asset register

- NASOLE procedural footwear geometry, contact shadows, weave and grain maps, platform markings, icon paths, WebP thumbnails and synthesized sound were created for this demonstration. There are no third-party footwear models, photographs or music.
- Anton and Inter Variable come from Fontsource, under the SIL Open Font License 1.1. Local notices are in `public/assets/licenses/`.
- Three.js and its RoomEnvironment, loaders and controls use the MIT license. Meshoptimizer is distributed with Three.js under MIT. Google Draco and Binomial Basis Universal decoder files use Apache 2.0. The staging script copies them from Three.js for offline runtime access.
- GSAP and ScrollTrigger are npm packages under the [GSAP Standard License](https://gsap.com/community/standard-license/). Vite, TypeScript and Playwright are development tools. Dependency versions are pinned in the lockfile.

See ARCHITECTURE.md for the scene, state and rendering decisions. See VERIFICATION.md for measured performance, test coverage and limits.
