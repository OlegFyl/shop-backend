import asyncio
import hashlib
import logging
import secrets

from fastapi import HTTPException
from redis import RedisError
from sqlalchemy import select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import selectinload

from core.config import settings
from core.security import get_password_hash_async
from dependencies.redis import clear_login_failures
from models.users import User

logger = logging.getLogger(__name__)

# СКРИПТ ЗАПИСИ КЛЮЧЕЙ
SAVE_RESET_TOKEN_SCRIPT = """
local old_hash = redis.call("GET", KEYS[2])
if old_hash then
    redis.call("DEL", "pwreset:" .. old_hash)
end
redis.call("SET", KEYS[1], ARGV[1], "EX", ARGV[3])
redis.call("SET", KEYS[2], ARGV[2], "EX", ARGV[3])
return 1
"""

# СКРИПТ УДАЛЕНИЯ КЛЮЧЕЙ
CONSUME_RESET_TOKEN_SCRIPT = """
local user_id = redis.call("GET", KEYS[1])
if not user_id then
    return nil
end
local user_key = "pwreset:user:" .. user_id
local stored_hash = redis.call("GET", user_key)
if stored_hash ~= ARGV[1] then
    return nil
end
redis.call("DEL", KEYS[1])
redis.call("DEL", user_key)
return user_id
"""


async def reset_password_service(data, redis, session):
    user_id = await consume_reset_token(redis, data.token)
    if user_id is None:
        raise HTTPException(
            status_code=400, detail="Ссылка недействительна или устарела!"
        )
    stmt = select(User).options(selectinload(User.customer)).where(User.id == user_id)
    user = await session.scalar(stmt)
    if user is None:
        raise HTTPException(
            status_code=400, detail="Ссылка недействительна или устарела!"
        )
    if not user.is_active:
        raise HTTPException(
            status_code=400, detail="Ссылка недействительна или устарела!"
        )
    new_password_hash = await get_password_hash_async(data.new_password)
    stmt = (
        update(User)
        .where(
            User.id == user.id,
            User.token_version == user.token_version,
        )
        .values(
            password_hash=new_password_hash,
            token_version=User.token_version + 1,
        )
        .returning(User.token_version)
        .execution_options(synchronize_session=False)
    )
    username = user.username
    phone = user.customer.phone if user.customer is not None else None
    try:
        result = await session.execute(stmt)
        new_token_version = result.scalar_one_or_none()
        if new_token_version is None:
            await session.rollback()
            raise HTTPException(
                status_code=409,
                detail="Пароль уже был изменён. Запросите новую ссылку.",
            )
        await session.commit()
    except SQLAlchemyError as err:
        await session.rollback()
        logger.exception("Ошибка БД при восстановлении пароля")
        raise HTTPException(
            status_code=503, detail="Не удалось изменить пароль. Попробуйте позже!"
        ) from err
    try:
        await clear_login_failures(redis, username)
        if phone is not None:
            await clear_login_failures(redis, phone)
    except (RedisError, TimeoutError, asyncio.TimeoutError):
        logger.exception("Не удалось очистить счётчики входа после сброса пароля")
    return {"message": "Пароль успешно изменён!"}


# СОЗДАЕМ ТОКЕН
async def create_reset_token(redis, user_id: int):
    reset_token = generate_reset_token()
    hash_token = hash_reset_token(reset_token)
    try:
        result = await save_reset_token(redis, user_id, hash_token)
        if not result:
            raise HTTPException(
                status_code=503, detail="Сервис временно недоступен. Попробуйте позже."
            )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        raise HTTPException(
            status_code=503, detail="Сервис временно недоступен. Попробуйте позже."
        ) from err
    return reset_token


async def save_reset_token(redis, user_id: int, token_hash: str):
    token_key = f"pwreset:{token_hash}"
    user_key = f"pwreset:user:{user_id}"
    ttl = 3600
    try:
        result = await asyncio.wait_for(
            redis.eval(
                SAVE_RESET_TOKEN_SCRIPT,
                2,
                token_key,
                user_key,
                str(user_id),
                token_hash,
                ttl,
            ),
            timeout=2.0,
        )
    except (TimeoutError, asyncio.TimeoutError):
        logger.warning("Таймаут при сохранении токена восстановления")
        raise
    except RedisError:
        logger.exception("Ошибка Redis при сохранении токена восстановления")
        raise
    return result == 1


async def consume_reset_token(redis, token: str):
    hash_token = hash_reset_token(token)
    token_key = f"pwreset:{hash_token}"
    try:
        user_id = await asyncio.wait_for(
            redis.eval(CONSUME_RESET_TOKEN_SCRIPT, 1, token_key, hash_token),
            timeout=2.0,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        logger.exception("Ошибка при потреблении токена восстановления")
        raise HTTPException(
            status_code=503,
            detail="Сервис временно недоступен. Попробуйте позже.",
        ) from err
    if user_id is not None:
        user_id = int(user_id)
    return user_id


async def create_admin_password_reset_link(
    user_id,
    admin_id,
    redis,
    session,
):
    stmt = select(User).where(User.id == user_id)
    user = await session.scalar(stmt)
    if user is None or not user.is_active or user.role != "user":
        raise HTTPException(
            status_code=404,
            detail="Пользователь не найден или недоступен",
        )
    reset_token = await create_reset_token(redis, user.id)
    reset_link = (
        f"{settings.frontend_url.rstrip('/')}/reset-password#token={reset_token}"
    )
    logger.info(
        "Администратор %s создал ссылку сброса пароля для пользователя %s",
        admin_id,
        user.id,
    )
    return {
        "reset_url": reset_link,
        "expires_in": 3600,
    }


def generate_reset_token():
    return secrets.token_urlsafe(32)


def hash_reset_token(token: str):
    token_bytes = token.encode()
    result_token = hashlib.sha256(token_bytes)
    return result_token.hexdigest()
