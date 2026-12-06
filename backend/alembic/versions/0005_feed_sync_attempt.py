"""Track completed feed synchronization attempts.

Revision ID: 0005_feed_sync_attempt
Revises: 0004_add_article_author_content
"""

import sqlalchemy as sa
from alembic import op

revision = "0005_feed_sync_attempt"
down_revision = "0004_add_article_author_content"


def upgrade() -> None:
    op.add_column("feeds", sa.Column("last_sync_attempt_at", sa.DateTime(timezone=True)))


def downgrade() -> None:
    op.drop_column("feeds", "last_sync_attempt_at")
