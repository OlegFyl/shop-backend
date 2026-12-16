import asyncio
import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from redis import RedisError

from database import get_async_session
from dependencies.auth import get_current_user, require_admin
from dependencies.redis import check_rate_limit, get_redis, is_ip_blocked
from schemas.auth import (
    ChangePassword,
    PasswordResetConfirm,
    RefreshTokenRequest,
    RefreshTokenResponse,
    TokenResponse,
    UserLogin,
    UserProfileUpdate,
    UserRegister,
    UserRegisterResponse,
    UserResponse,
    UserStatusUpdate,
)
from services.auth import (
    change_password_service,
    get_user_service,
    login_user_service,
    logout_service,
    refresh_token_service,
    register_service,
    update_user_profile_service,
    update_user_status_service,
)
from services.password_reset import (
    create_admin_password_reset_link,
    reset_password_service,
)
from services.turnstile import (
    TurnstileUnavailableError,
    verify_turnstile_token,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authenticator"])

REGISTER_RATE_LIMIT = 5
REGISTER_RATE_WINDOW = 900

PASSWORD_RESET_RATE_LIMIT = 10
PASSWORD_RESET_RATE_WINDOW = 3600

CHANGE_PASSWORD_RATE_LIMIT = 5
CHANGE_PASSWORD_RATE_WINDOW = 900

PASSWORD_RESET_CONFIRM_RATE_LIMIT = 10
PASSWORD_RESET_CONFIRM_RATE_WINDOW = 900

LOGIN_RATE_LIMIT = 20
LOGIN_RATE_WINDOW = 60


# КАПЧА
async def require_valid_captcha(token: str) -> None:
    try:
        is_valid = await verify_turnstile_token(token)
    except TurnstileUnavailableError as err:
        logger.exception("Cloudflare Turnstile временно недоступен")
        raise HTTPException(
            status_code=503,
            detail="Проверка временно недоступна. Попробуйте позже.",
        ) from err

    if not is_valid:
        raise HTTPException(
            status_code=400,
            detail="Проверка CAPTCHA не пройдена. Обновите её и попробуйте снова.",
        )


# ФУНКЦИЯ ОГРАНИЧЕНИЯ ЗАПРОСОВ
async def auth_rate_limit(
    request: Request,
    redis=Depends(get_redis),
):
    client_ip = request.client.host if request.client else "unknown"
    try:
        result = await check_rate_limit(
            redis,
            client_ip,
            "auth_register",
            REGISTER_RATE_LIMIT,
            REGISTER_RATE_WINDOW,
            fail_closed=True,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        raise HTTPException(
            status_code=503,
            detail="Сервис временно недоступен. Попробуйте позже.",
        ) from err
    if result:
        logger.warning("Превышен лимит регистрации для IP: %s", client_ip)
        raise HTTPException(
            status_code=429,
            detail="Превышено количество запросов. Попробуйте позже",
        )


# РЕГИСТРАЦИЯ ПОЛЬЗОВАТЕЛЯ
@router.post(
    "/register",
    response_model=UserRegisterResponse,
    status_code=201,
    dependencies=[
        Depends(auth_rate_limit),
    ],
)
async def user_register(data: UserRegister, session=Depends(get_async_session)):
    await require_valid_captcha(data.captcha_token)
    result = await register_service(data, session)
    return result


# АВТОРИЗАЦИЯ
@router.post("/login", response_model=TokenResponse)
async def login_user(
    request: Request,
    data: UserLogin,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    client_ip = request.client.host if request.client else "unknown"
    try:
        limited = await check_rate_limit(
            redis,
            client_ip,
            "auth_login",
            LOGIN_RATE_LIMIT,
            LOGIN_RATE_WINDOW,
            fail_closed=True,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        raise HTTPException(
            status_code=503,
            detail="Сервис временно недоступен. Попробуйте позже.",
        ) from err
    if limited:
        raise HTTPException(
            status_code=429,
            detail="Слишком много попыток входа. Попробуйте позже.",
        )
    try:
        blocked = await asyncio.wait_for(
            is_ip_blocked(redis, client_ip),
            timeout=2.0,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError):
        logger.exception("Ошибка Redis при проверке блокировки IP")
    else:
        if blocked:
            raise HTTPException(
                status_code=429,
                detail="Слишком много попыток входа с данного IP",
            )
    await require_valid_captcha(data.captcha_token)
    result = await login_user_service(data, session, redis, client_ip)
    return result


# ПОКАЗАТЬ ВСЕХ ПОЛЬЗОВАТЕЛЕЙ (ОНЛИ АНДМИ)
@router.get(
    "/users",
    dependencies=[Depends(require_admin)],
    response_model=list[UserResponse],
)
async def get_users(session=Depends(get_async_session)):
    result = await get_user_service(session)
    return result


# ИЗМЕНЕНИЕ СТАТУСА ПОЛЬЗОВАТЕЛЯ (ТОЛЬКО АДМИН)
@router.patch("/users/{user_id}/status", response_model=UserResponse)
async def update_user_status(
    user_id: int,
    data: UserStatusUpdate,
    current_admin=Depends(require_admin),
    session=Depends(get_async_session),
):
    result = await update_user_status_service(
        user_id=user_id,
        is_active=data.is_active,
        admin_id=current_admin.id,
        session=session,
    )
    return result


# ПОКАЗАТЬ МОЙ ПРОФИЛЬ
@router.get("/me", response_model=UserResponse)
async def get_me_profile(data=Depends(get_current_user)):
    return data


# ОБНОВИТЬ ДАННЫЕ ПРОФИЛЯ
@router.patch("/me/update", response_model=UserResponse)
async def update_me_profile(
    profile: UserProfileUpdate,
    session=Depends(get_async_session),
    current_user=Depends(get_current_user),
):
    result = await update_user_profile_service(profile, session, current_user)
    return result


# РЕФРЕШ ТОКЕНА
@router.post("/refresh", response_model=RefreshTokenResponse)
async def refresh_token(data: RefreshTokenRequest, session=Depends(get_async_session)):
    result = await refresh_token_service(data, session)
    return result


# Выход пользователя + отзыв Refresh Token
@router.post("/logout")
async def logout_user(data: RefreshTokenRequest, session=Depends(get_async_session)):
    return await logout_service(data, session)


# СБРОС ПАРОЛЯ
@router.post("/password-reset/confirm")
async def reset_password(
    request: Request,
    data: PasswordResetConfirm,
    redis=Depends(get_redis),
    session=Depends(get_async_session),
):
    client_ip = request.client.host if request.client else "unknown"
    try:
        limited = await check_rate_limit(
            redis,
            client_ip,
            "password_reset_confirm",
            PASSWORD_RESET_CONFIRM_RATE_LIMIT,
            PASSWORD_RESET_CONFIRM_RATE_WINDOW,
            fail_closed=True,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        raise HTTPException(
            status_code=503,
            detail="Сервис временно недоступен. Попробуйте позже.",
        ) from err
    if limited:
        raise HTTPException(
            status_code=429,
            detail="Превышено количество попыток. Попробуйте позже.",
        )
    return await reset_password_service(data, redis, session)


# ИЗМЕНЕНИЯ ПАРОЛЯ ЮЗЕР
@router.post("/change-password", response_model=TokenResponse)
async def change_user_password(
    data: ChangePassword,
    current_user=Depends(get_current_user),
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    try:
        limited = await check_rate_limit(
            redis,
            None,
            "change_password",
            CHANGE_PASSWORD_RATE_LIMIT,
            CHANGE_PASSWORD_RATE_WINDOW,
            user_id=current_user.id,
            fail_closed=True,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        raise HTTPException(
            status_code=503,
            detail="Сервис временно недоступен. Попробуйте позже.",
        ) from err
    if limited:
        raise HTTPException(
            status_code=429,
            detail="Превышено количество попыток. Попробуйте позже.",
        )
    return await change_password_service(data, session, current_user)


# СОЗДАНИЕ ССЫЛКИ СБРОСА ПАРОЛЯ
@router.post("/users/{user_id}/password-reset-link")
async def create_password_reset_link(
    user_id: int,
    response: Response,
    current_admin=Depends(require_admin),
    redis=Depends(get_redis),
    session=Depends(get_async_session),
):
    response.headers["Cache-Control"] = "no-store"
    try:
        limited = await check_rate_limit(
            redis,
            None,
            "password_reset",
            PASSWORD_RESET_RATE_LIMIT,
            PASSWORD_RESET_RATE_WINDOW,
            user_id=current_admin.id,
            fail_closed=True,
        )
    except (RedisError, TimeoutError, asyncio.TimeoutError) as err:
        raise HTTPException(
            status_code=503, detail="Сервис временно недоступен. Попробуйте позже."
        ) from err
    if limited:
        raise HTTPException(
            status_code=429, detail="Превышено количество запросов. Попробуйте позже."
        )
    return await create_admin_password_reset_link(
        user_id=user_id,
        admin_id=current_admin.id,
        redis=redis,
        session=session,
    )
