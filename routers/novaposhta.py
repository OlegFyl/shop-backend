from fastapi import APIRouter, Depends, HTTPException, Query

from dependencies.auth import get_current_user
from dependencies.redis import check_rate_limit, get_redis
from integrations.novaposhta import search_cities, search_warehouses
from schemas.novaposhta import CitySearchResult, WarehouseSearchResult

router = APIRouter(
    prefix="/delivery/novaposhta",
    tags=["Delivery"],
    dependencies=[Depends(get_current_user)],
)


NOVAPOSHTA_CITIES_RATE_LIMIT = 20
NOVAPOSHTA_CITIES_RATE_WINDOW = 60

NOVAPOSHTA_WAREHOUSES_RATE_LIMIT = 15
NOVAPOSHTA_WAREHOUSES_RATE_WINDOW = 60


async def novaposhta_cities_rate_limit(
    current_user=Depends(get_current_user),
    redis=Depends(get_redis),
):
    group = "novaposhta:cities"
    user_id = current_user.id
    result = await check_rate_limit(
        redis,
        None,
        group,
        NOVAPOSHTA_CITIES_RATE_LIMIT,
        NOVAPOSHTA_CITIES_RATE_WINDOW,
        user_id=user_id,
    )
    if result:
        raise HTTPException(
            status_code=429, detail="Превышено количество запросов. Попробуйте позже"
        )


async def novaposhta_warehouse_rate_limit(
    current_user=Depends(get_current_user),
    redis=Depends(get_redis),
):
    group = "novaposhta:warehouses"
    user_id = current_user.id
    result = await check_rate_limit(
        redis,
        None,
        group,
        NOVAPOSHTA_WAREHOUSES_RATE_LIMIT,
        NOVAPOSHTA_WAREHOUSES_RATE_WINDOW,
        user_id=user_id,
    )
    if result:
        raise HTTPException(
            status_code=429, detail="Превышено количество запросов. Попробуйте позже"
        )


@router.get(
    "/cities",
    response_model=list[CitySearchResult],
    dependencies=[Depends(novaposhta_cities_rate_limit)],
)
async def get_cities(city: str):
    return await search_cities(city)


@router.get(
    "/warehouses",
    response_model=list[WarehouseSearchResult],
    dependencies=[Depends(novaposhta_warehouse_rate_limit)],
)
async def get_warehouses(
    city_ref: str,
    search: str = Query(..., min_length=1, max_length=100),
    page: int = Query(1, ge=1),
    limit: int = Query(15, ge=1, le=15),
):
    return await search_warehouses(
        city_ref=city_ref,
        search=search,
        page=page,
        limit=limit,
    )
