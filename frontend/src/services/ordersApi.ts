
import { API_URL } from "./api"
import { userFetch } from "./authApi"

export interface MyOrderProduct {
    id: number
    name: string
}

export interface MyOrderItem {
    quantity: number
    unit_price: string
    product: MyOrderProduct
}

export interface MyOrder {
    id: number
    status: string
    order_date: string
    items: MyOrderItem[]
    delivery: unknown | null
    total_price: string
}

export interface CreateOrderData {
    items: {
        product_id: number
        quantity: number
    }[]
    delivery: {
        delivery_provider: "nova_poshta" | "ukrposhta"
        delivery_type: "warehouse" | "postomat"
        city_ref: string
        city_name: string
        warehouse_ref?: string | null
        warehouse_name: string
        postal_code?: string | null
        recipient_name: string
        recipient_phone: string
    }
    comment?: string | null
    contact_method: "telegram" | "instagram" | "viber" | "phone" | "other"
    contact_value: string
}


export async function getMyOrders(): Promise<MyOrder[]> {
    const response = await userFetch(`${API_URL}/orders/my`)

    if (!response.ok) {
        throw new Error("Не вдалося завантажити замовлення")
    }

    return response.json()
}


export async function createOrder(
    orderData: CreateOrderData
): Promise<void> {
    const response = await userFetch(`${API_URL}/orders`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(orderData),
    })

    if (!response.ok) {
        const errorData = await response.json().catch(() => null)

        throw new Error(
            errorData?.detail ?? "Не вдалося оформити замовлення"
        )
    }

}
export async function cancelMyOrder(orderId: number): Promise<void> {
    const response = await userFetch(
        `${API_URL}/orders/${orderId}/cancel`,
        {
            method: "PATCH",
        }
    )

    if (!response.ok) {
        const errorData = await response.json().catch(() => null)

        throw new Error(
            errorData?.detail || "Не вдалося скасувати замовлення"
        )
    }
}
