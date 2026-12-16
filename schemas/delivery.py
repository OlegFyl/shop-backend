from typing import Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from models.delivery import DeliveryProvider, DeliveryType


class OrderDeliveryCreate(BaseModel):
    delivery_provider: DeliveryProvider
    delivery_type: DeliveryType

    city_ref: str = Field(min_length=1, max_length=36)
    city_name: str = Field(min_length=1, max_length=150)

    recipient_name: str = Field(min_length=1, max_length=50)
    recipient_phone: str = Field(min_length=1, max_length=20)

    warehouse_ref: str | None = Field(default=None, max_length=36)
    warehouse_name: str | None = Field(default=None, max_length=255)
    postal_code: str | None = Field(default=None, max_length=10)

    @field_validator(
        "city_ref",
        "city_name",
        "recipient_name",
        "recipient_phone",
        "warehouse_ref",
        "warehouse_name",
        "postal_code",
    )
    @classmethod
    def validate_not_blank(cls, value):
        if value is not None and not value.strip():
            raise ValueError("Поле не может состоять только из пробелов")
        return value

    @model_validator(mode="after")
    def validate_delivery(self) -> Self:
        if self.delivery_provider == DeliveryProvider.NOVA_POSHTA:
            if self.delivery_type in (
                DeliveryType.WAREHOUSE,
                DeliveryType.POSTOMAT,
            ):
                if not self.warehouse_ref or not self.warehouse_name:
                    raise ValueError(
                        "Для Новой Почты необходимо выбрать отделение или почтомат"
                    )

        elif self.delivery_provider == DeliveryProvider.UKRPOSHTA:
            if self.delivery_type != DeliveryType.WAREHOUSE:
                raise ValueError("Укрпочта поддерживает только доставку в отделение")
            if self.warehouse_ref is not None:
                raise ValueError("Для Укрпочты warehouse_ref должен быть None")
            if not self.warehouse_name:
                raise ValueError("Укажите адрес или номер отделения Укрпочты")
            if not self.postal_code:
                raise ValueError("Для Укрпочты необходимо указать почтовый индекс")
        return self


class OrderDeliveryResponse(BaseModel):
    id: int

    delivery_provider: DeliveryProvider
    delivery_type: DeliveryType

    city_name: str
    postal_code: str | None

    warehouse_name: str | None
    recipient_name: str
    recipient_phone: str

    tracking_number: str | None

    model_config = ConfigDict(from_attributes=True)
