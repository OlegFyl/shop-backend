from typing import TYPE_CHECKING

from sqlalchemy import Enum as SQLAlchemyEnum
from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base
from models.delivery import DeliveryProvider, DeliveryType

if TYPE_CHECKING:
    from models.orders import Order


class OrderDelivery(Base):
    __tablename__ = "order_deliveries"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), unique=True)
    delivery_provider: Mapped[DeliveryProvider] = mapped_column(
        SQLAlchemyEnum(
            DeliveryProvider,
            values_callable=lambda enum: [item.value for item in enum],
        ),
        nullable=False,
    )
    delivery_type: Mapped[DeliveryType] = mapped_column(
        SQLAlchemyEnum(
            DeliveryType,
            values_callable=lambda enum: [item.value for item in enum],
        ),
        nullable=False,
    )
    city_ref: Mapped[str] = mapped_column(String(36), nullable=False)
    city_name: Mapped[str] = mapped_column(String(150), nullable=False)
    postal_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    warehouse_ref: Mapped[str | None] = mapped_column(String(36), nullable=True)
    warehouse_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    recipient_name: Mapped[str] = mapped_column(String(50), nullable=False)
    recipient_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    tracking_number: Mapped[str | None] = mapped_column(String(50), nullable=True)

    order: Mapped["Order"] = relationship(
        back_populates="delivery",
    )
