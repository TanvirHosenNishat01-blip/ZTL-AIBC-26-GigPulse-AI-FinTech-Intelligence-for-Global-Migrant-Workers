# V3 UI and functional audit

The 61-second review showed sparse or empty screens. The APIs were already returning the worker statement (`$4201.00` gross, `$2148.93` true net). The pages did not present that data clearly.

## Causes

- Route changes kept the previous window scroll position, so the next page's content sat above the viewport and looked blank.
- While a request was in flight, cards rendered an unexplained dash instead of a loading state.
- Earnings loaded only 12 rows and had no filter, summary, or empty-state sentence, so a slow response looked like a missing table.
- Account memory and the watchlist rendered technical payloads, or form fields that did not refresh when the saved record arrived.
- Worker sessions that opened analyst URLs received 403 responses. The page did not explain that those tools belong to the analyst demo.
- Tax, career, research, and shift results were thin text blocks, so they looked unfinished even when the API had answered.
- The layout was capped in a narrow column, which left a large empty margin and a long menu.

## Fixes

- Scroll resets on every route change. The sidebar scrolls separately from the page.
- Dashboard and ledger show "Loading…" until the API responds, then the stored dollar amounts.
- Earnings has search, a platform filter, CSV import errors, and a manual row that posts to `POST /api/v1/earnings`.
- Memory is a labeled form. Watchlist lists the fabricated names and prints similarity as a sentence.
- Research charts use the saved PR-AUC and F2 numbers. It does not draw a precision-recall curve, because that curve was not stored.
- Transaction rows open an inspector from `GET /api/v1/transactions/{id}`.
- Dark surfaces use `#0B1220`, `#0F172A`, and `#162235` with light text.

Models, datasets, and `fraud_metrics.json` were not retrained or replaced.
