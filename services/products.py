import asyncio
import json
import logging
import uuid
import warnings
from decimal import ROUND_HALF_UP, Decimal
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException
from PIL import Image, ImageCms, ImageOps, UnidentifiedImageError
from pillow_heif import register_heif_opener
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy import exists, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.db_errors import handle_integrity_error
from models.category import Category
from models.order_items import OrderItem
from models.product_images import ProductImage
from models.products import Product
from services.currency import get_cached_usd_rate

logger = logging.getLogger(__name__)
register_heif_opener()

BASE_DIR = Path(__file__).resolve().parents[1]
MEDIA_DIR = BASE_DIR / "media" / "products"
MEDIA_DIR.mkdir(parents=True, exist_ok=True)

CATEGORY_MEDIA_DIR = BASE_DIR / "media" / "categories"
CATEGORY_MEDIA_DIR.mkdir(parents=True, exist_ok=True)


# СОЗДАТЬ ТОВАР ОНЛИ АДМИН
async def create_product_service(session, product, redis):
    category = await validate_product_category(session, product.category_id)
    new_product = Product(
        name=product.name,
        price=product.price,
        stock=product.stock,
        category=category,
        description=product.description,
    )
    session.add(new_product)
    try:
        await session.flush()
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        handle_integrity_error(exc)
    except Exception:
        await session.rollback()
        raise
    await invalidate_products_cache(redis, {new_product.id})
    return new_product


