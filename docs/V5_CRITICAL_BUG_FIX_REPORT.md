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

## Tests

Playwright: 5 passed, including the layout sequence, worker money, RiskShield replay, rules, alerts, AML 100%, landing without a sidebar, and a case that remains after reload.

`tsc --noEmit` passed before the last test-only edits. Backend code was not changed in this pass.

## Models

Unchanged hashes:

- fraud `70957d7c9f861707fab27e70ab60f69acf38d1f057318570ca6190f0b081cd68`
- income `eac8bba47b21544ba14c847e59ecd66977eab49e86e3757c6facb5289cbd1568`

## Limits

Screenshots from this run are in `docs/evidence/v5/`. Not every viewport from 320px to 1920px was measured; the regression is at 1366px plus the earlier 390px landing check. Research still has no precision-recall curve because those point scores were not saved. Open alert counts stay high because each synthetic replay creates a real alert. Thresholds were not changed to make that number smaller.
