
import { useEffect, useState } from "react"

import {
    getAdminOrders,
    type DashboardOrder,
    type OrderStatus,
} from "../services/adminDashboardApi"

import { updateAdminOrderStatus } from "../services/adminOrdersApi"
import "../styles/admin-orders.css"


const orderStatusLabels: Record<OrderStatus, string> = {
    pending: "Очікує підтвердження",
    confirmed: "Підтверджено",
    completed: "Завершено",
    cancelled: "Скасовано",
}

const contactMethodLabels: Record<string, string> = {
    telegram: "Telegram",
    instagram: "Instagram",
    viber: "Viber",
    phone: "Телефон",
    other: "Інший спосіб",
}

const allowedOrderTransitions: Record<OrderStatus, OrderStatus[]> = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["confirmed", "completed", "cancelled"],
    completed: [],
    cancelled: [],
}
function getProductWord(count: number): string {
    const mod10 = count % 10
    const mod100 = count % 100

    if (mod10 === 1 && mod100 !== 11) {
        return "товар"
    }

    if (
        [2, 3, 4].includes(mod10) &&
        !(mod100 >= 12 && mod100 <= 14)
    ) {
        return "товари"
    }

    return "товарів"
}

export default function AdminOrders() {
    const [orders, setOrders] = useState<DashboardOrder[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [searchQuery, setSearchQuery] = useState("")
    const [statusFilter, setStatusFilter] = useState("all")

    const [selectedOrder, setSelectedOrder] =
        useState<DashboardOrder | null>(null)

    const [statusDraft, setStatusDraft] =
        useState<OrderStatus>("pending")

    const [trackingDraft, setTrackingDraft] = useState("")
    const [isUpdating, setIsUpdating] = useState(false)
    const [updateError, setUpdateError] = useState<string | null>(null)
    const [updateSuccess, setUpdateSuccess] = useState(false)

    // Завантаження замовлень
    useEffect(() => {
        async function loadOrders() {
            try {
                setIsLoading(true)
                setError(null)

                const data = await getAdminOrders()
                setOrders(data)
            } catch {
                setError("Не вдалося завантажити замовлення")
            } finally {
                setIsLoading(false)
            }
        }

        loadOrders()
    }, [])

    // Пошук та фільтрація
    const filteredOrders = orders.filter((order) => {
        const query = searchQuery.trim().toLowerCase()

        const matchesSearch =
            order.customer.name.toLowerCase().includes(query) ||
            String(order.id).includes(query) ||
            order.customer.phone.includes(query)

        const matchesStatus =
            statusFilter === "all" ||
            order.status === statusFilter

        return matchesSearch && matchesStatus
    })

    // Відкриття замовлення
    function handleSelectOrder(order: DashboardOrder) {
        setSelectedOrder(order)
        setStatusDraft(order.status)
        setTrackingDraft(order.delivery?.tracking_number ?? "")
        setUpdateError(null)
        setUpdateSuccess(false)
    }

    // Закриття панелі
    function handleCloseOrder() {
        setSelectedOrder(null)
        setUpdateError(null)
        setUpdateSuccess(false)
    }

    // Оновлення статусу та ТТН
    async function handleUpdateOrder() {
        if (!selectedOrder || isUpdating) return

        const newTracking = trackingDraft.trim()
        const oldTracking =
            selectedOrder.delivery?.tracking_number ?? ""

        const statusChanged = statusDraft !== selectedOrder.status

        const trackingChanged =
            statusDraft === "confirmed" &&
            newTracking.length > 0 &&
            newTracking !== oldTracking

        if (!statusChanged && !trackingChanged) {
            setUpdateSuccess(false)
            setUpdateError("Немає змін для збереження")
            return
        }

        try {
            setIsUpdating(true)
            setUpdateError(null)
            setUpdateSuccess(false)

            const data: {
                status: OrderStatus
                tracking_number?: string
            } = {
                status: statusDraft,
            }

            if (
                statusDraft === "confirmed" &&
                newTracking.length > 0
            ) {
                data.tracking_number = newTracking
            }

            await updateAdminOrderStatus(selectedOrder.id, data)

            const updatedOrder: DashboardOrder = {
                ...selectedOrder,
                status: statusDraft,
                delivery: selectedOrder.delivery
                    ? {
                        ...selectedOrder.delivery,
                        tracking_number:
                            data.tracking_number ??
                            selectedOrder.delivery.tracking_number,
                    }
                    : null,
            }

            setOrders((previous) =>
                previous.map((order) =>
                    order.id === updatedOrder.id
                        ? updatedOrder
                        : order
                )
            )

            setSelectedOrder(updatedOrder)
            setTrackingDraft(
                updatedOrder.delivery?.tracking_number ?? ""
            )
            setUpdateSuccess(true)
        } catch (error) {
            console.error("Помилка оновлення замовлення:", error)
            setUpdateError("Не вдалося оновити замовлення. Спробуйте ще раз.")
        } finally {
            setIsUpdating(false)
        }
    }

    if (isLoading) {
        return <p>Завантаження замовлень...</p>
    }

    if (error) {
        return <p>{error}</p>
    }

    const availableStatuses = selectedOrder
        ? [
            selectedOrder.status,
            ...allowedOrderTransitions[selectedOrder.status],
        ].filter((status, index, array) => array.indexOf(status) === index)
        : []





    return (
        <section className="admin-orders">
            <div className="admin-page-heading">
                <h1>Замовлення</h1>
                <p>Перегляд та обробка замовлень магазину</p>
            </div>

            <div className="admin-orders-summary">
                Усього замовлень: {orders.length}
            </div>

            {/* Пошук та фільтр */}
            <div className="admin-orders-controls">
                <input
                    type="text"
                    placeholder="Пошук за номером, ім'ям або телефоном..."
                    value={searchQuery}
                    onChange={(event) =>
                        setSearchQuery(event.target.value)
                    }
                />

                <select
                    value={statusFilter}
                    onChange={(event) =>
                        setStatusFilter(event.target.value)
                    }
                >
                    <option value="all">Усі статуси</option>
                    <option value="pending">
                        Очікує підтвердження
                    </option>
                    <option value="confirmed">Підтверджено</option>
                    <option value="completed">Завершено</option>
                    <option value="cancelled">Скасовано</option>
                </select>
            </div>

            {/* Таблиця замовлень */}
            <div className="admin-orders-table-wrapper">
                <table className="admin-orders-table">
                    <thead>
                        <tr>
                            <th>№</th>
                            <th>Покупець</th>
                            <th>Дата</th>
                            <th>Товари</th>
                            <th>Сума</th>
                            <th>Статус</th>
                            <th>Дія</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredOrders.map((order) => {
                            const totalPrice = order.items.reduce(
                                (sum, item) =>
                                    sum +
                                    Number(item.unit_price) *
                                    item.quantity,
                                0
                            )

                            const itemsCount = order.items.reduce(
                                (sum, item) =>
                                    sum + item.quantity,
                                0
                            )

                            return (
                                <tr key={order.id}>
                                    <td data-label="№">
                                        #{order.id}
                                    </td>

                                    <td data-label="Покупець">
                                        {order.customer.name}
                                    </td>

                                    <td data-label="Дата">
                                        {new Date(order.order_date).toLocaleDateString("uk-UA")}
                                    </td>

                                    <td data-label="Товари">
                                        {itemsCount}
                                    </td>

                                    <td data-label="Сума">
                                        {totalPrice.toFixed(2)} ₴
                                    </td>

                                    <td data-label="Статус">
                                        {orderStatusLabels[order.status]}
                                    </td>

                                    <td data-label="Дія">
                                        <button
                                            type="button"
                                            onClick={() => handleSelectOrder(order)}
                                        >
                                            Переглянути
                                        </button>
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>

                {filteredOrders.length === 0 && (
                    <p>
                        Замовлень за вашим запитом не знайдено
                    </p>
                )}
            </div>
            {/* Мобильный список заказов */}
            <div className="admin-orders-mobile-list">
                {filteredOrders.map((order) => {
                    const totalPrice = order.items.reduce(
                        (sum, item) =>
                            sum + Number(item.unit_price) * item.quantity,
                        0
                    )

                    const itemsCount = order.items.reduce(
                        (sum, item) => sum + item.quantity,
                        0
                    )

                    return (
                        <article
                            className="admin-order-card"
                            key={order.id}
                        >
                            <div className="admin-order-card-header">
                                <span className="admin-order-card-number">
                                    Замовлення #{order.id}
                                </span>

                                <span
                                    className={`admin-order-card-status status-${order.status}`}
                                >
                                    {orderStatusLabels[order.status]}
                                </span>
                            </div>

                            <div className="admin-order-card-customer">
                                <strong>{order.customer.name}</strong>
                                <span>
                                    {new Date(order.order_date).toLocaleDateString("uk-UA")}
                                </span>
                            </div>

                            <div className="admin-order-card-summary">
                                <span>
                                    {itemsCount} {getProductWord(itemsCount)}
                                </span>

                                <strong>{totalPrice.toFixed(2)} ₴</strong>
                            </div>

                            <button
                                type="button"
                                onClick={() => handleSelectOrder(order)}
                            >
                                Переглянути замовлення
                            </button>
                        </article>
                    )
                })}

                {filteredOrders.length === 0 && (
                    <p className="admin-orders-mobile-empty">
                        Замовлень за вашим запитом не знайдено
                    </p>
                )}
            </div>


            {/* Панель деталей замовлення */}
            {selectedOrder && (
                <div className="admin-order-overlay">
                    <aside className="admin-order-panel">
                        <div className="admin-order-panel-header">
                            <div>
                                <h2>
                                    Замовлення #{selectedOrder.id}
                                </h2>
                                <p>Детальна інформація</p>
                            </div>

                            <button
                                type="button"
                                onClick={handleCloseOrder}
                            >
                                Закрити
                            </button>
                        </div>

                        <div className="admin-order-details">
                            {/* Покупець */}
                            <h3>Покупець</h3>

                            <p>
                                Ім'я: {selectedOrder.customer.name}
                            </p>

                            <p>
                                Телефон: {selectedOrder.customer.phone}
                            </p>

                            <p>
                                Email: {
                                    selectedOrder.customer.email ||
                                    "Не вказано"
                                }
                            </p>

                            <hr />

                            {/* Контакт */}
                            <h3>Контакт для зв'язку</h3>

                            <p>
                                Спосіб: {
                                    contactMethodLabels[selectedOrder.contact_method] ??
                                    selectedOrder.contact_method
                                }
                            </p>

                            <p>
                                Контакт: {
                                    selectedOrder.contact_value
                                }
                            </p>

                            <hr />

                            {/* Товари */}
                            <h3>Товари</h3>

                            {selectedOrder.items.map((item, index) => (
                                <div
                                    key={`${item.product.id}-${index}`}
                                >
                                    <p>{item.product.name}</p>

                                    <p>
                                        {item.quantity} ×{" "}
                                        {item.unit_price} ₴
                                    </p>
                                </div>
                            ))}

                            <p>
                                <strong>
                                    Разом:{" "}
                                    {selectedOrder.items.reduce(
                                        (sum, item) =>
                                            sum +
                                            Number(item.unit_price) *
                                            item.quantity,
                                        0
                                    ).toFixed(2)} ₴
                                </strong>
                            </p>

                            <hr />

                            {/* Доставка */}
                            <h3>Доставка</h3>

                            {selectedOrder.delivery ? (
                                <>
                                    <p>
                                        Перевізник: {
                                            selectedOrder.delivery.delivery_provider ===
                                                "nova_poshta"
                                                ? "Нова пошта"
                                                : "Укрпошта"
                                        }
                                    </p>

                                    <p>
                                        Тип доставки: {
                                            selectedOrder.delivery.delivery_type ===
                                                "postomat"
                                                ? "Поштомат"
                                                : "Відділення"
                                        }
                                    </p>

                                    <p>
                                        Місто: {
                                            selectedOrder.delivery.city_name
                                        }
                                    </p>

                                    <p>
                                        Відділення: {
                                            selectedOrder.delivery.warehouse_name ||
                                            "Не вказано"
                                        }
                                    </p>

                                    <p>
                                        Індекс: {
                                            selectedOrder.delivery.postal_code ||
                                            "Не вказано"
                                        }
                                    </p>

                                    <p>
                                        Отримувач: {
                                            selectedOrder.delivery.recipient_name
                                        }
                                    </p>

                                    <p>
                                        Телефон отримувача: {
                                            selectedOrder.delivery.recipient_phone
                                        }
                                    </p>

                                    <p>
                                        ТТН: {
                                            selectedOrder.delivery.tracking_number ||
                                            "Ще не додано"
                                        }
                                    </p>
                                </>
                            ) : (
                                <p>
                                    Інформація про доставку відсутня
                                </p>
                            )}

                            <hr />

                            {/* Коментар */}
                            <h3>Коментар</h3>

                            <p>
                                {selectedOrder.comment ||
                                    "Без коментаря"}
                            </p>

                            <hr />

                            {/* Обробка замовлення */}
                            <h3>Обробка замовлення</h3>

                            <label htmlFor="order-status">
                                Статус замовлення
                            </label>

                            <select
                                id="order-status"
                                value={statusDraft}
                                onChange={(event) => {
                                    setStatusDraft(event.target.value as OrderStatus)
                                    setUpdateError(null)
                                    setUpdateSuccess(false)
                                }}
                            >
                                {availableStatuses.map((status) => (
                                    <option key={status} value={status}>
                                        {orderStatusLabels[status]}
                                    </option>
                                ))}
                            </select>

                            <label htmlFor="order-tracking">
                                Номер ТТН
                            </label>

                            <input
                                id="order-tracking"
                                type="text"
                                value={trackingDraft}
                                onChange={(event) => {
                                    setTrackingDraft(event.target.value)
                                    setUpdateError(null)
                                    setUpdateSuccess(false)
                                }}
                                maxLength={50}
                                placeholder="Введіть номер ТТН"
                                disabled={
                                    statusDraft !== "confirmed" ||
                                    !selectedOrder.delivery
                                }
                            />

                            {statusDraft !== "confirmed" && (
                                <p>
                                    Додати ТТН можна після підтвердження замовлення.
                                </p>
                            )}

                            {updateError && (
                                <p role="alert">
                                    {updateError}
                                </p>
                            )}

                            {updateSuccess && (
                                <p>
                                    Зміни успішно збережено
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={handleUpdateOrder}
                                disabled={isUpdating}
                            >
                                {isUpdating
                                    ? "Збереження..."
                                    : "Зберегти зміни"}
                            </button>
                        </div>
                    </aside>
                </div>
            )}
        </section>
    )
}
