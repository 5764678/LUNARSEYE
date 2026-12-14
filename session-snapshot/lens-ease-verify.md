# Verification log - Ease of use lens (EAS)

Verifier run on 2026-12-13 against https://lunarseye.onrender.com. Scratch, scripts and raw JSON: `/tmp/claude-0/s/394161030896/scratchpad/lens/ease-verify/` (`v0`..`v14`). Report under review (now corrected in place): `/tmp/claude-0/s/394161030896/scratchpad/findings/lens-ease.md`. Method: own Playwright scripts (one page at a time, about 20 page loads in total), own Python on the saved API JSON, own reading of `deployed-src`. Machine shared and software GL: counts, sizes, positions and pass/fail are reliable, wall-clock is not.

Overall: **mostly solid.** 20 of 24 re-measured claims reproduce (most to the pixel or the byte). One claim is refuted (T7 clipboard), one quick fix does not work as written (EAS-5 phone CSS), and a handful of numbers were slightly off. The score of 5.5 is internally consistent and survives the corrections.

## Claims re-derived

| # | Claim | How I re-measured | Result |
|---|---|---|---|
| 1 | Sunlit %: Peak near Shackleton 88.3, de Gerlache-Kocher massif 82.9, Connecting ridge 73.5, de Gerlache rim (Site11) 70.3, Malapert massif 46.4, Shackleton rim 11.4 | Python over `data/compare-all-{0,1,2}.json` (27 sites) | confirmed (also: Earth-visible 0.0 % at Shackleton rim; second-sunniest sorts last) |
| 2 | Connecting ridge longest dark spell 19.7 d = 15 Apr 05:00 - 4 May 21:00 UTC; next 19.6, 19.2, 19.0 d | gaps between the 13 terrain `visible_windows` in the year timeline | confirmed (19.67, 19.58, 19.17, 18.96 d; four within 0.71 d) |
| 3 | Earth outage 24 Jan 10:00 - 6 Feb 02:00 (12.7 d); next 12.5, 12.3, 12.3 | same method on Earth windows (14 windows, 13 gaps) | partly: first two right; third is 12.4 d (9 Jun 13:00 - 21 Jun 23:00), then 12.3 d x4; the spec's "top 4" list was wrong |
| 4 | 78 Tab stops, 33 before `main` (5 nav + 28 sidebar), Play = stop 62, slider = stop 70, 0 skip links | Tab walk from a fresh document, region of each stop | confirmed exactly |
| 5 | Focus ring 2 px #e6eaef, offset 2 px, 15.9:1 on #0b0f14, 16.7:1 on #05070a, no outline-less stop | computed style on all 78 stops; WCAG formula | confirmed (15.91, 16.69; offsets 2 px and 4 px) |
| 6 | PageDown/Space/ArrowDown/End leave `main.scrollTop` at 0 on a fresh load; document 900/900 | key presses, all scrollers listed (aside 2147/856, main 1336/856) | confirmed. Extra: still 0 after a mouse click on text (headless Chromium; a synthetic control page did scroll after a click). Scripted `main.focus()` with `tabindex=-1` then PageDown gives 480 px = max, so the proposed fix works |
| 7 | Wheel over globe: `main` stays 0, globe image changes; globe 752x549 = 64 % of pane (856); wheel below globe +400 | mouse.wheel + pixel compare | confirmed |
| 8 | Phone: swipe from intro +185 px; from globe 0; from centred globe 0 of 150; wrapper `touch-action:none`; globe 390x420 at y=501, no gutter | CDP `Input.dispatchTouchEvent` at 390x844 | confirmed. Chain: canvas auto, DIV auto, **DIV none (inline)**, `.viz-fill`, `.globe` |
| 9 | Phone vertical swipe that starts on the lanes moves the cursor and scrolls the page | CDP swipe on `.track` | confirmed (1 Jan -> 31 Aug while scrollY +105; report: -> 19 Oct, +145; same behaviour) |
| 10 | Time cursor 9.7 h/px desktop, 23.9 h/px phone; 104 days to 15 Apr; keys: arrow 1 h, Shift+arrow / PageUp 24 h; click at the Apr tick -> "2027-04-14 23:59 UTC" while readout says "At 2027-04-15 00:00 UTC" | track width 900 / 366 px; real click at 104/365 of the track; key presses | confirmed (9.73, 23.93, +-21.9 d for +-22 px) |
| 11 | Compare snap-back: unchecking the third of three re-checks the demo trio, URL becomes `/compare` | live clicks + source (`toggle` writes `null` for an empty list; `useSelection` falls back to the trio) | confirmed live and in source |
| 12 | Compare: recommendation at y=657, 91 focusables, 52 Tab presses, pair A "71.3/100 against 50.4/100 for Malapert massif (a clear lead)", cap "10 of 10 max" with 17 disabled, `?site=Haworth` ignored | live | confirmed all |
| 13 | History: 2 site selections leave `history.length` at 2; Back leaves the app; cursor not in URL | live (`about:blank` after Back; cursor moved to 6 Jan, URL unchanged); `router.replace` at `url.ts:41` | confirmed |
| 14 | API down: sidebar error shown twice (header also), "Pick a site...", lanes "Computing the timeline..." for ever, 0 retry controls | `page.route` abort of `/api/**` + source (`overview.tsx:183-190`, `retry: 1` in providers) | confirmed (3 "not reachable" strings: header + 2). HTTP-500 text not reproduced with my own stub body; structure confirmed in source |
| 15 | Site switch collapses `main` 1,336 -> 1,037 px (-299) for several seconds | `main.scrollHeight` sampled every 250 ms | confirmed (299 px, back after about 7 s) |
| 16 | First viewport: 54 controls / 521 words / 98.0 % < 14 px / largest 15 px; answer sentence 13 px bold in an 80-word intro | own text-node walk | confirmed within counting differences (52 / 469 / 98.8 / 15; intro section 80 words, sentence `<b>` 13 px / 700) |
| 17 | Transfer: JS 431 KB / 15 files, fonts 292 KB / 5, API 440 KB (236 + 200); HTML 7.6 KB, intro not in HTML; identical `<title>` | CDP network bytes (unthrottled), `curl` of `/` | confirmed (7,651 B, no intro, no skip link). **Refuted in part:** desktop total is about 2.9 MB because the 1,745 KB colour map loads on desktop too |
| 18 | Phone CLS 0.127; main 139 -> 236 px; topbar `position:static` 79 px; doc height 2,996; 34 of 52 targets < 44 px, all 24 px tall | PerformanceObserver, rects at 390x844 | confirmed (0.128; 33 of 51) |
| 19 | Phone answers 900-1,100 px down ("Time with direct sunlight" / "Longest darkness") | label y positions | confirmed in substance (1,053 and 1,082 on the default site; report 922 / 1,107 measured after a site tap) |
| 20 | Reflow: no horizontal overflow at 320 and 720 px | `scrollWidth` vs `clientWidth` on Overview, Compare, Data | confirmed (Compare ranking table 397 px wide sits inside a scroll container) |
| 21 | Evidence drawer on "19.7 d": 5,235 chars, no dates, Esc returns focus to the number | click + Esc | confirmed (5,236 chars; focus returns to "19.7 d") |
| 22 | No sort/search/filter/percent in the site list; Data page has no export/API link; `/api/v1/sites` 200, `/api/docs` and `/api/openapi.json` 404 | DOM scan, 4 GETs | confirmed |
| 23 | No `prefers-reduced-motion`, no CSS transition/animation, no skip link, one `<title>` | grep of `deployed-src/apps/web/src` | confirmed (only `transform: rotate` on the HUD chevron, no transition) |
| 24 | T7: drag-copy of a table is "one flattened line, no tabs" | selection `toString()` + real Ctrl+C readback | **refuted**: 10 tabs, 4 newlines; the original script ran `.replace(/\s+/g," ")` before logging |

