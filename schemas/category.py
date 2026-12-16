from pydantic import BaseModel, ConfigDict, Field, field_validator

from schemas.validator import validate_category_name


class CategoryCreate(BaseModel):
    name: str = Field(max_length=100)
    image: str | None = None
    sort_order: int = 0
    is_active: bool = Field(default=True)

    @field_validator("name", mode="before")
    @classmethod
    def validator_create_category(cls, value):
        return validate_category_name(value)


class CategoryResponse(BaseModel):
    id: int
    name: str
    image: str | None
    sort_order: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    image: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None

    @field_validator("name", mode="before")
    @classmethod
    def validator_update_category(cls, value):
        return validate_category_name(value)

    @field_validator("sort_order", "is_active", mode="before")
    @classmethod
    def validate_not_none(cls, value):
        if value is None:
            raise ValueError("Поле не может быть null")
        return value