# КОНВЕРТАЦИЯ ЦЕНЫ + ВОЗВРАЩЕНИЕ КОНЕЧНОГО РЕЗУЛЬТАТА
def product_with_usd(product, decimal_rate):
    if not product.discount_active:
        discount_price = None
    elif product.discount_active and product.discount_percent is not None:
        discount_price = (
            product.price * (100 - product.discount_percent) / 100
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    else:
        discount_price = None
    if decimal_rate is None:
        price_usd = None
    if decimal_rate is not None:
        price_usd = (product.price / decimal_rate).quantize(Decimal("0.01"))
    return {
        "id": product.id,
        "name": product.name,
        "price": product.price,
        "discounted_price": discount_price,
        "discount_percent": product.discount_percent,
        "discount_active": product.discount_active,
        "stock": product.stock,
        "description": product.description,
        "category": {"id": product.category.id, "name": product.category.name},
        "price_usd": price_usd,
        "images": [
            {"id": image.id, "image_url": image.image_url, "is_main": image.is_main}
            for image in product.images
        ],
    }


# ВЫВОД ВСЕХ ТОВАРОВ
async def get_products_service(
    limit,
    offset,
    category_id,
    min_price,
    max_price,
    search,
    sort_by,
    discount_only: bool,
    session,
    redis: Redis,
):
    if min_price is not None and max_price is not None:
        if min_price > max_price:
            raise HTTPException(
                status_code=422, detail="Выбран не правильный диапазон цены!"
            )
    if search is not None:
        search = search.strip()
        if not search:
            search = None
    cached_products = None
    cache_key = (
        f"products:v2:{limit}:{offset}:{sort_by}:"
        f"{category_id if category_id is not None else 'all'}:"
        f"{min_price if min_price is not None else 'min'}:"
        f"{max_price if max_price is not None else 'max'}:"
        f"{search if search is not None else 'all'}:"
        f"discount:{discount_only}"
    )
    try:
        cached_products = await asyncio.wait_for(redis.get(cache_key), timeout=1.0)
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Redis не удалось прочитать кеш: %s", err)
    if cached_products is not None:
        try:
            cached_products_data = json.loads(cached_products)
        except json.JSONDecodeError:
            try:
                await asyncio.wait_for(redis.delete(cache_key), timeout=2.0)
            except (RedisError, asyncio.TimeoutError) as err:
                logger.warning("Не удалось удалить кэш Redis: %s", err)
        else:
            return cached_products_data
    stmt = select(Product).where(Product.category.has(Category.is_active.is_(True)))
    if category_id is not None:
        stmt = stmt.where(Product.category_id == category_id)
    if discount_only:
        stmt = stmt.where(
            Product.discount_active.is_(True),
            Product.discount_percent > 0,
        )
    if search is not None:
        search_pattern = f"%{search}%"
        stmt = stmt.where(
            or_(
                Product.name.ilike(search_pattern),
                Product.description.ilike(search_pattern),
            )
        )
    if min_price is not None:
        stmt = stmt.where(Product.price >= min_price)
    if max_price is not None:
        stmt = stmt.where(Product.price <= max_price)
    if sort_by == "newest":
        sort_order = (Product.created_at.desc(), Product.id.desc())
    elif sort_by == "price_asc":
        sort_order = (Product.price.asc(), Product.id.desc())
    else:
        sort_order = (Product.price.desc(), Product.id.asc())
    stmt = stmt.order_by(*sort_order)
    stmt = (
        stmt.limit(limit)
        .offset(offset)
        .options(
            selectinload(Product.images),
            selectinload(Product.category),
        )
    )
    result = await session.scalars(stmt)
    products = result.all()
    decimal_rate = await get_cached_usd_rate(redis)
    products_with_usd = []
    for product in products:
        products_with_usd.append(product_with_usd(product, decimal_rate))
    try:
        products_json = json.dumps(products_with_usd, default=str)
        await asyncio.wait_for(redis.set(cache_key, products_json, ex=300), timeout=2.0)
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Не удалось записать кэш Redis: %s", err)
    return products_with_usd


async def get_all_admin_products_service(session):
    result = await session.scalars(
        select(Product).options(
            selectinload(Product.category),
            selectinload(Product.images),
        )
    )
    return result.all()


# ТОЛЬКО ИЗБРАННЫЕ ТОВАРЫ ФИЛЬТР НА БД
async def get_featured_products_service(session, redis, limit=20):
    cache_key = f"products:v2:featured:{limit}"
    cached_products = None
    try:
        cached_products = await asyncio.wait_for(redis.get(cache_key), timeout=1.0)
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Redis не удалось прочитать кеш избранных товаров: %s", err)
    if cached_products is not None:
        try:
            return json.loads(cached_products)
        except json.JSONDecodeError:
            try:
                await asyncio.wait_for(redis.delete(cache_key), timeout=2.0)
            except (RedisError, asyncio.TimeoutError) as err:
                logger.warning("Не удалось удалить кеш избранных товаров: %s", err)
    stmt = (
        select(Product)
        .where(
            Product.is_featured.is_(True),
            Product.category.has(Category.is_active.is_(True)),
        )
        .order_by(Product.created_at.desc(), Product.id.desc())
        .limit(limit)
        .options(selectinload(Product.images), selectinload(Product.category))
    )
    result = await session.scalars(stmt)
    products = result.all()
    decimal_rate = await get_cached_usd_rate(redis)
    products_with_usd = [
        product_with_usd(product, decimal_rate) for product in products
    ]
    try:
        products_json = json.dumps(products_with_usd, default=str)
        await asyncio.wait_for(redis.set(cache_key, products_json, ex=300), timeout=2.0)
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Не удалось записать кеш избранных товаров: %s", err)
    return products_with_usd


# ВЫВОД КОНКРЕТНОГО ТОВАРА
async def get_product_id(session, product_id, redis):
    cached_product = None
    try:
        cached_product = await asyncio.wait_for(
            redis.get(f"product:v2:{product_id}"), timeout=1.0
        )
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Redis не удалось прочитать кэш: %s", err)
    if cached_product is not None:
        try:
            cached_product_data = json.loads(cached_product)
        except json.JSONDecodeError:
            try:
                await asyncio.wait_for(
                    redis.delete(f"product:v2:{product_id}"), timeout=2.0
                )
            except (RedisError, asyncio.TimeoutError) as err:
                logger.warning("Не удалось удалить кэш Redis: %s", err)
        else:
            return cached_product_data
    stmt = (
        select(Product)
        .where(
            Product.id == product_id,
            Product.category.has(Category.is_active.is_(True)),
        )
        .options(
            selectinload(Product.images),
            selectinload(Product.category),
        )
    )
    product = await session.scalar(stmt)
    if product is None:
        raise HTTPException(status_code=404, detail="Товар не найден")
    decimal_rate = await get_cached_usd_rate(redis)
    current_price = product_with_usd(product, decimal_rate)
    try:
        product_json = json.dumps(current_price, default=str)
        await asyncio.wait_for(
            redis.set(f"product:v2:{product_id}", product_json, ex=300), timeout=2.0
        )
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Запись в Redis не удалась: %s", err)
    return current_price


# ФУНКЦИЯ УДАЛЕНИЯ КЭША РЕДИС
async def invalidate_products_cache(redis: Redis, product_ids: set[int]):
    try:
        if product_ids:
            product_keys = [f"product:v2:{product_id}" for product_id in product_ids]
            await asyncio.wait_for(redis.delete(*product_keys), timeout=2.0)
        keys_batch = []
        async for key in redis.scan_iter(match="products:v2:*"):
            keys_batch.append(key)
            if len(keys_batch) >= 100:
                await asyncio.wait_for(redis.delete(*keys_batch), timeout=2.0)
                keys_batch.clear()
        if keys_batch:
            await asyncio.wait_for(redis.delete(*keys_batch), timeout=2.0)
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Не удалось очистить кэш Redis: %s", err)


# ОБНОВЛЕНИЯ ТОВАРА
async def update_product_service(
    session: AsyncSession, product_id, product_data, redis: Redis
):
    product = await session.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Товар не найден")
    update_data = product_data.model_dump(exclude_unset=True)
    if "category_id" in update_data:
        await validate_product_category(session, update_data["category_id"])
    for field, value in update_data.items():
        setattr(product, field, value)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        handle_integrity_error(exc)
    except Exception:
        await session.rollback()
        raise
    await session.refresh(product)
    await invalidate_products_cache(redis, {product_id})
    return product


MAX_IMAGE_SIZE = 20 * 1024 * 1024
MAX_TOTAL_SIZE = 200 * 1024 * 1024
MAX_IMAGE_DIMENSION = 6000
MAX_IMAGE_PIXELS = 36_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "HEIF", "MPO"}
_SRGB = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))