## Quick fixes checked

| Fix | Verdict | Evidence |
|---|---|---|
| EAS-5 phone: `.globe, .globe canvas{touch-action:pan-y pinch-zoom}` | **wrong as written** | swipe from globe 0 px with this rule; 135 px with `.globe div, .globe canvas{...!important}` (OrbitControls sets inline `touch-action:none` on the R3F wrapper div; effective value is the intersection down the chain). Corrected in report and spec css |
| EAS-5 desktop: `enableZoom={false}` + Ctrl/Cmd wheel exception | plausible, not live-tested | listener order on the wrapper/canvas works on paper |
| EAS-6: skip link + focus `main` | mechanism works (PageDown scrolls once `main` is focused) but **on first mount it makes the skip link unreachable** | corrected: focus on route change only (spec patched) |
| EAS-7: `sites=none` | correct and safe | `useCompare` has `enabled: siteIds.length > 0`; "Choose at least one site." state exists (`compare.tsx:494`); `"none"` filters out to an empty list |
| EAS-8: Alt+Arrow = 7 d | harmful risk | Alt+Left/Right is browser Back/Forward on Windows/Linux (not testable headless); binding removed from proposal |
| EAS-12: `.sidebar{min-height:155px}` | works **only if in the initial CSS** | CSS present from first paint: CLS 0.128 -> 0.018; injected after first paint it adds its own shift (0.12) |
| EAS-13: sticky `.topbar` | works | header top = 0 at scrollY 1,200 |
| EAS-14: 44 px ::after hit area | works but neighbours overlap | probes 8 px above/below a 24 px number landed on the neighbouring button/link 4 of 6 times |
| EAS-1: sunlit % in rows from 3 compare calls | workable | about 23 KB gzip per call (444 KB raw), about 2 s server compute each on the free tier; a summary endpoint would be cleaner |
| `.globe{contain:layout paint}` | low risk, unverified | `contain: paint` clips overflow (HUD popovers) |
| Colour rule check | none of the proposals introduces or re-uses a hue against its meaning (focus ring neutral, no new accent colours) | read of `ease-specs.css` against `tokens.css` |

