"""Add worker preference rows."""

from alembic import op
import sqlalchemy as sa

revision = "20261130_preferences"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "preferences",
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("language", sa.String(8), nullable=False, server_default="en"),
        sa.Column("currency", sa.String(8), nullable=False, server_default="USD"),
        sa.Column("savings_goal_cents", sa.Integer(), nullable=False, server_default="50000"),
        sa.Column("work_note", sa.Text(), nullable=False, server_default=""),
        sa.Column("vehicle_note", sa.Text(), nullable=False, server_default=""),
        sa.Column("remittance_note", sa.Text(), nullable=False, server_default=""),
        sa.Column("career_note", sa.Text(), nullable=False, server_default=""),
    )


def downgrade():
    op.drop_table("preferences")
