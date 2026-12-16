import httpx
from fastapi import HTTPException

from core.config import settings
from schemas.novaposhta import CitySearchResult, WarehouseSearchResult

NOVA_POSHTA_API_URL = "https://api.novaposhta.ua/v2.0/json/"
NOVA_POSHTA_API_KEY = settings.nova_poshta_api_key


async def search_cities(city: str):
    payload = {
        "apiKey": NOVA_POSHTA_API_KEY,
        "modelName": "Address",
        "calledMethod": "getCities",
        "methodProperties": {"FindByString": city, "Limit": "20"},
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(NOVA_POSHTA_API_URL, json=payload)
            response.raise_for_status()
            data = response.json()

            if not data["success"]:
                raise HTTPException(status_code=502, detail="error reques")
            if data["errors"]:
                raise HTTPException(status_code=502, detail=data["errors"])

            cities = data["data"]
            city_results = []
            for item in cities:
                result = CitySearchResult(
                    name_uk=item["Description"],
                    name_ru=item["DescriptionRu"],
                    ref=item["Ref"],
                    settlement_type_uk=item["SettlementTypeDescription"],
                    settlement_type_ru=item["SettlementTypeDescriptionRu"],
                    area_uk=item["AreaDescription"],
                    area_ru=item["AreaDescriptionRu"],
                )
                city_results.append(result)
            return city_results
    except httpx.TimeoutException as err:
        raise HTTPException(
            status_code=504, detail="Nova Poshta API timed out"
        ) from err
    except httpx.HTTPError as err:
        raise HTTPException(status_code=502, detail="error request") from err


async def search_warehouses(city_ref: str, search: str, page: int = 1, limit: int = 15):
    payload = {
        "apiKey": NOVA_POSHTA_API_KEY,
        "modelName": "Address",
        "calledMethod": "getWarehouses",
        "methodProperties": {
            "CityRef": city_ref,
            "FindByString": search,
            "Page": str(page),
            "Limit": str(limit),
        },
    }
    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            response = await client.post(NOVA_POSHTA_API_URL, json=payload)
            response.raise_for_status()
            data = response.json()

            if not data["success"]:
                raise HTTPException(status_code=502, detail="error reques")
            if data["errors"]:
                raise HTTPException(status_code=502, detail=data["errors"])

            warehouses = data["data"]
            result_warehouses = []
            for item in warehouses:
                result = WarehouseSearchResult(
                    ref=item["Ref"],
                    description=item["Description"],
                    description_ru=item["DescriptionRu"],
                    number=item["Number"],
                    short_address=item["ShortAddress"],
                    short_address_ru=item["ShortAddressRu"],
                    category=item["CategoryOfWarehouse"],
                )
                result_warehouses.append(result)
            return result_warehouses

    except httpx.TimeoutException as error:
        raise HTTPException(status_code=504, detail="Gatewai Timeout") from error
    except httpx.HTTPError as err:
        raise HTTPException(status_code=502, detail="Bad Gateway") from err
