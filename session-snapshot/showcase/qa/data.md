# QA report: NASA API fallback (area: data)

Build under test: `app/dist` (production preview, CSP meta active), Chromium via Playwright 1.63, deviceScaleFactor 1. No files in `app/` were edited. All scripts, raw JSON and screenshots are in `qa/data/` (`lib.mjs`, `scenarios.mjs`, `unmount.mjs`, `mixed.mjs`, `stale.mjs`, `instant.mjs`, `cache.mjs`, `prov.mjs`, `retry.mjs`, `longtab.mjs`, `dot.mjs`; results `scenarios.json`, `d-*.json`, `m-*.json`; shots in `qa/data/shots/`). Servers I started (preview 4391, dev 5391, patched preview 4392) are stopped.

## Verdict

The fallback layer itself is solid: in 71 mocked scenarios plus 12 cache/storage scenarios there was **no broken image, no horizontal overflow, no app-originated console message, no page error, no CSP violation, one APOD and one NeoWs request per load, and the status dot never claimed more than the cards did**. The bundled image and the pre-populated state render with the first paint.

What is not true is the "CLS 0.0000 / same box sizes" claim: card heights change by up to 20 px on desktop and 43 px on phones when real data replaces the pre-populated state (details below). They are small and mostly off-screen at arrival, but they are measurable. There is also one honesty bug (NeoCard) and a few smaller ones. Ranked list at the end of each section; fixes marked "verified" were built into a patched copy (`qa/data/patched`, not `app/`) and re-measured.

## 1. What passed (evidence)

| Check | Result |
|---|---|
| APOD: 429 JSON, 429 text/html, 503 plain text, 404 JSON/HTML, truncated JSON, 200 HTML (captive portal), empty body, `[]`, `null`, `{}`, missing explanation, bad date, `http:`/`javascript:`/`data:` image URL, media_type video (with and without thumbnail), video thumb 404, media_type other, image 404 / 200-HTML / empty / corrupt / 12 s slow (> 10 s decode timeout), API timeout (8 s), offline | Always the bundled "Helix Nebula" image, caption "Reference image", header "Partly live" (or "Reference"), popover gives the right reason ("rate limited", "service answered 503", "returned an error page", "request timed out", "network is unreachable", "today's entry is a video"). 0 broken images in all. |
| APOD odd content: 280-char title, HTML/script in title and explanation, unicode/RTL/emoji, 4000x300, 300x4000, 16x16 live images | Text is escaped (no injection), box never overflows, `object-cover` fills the fixed box. |
| NeoWs: 429, 503 text, 404, truncated JSON, `{}`, HTML 200, timeout, offline, 0/1/12,345 objects, 4,500.2 LD / 123 km/s, tiny values, long names, hazardous, missing approach time | Fallback record labelled "Reference" with correct reason, or live card; no overflow; "object" vs "objects" correct. |
| ISS: wheretheiss 429/503/404/malformed, both feeds down/hung/offline, string coordinates, lat out of range (rejected), missing/odd altitude and velocity (falls back to nominal) | Modelled track, "Modelled" chip, never "Live" unless a fix parsed. |
| Status honesty (programmatic) | For all 71 scenarios: header label == level derived from the three card chips; popover lines == card chips; screen-reader `role=status` text == visible label; pulse only when "Live". 0 mismatches. |
| Pre-populated state | With every API request stalled forever: first-contentful-paint at 180 ms (desktop) and 456 ms (390x844, 4x CPU throttle) already contains the h1, APOD title, and all 51 numerals non-empty (`.tnum` empty count 0); 0 progressbars / aria-busy / skeleton / spinner / "Loading" nodes; 0 broken images; CLS 0. With the bundled fallback JPEG held back 4 s the card shows the dominant colour + LQIP (`shots/instant-lqip-1366.png`), no broken box. |
| Mixed content (https origin, dist served as `https://showcase.test` through route interception) | `window.location.protocol` is `https:`; the app made **0** requests to `http://api.open-notify.org`; wheretheiss answered -> Live; wheretheiss 503 or hang -> Modelled, dot "Partly live". Control: a manual `fetch('http://api.open-notify.org/...')` from that page is blocked by Chrome ("Mixed Content ... has been blocked", `requestfailed: mixed-content`), proving the protocol guard (`useNasaData.ts:292`) is what keeps the console clean. On an http origin (preview/dev) Open-Notify is tried first and wheretheiss second; both fall through correctly. |
| Abort on unmount (dev server, `window.__orbital.unmount()`, StrictMode on) | All in-flight APOD/NEO/ISS requests end with `net::ERR_ABORTED` within 16-17 ms of unmount; 0 new requests in the following 7-14 s (ISS poll timer cleared); `sessionStorage` not written after unmount; `#root` empty, 0 canvases; 0 console errors / page errors. In dev (StrictMode) the first request pair is aborted and re-issued, as expected. |
| Cache / storage | Fresh cached APOD (5 h) and NeoWs (50 min): 0 API requests, chips "Cached · 5 h ago / 50 min ago". Cached image gone (404): falls through to a live request. > 6 h cache ignored. 429 marker < 2 min: 0 requests, reason shown at first paint; marker > 2 min ignored. 429 then reload: 0 new requests. Corrupt JSON, wrong-shape and missing-field entries ignored. `sessionStorage` getter throwing `SecurityError`, and `setItem` throwing `QuotaExceededError`: page works, live data shown. |
| Console | No `console.*` call in `src/`. The only console lines are Chrome's own "Failed to load resource: the server responded with a status of 4xx/5xx" and `net::ERR_*` for failed requests (0 to 2 per scenario). These cannot be suppressed from `fetch` code. |
| Status dot contrast | Dot vs header background >= 4.42:1 in all six theme/state combinations (`dot.mjs`), above the 3:1 non-text minimum. |
| Request budget | 1 APOD + 1 NeoWs per cold load in every scenario (max measured 1/1). |

