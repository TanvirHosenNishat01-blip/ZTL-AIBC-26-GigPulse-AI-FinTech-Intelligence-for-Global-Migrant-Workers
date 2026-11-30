# V4 end-to-end verification

Playwright, four tests, all passed on 30 Nov 2026:

1. Worker demo shows `$4201.00`, an earnings row, and a memory form with no raw JSON block.
2. Analyst demo opens RiskShield, runs Normal payout until “Fraud probability” is visible, opens rules, fraud alerts, and AML completeness `100%`.
3. The public landing has the “Work smarter” heading and no primary sidebar.
4. A case titled “Playwright investigation” is created, noted, moved to under review, marked legitimate, and still visible after reload.

Browser screenshots are in `docs/evidence/v4/`. The computed body font is `Inter, "Noto Sans Bengali", ui-sans-serif, system-ui, sans-serif`.

Fraud and income bundle hashes are unchanged from the start of this pass:

- `70957d7c9f861707fab27e70ab60f69acf38d1f057318570ca6190f0b081cd68`
- `eac8bba47b21544ba14c847e59ecd66977eab49e86e3757c6facb5289cbd1568`

## Limits

Research still does not draw a precision-recall curve, because individual scores were not saved. Rule editing in the UI is a readable catalog; threshold edits remain API operations for an administrator. Not every width from 320 px to 1920 px was screenshotted. 390 px landing had no horizontal overflow.
