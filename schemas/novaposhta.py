from pydantic import BaseModel


class CitySearchResult(BaseModel):
    name_uk: str
    name_ru: str
    ref: str
    settlement_type_uk: str
    settlement_type_ru: str
    area_uk: str
    area_ru: str


class WarehouseSearchResult(BaseModel):
    ref: str
    description: str
    description_ru: str
    number: str
    short_address: str
    short_address_ru: str
    category: str