## 2. Issues (ranked)

### 2.1 NeoCard says "N objects" and "No close approaches" at the same time, tagged Live  [medium, honesty]
- `app/src/components/cards/NeoCard.tsx:12-16` and `app/src/hooks/useNasaData.ts:166-177`.
- Evidence: scenario `neo-nan` (one object whose `lunar` is `"abc"`) and `neo-count-mismatch` (`element_count: 5`, nothing parsable): card reads "Live · just now", "1 object" / "5 objects", "Closest: none listed", "–", "No close approaches are listed for this day." Screenshot `qa/data/shots/neo-nan-1366-fin.png`. Header dot also says "Live". Triggered by any NASA schema drift or a single odd record.
- Fix (verified: both scenarios now show "Reference" with reason "the response was not in the expected shape"): in `parseNeo`, before the return:
  ```ts
  if (count > 0 && !closest) return null   // objects exist but none parsed: invalid, not "no approaches"
  ```
  and in `NeoCard` only print "No close approaches are listed for this day." when `count === 0`.

### 2.2 The pre-populated state is not the same size as the live state  [medium, layout; contradicts "no layout shift by construction"]
Measured with every API delayed 900 ms and `offsetHeight` snapshots before/after (`base-delayed`, `d-*.json`), happy path, all sources live:

| Viewport | Shipped build: card height pre -> final | CLS |
|---|---|---|
| 1366x768 | ISS 452 -> 433, APOD 972 -> 952, document 6355 -> 6336 | 0.0003 |
| 1024x768 | ISS 418 -> 398, APOD 927 -> 907 | 0.0006 |
| 1920x1080 | ISS 455 -> 436, APOD 978 -> 959 | 0.0001 |
| 768x1024 | NEO 503 -> 519, ISS 503 -> 519 | 0.0005 |
| 390x844 | ISS 396 -> 392 | 0.0128 |
| 360x640 | NEO 487 -> 503, ISS 396 -> 392 | 0.0024 |
| 320x568 | NEO 557 -> 572, ISS 449 -> 445 | 0.0033 |

