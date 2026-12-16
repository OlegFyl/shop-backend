from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CustomerResponse(BaseModel):
    id: int
    name: str
    city: str | None = None
    phone: str
    email: str | None = None

    model_config = ConfigDict(from_attributes=True)


class OrderSummaryResponse(BaseModel):
    id: int
    order_date: datetime
    status: str

    model_config = ConfigDict(from_attributes=True)
