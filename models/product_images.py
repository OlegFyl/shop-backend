from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base

if TYPE_CHECKING:
    from models.products import Product


class ProductImage(Base):
    __tablename__ = "product_images"

    __table_args__ = (
        Index(
            "uq_product_one_main",
            "product_id",
            unique=True,
            postgresql_where=text("is_main = true"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE")
    )
    image_url: Mapped[str] = mapped_column(String(500))
    is_main: Mapped[bool] = mapped_column(default=False, server_default=text("false"))

    product: Mapped["Product"] = relationship(back_populates="images")