Two causes:
1. **ISS caption has a different line count per state** (`IssCard.tsx:33-37`): "A live fix, refreshed every few seconds while this tab is open." is 2 lines, the modelled sentence is 3. The card (and everything below it, including the whole APOD row) moves 19 px each time the ISS flips between Live and Modelled, which also happens mid-session during an outage (`stale.mjs`: flips at 30 s, back at 86 s).
2. **The provenance chip changes the header height** (`CardShell.tsx:40` flex row, chip is `whitespace-nowrap` at `CardShell.tsx:21`): on <= 1024 px the label wraps to 2-3 lines depending on the chip text. Swapping the chip text in the DOM (`prov.mjs`): at 390 px the NEO header goes 16 -> 31 px for "Live · 1 min ago" (the text the user gets 45 s after load), at 320 px 31 -> 47 px, at 1024 px the ISS header wraps for "Live · 1 min ago". So the card grows by one line **while the user is reading it**, 45 s after load.
- Fix (verified in the patched build: `base-delayed` pre/final deltas are 0 at 320, 360, 390, 768, 1366; screenshots `shots/patched-390.png`, `shots/patched-1024.png`):
  ```tsx
  // CardShell.tsx:40 - stack label above chip below xl so chip text can never re-wrap the label
  <div className="mb-6 flex flex-col items-start gap-1.5 xl:flex-row xl:justify-between xl:gap-4">
  // IssCard.tsx:33 - reserve the 3-line copy for both states
  <p className="m-0 mt-3 min-h-[3.61rem] max-w-[32ch] text-[0.875rem] leading-snug text-fg-2">
  ```

### 2.3 NeoCard height depends on the data  [low-medium, layout]
`NeoCard.tsx:63` (hazard sentence) and the `Stat` captions (`CardShell.tsx:66`). Hazardous closest object: +18 px at 1366, +34 px at 320; zero objects: -19 px at 1366, -43 px at 390 (and 768: 503 -> 460). Each pushes the ISS and Rover cards. Fix (verified: hazardous and big-number cases now 0 delta at 1366/768; residual +3 to +22 px only for the 4,500.2 LD case at 360/390 and -22 to -25 px for the zero-object case at phone widths):
```tsx
<p className="m-0 mt-6 min-h-[3.35rem] text-[0.8125rem] leading-snug text-fg-2">   // NeoCard.tsx:63
// Stat: add a captionClassName prop (CardShell.tsx:66) and pass "min-h-[2.23rem] max-sm:min-h-[3.35rem]" from the two NEO stats
```

### 2.4 APOD text block moves when the live APOD replaces the reference one  [low]
`ApodCard.tsx:73-94`. The card box stays 544 px (md) / grid-sized (lg), but the title/caption block is bottom-anchored and its height follows the title length: CLS 0.0003 at desktop, **0.020 at 390 (24-char title), 0.054 at 768 (80-char title)**, still under the 0.1 "good" line. An absurd 280-char title grows the box 544 -> 1079 px at 320 and 544 -> 827 px at 390 (CLS 0.098 at 390, `apod-longtext`) and pushes the grid below. Fix for the runaway growth (verified, box delta 0): `ApodCard.tsx:74` add `line-clamp-3`. Reserving a `min-h` on the text block does not remove the text-position shift (tried, CLS unchanged), so treat the 0.02-0.05 phone/tablet value as accepted or cross-fade the whole text block.

### 2.5 ISS "Live" tag over nominal numbers; `IssData.nominal` is dead data  [low-medium, honesty]
- `useNasaData.ts:282-294`, `useNasaData.ts:261/277`. On any http origin (local preview, intranet, http-only hosting) Open-Notify wins; it has no altitude or velocity, so the card shows "Altitude 408 km / Velocity 7.66 km/s" under "Live · just now" and the dot says Live. The `nominal` flag is set in the parsers but never read (`grep nominal src/components` finds only the constants). Same when wheretheiss returns an out-of-range altitude/velocity (`iss-vel-units`, `iss-alt-null`).
- Fix: try wheretheiss first on every protocol and Open-Notify second (`return (await viaHttps()) ?? (window.location.protocol === 'http:' ? await viaHttp() : null)`), and when `d.nominal` is true render the two stat numbers with a "Nominal" label instead of presenting them as live readings (`IssCard.tsx`, the two `Stat`s).

### 2.6 ISS fix age is ignored  [low, honesty]
- `useNasaData.ts:247-264`, `:355-358`. `fetchedAt` is the time of the request, not of the fix. `iss-ts-old` (wheretheiss returns a one-hour-old `timestamp`): card "Live · just now", dot Live, position about 2/3 of an orbit out of date. Separately, after the feed dies the last fix keeps the "Live" label for about 18-20 s (`stale.mjs`: outage began at 12 s, label flipped at 30.4 s; recovery after 75 s took 10.7 s because of back-off).
- Fix: in `parseWhereTheIss`/`parseOpenNotify` return null when `Date.now() - timestamp > 60_000`, or set `fetchedAt` to the fix time. Optional: lower `ISS_STALE_MS` to 12 s.

