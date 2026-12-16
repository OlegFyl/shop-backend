import asyncio
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash

from core.config import settings

load_dotenv()

password_hash = PasswordHash.recommended()
DUMMY_HASH = password_hash.hash("dummy-password")
ARGON2_SEMAPHORE = asyncio.Semaphore(4)

###
# СОЗДАЕМ ТОКЕН
SECRET_KEY = settings.jwt_secret_key
ALGORITHM = "HS256"


def create_access_token(username: str, token_version: int):
    expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    token_id = str(uuid4())
    payload = {
        "sub": username,
        "type": "access",
        "jti": token_id,
        "exp": expire,
        "token_version": token_version,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(
    username: str,
    family_id: str,
    expire_at: datetime,
    token_version: int,
):
    token_id = str(uuid4())
    payload = {
        "sub": username,
        "type": "refresh",
        "jti": token_id,
        "family_id": family_id,
        "exp": expire_at,
        "token_version": token_version,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


# ХЕШИРУЕМ ПАРОЛЬ синхр
def get_password_hash(password: str) -> str:
    return password_hash.hash(password)


# ПРОВЕРЯЕМ ПАРОЛЬ синхр
def get_verify_password(password: str, password_hashe: str) -> bool:
    return password_hash.verify(password, password_hashe)


# ХЕШИРУЕМ ПАРОЛЬ асинх!
async def get_password_hash_async(password: str) -> str:
    async with ARGON2_SEMAPHORE:
        return await asyncio.to_thread(get_password_hash, password)


# ПРОВЕРЯЕМ ПАРОЛЬ асинхр
async def get_verify_password_async(password: str, password_hash: str) -> bool:
    async with ARGON2_SEMAPHORE:
        return await asyncio.to_thread(get_verify_password, password, password_hash)
