from fastapi import APIRouter, Depends, HTTPException

from database import get_async_session
from dependencies.auth import get_current_user, require_admin
from schemas.customers import CustomerResponse, OrderSummaryResponse
from services.customer import (
    get_customer_id,
    get_customer_orders_service,
    get_customers_service,
)

router = APIRouter(prefix="/customers", tags=["Customers"])


# ПОСМОТРЕТЬ ПОЛЬЗОВАТЕЛЕЙ (ONLY ADMIN)
@router.get(
    "",
    response_model=list[CustomerResponse],
    dependencies=[
        Depends(require_admin),
    ],
)
async def get_customers(session=Depends(get_async_session)):
    result = await get_customers_service(session)
    return result


# ПОЛЬЗОВАТЕЛЬ ПО ID
@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: int,
    session=Depends(get_async_session),
    current_user=Depends(get_current_user),
):
    result = await get_customer_id(session, customer_id, current_user)
    if result is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден!")
    return result


# ПОСМОТРЕТЬ ЗАКАЗЫ ПОЛЬЗОВАТЕЛЯ
@router.get(
    "/{customer_id}/orders",
    response_model=list[OrderSummaryResponse],
    dependencies=[Depends(require_admin)],
)
async def get_orders_customer(
    customer_id: int,
    session=Depends(get_async_session),
):
    result = await get_customer_orders_service(session, customer_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Покупатель не найден!")
    return result
