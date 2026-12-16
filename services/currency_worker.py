import asyncio
import logging

from fastapi import HTTPException
from redis.exceptions import RedisError

from services.currency import get_usd_rate_service

logger = logging.getLogger(__name__)


async def currency_background_worker(redis):
    try:
        while True:
            try:
                await update_currency(redis)
            except Exception:
                logger.exception("Непредвиденная ошибка в currency worker")
            await asyncio.sleep(600)
    except asyncio.CancelledError:
        logger.info("Currency worker stopped")
        raise


async def update_currency(redis):
    try:
        current_rate_usd = await get_usd_rate_service()
        await asyncio.wait_for(
            redis.set("currency:USD", str(current_rate_usd), ex=3600), timeout=2.0
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        logger.warning(
            "Не удалось записать кэш Redis, или превышено время ожидания!: %s", err
        )
    except HTTPException as err:
        logger.warning("Не удалось получить курс: %s", err)
