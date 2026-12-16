from fastapi import APIRouter, Depends, File, UploadFile

from database import get_async_session
from dependencies.auth import require_admin
from dependencies.redis import get_redis
from schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate
from services.categories import (
    create_category_service,
    deactivate_category_service,
    get_all_categories_service,
    get_categories_service,
    update_category_service,
    upload_category_image_service,
)

router = APIRouter(
    prefix="/categories",
    tags=["Category"],
)


# АКТИВНЫЕ КАТЕГОРИИ
@router.get("", response_model=list[CategoryResponse])
async def get_categories(
    session=Depends(get_async_session),
):
    return await get_categories_service(session)


# ВСЕ КАТЕГОРИИ ДЛЯ АДМИНА
@router.get(
    "/admin",
    response_model=list[CategoryResponse],
    dependencies=[Depends(require_admin)],
)
async def get_categories_deactive(
    session=Depends(get_async_session),
):
    return await get_all_categories_service(session)


@router.post("", response_model=CategoryResponse, dependencies=[Depends(require_admin)])
async def create_category(
    category_creat: CategoryCreate,
    session=Depends(get_async_session),
):
    return await create_category_service(category_creat, session)


@router.patch(
    "/{category_id}",
    response_model=CategoryResponse,
    dependencies=[Depends(require_admin)],
)
async def update_category(
    category_id: int,
    patch_data: CategoryUpdate,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await update_category_service(category_id, patch_data, session, redis)


@router.patch(
    "/{category_id}/deactivate",
    dependencies=[Depends(require_admin)],
    response_model=CategoryResponse,
)
async def deactivate_category(
    category_id: int,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await deactivate_category_service(category_id, session, redis)


@router.patch("/{category_id}/upload-image", dependencies=[Depends(require_admin)])
async def upload_category_image(
    category_id: int,
    file: UploadFile = File(...),
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    return await upload_category_image_service(category_id, file, session, redis)
