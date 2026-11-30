# Database

Amounts that are money are integer cents. The simulated USD/BDT rate is a decimal string. Model probabilities are floats.

```mermaid
erDiagram
  users ||--o| worker_profiles : has
  users ||--o{ earnings : records
  users ||--o{ financial_events : owns
  financial_events ||--o| event_features : has
  financial_events ||--o| risk_assessments : scored
  risk_assessments ||--o{ rule_triggers : fired
  fraud_rules ||--o{ rule_versions : history
  financial_events ||--o{ alerts : may_raise
  alerts ||--o{ cases : investigated
  cases ||--o{ case_notes : notes
  audit_events }o--|| users : actor
```

`financial_events` has a unique `(source, idempotency_key)` and an index on `(user_id, occurred_at)`. Audit rows store `prev_hash` and `event_hash`. Verification walks `seq`. Changing a payload makes verification fail. The chain detects tampering in this database. It is not write-once storage.

Workers are filtered by `user_id`. Coaches need `coach_consent`. Analysts and admins can read demo events. There is one synthetic organization, not a production tenant boundary.
