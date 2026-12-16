from typing import TYPE_CHECKING

from sqlalchemy import BOOLEAN, Index, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base

if TYPE_CHECKING:
    from models.products import Product


class Category(Base):
    __tablename__ = "categories"

    __table_args__ = (
        Index(
            "uq_categories_name_ci",
            text("lower(btrim(name))"),
            unique=True,
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    image: Mapped[str | None] = mapped_column(String(255), nullable=True)
    sort_order: Mapped[int] = mapped_column(
        Integer, default=0, server_default=text("0")
    )
    is_active: Mapped[bool] = mapped_column(
        BOOLEAN, default=True, server_default=text("true"), nullable=False
    )
    products: Mapped[list["Product"]] = relationship(back_populates="category")
