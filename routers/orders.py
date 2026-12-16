from fastapi import APIRouter, Depends, HTTPException

from database import get_async_session
from dependencies.auth import get_current_user, require_admin
from dependencies.redis import get_redis
from schemas.orders import (
    OrderCreate,
    OrderMyResponse,
    OrderResponse,
    OrderStatusResponse,
    OrderStatusUpdate,
)
from services.order import (
    OrderError,
    cancel_order_service,
    create_order_service,
    get_all_order_service,
    get_my_orders_service,
    get_order_service,
    update_order_status_service,
)

router = APIRouter(prefix="/orders", tags=["Orders"])


# ПОКАЗАТЬ ВСЕ ЗАКАЗЫ
@router.get("", response_model=list[OrderResponse])
async def get_all_orders(
    user_current=Depends(get_current_user), session=Depends(get_async_session)
):
    result = await get_all_order_service(user_current, session)
    return result


# СОЗДАНИЕ ЗАКАЗА
@router.post("", response_model=OrderResponse)
async def create_order(
    order_data: OrderCreate,
    session=Depends(get_async_session),
    current_user=Depends(get_current_user),
    redis=Depends(get_redis),
):
    try:
        result = await create_order_service(session, order_data, current_user, redis)
        return result
    except OrderError as err:
        raise HTTPException(status_code=err.status_code, detail=err.detail) from err


# ЗАКАЗЫ ПОЛЬЗОВАТЕЛЯ
@router.get("/my", response_model=list[OrderMyResponse])
async def get_my_orders(
    session=Depends(get_async_session), current_user=Depends(get_current_user)
):
    result = await get_my_orders_service(session, current_user)
    return result


# ПОИСК ЗАКАЗА ПО ID
@router.get("/{order_id}", response_model=OrderResponse)
async def get_orders_id(
    order_id: int, session=Depends(get_async_session), user=Depends(get_current_user)
):
    result = await get_order_service(session, order_id, user)
    if result is None:
        raise HTTPException(status_code=404, detail="Order not Found!")
    return result


# ИЗМЕНЕНИЕ СТАТУСА ЗАКАЗА (АДМИН)
@router.patch(
    "/{order_id}/status",
    response_model=OrderStatusResponse,
    dependencies=[Depends(require_admin)],
)
async def update_order_status(
    order_id: int,
    order_data: OrderStatusUpdate,
    session=Depends(get_async_session),
    redis=Depends(get_redis),
):
    result = await update_order_status_service(session, order_id, order_data, redis)
    if result is None:
        raise HTTPException(status_code=404, detail="Заказ не найден!")
    return result


# ОТМЕНА ЗАКАЗА ПОЛЬЗОВАТЕЛЯ
@router.patch("/{order_id}/cancel")
async def cancel_order(
    order_id: int,
    session=Depends(get_async_session),
    current_user=Depends(get_current_user),
    redis=Depends(get_redis),
):
    result = await cancel_order_service(order_id, session, current_user, redis)
    return result
