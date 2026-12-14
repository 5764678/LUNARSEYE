# OWNER'S REQUEST — verbatim (do not paraphrase; this is the contract)

Role & Objective:
Act as a Principal Creative Technologist and Senior Frontend Engineer. Build a single-page NASA Space & Telemetry Showcase web application that merges real-world NASA space data with the ultra-smooth, kinetic, and high-craft aesthetic of an Apple product launch page—featuring a seamless Dark Mode ("Deep Space Obsidian") and Light Mode ("Apple Keynote White") theme system.
Dual-Theme Design System (Strict Token Architecture):
Implement a smooth, animated theme switcher (`transition-colors duration-500`) using semantic CSS variables so both themes look intentional and studio-lit:

* Dark Mode ("Deep Space Obsidian"):
   * Background: `#000000` (primary), `#0E0E11` (elevated bento cards), `rgba(28, 28, 30, 0.72)` (glassmorphic header).
   * Text: `#F5F5F7` (primary headlines), `#86868B` (secondary copy).
   * Borders & Lighting: `rgba(255, 255, 255, 0.09)` 1px hairline borders, top-edge inner specular highlight, subtle cobalt (`#0071E3`) and solar amber (`#FF9F0A`) radial horizon glows.
* Light Mode ("Apple Keynote White"):
   * Background: `#FFFFFF` (primary stage), `#F5F5F7` (elevated bento cards), `rgba(255, 255, 255, 0.78)` (glassmorphic header).
   * Text: `#1D1D1F` (primary headlines), `#6E6E73` (secondary copy).
   * Borders & Lighting: `rgba(0, 0, 0, 0.06)` 1px hairline borders, soft diffused ambient elevation shadows (`0 20px 40px rgba(0, 0, 0, 0.04)`), clean studio daylight gradients.
* Typography: Ultra-tight tracking (`-0.035em`) on massive display headlines paired with crisp monospace (`JetBrains Mono` / `SF Mono`, `font-variant-numeric: tabular-nums`) for live coordinates, distances, and telemetry metrics so numbers never jitter when updating.
* Anti-Slop Rule: Zero cheesy sci-fi HUD clutter, neon grids, or cramped dashboard tables. Every telemetry metric must feel like a curated Apple keynote slide with generous negative space.

60fps Motion & Scroll Choreography (Crucial):

* GPU-Only Animation Rule: Animate strictly `transform` and `opacity` (never animate `width`, `height`, `top`, `left`, or `box-shadow` on scroll). Use `requestAnimationFrame` for all HTML5 `<canvas>` loops and clean up all listeners on unmount.
* Scroll-Linked Storytelling: Use Framer Motion (`useScroll` + `useTransform` + `useSpring` with `stiffness: 100, damping: 30, restDelta: 0.001`) to tie animations directly to scroll progress with weighted, buttery inertia—avoid generic viewport fade-ins.
* Theme-Adaptive HTML5 `<canvas>`: Render a high-DPI (`window.devicePixelRatio`) interactive Canvas featuring orbital trajectory rings, a rotating 3D-projected planetary wireframe/globe, and particle fields that respond smoothly to scroll velocity and automatically adapt stroke/particle colors between Dark Mode and Light Mode.

Page Architecture:

1. Glassmorphic Mission Header: Minimal NASA/Mission wordmark on the left, live ticking UTC mission clock in monospace, smooth-scroll anchor links, a tactile Sun/Moon theme toggle pill, and a live telemetry status dot on the right.
2. Hero Stage (`100vh`): Massive centered headline (e.g., "Telemetry at the Edge of Space.") that smoothly scales down and fades back as the user scrolls, revealing the full-bleed HTML5 Canvas orbital stage underneath.
3. Pinned Orbital Scrub (`300vh` scroll track, `100vh` sticky viewport): As the user scrolls through the `300vh` track, the central Canvas visual smoothly zooms, tilts its orbital plane, and highlights trajectory nodes while 3 sequential keynote callouts glide in and out:
   * Stage 01: Deep Space Network & Telemetry Latency
   * Stage 02: Solar Wind & Magnetosphere Flux
   * Stage 03: Near-Earth Asteroid Trajectory Tracking
