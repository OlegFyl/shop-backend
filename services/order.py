import logging
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from models.customers import Customer
from models.order_items import OrderItem
from models.orders import Order
from models.products import Product
from services.delivery import create_order_delivery_service
from services.products import invalidate_products_cache

logger = logging.getLogger(__name__)


class OrderError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


# ФУНКЦИЯ ВОЗВРАТА ТОВАРА
async def restore_order_stock(session, order):
    product_id_set = set()
    for item in order.items:
        product_id_set.add(item.product_id)
    product_sorted = sorted(product_id_set)

    locked_product = {}
    for product_id in product_sorted:
        stmt = (
            select(Product)
            .where(Product.id == product_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        result_product = await session.scalar(stmt)
        if result_product is None:
            raise HTTPException(status_code=404, detail="Ошибка поиска!")
        locked_product[product_id] = result_product

    for item in order.items:
        product = locked_product[item.product_id]
        product.stock += item.quantity


# ВСЕ ЗАКАЗА ПОЛЬЗОВАТЕЛЯ +(ДЛЯ АДМИНА)
async def get_all_order_service(current_user, session):
    if current_user.role == "admin":
        stmt = select(Order).options(
            selectinload(Order.items).selectinload(OrderItem.product),
            selectinload(Order.delivery),
            selectinload(Order.customer),
        )
        orders = (await session.scalars(stmt)).all()
        return orders
    if current_user.role == "user":
        if current_user.customer_id is None:
            return []
        stmt = (
            select(Order)
            .options(
                selectinload(Order.items).selectinload(OrderItem.product),
                selectinload(Order.delivery),
                selectinload(Order.customer),
            )
            .where(Order.customer_id == current_user.customer_id)
        )
        orders = (await session.scalars(stmt)).all()
        return orders
    raise HTTPException(status_code=403, detail="Forbidden")


# ПОИСК ЗАКАЗА ПО ИД + (УЖЕ РЕАЛИЗОВАНЫ ПРАВА ДОСТУПА)
async def get_order_service(session, order_id, user):
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items).selectinload(OrderItem.product),
            selectinload(Order.delivery),
            selectinload(Order.customer),
        )
        .where(Order.id == order_id)
    )
    order = await session.scalar(stmt)
    if order is None:
        return None
    if user.role == "admin":
        return order
    if user.customer_id is None:
        return None
    if order.customer_id == user.customer_id:
        return order
    return None


# ИЗМЕНИТЬ СТАТУС ЗАКАЗА АДМИН
async def update_order_status_service(session, order_id, order_data, redis):
    try:
        stmt = (
            select(Order)
            .options(selectinload(Order.items), selectinload(Order.delivery))
            .where(Order.id == order_id)
            .with_for_update()
        )
        order = await session.scalar(stmt)
        if order is None:
            return None
        if order.status == order_data.status and not (
            order.status == "confirmed" and order_data.tracking_number is not None
        ):
            raise HTTPException(status_code=409, detail="Статус заказа уже установлен")
        allowed_transitions = {
            "pending": {"confirmed", "cancelled"},
            "confirmed": {"confirmed", "completed", "cancelled"},
        }
        if order_data.status not in allowed_transitions.get(order.status, set()):
            raise HTTPException(
                status_code=409,
                detail=f"Недопустимый переход статуса: {order.status} -> {order_data.status}",
            )
        old_status = order.status
        if order_data.status == "cancelled":
            product_ids = {item.product_id for item in order.items}
            await restore_order_stock(session, order)
        if order_data.tracking_number is not None:
            if order_data.status != "confirmed":
                raise HTTPException(
                    status_code=409,
                    detail="ТТН можно добавить только при подтверждённом заказе",
                )
            if order.delivery is None:
                raise HTTPException(
                    status_code=404, detail="Информация о доставке не найдена"
                )
            order.delivery.tracking_number = order_data.tracking_number
        order.status = order_data.status
        await session.commit()
        result = {
            "order_id": order_id,
            "old_status": old_status,
            "new_status": order_data.status,
        }
    except Exception:
        await session.rollback()
        raise
    if order_data.status == "cancelled":
        await invalidate_products_cache(redis, product_ids)
    return result


