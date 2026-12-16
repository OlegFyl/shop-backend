import asyncio
import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import jwt
from fastapi import HTTPException
from jwt.exceptions import InvalidTokenError
from redis.exceptions import RedisError, TimeoutError
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import selectinload

from core.security import (
    ALGORITHM,
    DUMMY_HASH,
    SECRET_KEY,
    create_access_token,
    create_refresh_token,
    get_password_hash_async,
    get_verify_password_async,
)
from dependencies.redis import (
    limit_loging,
    normalize_login,
    redis_key_login,
    register_ip_failure,
)
from models.customers import Customer
from models.revoked_tokens import RevokedToken
from models.users import User
from schemas.validator import validator_number_value

logger = logging.getLogger(__name__)


# РЕГИСТРАЦИЯ ПОЛЬЗОВАТЕЛЯ
async def register_service(data, session):
    user = select(User).where(User.username == data.username)
    result = await session.scalar(user)
    if result is not None:
        raise HTTPException(status_code=409, detail="Имя пользователя занято")
    if data.email is not None:
        user_email = select(Customer).where(Customer.email == data.email)
        result_email = await session.scalar(user_email)
        if result_email is not None:
            raise HTTPException(status_code=409, detail="email уже зарегистрирован")
    phone = select(Customer).where(Customer.phone == data.phone)
    result_phone = await session.scalar(phone)
    if result_phone is not None:
        raise HTTPException(status_code=409, detail="Номер телефона уже используется!")
    try:
        customer = Customer(
            name=data.name, email=data.email, city=data.city, phone=data.phone
        )
        session.add(customer)
        await session.flush()
        password_hashes = await get_password_hash_async(data.password)
        user = User(
            username=data.username,
            password_hash=password_hashes,
            customer_id=customer.id,
        )
        session.add(user)
        await session.commit()
        access_token = create_access_token(user.username, user.token_version)
        family_id = str(uuid4())
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        refresh_token = create_refresh_token(
            user.username,
            family_id,
            expires_at,
            user.token_version,
        )

        return {
            "message": "Пользователь зарегистрирован",
            "username": user.username,
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
        }
    except IntegrityError as err:
        logger.warning("ошибка при регистрации: %s", err)
        await session.rollback()
        raise HTTPException(
            status_code=409, detail="Пользователь с такими данными уже существует"
        ) from err


# ВХОД ПОЛЬЗОВАТЕЛЯ
async def login_user_service(data, session, redis, client_ip):
    search_user = select(User).where(User.username == data.login)
    result = await session.scalar(search_user)
    phone = None
    if result is None:
        try:
            phone = validator_number_value(data.login)
        except ValueError:
            phone = None
        if phone is not None:
            search_phone = select(User).join(Customer).where(Customer.phone == phone)
            result = await session.scalar(search_phone)
    if result is not None:
        login_identifier = result.username
    else:
        login_identifier = phone if phone is not None else data.login
    attempts_key = redis_key_login(login_identifier)
    blocked_key = f"login:blocked:user:{normalize_login(login_identifier)}"
    try:
        if await asyncio.wait_for(redis.exists(blocked_key), timeout=2.0):
            raise HTTPException(
                status_code=429, detail="Слишком много попыток входа. Попробуйте позже!"
            )
    except (TimeoutError, asyncio.TimeoutError):
        logger.warning("Тайм-аут проверки блокировки Redis")
    except RedisError:
        logger.exception("Redis не удалось проверить ключ блокировки")
    if result is None:
        await get_verify_password_async(data.password, DUMMY_HASH)
        try:
            await asyncio.wait_for(
                limit_loging(redis, attempts_key, login_identifier), timeout=2.0
            )
        except (TimeoutError, asyncio.TimeoutError):
            logger.warning("Тайм-аут возврата результата Redis")
        except RedisError:
            logger.exception("Redis не удалось записать попытку входа")
        try:
            await asyncio.wait_for(register_ip_failure(redis, client_ip), timeout=2.0)
        except (TimeoutError, asyncio.TimeoutError):
            logger.warning("Тайм-аут IP Rate Limiting")
        except RedisError:
            logger.exception("Redis не удалось записать IP-попытку входа")
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")
    password_user = await get_verify_password_async(data.password, result.password_hash)
    if not password_user:
        try:
            await asyncio.wait_for(
                limit_loging(redis, attempts_key, login_identifier), timeout=2.0
            )
        except (TimeoutError, asyncio.TimeoutError):
            logger.warning("Тайм-аут возврата результата Redis")
        except RedisError:
            logger.exception("Redis не удалось записать попытку входа")
        try:
            await asyncio.wait_for(register_ip_failure(redis, client_ip), timeout=2.0)
        except (TimeoutError, asyncio.TimeoutError):
            logger.warning("Тайм-аут IP Rate Limiting")
        except RedisError:
            logger.exception("Redis не удалось записать IP-попытку входа")
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")
    try:
        await asyncio.wait_for(redis.delete(attempts_key), timeout=2.0)
    except (TimeoutError, asyncio.TimeoutError):
        logger.warning("Тайм-аут удаления ключа блокировки")
    except RedisError:
        logger.exception("Redis не удалось удалить счетчик попыток входа")
    if not result.is_active:
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")
    access_token = create_access_token(result.username, result.token_version)
    family_id = str(uuid4())
    expire_at = datetime.now(timezone.utc) + timedelta(days=7)
    refresh_token = create_refresh_token(
        result.username, family_id, expire_at, result.token_version
    )
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


