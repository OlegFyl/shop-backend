import asyncio
import logging

from fastapi import Request
from redis import RedisError
from redis.asyncio import Redis

logger = logging.getLogger(__name__)


def get_redis(request: Request) -> Redis:
    return request.app.state.redis


def normalize_login(login):
    return login.strip().casefold()


def redis_key_login(login):
    normalized_login = normalize_login(login)
    return f"login:attempts:user:{normalized_login}"


LOGIN_ATTEMPT_SCRIPT = """
local count = redis.call("INCR", KEYS[1])

if count == 1 then
    redis.call("EXPIRE", KEYS[1], 900)
end

return count
"""

IP_FAIL_SCRIPT = """
local count = redis.call("INCR", KEYS[1])

if count == 1 then
    redis.call("EXPIRE", KEYS[1], 900)
end

if count > tonumber(ARGV[1]) then
    redis.call("SET", KEYS[2], "1", "EX", 900, "NX")
end

return count
"""

RATE_LIMIT_REQUEST = """
local count_request = redis.call("INCR", KEYS[1])
if count_request == 1 then
    redis.call("EXPIRE", KEYS[1], ARGV[1])
end
if count_request > tonumber(ARGV[2]) then
    return 1
end
return 0

"""


# ОГРАНИЧЕНИЕ ПО IP
async def limit_loging(redis: Redis, key, login):
    count = await redis.eval(LOGIN_ATTEMPT_SCRIPT, 1, key)
    normalized_login = normalize_login(login)
    blocked_key = f"login:blocked:user:{normalized_login}"
    if count >= 5:
        await redis.set(blocked_key, "1", ex=300, nx=True)
    return count


async def is_ip_blocked(redis: Redis, client_ip: str) -> bool:
    return bool(await redis.exists(f"login:blocked:ip:{client_ip}"))


async def register_ip_failure(
    redis: Redis,
    client_ip: str,
    limit: int = 20,
) -> int:
    return await redis.eval(
        IP_FAIL_SCRIPT,
        2,
        f"login:attempts:ip:{client_ip}",
        f"login:blocked:ip:{client_ip}",
        limit,
    )


async def check_rate_limit(
    redis,
    client_ip,
    group,
    limit,
    window,
    user_id=None,
    fail_closed=False,
):
    if user_id is not None:
        limit_key = f"rate_limit:{group}:user:{user_id}"
    else:
        limit_key = f"rate_limit:{group}:{client_ip}"
    try:
        result = await asyncio.wait_for(
            redis.eval(RATE_LIMIT_REQUEST, 1, limit_key, window, limit),
            timeout=2.0,
        )
        return result == 1
    except (TimeoutError, asyncio.TimeoutError, RedisError):
        logger.exception("Ошибка Redis при проверке Rate Limiting")
        if fail_closed:
            raise
        return False


async def clear_login_failures(redis, login):
    normalized_login = normalize_login(login)
    attempts_key = redis_key_login(normalized_login)
    blocked_key = f"login:blocked:user:{normalized_login}"
    try:
        await asyncio.wait_for(redis.delete(attempts_key, blocked_key), timeout=2.0)
    except (RedisError, TimeoutError, asyncio.TimeoutError):
        logger.exception("Ошибка Redis при очистке счётчиков входа")
        raise
