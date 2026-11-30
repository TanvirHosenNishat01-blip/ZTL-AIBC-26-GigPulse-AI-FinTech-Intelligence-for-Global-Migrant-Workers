# V5 critical bug fix

## Layout root cause

The shell used `grid-template-columns: 240px minmax(0, 1fr)` and hid the sidebar with `display: none`. A hidden element is not a grid item, so the main column moved into the 240px track. Clicking a nav link also forced the sidebar closed, which is why `/demo-user` looked fine and the next route, including `/app`, collapsed.

The shell now changes the grid itself:

- Sidebar open at 768px and wider: `240px minmax(0, 1fr)`, main content in column 2.
- Sidebar hidden: one `minmax(0, 1fr)` column, main content in column 1.
- Below 768px the content is always the full width. The menu closes only on small screens.

Playwright at 1366px opens `/demo-user`, goes to `/app`, and checks the main column stays wider than 800px and within 40px of the previous width. Hiding the sidebar must make the main column at least 100px wider. That test passed.

## Other fixes

- Chart series divide integer cents by 100 and tooltips format USD. The old axis showed about 16,000 because it plotted cents.
- The earnings summary no longer prints `Gross $loading`. It waits for the statement, then prints the dollar amounts.
- `/docs` renders the implementation guide as headings and paragraphs, including “Phase 1 — Foundation”, plus links to the other stored documents.
- KPI cards use `repeat(auto-fit, minmax(min(100%, 220px), 1fr))` so they cannot overlap when the column is narrow.

## Chart units

Dashboard cards already came from the API as dollar strings. The trend and platform charts were plotting `gross_cents` and `net_cents`, so a $160 day appeared near 16,000. Both series now divide by 100 through `centsToChartDollars`. Tooltips use `dollarsFromCents`. The trend’s “net” is pay after fees and operating costs and before the tax reserve, so it is not the same number as the true-net card. Backend formulas were not changed.

A unit test checks the seeded statement: 420100 cents is `$4,201.00`, 214893 cents is `$2,148.93`, and 16000 cents is 160 chart dollars.

## Other fixes

- Documentation links open `/docs` and `/docs/:slug`, including the Detectra alignment note. The public docs endpoint still returns stored markdown only.
- The landing hero is two columns on a wide screen, with the seeded statement labeled as a synthetic demonstration.
- RiskShield puts rule triggers and alert severity in separate titled cards and skips an empty rule chart.
- The shell catches a render error and offers retry. Dashboard and earnings requests can be cancelled when the route changes.
- Below 768px the sidebar starts closed, and the top bar wraps, so a 320px page does not scroll sideways.
- Cash-flow categories display dollars instead of raw cents.

## Tests

- Backend pytest: 19 passed. Backend application code was not changed.
- Frontend vitest: 3 passed.
- `tsc --noEmit` and `vite build` completed. The production chunk is larger than 500 kB because charts and the app share one bundle.
- Playwright: 6 passed. The sequence opens `/demo-user`, waits for `$4201.00`, opens `/app`, checks the main column stays wider than 800px, hides the sidebar and checks the column grows by more than 100px, opens earnings, and opens documentation. A second test repeats `/app` at 320, 375, 768, 1024, 1366, and 1920px, checks card boxes stay inside the viewport, checks chart size at 1024px and wider, toggles the dark theme, switches to Bangla and Spanish, and opens `/docs/detectra`. A case decision still remains after reload.

## Models

Unchanged hashes:

- fraud `70957d7c9f861707fab27e70ab60f69acf38d1f057318570ca6190f0b081cd68`
- income `eac8bba47b21544ba14c847e59ecd66977eab49e86e3757c6facb5289cbd1568`

## Limits

Screenshots from this run are in `docs/evidence/v5/`. Research still has no precision-recall curve because those point scores were not saved. Open alert counts stay high because each synthetic replay creates a real alert. Thresholds were not changed to make that number smaller. The worker dashboard does not yet have separate operating-expense or forecast charts; those figures stay on their own pages rather than being invented for the overview. This commit was not pushed.
