# Database migration guide

Demo startup still calls `Base.metadata.create_all`, which creates every table, including `preferences`.

Alembic revision `20261130_preferences` creates `preferences` for a database that already has `users` and does not yet have that table. From the repository root:

```bash
PYTHONPATH=".:backend" .venv/bin/alembic -c backend/alembic.ini upgrade head
```

The migration test builds only the `users` table, upgrades, and checks that `preferences` exists. SQLite remains the verified demo database. Postgres is described in `docker-compose.yml` and was not part of this test run.
