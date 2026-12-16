import { API_URL } from "./api"
import { adminFetch } from "./adminApi"

// Данные покупателя внутри заказа
export interface DashboardCustomer {
    name: string
    phone: string
    email: string | null
    city: string | null
}

// Товар внутри заказа
export interface DashboardOrderProduct {
    id: number
    name: string
}

// Позиция заказа
export interface DashboardOrderItem {
    quantity: number
    unit_price: string
    product: DashboardOrderProduct
}

// Заказ

export type OrderStatus =
    | "pending"
    | "confirmed"
    | "completed"
    | "cancelled"

export interface DashboardDelivery {
    id: number
    delivery_provider: "nova_poshta" | "ukrposhta"
    delivery_type: "warehouse" | "postomat"
    city_name: string
    postal_code: string | null
    warehouse_name: string | null
    recipient_name: string
    recipient_phone: string
    tracking_number: string | null
}

export interface DashboardOrder {
    id: number
    status: OrderStatus
    order_date: string
    items: DashboardOrderItem[]
    customer: DashboardCustomer
    delivery: DashboardDelivery | null
    comment: string | null
    contact_method:
    | "telegram"
    | "instagram"
    | "viber"
    | "phone"
    | "other"
    contact_value: string
}


// Получение заказов администратора
export async function getAdminOrders(): Promise<DashboardOrder[]> {
    const response = await adminFetch(`${API_URL}/orders`)

    if (!response.ok) {
        throw new Error("Не вдалося завантажити замовлення")
    }

    return response.json()
}