def _to_srgb(image: Image.Image) -> Image.Image:
    icc = image.info.get("icc_profile")
    if not icc:
        return image
    try:
        if image.mode == "P":
            has_transparency = "transparency" in image.info
            image = image.convert("RGBA" if has_transparency else "RGB")
        if image.mode not in ("RGB", "RGBA", "CMYK"):
            return image
        source = ImageCms.ImageCmsProfile(BytesIO(icc))
        alpha = image.getchannel("A") if image.mode == "RGBA" else None
        base = image.convert("RGB") if image.mode == "RGBA" else image
        converted = ImageCms.profileToProfile(
            base,
            source,
            _SRGB,
            outputMode="RGB",
        )
        if converted is None:
            return image
        if alpha is not None:
            converted.putalpha(alpha)
        return converted
    except (ImageCms.PyCMSError, OSError, ValueError):
        return image


def process_image(data: bytes, max_side: int = 1600) -> bytes:
    if not data:
        raise HTTPException(400, "Файл пустой")
    if not isinstance(max_side, int) or isinstance(max_side, bool) or max_side <= 0:
        raise ValueError("max_side должен быть положительным целым числом")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(data)) as opened:
                if opened.format not in ALLOWED_FORMATS:
                    raise HTTPException(400, "Формат фото не поддерживается!")
                if max(opened.size) > MAX_IMAGE_DIMENSION:
                    raise HTTPException(413, "Разрешение изображения слишком большое!")
                opened.load()
                transposed = ImageOps.exif_transpose(opened)
                image: Image.Image = transposed if transposed is not None else opened
                image.thumbnail((max_side, max_side))
                has_alpha = "A" in image.getbands() or "transparency" in image.info
                image = _to_srgb(image)
                if image.mode not in ("RGB", "RGBA"):
                    image = image.convert("RGBA" if has_alpha else "RGB")
                output = BytesIO()
                image.save(
                    output,
                    format="WEBP",
                    quality=90,
                    exif=b"",
                    xmp=b"",
                )
                return output.getvalue()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning) as err:
        raise HTTPException(413, "Размер изображения превышает лимит!") from err
    except (UnidentifiedImageError, OSError, ValueError) as err:
        raise HTTPException(400, "Файл повреждён или не поддерживается") from err


