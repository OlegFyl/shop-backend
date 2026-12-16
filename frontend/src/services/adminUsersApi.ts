import { API_URL } from "./api"
import { adminFetch } from "./adminApi"

// Данные покупателя
export interface AdminCustomer {
    name: string
    phone: string
    email: string
    city: string
}

// Пользователь
export interface AdminUser {
    id: number
    username: string
    role: "admin" | "user"
    is_active: boolean
    customer_id: number | null
    customer: AdminCustomer | null
}

// Данные для изменения статуса
export interface UserStatusUpdate {
    is_active: boolean
}

// Краткая информация о заказе пользователя
export interface AdminUserOrder {
    id: number
    order_date: string
    status: string
}


// Получение списка пользователей
export async function getAdminUsers(): Promise<AdminUser[]> {
    const response = await adminFetch(`${API_URL}/auth/users`)


    if (!response.ok) {
        const errorData: unknown = await response.json().catch(() => null)

        const detail =
            typeof errorData === "object" &&
                errorData !== null &&
                "detail" in errorData &&
                typeof errorData.detail === "string"
                ? errorData.detail
                : null

        throw new Error(detail || "Не вдалося завантажити користувачів")
    }

    return response.json() as Promise<AdminUser[]>
}

// Изменение статуса пользователя
export async function updateAdminUserStatus(
    userId: number,
    data: UserStatusUpdate
): Promise<AdminUser> {
    const response = await adminFetch(
        `${API_URL}/auth/users/${userId}/status`,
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
            detail || "Не вдалося змінити статус користувача"
        )
    }

    return response.json() as Promise<AdminUser>
}

// Получение заказов пользователя
export async function getAdminUserOrders(
    customerId: number
): Promise<AdminUserOrder[]> {
    const response = await adminFetch(
        `${API_URL}/customers/${customerId}/orders`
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
            detail || "Не вдалося завантажити замовлення користувача"
        )
    }

    return response.json() as Promise<AdminUserOrder[]>
}

// Ответ при создании ссылки сброса пароля
export interface PasswordResetLinkResponse {
    reset_url: string
    expires_in: number
}

// Создание ссылки для сброса пароля пользователя
export async function createAdminPasswordResetLink(
    userId: number
): Promise<PasswordResetLinkResponse> {
    const response = await adminFetch(
        `${API_URL}/auth/users/${userId}/password-reset-link`,
        {
            method: "POST",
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
            detail || "Не вдалося створити посилання для скидання пароля"
        )
    }

    return response.json() as Promise<PasswordResetLinkResponse>
}