4. Telemetry Bento Grid: An asymmetric, high-contrast Apple Bento grid showcasing 4 curated NASA modules with subtle hover scale (`1.015`) and crisp micro-labels:
   * Astronomy Picture of the Day (APOD): Large featured card with high-resolution cosmic imagery (using a reliable NASA/Unsplash space fallback if `DEMO_KEY` rate-limits), title, and date badge.
   * Near-Earth Objects (NeoWs): Live asteroid approach counter, miss distance in lunar distances (`LD`), and velocity (`km/s`).
   * Mars Perseverance Rover: Current Sol, Jezero Crater atmospheric temperature, and active instrument status.
   * ISS Orbital Telemetry: Live latitude/longitude coordinates, altitude (`408 km`), and orbital velocity (`7.66 km/s`).
5. Interactive Mission Switcher: A sleek Apple-style segmented pill control (`layoutId` animated active pill) allowing users to switch between ISS (Low Earth Orbit), Perseverance (Mars), and James Webb (Sun-Earth L2)—smoothly cross-fading the Canvas orbital geometry, accent glow, and telemetry specs.
6. Minimalist Footer: Clean attribution (`Data via NASA Open APIs`), theme toggle shortcut, and understated legal/project links.

Reliability & Execution Requirements:

* Build with React, Tailwind CSS, Framer Motion, and Lucide Icons.
* Zero-Failure Data Layer: Fetch live data from NASA's `DEMO_KEY` endpoints (APOD, NeoWs) and Open-Notify ISS API inside a `useEffect` with an `AbortController`, pre-populated with rich, realistic NASA telemetry state so the UI renders instantaneously at 60fps with zero loading spinners or broken image boxes.
* Output complete, self-contained, production-ready code with zero placeholder comments or truncated sections.

---------------------------------------------------------------------------------------------------
STEP 2 (the owner's follow-up prompt — it will be executed AFTER the build, by independent QA agents and a fixer; builders must write code that survives it)

Role & Objective:
Stop adding new features. Act as a Staff QA Engineer & Apple Human Interface Reviewer. Audit, stress-test, and clean up the webpage code you just wrote so it is bug-free, runs at a locked 60fps, and feels effortless to use.
Step 1: Deep Technical & Visual Audit (Fix Silently in Code)
Inspect every line of your webpage code and fix any of the following issues:

1. Light & Dark Theme Contrast: Ensure zero elements are invisible or stuck in the wrong theme (e.g., white text on `#F5F5F7` light cards, dark borders on `#000000` backgrounds, or `<canvas>` lines disappearing in Light Mode).
2. Scroll & Sticky Pinning Bugs: Verify that parent containers don't accidentally break `position: sticky` on the `300vh` scroll section, and confirm text callouts never overlap or clip on `1366x768` laptops or mobile screens.
3. Canvas & Memory Safety: Confirm the `<canvas>` scales crisply for Retina (`devicePixelRatio`) displays, handles window resizes cleanly, and cancels its `requestAnimationFrame` loop on unmount.
4. NASA API Fallback Safety: Ensure that if NASA's `DEMO_KEY` hits a rate limit or returns non-image data, the UI seamlessly uses the high-res space fallback without broken image icons or layout shifts.
5. Code Cleanup: Remove unused imports, dead variables, redundant CSS classes, and console logs.

Step 2: Real-User UX Friction Check (Send Me a List)
After outputting the cleaned, working webpage code, evaluate the site as a first-time visitor and give me a clear, bulleted list of annoying UX issues you found, covering:

* Scroll & Navigation Friction: (e.g., Is the `300vh` scroll track too long to scroll through? Can users jump straight to data sections?)
* Data & Readability Friction: (e.g., Are space terms like `LD` or `L2` unexplained? Are live numbers updating too quickly to read?)
* Mobile / Touch Friction: (e.g., Are buttons too small to tap, or does hover-only info break on touchscreens?)
* Quick Fixes: Next to each item on the list, include the 1-line fix you recommend if I ask you to apply it.

---------------------------------------------------------------------------------------------------
The owner's one-line instruction that came with the two prompts above:
"orchestrate multiple subagents or other chats to also recheck the colors fonts and also how information is displayed check how easy it is to read is it fun to use is it easy and also how is the animation try to have the animation smooth like a apple Launch video."