# СОЗДАТЬ ЗАКАЗ
async def create_order_service(session, order_data, current_user, redis):
    if current_user.customer_id is None:
        raise HTTPException(status_code=403, detail="Пользователь не был найден!")
    try:
        customer = await session.get(Customer, current_user.customer_id)
        if customer is None:
            raise HTTPException(status_code=404, detail="Пользователь не был найден!")
        totals = {}
        for item in order_data.items:
            product_id = item.product_id
            quantity = item.quantity
            if product_id in totals:
                totals[product_id] += quantity
            else:
                totals[product_id] = quantity
        checked_products = []
        for product_id, quantity in sorted(totals.items()):
            stmt = select(Product).where(Product.id == product_id).with_for_update()
            product = await session.scalar(stmt)
            if product is None:
                raise OrderError(status_code=404, detail="Товар не найден!")
            if quantity > product.stock:
                if product.stock <= 0:
                    detail = f"Товар «{product.name}» наразі відсутній."
                else:
                    detail = (
                        f"Для товару «{product.name}» доступно "
                        f"{product.stock} шт., але ви замовили {quantity} шт."
                    )
                raise OrderError(status_code=409, detail=detail)
            checked_products.append((product, quantity))
        product_by_id = {product.id: product for product, quantity in checked_products}
        new_order = Order(
            customer_id=current_user.customer_id,
            status="pending",
            comment=order_data.comment,
            contact_method=order_data.contact_method,
            contact_value=order_data.contact_value,
        )
        session.add(new_order)
        await session.flush()
        order_id = new_order.id
        await create_order_delivery_service(session, order_id, order_data.delivery)
        for product_id, quantity in totals.items():
            if (
                product_by_id[product_id].discount_active
                and product_by_id[product_id].discount_percent is not None
            ):
                unit_price = (
                    product_by_id[product_id].price
                    * (100 - product_by_id[product_id].discount_percent)
                    / 100
                ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            elif not product_by_id[product_id].discount_active:
                unit_price = product_by_id[product_id].price
            else:
                unit_price = product_by_id[product_id].price
            new_order_item = OrderItem(
                order_id=order_id,
                product_id=product_id,
                quantity=quantity,
                unit_price=unit_price,
            )
            session.add(new_order_item)
        for product, quantity in checked_products:
            product.stock -= quantity
        await session.flush()
        stmt = (
            select(Order)
            .where(Order.id == order_id)
            .options(
                selectinload(Order.items).selectinload(OrderItem.product),
                selectinload(Order.delivery),
                selectinload(Order.customer),
            )
        )
        result = await session.scalar(stmt)
        if result is None:
            raise OrderError(status_code=404, detail="Заказ не был найден")
        await session.commit()
        product_ids = {product.id for product, _ in checked_products}
        await invalidate_products_cache(redis, product_ids)
        return result
    except Exception:
        await session.rollback()
        raise


# ОТМЕНА ЗАКАЗА ПОЛЬЗОВАТЕЛЬ
async def cancel_order_service(order_id, session, current_user, redis):
    try:
        stmt = (
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.id == order_id)
            .with_for_update()
        )
        order = await session.scalar(stmt)
        if order is None:
            raise HTTPException(status_code=404, detail="Заказ не найден!")
        if current_user.customer_id != order.customer_id:
            raise HTTPException(status_code=404, detail="Заказ не найден!")
        if order.status != "pending":
            raise HTTPException(status_code=409, detail="Заказ нельзя отменить")
        await restore_order_stock(session, order)
        order.status = "cancelled"
        await session.commit()
        product_ids = {item.product_id for item in order.items}
        await invalidate_products_cache(redis, product_ids)
        return {"message": "Ваш заказ отменён", "new_status": order.status}
    except Exception:
        await session.rollback()
        raise


# ПОКАЗАТЬ ЗАКАЗЫ ПОЛЬЗОВАТЕЛЯ
async def get_my_orders_service(session, current_user):
    if current_user.customer_id is None:
        return []
    stmt = (
        select(Order)
        .options(
            selectinload(Order.items).selectinload(OrderItem.product),
            selectinload(Order.delivery),
        )
        .where(Order.customer_id == current_user.customer_id)
    )
    order = (await session.scalars(stmt)).all()
    return order
