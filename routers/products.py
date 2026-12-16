from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from pydantic import WithJsonSchema
from redis.asyncio import Redis

from database import get_async_session
from dependencies.auth import require_admin
from dependencies.redis import check_rate_limit, get_redis
from schemas.products import (
    ProductCreate,
    ProductCreateResponse,
    ProductDelResponse,
    ProductDiscountResponse,
    ProductDiscountUpdate,
    ProductImageResponse,
    ProductPublicResponse,
    ProductUpdate,
)
from services.products import (
    create_product_service,
    delete_photo_service,
    delete_product_discount_service,
    delete_product_service,
    get_all_admin_products_service,
    get_featured_products_service,
    get_product_id,
    get_products_service,
    set_main_product_image_service,
    set_product_discount_service,
    update_product_service,
    upload_images_service,
)

router = APIRouter(prefix="/products", tags=["Products"])

UploadFileBinary = Annotated[
    UploadFile, WithJsonSchema({"type": "string", "format": "binary"})
]

PRODUCTS_RATE_LIMIT = 100
PRODUCTS_RATE_WINDOW = 60


# ФУНКЦИЯ ОГРАНИЧЕНИЯ ЗАПРОСОВ
async def products_rate_limit(
    request: Request,
    redis=Depends(get_redis),
):
    client_ip = request.client.host if request.client else "unknown"
    result = await check_rate_limit(
        redis, client_ip, "products", PRODUCTS_RATE_LIMIT, PRODUCTS_RATE_WINDOW
    )
    if result:
        raise HTTPException(
            status_code=429, detail="Превышено количество запросов. Попробуйте позже"
        )


# ПОСМОТРЕТЬ ТОВАРЫ
@router.get(
    "",
    response_model=list[ProductPublicResponse],
    dependencies=[Depends(products_rate_limit)],
)
async def get_products(
    sort_by: Literal["newest", "price_asc", "price_desc"] = "newest",
    search: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
    category_id: Annotated[int | None, Query(ge=1)] = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    discount_only: bool = False,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await get_products_service(
        limit,
        offset,
        category_id,
        min_price,
        max_price,
        search,
        sort_by,
        discount_only,
        session,
        redis,
    )


# ТОВАРЫ ДЛЯ АДМИНА ДЕАКТИВИРОВАННЫЕ КАТЕГОРИИ
@router.get("/admin", dependencies=[Depends(require_admin)])
async def get_all_products(session=Depends(get_async_session)):
    return await get_all_admin_products_service(session)


# ИЗБРАННЫЕ ТОВАРЫ ДЛЯ ГЛАВНОЙ СТРАНИЦЫ
@router.get(
    "/featured",
    response_model=list[ProductPublicResponse],
    dependencies=[Depends(products_rate_limit)],
)
async def get_featured_products(
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    session=Depends(get_async_session),
    redis: Redis = Depends(get_redis),
):
    return await get_featured_products_service(session, redis, limit)


# ПОСМОТРЕТЬ  ТОВАР ПО ИД
@router.get(
    "/{product_id}",
    response_model=ProductPublicResponse,
    dependencies=[Depends(products_rate_limit)],
)
async def get_product(
    product_id: int,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await get_product_id(session, product_id, redis)


# СОЗДАТЬ ТОВАР ОНЛИ АДМИН
@router.post(
    "",
    dependencies=[Depends(require_admin)],
    response_model=ProductCreateResponse,
)
async def create_post_products(
    product: ProductCreate,
    session=Depends(get_async_session),
    redis: Redis = Depends(get_redis),
):
    return await create_product_service(session, product, redis)


# ИЗМЕНИТЬ ТОВАР ОНЛИ АДМИН
@router.patch("/{product_id}", dependencies=[Depends(require_admin)])
async def update_products(
    product_id: int,
    product_data: ProductUpdate,
    session=Depends(get_async_session),
    redis: Redis = Depends(get_redis),
):
    return await update_product_service(session, product_id, product_data, redis)


# УДАЛИТЬ ТОВАР ОНЛИ АДМИН
@router.delete(
    "/{product_id}",
    response_model=ProductDelResponse,
    dependencies=[Depends(require_admin)],
)
async def delete_product(
    product_id: int,
    session=Depends(get_async_session),
    redis: Redis = Depends(get_redis),
):
    result = await delete_product_service(session, product_id, redis)
    if result is None:
        raise HTTPException(status_code=404, detail="Товар не найден!")
    return result


# ЗАГРУЗКА ФОТО
@router.post(
    "/{product_id}/images",
    dependencies=[Depends(require_admin)],
    response_model=list[ProductImageResponse],
)
async def upload_images(
    product_id: int,
    files: Annotated[list[UploadFileBinary], File()],
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await upload_images_service(product_id, files, session, redis)


# ВЫБОР ГЛАВНОГО ФОТО
@router.patch(
    "/{product_id}/images/{image_id}/main",
    dependencies=[Depends(require_admin)],
    response_model=ProductImageResponse,
)
async def set_main_product_image(
    product_id: int,
    image_id: int,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    result = await set_main_product_image_service(product_id, image_id, session, redis)
    return result


# УДАЛИТЬ ИЗОБРАЖЕНИЕ ТОВАРА
@router.delete(
    "/{product_id}/images/{image_id}",
    dependencies=[Depends(require_admin)],
)
async def delete_photo(
    product_id: int,
    image_id: int,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    result = await delete_photo_service(product_id, image_id, session, redis)
    return result


# ДОБАВЛЯЕМ СКИДКУ ТОВАРУ
@router.patch(
    "/{product_id}/discount",
    dependencies=[Depends(require_admin)],
    response_model=ProductDiscountResponse,
)
async def discount_product(
    product_id: int,
    discount_data: ProductDiscountUpdate,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await set_product_discount_service(product_id, discount_data, session, redis)


# УДАЛЯЕМ СКИДКУ
@router.delete(
    "/{product_id}/discount",
    dependencies=[Depends(require_admin)],
    response_model=ProductDelResponse,
)
async def delete_discount_product(
    product_id: int,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await delete_product_discount_service(product_id, session, redis)
