from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from models.customers import Customer


# ПОСМОТРЕТЬ ПОЛЬЗОВАТЕЛЙ (ОНЛИ АДМИН)
async def get_customers_service(session):
    customer = select(Customer)
    result = (await session.scalars(customer)).all()
    return result


# ПОИСК ПОЛЬЗОВАТЕЛЯ ПО ИД
async def get_customer_id(session, customer_id, current_user):
    ctms = await session.get(Customer, customer_id)
    if ctms is None:
        raise HTTPException(
            status_code=404, detail="Пользователь с заданым ID не найден!"
        )
    if current_user.role != "admin" and current_user.customer_id != customer_id:
        raise HTTPException(status_code=404, detail="Неправильный запрос")
    return ctms


# ВСЕ ЗАКАЗЫ КЛИЕНТА + ПРОСМОТР АДМИНА
async def get_customer_orders_service(session, customer_id):
    stmt = (
        select(Customer)
        .options(selectinload(Customer.orders))
        .where(Customer.id == customer_id)
    )
    customer = await session.scalar(stmt)
    if customer is None:
        return None
    return customer.orders