## Score consistency
Heuristic marks sum to 20 of 40 = 2.0 of 4 = 5.0 of 10; the report adds a disclosed +0.5 for keyboard, focus, reflow and Compare strengths = 5.5. No blocker is claimed and 11 majors (10 after the EAS-11 downgrade) fit a middle score. After the corrections the task tally is 2 pass / 1 mostly / 7 partial / 0 fail on desktop, which is slightly kinder than before; 5.5 still stands (5.5-6.0 would also be defensible). T6 is the most generous "pass" (clean only for a named demo pair; an arbitrary pair needs 5 clicks and hits the snap-back).

## Not covered by the report (for this lens)
- **Cold start (30-60 s) on the Render free plan** was not probed; with a 7.6 KB client shell that contains no text, the first impression of a cold visit is a blank page. Highest-risk first-impression case.
- **No task on the Terrain page** (read the skyline min/max, change footprint or slope limits) and no check that the Terrain 3D scene has a keyboard alternative (canvas is `tabindex=-1`, so orbit and marker picking are pointer-only).
- **Error and empty states only exercised on Overview**; Compare, Terrain and Data failure behaviour is untested (Compare disabling at 10 is covered).
- **Window switcher** (Year 2027 / 90 d / 30 d) was not part of any task: does the answer to T3 or T5 change, is the choice remembered, is it obvious.
- **Jargon comprehension** (CALC, DERIVED, Terrain vs Flat, Pareto, dominance) is asserted from structure, with no glossary proposal or a 5-second or first-click test; no real participant, no screen reader, no Safari/Firefox, no real touch device (the report states these as caveats).
- **Time zone**: everything is UTC; a non-expert has no local-time cue, and the 1-minute mismatch between cursor text (23:59) and readout (00:00) is noted but its cause is not traced.
- **Print/PDF or screenshot export** of a view for a report is not considered.
