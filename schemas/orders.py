from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

from schemas.delivery import OrderDeliveryCreate, OrderDeliveryResponse


class OrderCustomerResponse(BaseModel):
    name: str
    phone: str
    email: str | None
    city: str | None
    model_config = ConfigDict(from_attributes=True)


class OrderProductResponse(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class OrderItemResponse(BaseModel):
    quantity: int
    unit_price: Decimal
    product: OrderProductResponse

    model_config = ConfigDict(from_attributes=True)


class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class OrderCreate(BaseModel):
    items: list[OrderItemCreate] = Field(min_length=1)
    delivery: OrderDeliveryCreate
    comment: str | None = Field(default=None, max_length=1000)
    contact_method: Literal[
        "telegram",
        "instagram",
        "viber",
        "phone",
        "other",
    ]
    contact_value: str = Field(min_length=1, max_length=255)

    @field_validator("contact_value")
    @classmethod
    def validate_contact_value(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Контакт для связи не может быть пустым")

        return value


class OrderStatusUpdate(BaseModel):
    status: Literal["pending", "confirmed", "completed", "cancelled"]
    tracking_number: str | None = Field(default=None, max_length=50)


class OrderResponse(BaseModel):
    id: int
    status: str
    order_date: datetime
    items: list[OrderItemResponse]
    delivery: OrderDeliveryResponse | None = None
    customer: OrderCustomerResponse
    comment: str | None = None
    contact_method: Literal[
        "telegram",
        "instagram",
        "viber",
        "phone",
        "other",
    ]
    contact_value: str

    model_config = ConfigDict(from_attributes=True)


class OrderMyItemResponse(BaseModel):
    quantity: int
    unit_price: Decimal
    product: OrderProductResponse

    model_config = ConfigDict(from_attributes=True)


class OrderMyResponse(BaseModel):
    id: int
    status: str
    order_date: datetime
    items: list[OrderMyItemResponse]
    delivery: OrderDeliveryResponse | None = None
    comment: str | None = None
    contact_method: Literal[
        "telegram",
        "instagram",
        "viber",
        "phone",
        "other",
    ]
    contact_value: str

    @computed_field
    @property
    def total_price(self) -> Decimal:
        return sum(
            (item.quantity * item.unit_price for item in self.items),
            start=Decimal("0"),
        )

    model_config = ConfigDict(from_attributes=True)


class OrderStatusResponse(BaseModel):
    order_id: int
    old_status: str
    new_status: str