# ВЫВОД ВСЕХ ИЗ ТАБЛИЦЫ USERS АДМИН
async def get_user_service(session):
    search = select(User).options(selectinload(User.customer))
    result = await session.scalars(search)
    users = result.all()
    return users


# ИЗМЕНЕНИЕ СТАТУСА ПОЛЬЗОВАТЕЛЯ АДМИНОМ
async def update_user_status_service(user_id, is_active, admin_id, session):
    if user_id == admin_id:
        raise HTTPException(
            status_code=403, detail="Нельзя изменить статус собственного аккаунта!"
        )

    search_user = (
        select(User)
        .options(selectinload(User.customer))
        .where(User.id == user_id)
        .with_for_update()
    )
    user = await session.scalar(search_user)

    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден!")

    if user.role != "user":
        raise HTTPException(
            status_code=403, detail="Нельзя изменять статус администратора!"
        )

    if user.is_active != is_active:
        user.is_active = is_active
        user.token_version += 1

        await session.commit()
        await session.refresh(user)

    return user


# РЕФРЕШ ТОКЕНА
async def refresh_token_service(data, session):
    try:
        refresh_token = jwt.decode(
            data.refresh_token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={
                "require": ["exp", "sub", "jti", "type", "family_id", "token_version"]
            },
        )
        id_token = refresh_token.get("jti")
        exp_token = refresh_token.get("exp")
        family_id = refresh_token.get("family_id")
        token_version = refresh_token.get("token_version")
        if (
            not isinstance(id_token, str)
            or not id_token
            or not isinstance(family_id, str)
            or not family_id
            or not isinstance(exp_token, (int, float))
            or refresh_token.get("type") != "refresh"
            or type(token_version) is not int
            or token_version < 0
        ):
            raise HTTPException(
                status_code=401,
                detail="error token",
            )
        try:
            UUID(family_id)
        except ValueError as err:
            logger.warning("Ошибка проверки family_id in Refresh Token")
            raise HTTPException(status_code=401, detail="error token") from err
        try:
            await lock_token_family(session, family_id)
            stmt_family = select(RevokedToken).where(
                RevokedToken.family_id == family_id, RevokedToken.jti.is_(None)
            )
            family_revoked = await session.scalar(stmt_family)
            if family_revoked is not None:
                raise HTTPException(
                    status_code=401, detail="Сессия завершена. Выполните вход заново"
                )
            ctmt_token = select(RevokedToken).where(
                RevokedToken.jti == id_token,
                RevokedToken.family_id == family_id,
            )
            result_token = await session.scalar(ctmt_token)
            if result_token is not None:
                stmt_expire = select(func.max(RevokedToken.expires_at)).where(
                    RevokedToken.family_id == result_token.family_id,
                )
                max_expires_at = await session.scalar(stmt_expire)
                if max_expires_at is None:
                    raise HTTPException(
                        status_code=401,
                        detail="Недействительный Refresh Token",
                    )
                await revoke_refresh_token(session, family_id, max_expires_at)
                await session.commit()
                raise HTTPException(status_code=401, detail="Токен уже был удален!")
            username = refresh_token.get("sub")
            if not username:
                raise HTTPException(
                    status_code=401, detail="Недействительный Refresh Token"
                )
            ctmt = select(User).where(User.username == username)
            result = await session.scalar(ctmt)
            if not result:
                raise HTTPException(status_code=401, detail="error token")
            expires_at = datetime.fromtimestamp(exp_token, tz=timezone.utc)
            if not result.is_active:
                await revoke_refresh_token(session, family_id, expires_at, id_token)
                await session.commit()
                raise HTTPException(
                    status_code=403,
                    detail="Вход не возможен или пользователь заблокирован!",
                )
            if token_version != result.token_version:
                await revoke_refresh_token(session, family_id, expires_at)
                await session.commit()
                raise HTTPException(
                    status_code=401, detail="Сессия завершена. Выполните вход заново!"
                )
            expire_next = datetime.now(timezone.utc) + timedelta(days=7)
            new_acces_token = create_access_token(result.username, result.token_version)
            new_refresh_token = create_refresh_token(
                result.username, family_id, expire_next, result.token_version
            )
            await revoke_refresh_token(session, family_id, expire_next, id_token)
            await session.commit()
        except IntegrityError as err:
            await session.rollback()
            raise HTTPException(status_code=503, detail="error token") from err
        except SQLAlchemyError as err:
            await session.rollback()
            logger.exception("Ошибка БД в Refresh Token Service")
            raise HTTPException(
                status_code=503,
                detail="Сервис временно недоступен",
            ) from err
        except HTTPException:
            await session.rollback()
            raise
        except Exception as err:
            await session.rollback()
            logger.exception("Error in Refresh Token Service")
            raise HTTPException(
                status_code=500, detail="Внутренняя ошибка сервера"
            ) from err
        return {
            "access_token": new_acces_token,
            "refresh_token": new_refresh_token,
            "token_type": "bearer",
        }
    except InvalidTokenError as err:
        raise HTTPException(status_code=401, detail="Unauthorized") from err


