## D. Apple comparators (only what I actually read)

What I fetched on 2026-12-13, and what I took from each:

1. **Apple Human Interface Guidelines, Motion** (https://developer.apple.com/design/human-interface-guidelines/motion, read via the `.md` variant, in full). Quotes: "Add motion purposefully"; "Make motion optional"; "Aim for brevity and precision in feedback animations"; avoid adding motion to UI interactions that occur frequently; "Let people cancel motion"; "maintaining a consistent frame rate of 30 to 60 fps typically results in a smooth, visually appealing experience"; let people customise the visual experience for performance or battery life. visionOS-only notes (avoid sustained ~0.2 Hz oscillation, use fades to relocate objects, never rotate a virtual world) do not apply to a flat web page.
2. **WWDC23 session 10158, "Animate with springs"** (Apple Developer, transcript read through WebFetch). mass = 1; stiffness = (2 pi / duration)^2; "bounce" runs -1..1 and defaults to 0 when unsure (about 0.15 is a small bounce, 0.3 is noticeable, be cautious above about 0.4). Springs are the only curve that stays continuous for both the static case and an initial velocity; retargeting a spring keeps its velocity; an ease-in-out "jerks to a halt" when it is interrupted mid-gesture; be careful with linear for movement. The damping formula in the extracted text was garbled, so I did NOT copy it: I use zeta = 1 - bounce and c = 4 pi zeta / duration (my derivation, checked numerically in `spring-table.mjs`).
3. **The AirPods Pro product page assets** (https://www.apple.com/airpods-pro/ plus `/v/airpods-pro/t/built/styles/overview.built.css`, 965 KB, and `/v/airpods-pro/t/built/scripts/overview/main.built.js`, 881 KB; the iPhone and MacBook Pro overview stylesheets as cross-checks). I downloaded them to `/tmp/claude-0/s/394161030896/scratchpad/lens/motion/apple/`, treated them as untrusted data, and only grepped them.
4. **Motion (motion.dev) docs, "React scroll animations"**: `useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 })`, which is exactly the owner's scroll-spring. I computed it: zeta 1.5 (over-damped), 0 % overshoot, 90 % of travel at 645 ms, settled to 2 % at 1066 ms.

What I could NOT verify and therefore do not cite: UIScrollView deceleration-rate constants (the Apple doc page is JavaScript-rendered and its `.md` variant returned 404).

### What Apple's own page does (counted by grep, not recalled)

| Fact | AirPods Pro | iPhone / MacBook Pro | Use for LUNARSEYE |
|---|---|---|---|
| Workhorse easing | `cubic-bezier(0,0,.5,1)` (decelerate) x2 | x5 (iPhone), x1 (MacBook Pro) | adopt as `--ease-decelerate` (90 % of the travel in 71 % of the time) |
| Overshoot "pop" curves | `(.3,2,.5,1)` x2 (peak 1.25), `(.34,2.16,.64,1)` x1 (peak 1.31), `(.33,1,.68,1)` x1 | - | only for small badges; I use a spring instead (+8.7 % on markers) |
| JS easings | easeBoth `(.42,0,.58,1)`, easeIn `(.42,0,1,1)`, compass `(.25,.1,0,1)` | - | `--ease-standard` = easeBoth |
| JS springs | `{stiffness:100, damping:20}` (zeta 1.0, no overshoot) and `{duration:.5, bounce:0}` | - | the page springs are critically damped; no bounce on large things |
| Hover / colour feedback | `100ms linear` (12 uses) | - | `--dur-instant` 80 ms linear |
| Fades | `opacity 400ms ease-in-out` x8 | - | fades 160-480 ms |
| Tokens | `--motion-duration-long:320ms`, `--motion-delay-medium/short/rapid: 80/40/20ms`, `--staggered-delay:.15`, `--staggered-opacity-duration:.9`, `--staggered-translate-y-duration:.7`, `--frame-transition-duration:200ms` | - | the page really is token-driven; so should LUNARSEYE be |
| Reduced motion | handled in CSS (`animation:none`) AND in JS (`matchMedia`) | - | same two layers |
| Compositor hints | `will-change` 25x (opacity/transform only), `position:sticky` 6x | - | will-change only on persistent movers |
| Media | 15 `<video>` tags, 0 `<canvas>` in the HTML | - | Apple's "launch-video smoothness" on the web is video + CSS reveals + scroll keyframes, not live WebGL |
| 360-degree viewer drag | `friction {x:.95, y:.95}`, `acceleration .1`, `minVelocity .5`, `maxVelocity 20` | - | the same 0.95 constant as three's OrbitControls; I did not trace whether Apple applies it per frame or per second |

Two things matter for this app. (1) The feel the owner wants is mostly **restraint plus continuity**: one decelerate curve, a small set of durations, springs that settle without bounce, and nothing that cannot be interrupted. LUNARSEYE has none of that vocabulary, not a worse version of it. (2) Apple's page gets its smoothness partly from pre-rendered video. LUNARSEYE cannot do that for data views (real SPICE numbers must stay live), but a scripted time-based intro can sit on top of the live scene (choreography 1 below).
