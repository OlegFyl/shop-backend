from datetime import datetime

from sqlalchemy import DateTime, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from models.base import Base


class RevokedToken(Base):
    __tablename__ = "revoked_token"

    __table_args__ = (
        Index(
            "uq_revoked_token_jti",
            "jti",
            unique=True,
            postgresql_where=text("jti IS NOT NULL"),
        ),
        Index(
            "uq_revoked_family_revoked",
            "family_id",
            unique=True,
            postgresql_where=text("jti IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    jti: Mapped[str | None] = mapped_column(String, nullable=True)
    family_id: Mapped[str] = mapped_column(
        String,
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        index=True,
    )
