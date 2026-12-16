import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer
from jwt.exceptions import InvalidTokenError
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from core.security import ALGORITHM, SECRET_KEY
from database import get_async_session
from models.users import User

bearer_cheme = HTTPBearer()


# ПРОВЕРКА ПОЛЬЗОВАТЕЛЯ И ТОКЕНА
async def get_current_user(
    credentials=Depends(bearer_cheme), session=Depends(get_async_session)
):
    token = credentials.credentials
    try:
        jwt_verify = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "type", "token_version"]},
        )
        username = jwt_verify.get("sub")
        token_version = jwt_verify.get("token_version")
        if not username:
            raise HTTPException(status_code=401, detail="error token")
        if jwt_verify.get("type") != "access":
            raise HTTPException(status_code=401, detail="error token")
        if type(token_version) is not int or token_version < 0:
            raise HTTPException(status_code=401, detail="error token")
        search_user = (
            select(User)
            .options(selectinload(User.customer))
            .where(User.username == username)
        )
        result_user = await session.scalar(search_user)
        if result_user is None:
            raise HTTPException(status_code=401, detail="error token")
        if token_version != result_user.token_version:
            raise HTTPException(status_code=401, detail="Выполните вход повторно!")
        if not result_user.is_active:
            raise HTTPException(
                status_code=403,
                detail="Вход не возможен или пользователь заблокирован!",
            )

        return result_user
    except InvalidTokenError as err:
        raise HTTPException(status_code=401, detail="error token") from err


# ПРОВЕРКА РОЛИ АДМИНА
def require_admin(current_user=Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Действие невозможно!")
    return current_user
