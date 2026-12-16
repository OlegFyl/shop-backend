import asyncio
import logging
from decimal import Decimal, InvalidOperation

import httpx
from fastapi import HTTPException
from redis.asyncio import Redis
from redis.exceptions import RedisError

from integrations.nbu import get_usd_rate

logger = logging.getLogger(__name__)


async def get_usd_rate_service():
    try:
        rate = await get_usd_rate()
        return rate
    except httpx.TimeoutException as err:
        raise HTTPException(
            status_code=504, detail="Превышено время ожидания!"
        ) from err
    except httpx.HTTPError as err:
        raise HTTPException(
            status_code=502, detail="Currency service unavailable"
        ) from err
    except ValueError as err:
        logger.warning("НБУ вернул некорректный курс: %s", err)
        raise HTTPException(
            status_code=502, detail="Invalid currency rate from NBU"
        ) from err


async def get_currency_service(redis: Redis):
    try:
        cached_rate = await get_cached_usd_rate(redis)
        if cached_rate is None:
            raise HTTPException(
                status_code=503, detail="Запрос к Redis не вернул результат  rate USD!"
            )
        if cached_rate is not None:
            return {"currency": "USD", "rate": float(cached_rate)}
    except (RedisError, asyncio.TimeoutError) as err:
        logger.warning("Не удалось прочитать кэш Redis: %s", err)
        raise HTTPException(
            status_code=503, detail="Запрос к Redis не вернул результат rate USD!"
        ) from err


async def get_cached_usd_rate(redis):
    try:
        usd_cached = await asyncio.wait_for(redis.get("currency:USD"), timeout=2.0)
    except RedisError as err:
        logger.warning("Не удалось прочитать кэш Redis usd_rate: %s", err)
        return None
    except (TimeoutError, asyncio.TimeoutError) as err:
        logger.warning("Не удалось прочитать кэш Redis usd_rate: %s", err)
        return None
    if usd_cached is None:
        return None
    try:
        usd_cached = Decimal(usd_cached)
    except InvalidOperation:
        return None
    if not usd_cached.is_finite():
        return None
    if usd_cached <= 0:
        return None
    return usd_cached
