# UI audit

## What was wrong

Worker navigation listed analyst tools. Those pages called forbidden APIs and looked empty. Memory printed JSON. The copilot printed tool payloads. Charts did not show a daily gross-versus-net series.

## What changed

- Light palette `#F4F7FB`, white cards, navy `#12304A`, teal `#087F8C`. Dark background `#0B1220`.
- Inter and Noto Sans Bengali.
- Worker, analyst, and admin menus are separate. Restricted routes explain why and link to the analyst demo.
- Dashboard adds a 30-day gross and net series from `/api/v1/earnings/trends`.
- Copilot answers in sentences. Evidence stays behind the answer, not as the whole page.
- Preferences are fields, not a JSON dump.

Contrast of navy on white and white on navy is above WCAG AA for normal text. Muted slate `#475569` on white is also above 4.5:1.

## Still rough

Not every sentence in every documentation page is translated. Chart axes use cents. A full 320–1920 px matrix was not captured for every route.