# ЗАГРУЗКА ФОТО ТОВАРА АДМИН
IMAGE_SEMAPHORE = asyncio.Semaphore(2)


async def upload_images_service(product_id, files, session, redis):
    if not files:
        raise HTTPException(status_code=400, detail="Список фото пустой")
    if len(files) > 10:
        raise HTTPException(status_code=400, detail="Максимум 10 фото на загрузку")
    if await session.get(Product, product_id) is None:
        raise HTTPException(status_code=404, detail="Товар не найден")
    saved_files: list[Path] = []
    committed = False
    total_size = 0
    uploaded_images = []
    try:
        for file in files:
            data = await file.read(MAX_IMAGE_SIZE + 1)
            if len(data) > MAX_IMAGE_SIZE:
                raise HTTPException(
                    status_code=413, detail="Размер изображения превышает 20 МБ"
                )
            total_size += len(data)
            if total_size > MAX_TOTAL_SIZE:
                raise HTTPException(
                    status_code=413, detail="Общий размер фото превышает 200 МБ"
                )
            async with IMAGE_SEMAPHORE:
                webp = await asyncio.to_thread(process_image, data, 2000)
            file_path = MEDIA_DIR / f"{uuid.uuid4().hex}.webp"
            saved_files.append(file_path)
            await asyncio.to_thread(file_path.write_bytes, webp)
        locked = await session.scalar(
            select(Product).where(Product.id == product_id).with_for_update()
        )
        if locked is None:
            raise HTTPException(status_code=404, detail="Товар не найден")
        has_main_image = bool(
            await session.scalar(
                select(ProductImage.id)
                .where(
                    ProductImage.product_id == product_id,
                    ProductImage.is_main.is_(True),
                )
                .limit(1)
            )
        )
        for index, file_path in enumerate(saved_files):
            image = ProductImage(
                product_id=product_id,
                image_url=file_path.relative_to(BASE_DIR).as_posix(),
                is_main=not has_main_image and index == 0,
            )
            session.add(image)
            uploaded_images.append(image)
        await session.commit()
        committed = True
    except Exception:
        await session.rollback()
        if not committed:
            for path in saved_files:
                try:
                    path.unlink(missing_ok=True)
                except OSError as err:
                    logger.warning("Не удалось удалить файл %s: %s", path, err)
        raise
    await invalidate_products_cache(redis, {product_id})
    return uploaded_images


# ВЫБОР ГЛАВНОГО ФОТО ТОВАРА
async def set_main_product_image_service(product_id, image_id, session, redis):
    stmt = select(Product).where(Product.id == product_id).with_for_update()
    product_result = await session.scalar(stmt)
    if product_result is None:
        raise HTTPException(status_code=404, detail="Продукт не найден!")
    stmt_photo = (
        select(ProductImage)
        .where(ProductImage.id == image_id)
        .where(ProductImage.product_id == product_id)
    )
    photo_result = await session.scalar(stmt_photo)
    if photo_result is None:
        raise HTTPException(status_code=404, detail="Фото не найдено!")
    if photo_result.is_main:
        return photo_result
    main_photo = (
        select(ProductImage)
        .where(ProductImage.product_id == product_id)
        .where(ProductImage.is_main.is_(True))
    )
    result_main_photo = await session.scalar(main_photo)
    try:
        if result_main_photo is not None:
            result_main_photo.is_main = False
            await session.flush()
        photo_result.is_main = True
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        handle_integrity_error(err)
    except Exception:
        await session.rollback()
        logger.exception("Ошибка записи в БД!")
        raise
    await invalidate_products_cache(redis, {product_id})
    return photo_result


