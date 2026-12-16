"""add_user_role_constraint

Revision ID: 6fd7e305f832
Revises: ff62956d72d2
Create Date: 2026-11-19 12:01:48.078824

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "6fd7e305f832"
down_revision: Union[str, Sequence[str], None] = "ff62956d72d2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_check_constraint(
        "ck_role_restrictions_name",
        "users",
        "role IN ('admin', 'user')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_role_restrictions_name",
        "users",
        type_="check",
    )
