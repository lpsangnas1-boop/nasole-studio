# Delivery phases

- [x] 1. Foundation, scene, five procedural models, responsive framing
- [x] 2. Orbital drag, selection, state and transitions
- [x] 3. Model loading, presets, material variants, hotspots and separation
- [x] 4. Navigation, collection, focus UI and persistent cart
- [x] 5. Lighting, motion, sound, accessibility and layout polish
- [x] 6. Optimization, automated and visual checks, build, documentation

The technical checks and observed limits are in VERIFICATION.md. Production assets, physical-device profiling and commercial checkout remain outside the supplied demo.

## Studio update

- [x] Accessible cart, undo, demo receipt, sizing and sound
- [x] Direct inspection, comparison, browser history, collection and studio materials
- [x] Camera framing, projected controls, technical layers and lighting
- [x] Mobile and desktop layout validation, fallback, tests and updated ZIP

## Footwear modeling pass

- [x] Refine the five lasts, collars, lacing, footbeds, uppers and sole patterns
- [x] Tune surface maps and reduce the cost of the distant shoes
- [x] Render all variants, verify assembly and export portable models

## Opening intro

- [x] Build "Beyond The Surface" 3D 6-layer precision assembly intro with macro camera arc, dynamic studio lighting, telemetry HUD and clip-path editorial reveal
- [x] Add deterministic intro curve unit tests and browser E2E replay/skip coverage

## Group A — 3D Studio Suite

- [x] SOLE Bespoke Lab: 6-zone 3D customizer, shareable `#shoe/<slug>?b=...` URL codec, Custom Lab cart lines & Studio Snapshot PNG
- [x] Studio Lighting (Dark / Daylight Cyclorama) & X-Ray Blueprint Cutaway revealing internal Shank & Core
- [x] Interactive 2.4× Material Loupe with cached textures, specular tilt and direct product launch
- [x] Dual Compare native `<dialog>` and showroom Replay Intro button

## Group B — E-Commerce, Discovery, i18n & AR Suite

- [x] Collection filters (category, EU size in stock, sort), Size Finder (23.0–30.5 cm + foot width) and persistent Wishlist
- [x] Upgraded 3-tab drawer (Cart / Saved / Orders) with promo codes (SOLE10/STUDIO20), Standard/Express shipping, recipient & printable receipts
- [x] Bilingual EN / VI live switching + Open Graph, Twitter Card and JSON-LD Product SEO
- [x] View in AR dialog with zero-dependency ISO QR SVG generator, Scene Viewer intent and staged `/assets/ar/*.glb` downloads

## Group C — Flagship Tabs, Studio Builds & Quick Search

- [x] Fit Finder 4-step interactive shoe advisor with 5-axis SVG performance radar chart and preselected EU size launch
- [x] Studio Builds Gallery (6 curated Bespoke palettes), Bespoke Lab Save Build flow and 4th Drawer tab (`Builds`)
- [x] Drops & Editorial Lookbook with live UTC countdown, persistent Notify me store and direct 3D colorway previews
- [x] Journal & Care matrix for all 4 studio materials, studio policies and live-filtered FAQ accordion
- [x] Command Palette Quick Search (`Ctrl+K` / `/`) with Vietnamese diacritic folding across models, colorways, EU sizes, builds and studio commands

## 3D Optimization Pass (Performance, PBR Realism & Studio Pro)

- [x] Progressive slot construction (`World.ensure`), zero-GC per-frame vectors/raycasters, Vite 8 vendor splitting (`three-vendor` / `gsap-vendor`), Quality tiers (`Auto` / `Ultra` 2.0× DPR / `Eco`) and toggleable 3D Telemetry HUD
- [x] PBR upgrade: 256×256 zero-GC normal/roughness maps, GPU anisotropy up to 8×, woven Carbon Twill shank with clearcoat & iridescence, lazy Dual PMREM EnvMap (Dark + Daylight), Dynamic Accent Rim-Light, selective PCF soft ground shadows and Clay Sculpt mode (`C`)
- [x] 3D Studio Pro tools: Auto-Turntable `Spin 360°` (`T`), 360° `.webm` clip recorder (`MediaRecorder`), and biomechanical `Flex / Stride` simulation (`F`)

## 3D effects

- [x] Toe-to-heel light sweep for color changes, X-ray hologram with a moving scan, pedestal reflection, light shaft, dust and running LED ring
- [x] Adaptive resolution no longer drops while the scene is idle, and leaving X-Ray or Clay keeps the latest color
- [x] Staggered layer separation with edge light and core pulse, intro light wave that raises the pedestals, and regional Flex compression with pressure colors

## Visual realism and smoothness

- [x] Open knit with real relief, pebbled leather, nubuck, foam and ribbed TPU finishes, smoother overlays, laces and collars
- [x] Real shadows for the leading shoe, camera-aware rim and fill light, and a floor reflection in the Dark and Light studios
- [x] Background shader compilation before the intro with a loading mark, which removes the long stalls on first use
- [x] Thumbnails regenerated from the new shoes, and a smaller GLB export
- [x] Refresh the AR files in `public/assets/ar` from the new shoes
- [ ] Check frame rate and memory on physical phones

## Scroll story

- [x] Five chapters for the shoe in front: form, layers, X-ray, stride and a link to the inspector
- [x] Still poses for reduced motion and a text version without WebGL
- [x] Vietnamese letters in the display and text fonts
- [ ] Check the scroll on physical phones

## Sharing and AR for iPhone

- [x] Life-size USDZ models and a Quick Look button for iPhone and iPad
- [x] A page, title and preview image for each shoe, and a Share button
- [ ] Open the AR models on a physical iPhone
- [ ] Set SITE_URL and check a link preview after publishing
