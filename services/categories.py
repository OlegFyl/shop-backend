import asyncio
import logging
import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from models.category import Category
from models.products import Product
from services.products import (
    BASE_DIR,
    CATEGORY_MEDIA_DIR,
    IMAGE_SEMAPHORE,
    MAX_IMAGE_SIZE,
    invalidate_products_cache,
    process_image,
)

logger = logging.getLogger(__name__)


async def get_categories_service(session):
    stmt = (
        select(Category).where(Category.is_active).order_by(Category.sort_order.asc())
    )
    result = await session.execute(stmt)
    return result.scalars().all()


async def get_all_categories_service(session):
    stmt = select(Category).order_by(
        Category.sort_order.asc(),
        Category.id.asc(),
    )
    result = await session.execute(stmt)
    return result.scalars().all()


async def create_category_service(create_category, session):
    new_category = Category(
        name=create_category.name,
        image=create_category.image,
        sort_order=create_category.sort_order,
        is_active=create_category.is_active,
    )
    session.add(new_category)
    try:
        await session.commit()
        await session.refresh(new_category)
    except IntegrityError as err:
        await session.rollback()
        raise HTTPException(
            status_code=409, detail=("Категория с таким названием уже существует")
        ) from err
    except Exception:
        await session.rollback()
        raise
    return new_category


async def update_category_service(category_id, patch_data, session, redis):
    category = await session.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Категория не найдена!")
    stmt = select(Product.id).where(Product.category_id == category_id)
    result = await session.execute(stmt)
    product = result.scalars()
    product_ids = set(product)
    update_data = patch_data.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="Список изменений пуст")
    for key, value in update_data.items():
        setattr(category, key, value)
    try:
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        raise HTTPException(
            status_code=409, detail="Категория с таким названием уже существует"
        ) from err
    except Exception:
        await session.rollback()
        raise
    await invalidate_products_cache(redis, product_ids)
    await session.refresh(category)
    return category


async def deactivate_category_service(category_id, session, redis):
    category = await session.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Категория не найдена!")
    stmt = select(Product.id).where(Product.category_id == category.id)
    result = await session.scalars(stmt)
    product_ids = set(result.all())
    category.is_active = False
    try:
        await session.commit()
    except Exception:
        await session.rollback()
        raise
    await invalidate_products_cache(redis, product_ids)
    return category


# ЗАГРУЗКА ЗАГЛАВНОГО ФОТО КАТЕГОРИИ
async def upload_category_image_service(category_id, file, session, redis):
    stmt = select(Category).where(Category.id == category_id)
    category = await session.scalar(stmt)
    if category is None:
        raise HTTPException(
            status_code=404,
            detail="Категория не найдена.",
        )
    stmt = select(Product.id).where(Product.category_id == category.id)
    result = await session.scalars(stmt)
    product_ids = set(result.all())
    data = await file.read(MAX_IMAGE_SIZE + 1)
    if len(data) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Размер изображения превышает 20 МБ",
        )
    async with IMAGE_SEMAPHORE:
        webp = await asyncio.to_thread(process_image, data, 1200)
    old_image = category.image
    media_root = CATEGORY_MEDIA_DIR.resolve()
    unique_id = uuid.uuid4().hex
    filename = f"{unique_id}.webp"
    file_path = CATEGORY_MEDIA_DIR / filename
    image_url = file_path.relative_to(BASE_DIR).as_posix()
    try:
        await asyncio.to_thread(file_path.write_bytes, webp)
    except OSError as err:
        try:
            file_path.unlink(missing_ok=True)
        except OSError:
            logger.exception(
                "Не удалось удалить частично записанный файл: %s",
                file_path,
            )
        logger.exception("Не удалось сохранить изображение категории!")
        raise HTTPException(
            status_code=500,
            detail="Не удалось сохранить изображение категории",
        ) from err
    category.image = image_url
    try:
        await session.commit()
    except Exception:
        await session.rollback()
        try:
            file_path.unlink(missing_ok=True)
        except OSError:
            logger.exception(
                "Не удалось удалить новое изображение: %s",
                file_path,
            )
        logger.exception("Не удалось изменить фотографию категории!")
        raise
    await invalidate_products_cache(redis, product_ids)
    if old_image is not None:
        old_path = (BASE_DIR / old_image).resolve()
        try:
            if (
                old_path.is_relative_to(media_root)
                and old_path != file_path.resolve()
                and old_path.is_file()
            ):
                await asyncio.to_thread(old_path.unlink)
        except OSError:
            logger.exception(
                "Не удалось удалить старое изображение категории: %s",
                old_path,
            )
    return category