### 2.7 APOD/NeoWs never retry or refresh in a live tab  [low-medium, resilience and honesty]
- `useNasaData.ts:321-330` (single effect, no retry, no `online`/`visibilitychange`).
- Evidence (`retry.mjs`): first APOD 503 and first NEO 429, API healthy afterwards: still "Reference | Reference" after 28 s, after an `online` event and after a hide/show cycle; request counts stay 1/1. In `longtab.mjs` (fake clock) a tab left open shows "Live · 3 h ago" and "Live · 11 h ago" on APOD and NeoWs, and with ISS live the header still says "Live". NeoWs card also keeps "Approaches on <yesterday>" after UTC midnight.
- Fix: re-run `loadApod`/`loadNeo` on `visibilitychange` (visible) and `online` when `Date.now() - fetchedAt > TTL` (6 h / 1 h) or the failure marker has expired; in `Provenance` (`CardShell.tsx:18`) show "Fetched 3 h ago" instead of "Live · 3 h ago" once older than about 15 min, and in `status.ts:41` count only fetches younger than their TTL as live.

### 2.8 Small data-display bugs  [low]
- `useNasaData.ts:158-159` and `:200-201` default a missing diameter to 0, so `NeoCard.tsx:49` prints "0–0 m wide" (`neo-no-diameter`). Use `null` and drop the clause.
- `NeoCard.tsx:35` prints "0.0 million km" for any miss under 50,000 km (`neo-tiny-numbers`: 4,700 km -> "0.0 million km", "0.0 LD"). Print `fmtNum(km) + ' km'` below 1,000,000 km and two decimals for LD below 1.
- `useNasaData.ts:63-65` and `status.ts:19`/`useNasaData.ts:124`: `media_type: "other"` (interactive page) is described as "a video". Reword to "today's entry is not a still image".
- `useNasaData.ts:63`: an `http://` APOD image URL is rejected as invalid (and writes a 2-minute failure marker). Upgrade `http://apod.nasa.gov` to https instead.

### 2.9 Nits
- `lib/url.ts:13-27`: `decodeImage` never releases its `Image` on abort. Unmount with the APOD image mid-download: the download still finishes (`unmount.mjs` B: `requestfinished` +3.9 s). Add `signal?.addEventListener('abort', () => { img.src = ''; fail() }, { once: true })`.
- `StatusDot.tsx:33`: below 640 px the label is `display:none`; the dot is the only visible indicator and its three states differ by colour alone (green pulse / amber / grey). The popover and `aria-label` carry the text. Show the label from 360 px up, or add a shape cue.
- `status.ts:41`: header says "Live" when two of three sources are cached (APOD 5 h old, NEO 50 min old, ISS live: `cache.mjs` S1). Defensible, but "Live" could be limited to all-live and use "Mostly live" otherwise.
- First paint always shows the reference APOD, even with a valid cached APOD, then swaps ~0.1-0.5 s later after the image decodes (`cache.mjs` S1 timeline). CLS 0 at desktop; accepted trade-off, noted for completeness.
- Quota: each cold tab costs 2 DEMO_KEY requests (limit is about 30 per hour per IP, so about 15 loads); the cache is `sessionStorage` (`cache.ts:10`), so every new tab starts from zero. Use `localStorage` for the same keys and TTLs, and read the key from `import.meta.env.VITE_NASA_API_KEY ?? 'DEMO_KEY'` (`useNasaData.ts:11`).
- Outside this area, seen in screenshots: `Num` (`Num.tsx:60`, `text-right` with `minCh`) indents single-digit values ("3 objects", "1 object") away from the card's left edge.

## 3. Reproduce

```
cd app && ./node_modules/.bin/vite preview --host 127.0.0.1 --port 4391 --strictPort &
cd ../qa/data
node scenarios.mjs                      # 71 scenarios -> scenarios.json   (VP=390x844 for other viewports, BASE_URL to change origin)
node instant.mjs; node mixed.mjs; node stale.mjs; node cache.mjs; node prov.mjs; node retry.mjs; node longtab.mjs; node dot.mjs
# unmount.mjs needs the dev server: vite --config qa/data/vite.dev.config.mjs (port 5391)
```
