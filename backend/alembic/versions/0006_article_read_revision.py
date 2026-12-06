"""Version the read status independently of other article fields.

Revision ID: 0006_article_read_revision
Revises: 0005_feed_sync_attempt
"""

import sqlalchemy as sa
from alembic import op

revision = "0006_article_read_revision"
down_revision = "0005_feed_sync_attempt"


def upgrade() -> None:
    op.add_column(
        "articles", sa.Column("read_revision", sa.Integer(), nullable=False, server_default="0")
    )


def downgrade() -> None:
    op.drop_column("articles", "read_revision")
