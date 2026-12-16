from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProductDiscountUpdate(BaseModel):
    discount_percent: Decimal = Field(
        gt=0,
        le=100,
        max_digits=5,
        decimal_places=2,
    )


class ProductImageResponse(BaseModel):
    id: int
    image_url: str
    is_main: bool

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    name: str
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    category_id: int = Field(ge=1)
    stock: int = Field(ge=0)
    description: str | None = Field(default=None)


class ProductUpdate(BaseModel):
    name: str | None = None
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    category_id: int | None = None
    stock: int | None = Field(default=None, ge=0)
    description: str | None = Field(default=None)
    is_featured: bool | None = None

    @field_validator(
        "price", "name", "stock", "category_id", "is_featured", mode="before"
    )
    @classmethod
    def validate_not_null(cls, value):
        if value is None:
            raise ValueError("Значение не может быть null")
        return value


class ProductResponse(BaseModel):
    id: int
    name: str
    price: Decimal
    stock: int

    model_config = ConfigDict(from_attributes=True)


class ProductDelResponse(BaseModel):
    message: str
    product_id: int

    model_config = ConfigDict(from_attributes=True)


class CategoryShortResponse(BaseModel):
    id: int
    name: str


class ProductPublicResponse(BaseModel):
    id: int
    name: str
    price: Decimal
    price_usd: Decimal | None = None
    discounted_price: Decimal | None = None
    discount_percent: Decimal | None = None
    discount_active: bool
    stock: int
    description: str | None = None
    category: CategoryShortResponse
    images: list[ProductImageResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ProductCreateResponse(BaseModel):
    id: int
    name: str
    price: Decimal
    stock: int
    category: CategoryShortResponse
    description: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ProductDiscountResponse(BaseModel):
    id: int
    name: str
    price: Decimal
    discount_percent: Decimal | None = None
    discount_active: bool

    model_config = ConfigDict(from_attributes=True)