# ВЫХОД ПОЛЬЗОВАТЕЛЯ + УДАЛЕНИЯ ТОКЕНА
async def logout_service(data, session):
    try:
        token = jwt.decode(
            data.refresh_token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "jti", "family_id", "type"]},
        )
        if token.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="error token")
        sub = token.get("sub")
        id_token = token.get("jti")
        ext = token.get("exp")
        family_id = token.get("family_id")
        if (
            not sub
            or not id_token
            or not isinstance(family_id, str)
            or not family_id
            or not isinstance(ext, (int, float))
        ):
            raise HTTPException(status_code=401, detail="error token")
        try:
            UUID(family_id)
        except ValueError as err:
            logger.warning("Ошибка проверки family_id in Logout Service")
            raise HTTPException(status_code=401, detail="error token") from err
        try:
            await lock_token_family(session, family_id)
            stmt_family = select(RevokedToken).where(
                RevokedToken.family_id == family_id,
                RevokedToken.jti.is_(None),
            )
            family_revoked = await session.scalar(stmt_family)
            if family_revoked is not None:
                raise HTTPException(
                    status_code=401, detail="Сессия завершена. Выполните вход заново!"
                )
            ctmt_user = select(User).where(User.username == sub)
            result_user = await session.scalar(ctmt_user)
            if not result_user:
                raise HTTPException(status_code=401, detail="Пользователь не найден")
            ctmt_id_token = select(RevokedToken).where(
                RevokedToken.jti == id_token,
                RevokedToken.family_id == family_id,
            )
            result_id_token = await session.scalar(ctmt_id_token)
            if result_id_token:
                raise HTTPException(status_code=401, detail="Токен уже был удален!")
            expires_at = datetime.fromtimestamp(ext, tz=timezone.utc)
            await revoke_refresh_token(session, family_id, expires_at, id_token)
            await session.commit()
        except IntegrityError as err:
            await session.rollback()
            raise HTTPException(status_code=401, detail="error token") from err
        except SQLAlchemyError as err:
            await session.rollback()
            logger.exception("Ошибка БД в Logout Service")
            raise HTTPException(
                status_code=503,
                detail="Сервис временно недоступен",
            ) from err
        except HTTPException:
            raise
        except Exception as err:
            await session.rollback()
            logger.exception("Error in Logout Service")
            raise HTTPException(
                status_code=500, detail="Внутренняя ошибка сервера"
            ) from err
        return {"message": "Выход выполнен успешно!"}
    except InvalidTokenError as err:
        raise HTTPException(status_code=401, detail="error Token!") from err