# УДАЛЯЕМ ТОВАР
async def delete_product_service(session: AsyncSession, product_id, redis: Redis):
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(
            selectinload(Product.images),
        )
    )
    product = await session.scalar(stmt)
    if product is None:
        return None
    stmt = select(exists().where(OrderItem.product_id == product_id))
    has_order_items = await session.scalar(stmt)
    if has_order_items:
        raise HTTPException(status_code=409, detail="Товар используется в заказах!")
    image_url = [image.image_url for image in product.images]
    await session.delete(product)
    await session.commit()
    for file in image_url:
        file_dir = (BASE_DIR / Path(file)).resolve()
        file_found = file_dir.is_relative_to(MEDIA_DIR.resolve())
        if not file_found:
            logger.warning("Небезопасный путь к файлу: %s", file_dir)
            continue
        try:
            file_dir.unlink()
        except OSError as err:
            logger.warning("файл не удалось удалить: %s", err)
    await invalidate_products_cache(redis, {product_id})
    return {"message": "Товар удален!", "product_id": product_id}


# УДАЛЯЕМ ФОТО ТОВАРА
async def delete_photo_service(
    product_id,
    image_id,
    session: AsyncSession,
    redis: Redis,
):
    product_result = await session.scalar(
        select(Product).where(Product.id == product_id).with_for_update()
    )
    if product_result is None:
        raise HTTPException(status_code=404, detail="Товар не найден!")
    stmt = (
        select(ProductImage)
        .where(ProductImage.id == image_id)
        .where(ProductImage.product_id == product_id)
    )
    photo_result = await session.scalar(stmt)
    if photo_result is None:
        raise HTTPException(
            status_code=404, detail="Неправильный запрос или фото не найдено!"
        )
    main_photo = photo_result.is_main
    image_url = photo_result.image_url
    await session.delete(photo_result)
    if main_photo:
        stmt = (
            select(ProductImage)
            .where(ProductImage.id != image_id)
            .where(ProductImage.product_id == product_id)
            .order_by(ProductImage.id.asc())
            .limit(1)
        )
        photo = await session.scalar(stmt)
        if photo:
            photo.is_main = True
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        handle_integrity_error(exc)
    except Exception:
        await session.rollback()
        raise
    image_dir = (BASE_DIR / Path(image_url)).resolve()
    is_safe = image_dir.is_relative_to(MEDIA_DIR.resolve())
    if not is_safe:
        logger.warning(
            "Файл не был найден по указаном пути или был удален: %s", image_dir
        )
    if is_safe:
        try:
            image_dir.unlink()
        except OSError as err:
            logger.warning("Не удалось удалить фото: %s", err)
    if not is_safe:
        logger.warning("Небезопасный путь к файлу, удаление пропущено")
    await invalidate_products_cache(redis, {product_id})
    return {"message": "Успешшно удалено!"}


# ЗАДАЕМ СКИДКУ ТОВАРУ
async def set_product_discount_service(
    product_id,
    discount_data,
    session,
    redis,
):
    stmt = select(Product).where(Product.id == product_id)
    product = await session.scalar(stmt)
    if product is None:
        raise HTTPException(status_code=404, detail="Товар не найден!")
    product.discount_percent = discount_data.discount_percent
    product.discount_active = True
    try:
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        handle_integrity_error(err)
    except Exception:
        await session.rollback()
        raise
    await invalidate_products_cache(redis, {product_id})
    return {
        "id": product.id,
        "name": product.name,
        "price": product.price,
        "discount_percent": product.discount_percent,
        "discount_active": product.discount_active,
    }


# УДАЛЕНИЯ СКИДКИ ТОВАРА
async def delete_product_discount_service(product_id, session, redis):
    stmt = select(Product).where(Product.id == product_id)
    product = await session.scalar(stmt)
    if product is None:
        raise HTTPException(status_code=404, detail="Товар не найден")
    if not product.discount_active:
        raise HTTPException(status_code=409, detail="У товара нет активной скидки!")
    product.discount_percent = None
    product.discount_active = False
    try:
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        handle_integrity_error(err)
    except Exception:
        await session.rollback()
        raise
    await invalidate_products_cache(redis, {product_id})
    return {"message": "Скидка удалена!", "product_id": product_id}


# ПРОВЕРКА СУЩЕСТВОВАНИЯ КАТЕГОРИИ
async def validate_product_category(session, category_id):
    stmt = select(Category).where(Category.id == category_id, Category.is_active)
    result = await session.scalar(stmt)
    if result is None:
        raise HTTPException(
            status_code=422, detail="Категория не найдена или не активна"
        )
    return result
