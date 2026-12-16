import { useEffect, useState } from "react"
import {
    getAdminOrders,
    type DashboardOrder,
} from "../services/adminDashboardApi"


import { getAdminProducts } from "../services/adminProductsApi"
import { getAdminCategories } from "../services/adminCategoriesApi"
import { getAdminUsers } from "../services/adminUsersApi"

const orderStatusLabels: Record<string, string> = {
    pending: "Очікує підтвердження",
    confirmed: "Підтверджено",
    cancelled: "Скасовано",
    completed: "Виконано",
}

interface DashboardStats {
    products: number
    categories: number
    orders: number
    users: number
}

export default function AdminDashboard() {
    const [stats, setStats] = useState<DashboardStats | null>(null)
    const [recentOrders, setRecentOrders] = useState<DashboardOrder[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    async function loadDashboard() {
        try {
            const [
                products,
                categories,
                orders,
                users,
            ] = await Promise.all([
                getAdminProducts(),
                getAdminCategories(),
                getAdminOrders(),
                getAdminUsers(),
            ])

            setError(null)
            setStats({
                products: products.length,
                categories: categories.length,
                orders: orders.length,
                users: users.length,
            })

            setRecentOrders(
                [...orders]
                    .sort(
                        (a, b) =>
                            new Date(b.order_date).getTime() -
                            new Date(a.order_date).getTime()
                    )
                    .slice(0, 5)
            )
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося завантажити панель керування"
            )
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        let cancelled = false

        Promise.all([
            getAdminProducts(),
            getAdminCategories(),
            getAdminOrders(),
            getAdminUsers(),
        ])
            .then(([products, categories, orders, users]) => {
                if (cancelled) return

                setError(null)
                setStats({
                    products: products.length,
                    categories: categories.length,
                    orders: orders.length,
                    users: users.length,
                })
                setRecentOrders(
                    [...orders]
                        .sort(
                            (a, b) =>
                                new Date(b.order_date).getTime() -
                                new Date(a.order_date).getTime()
                        )
                        .slice(0, 5)
                )
            })
            .catch(err => {
                if (cancelled) return
                setError(
                    err instanceof Error
                        ? err.message
                        : "Не вдалося завантажити панель керування"
                )
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [])

    function retryLoadDashboard() {
        setIsLoading(true)
        setError(null)
        void loadDashboard()
    }

    if (isLoading) {
        return <div className="admin-loading">Завантаження статистики...</div>
    }

    if (error || !stats) {
        return (
            <div className="admin-error">
                <p>{error || "Не вдалося отримати статистику"}</p>
                <button onClick={retryLoadDashboard}>
                    Повторити
                </button>
            </div>
        )
    }

    const cards = [
        { title: "Товари", value: stats.products },
        { title: "Категорії", value: stats.categories },
        { title: "Замовлення", value: stats.orders },
        { title: "Користувачі", value: stats.users },
    ]

    return (
        <section className="admin-dashboard">
            <div className="admin-page-heading">
                <h1>Головна</h1>
                <p>Огляд та керування магазином NAYA.WEDD</p>
            </div>

            <div className="admin-stats-grid">
                {cards.map((card) => (
                    <div className="admin-stat-card" key={card.title}>
                        <span>{card.title}</span>
                        <strong>{card.value}</strong>
                    </div>
                ))}
            </div>

            <div className="admin-dashboard-section">
                <h2>Останні замовлення</h2>

                {recentOrders.length === 0 ? (
                    <p className="admin-empty">
                        Замовлень поки немає
                    </p>
                ) : (
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Замовлення</th>
                                    <th>Покупець</th>
                                    <th>Дата</th>
                                    <th>Статус</th>
                                </tr>
                            </thead>

                            <tbody>
                                {recentOrders.map((order) => (
                                    <tr key={order.id}>
                                        <td>#{order.id}</td>
                                        <td>
                                            {order.customer?.name || "—"}
                                        </td>
                                        <td>
                                            {new Date(
                                                order.order_date
                                            ).toLocaleDateString("uk-UA")}
                                        </td>
                                        <td>
                                            {orderStatusLabels[order.status] ?? order.status}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    )
}
