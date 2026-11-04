"""add article author and content

Revision ID: 0004_add_article_author_content
Revises: 0003_create_articles
Create Date: 2026-11-04

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_add_article_author_content"
down_revision: str | Sequence[str] | None = "0003_create_articles"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("author", sa.String(length=200), nullable=True))
    op.add_column("articles", sa.Column("content", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("articles", "content")
    op.drop_column("articles", "author")
