# V4 UI improvement

The public page is now a separate layout: headline, four feature cards, three demo entries, and a disclosure footer. It does not render the signed-in sidebar.

The signed-in shell uses Inter, a collapsible sidebar, menu search, an open-alert count from `GET /api/v1/alerts`, a language select, a theme switch, and a breadcrumb.

RiskShield shows six KPIs from `/api/v1/risk/overview`, a trigger chart, a severity chart from the alert list, and four labeled simulation buttons. The result line includes fraud probability, anomaly, review score, rules, and alert id.

Alerts can open a case for the selected row. Investigations group cases by status and can save a note, mark legitimate activity, and close. AML shows completeness as a percent once the profile loads. Rules and models are tables and cards. Research still charts only stored PR-AUC, F2, and confusion counts. A precision-recall curve is not drawn because the raw score file for that curve was not saved.
