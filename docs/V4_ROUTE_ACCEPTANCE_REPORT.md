# V4 route acceptance

Playwright on 30 Nov 2026, four tests, all passed:

| Route | Result | Evidence |
| --- | --- | --- |
| `/` | Passed | Heading “Work smarter” and no primary sidebar |
| `/demo-user` | Passed | `$4201.00` visible |
| `/earnings` | Passed | Uber cell visible |
| `/memory` | Passed | Savings goal label, no `pre` |
| `/demo-analyst` | Passed | RiskShield heading, Normal payout shows fraud probability |
| `/rule-engine` | Passed | “Rapid repeated transfers” |
| `/fraud-alerts` | Passed | Heading “Fraud alerts” |
| `/cases` | Passed | A created case title remains after reload |
| `/aml-monitoring` | Passed | Analyst demo sees profile completeness `100%` after the KYC list fix |
| `/model-monitoring` | Not verified in Playwright | Cards render registry rows |
| `/research` | Partially implemented | Stored bars and confusion counts only |
| `/docs` | Not verified in this run | Markdown still renders as preformatted text |
| Shift planner | Not verified in this Playwright file | Button still calls OR-Tools |
| 320–1920 px matrix | Not verified | 390 px was checked in the previous browser pass |
