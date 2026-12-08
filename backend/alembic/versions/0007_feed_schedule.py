"""Persist the shared feed schedule.

Revision ID: 0007_feed_schedule
Revises: 0006_article_read_revision
"""

import sqlalchemy as sa
from alembic import op

revision = "0007_feed_schedule"
down_revision = "0006_article_read_revision"


def upgrade() -> None:
    op.create_table(
        "feed_schedule",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.Column("frequency", sa.String(6), nullable=False),
        sa.Column("times", sa.JSON(), nullable=False),
        sa.Column("weekdays", sa.JSON(), nullable=False),
        sa.CheckConstraint("id = 1", name="ck_feed_schedule_singleton"),
    )


def downgrade() -> None:
    op.drop_table("feed_schedule")
