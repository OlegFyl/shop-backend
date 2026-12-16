
import { API_URL } from "./api"
import { adminFetch } from "./adminApi"
import type { OrderStatus } from "./adminDashboardApi"

// Данные для обновления заказа
export interface OrderStatusUpdate {
    status: OrderStatus
    tracking_number?: string
}

// Ответ сервера после обновления
export interface OrderStatusResponse {
    order_id: number
    old_status: OrderStatus
    new_status: OrderStatus
}

// Изменение статуса заказа и добавление ТТН
export async function updateAdminOrderStatus(
    orderId: number,
    data: OrderStatusUpdate
): Promise<OrderStatusResponse> {
    const response = await adminFetch(
        `${API_URL}/orders/${orderId}/status`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        }
    )

    if (!response.ok) {
        const errorData: unknown = await response.json().catch(() => null)

        const detail =
            typeof errorData === "object" &&
                errorData !== null &&
                "detail" in errorData &&
                typeof errorData.detail === "string"
                ? errorData.detail
                : null

        throw new Error(
            detail || "Не вдалося оновити замовлення"
        )
    }

    return response.json() as Promise<OrderStatusResponse>
}