# ОБНОВЛЕНИЯ ПРОФИЛЯ
async def update_user_profile_service(profile, session, current_user):
    update_data = profile.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=400, detail="Данные для изменения не переданные!"
        )
    customer = current_user.customer
    if customer is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден!")
    for key, value in update_data.items():
        setattr(customer, key, value)
    try:
        await session.commit()

    except IntegrityError as err:
        await session.rollback()
        raise HTTPException(
            status_code=409, detail="Данные не корректные или уже используются!"
        ) from err
    except SQLAlchemyError as err:
        await session.rollback()
        logger.exception("ошибка изменения данных пользователя!")
        raise HTTPException(
            status_code=503, detail="сервис временно недоступен!"
        ) from err
    return current_user


# ФУНКЦИЯ ДОБАВЛЕНИЯ ТОКЕНА В БД(УДАЛЕНИЯ)
async def revoke_refresh_token(
    session,
    family_id,
    expires_at,
    jti=None,
):
    revoke = RevokedToken(
        jti=jti,
        family_id=family_id,
        expires_at=expires_at,
    )
    session.add(revoke)
    await session.flush()
    now = datetime.now(timezone.utc)
    stmt = (
        select(func.count())
        .select_from(RevokedToken)
        .where(RevokedToken.expires_at <= now)
    )
    result = await session.execute(stmt)
    expired_count = result.scalar_one()
    if expired_count > 1000:
        stmt = delete(RevokedToken).where(RevokedToken.expires_at <= now)
        await session.execute(stmt)


# ФУНКЦИЯ ПРЕОБРАЗОВАНИЯ ТОКЕНА И УДЕРЖАНИЯ
async def lock_token_family(session, family_id: str):
    family_uuid = UUID(family_id)
    family_lock_id = family_uuid.int % (2**63)
    await session.execute(select(func.pg_advisory_xact_lock(family_lock_id)))


# ФУНКЦИЯ ИЗМЕНЕНИЯ ПАРОЛЯ
async def change_password_service(data, session, current_user):
    is_password_valid = await get_verify_password_async(
        data.current_password, current_user.password_hash
    )
    if not is_password_valid:
        raise HTTPException(status_code=400, detail="Текущий пароль указан неверно!")
    new_password_hash = await get_password_hash_async(data.new_password)
    stmt = (
        update(User)
        .where(
            User.id == current_user.id,
            User.token_version == current_user.token_version,
        )
        .values(
            password_hash=new_password_hash,
            token_version=User.token_version + 1,
        )
        .returning(User.token_version)
        .execution_options(synchronize_session=False)
    )
    try:
        result = await session.execute(stmt)
        new_token_version = result.scalar_one_or_none()
        if new_token_version is None:
            await session.rollback()
            raise HTTPException(
                status_code=409,
                detail="Пароль уже был изменён. Повторите операцию.",
            )
        await session.commit()
    except SQLAlchemyError as err:
        await session.rollback()
        logger.exception("ошибка изменения пароля!")
        raise HTTPException(
            status_code=503, detail="Сервис временно недоступен. Попробуйте позже."
        ) from err
    family_id = str(uuid4())
    refresh_expire = datetime.now(timezone.utc) + timedelta(days=7)
    access_token = create_access_token(current_user.username, new_token_version)
    refresh_token = create_refresh_token(
        current_user.username, family_id, refresh_expire, new_token_version
    )
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }
