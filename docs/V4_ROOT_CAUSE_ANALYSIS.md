# V4 root cause analysis

Model hashes before this pass:

- fraud bundle `70957d7c9f861707fab27e70ab60f69acf38d1f057318570ca6190f0b081cd68`
- income bundle `eac8bba47b21544ba14c847e59ecd66977eab49e86e3757c6facb5289cbd1568`

They were not retrained.

## Why the UI still looked unfinished

- `index.css` never set `font-family` on `html`. Tailwind’s preflight was easy to miss, so controls fell back toward the browser face. The dashboard now sets Inter and Noto Sans Bengali on `html`.
- `/` was wrapped in the signed-in shell, so a public visit could show the analyst menu.
- RiskShield, alerts, and cases rendered as short lists. The case page could only open the newest alert.
- AML printed a dash while the profile id was still loading, which looked like missing data.
- Rule and model pages were unstyled lists, so a successful API response still looked empty in a recording.

The worker statement API was already returning `$4201.00` / `$2148.93`. Those numbers were not missing from the database.
