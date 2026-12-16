from typing import TYPE_CHECKING

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base
from models.users import User

if TYPE_CHECKING:
    from models.orders import Order


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str | None] = mapped_column(Text, unique=True, nullable=True)
    city: Mapped[str | None] = mapped_column(Text, nullable=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True)

    orders: Mapped[list["Order"]] = relationship(back_populates="customer")
    user: Mapped["User | None"] = relationship(back_populates="customer")
