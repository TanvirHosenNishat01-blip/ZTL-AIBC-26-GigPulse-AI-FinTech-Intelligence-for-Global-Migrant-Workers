# AML-inspired workflow

This module is an educational case flow. It is not a certified sanctions screen and it does not file a SAR.

1. A synthetic event is ingested and scored.
2. An alert is opened when the action is not `allow` or a high-severity rule matches.
3. An analyst opens a case, adds a note, and moves it through: new, under review, additional information required, escalated, confirmed issue, false positive, closed.
4. A decision is required for confirmed issue and false positive. `used_as_ground_truth` stays false.
5. KYC completeness is the share of name, birth year, city, country, and review status that are filled. No passport, SSN, ITIN, or immigration scan is stored.
6. Watchlist screening uses exact and `difflib` ratio matching against fabricated names (`Samira Q. Demo`, `Northwind Shadow LLC`). A hit requires human review. A name match is not treated as wrongdoing.

The audit row records the assessment and the disposition. Hash-chain verification is `GET /api/v1/audit/verify`.
