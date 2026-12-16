from typing import TYPE_CHECKING

from sqlalchemy import BOOLEAN, CheckConstraint, ForeignKey, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base

if TYPE_CHECKING:
    from models.customers import Customer


class User(Base):
    __tablename__ = "users"

    __table_args__ = (
        CheckConstraint("role IN ('admin', 'user')", name="ck_role_restrictions_name"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(100), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(nullable=False, server_default="user")
    is_active: Mapped[bool] = mapped_column(
        BOOLEAN, default=True, server_default="true", nullable=False
    )
    token_version: Mapped[int] = mapped_column(
        default=0, server_default=text("0"), nullable=False
    )

    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.id"), unique=True, nullable=True
    )
    customer: Mapped["Customer | None"] = relationship(back_populates="user")
