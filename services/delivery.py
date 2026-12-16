from models.order_delivery import OrderDelivery


async def create_order_delivery_service(session, order_id, delivery_data):
    order_delivery = OrderDelivery(
        order_id=order_id,
        delivery_provider=delivery_data.delivery_provider,
        delivery_type=delivery_data.delivery_type,
        city_ref=delivery_data.city_ref,
        city_name=delivery_data.city_name,
        recipient_name=delivery_data.recipient_name,
        recipient_phone=delivery_data.recipient_phone,
        warehouse_ref=delivery_data.warehouse_ref,
        warehouse_name=delivery_data.warehouse_name,
        postal_code=delivery_data.postal_code,
    )
    session.add(order_delivery)
