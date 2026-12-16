import { useEffect, useState } from "react"
import "../styles/admin-users.css"
import {
    getAdminUsers,
    getAdminUserOrders,
    updateAdminUserStatus,
    createAdminPasswordResetLink,
    type AdminUser,
    type AdminUserOrder,
} from "../services/adminUsersApi"

export default function AdminUsers() {
    const [users, setUsers] = useState<AdminUser[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [userOrders, setUserOrders] = useState<AdminUserOrder[]>([])
    const [ordersLoading, setOrdersLoading] = useState(false)
    const [ordersError, setOrdersError] = useState<string | null>(null)
    const [resetLink, setResetLink] = useState<string | null>(null)
    const [resetLinkLoading, setResetLinkLoading] = useState(false)
    const [resetLinkError, setResetLinkError] = useState<string | null>(null)
    const [searchQuery, setSearchQuery] = useState("")
    const [showStatusConfirm, setShowStatusConfirm] = useState(false)
    const [selectedUser, setSelectedUser] =
        useState<AdminUser | null>(null)

    function handleSelectUser(user: AdminUser | null) {
        if (selectedUser?.id !== user?.id) {
            setResetLink(null)
            setResetLinkError(null)
            setResetLinkLoading(false)
            setShowStatusConfirm(false)
        }

        setSelectedUser(user)
    }

    // Завантаження користувачів
    useEffect(() => {
        let cancelled = false

        getAdminUsers()
            .then(data => {
                if (cancelled) return
                setUsers(data)
                setError(null)
            })
            .catch(error => {
                if (cancelled) return
                console.error("Помилка завантаження користувачів:", error)
                setError("Не вдалося завантажити користувачів. Спробуйте пізніше.")
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [])
    useEffect(() => {
        let ignore = false

        async function loadUserOrders() {
            if (!selectedUser?.customer_id) {
                setUserOrders([])
                setOrdersError(null)
                setOrdersLoading(false)
                return
            }

            try {
                setOrdersLoading(true)
                setOrdersError(null)
                setUserOrders([])
                const data = await getAdminUserOrders(selectedUser.customer_id)

                if (ignore) return

                setUserOrders(data)
            } catch (error) {
                console.error("Помилка завантаження замовлень користувача:", error)
                setOrdersError("Не вдалося завантажити історію замовлень. Спробуйте ще раз.")
            } finally {
                if (!ignore) {
                    setOrdersLoading(false)
                }
            }
        }

        loadUserOrders()

        return () => {
            ignore = true
        }
    }, [selectedUser])
    // Пошук користувачів
    const filteredUsers = users.filter((user) => {
        const query = searchQuery.trim().toLocaleLowerCase("uk-UA")

        return (
            String(user.id).includes(query) ||
            user.username.toLocaleLowerCase("uk-UA").includes(query) ||
            (user.customer?.name ?? "").toLocaleLowerCase("uk-UA").includes(query) ||
            (user.customer?.phone ?? "").includes(query) ||
            (user.customer?.email ?? "").toLocaleLowerCase("uk-UA").includes(query)
        )
    })
    if (isLoading) {
        return <p>Завантаження користувачів...</p>
    }

    if (error) {
        return (
            <div className="admin-error">
                <p>{error}</p>
            </div>
        )
    }
    async function handleUserStatusChange() {
        if (!selectedUser) return

        const newStatus = !selectedUser.is_active

        try {
            const updatedUser = await updateAdminUserStatus(
                selectedUser.id,
                { is_active: newStatus }
            )

            setUsers((prev) =>
                prev.map((user) =>
                    user.id === updatedUser.id ? updatedUser : user
                )
            )

            setSelectedUser(updatedUser)
            setShowStatusConfirm(false)
        } catch (error) {
            console.error("Помилка зміни статусу користувача:", error)
            alert("Не вдалося змінити статус користувача. Спробуйте ще раз.")
        }
    }
    async function handlePasswordResetLink() {
        if (!selectedUser) return

        setResetLink(null)
        setResetLinkError(null)
        setResetLinkLoading(true)

        try {
            const data = await createAdminPasswordResetLink(selectedUser.id)
            setResetLink(data.reset_url)
        } catch (error) {
            console.error("Помилка створення посилання для скидання пароля:", error)
            setResetLinkError(
                "Не вдалося створити посилання для скидання пароля. Спробуйте ще раз."
            )
        } finally {
            setResetLinkLoading(false)
        }
    }

    const orderStatusLabels: Record<string, string> = {
        pending: "Очікує підтвердження",
        confirmed: "Підтверджено",
        cancelled: "Скасовано",
        completed: "Виконано",
    }


    return (
        <section className="admin-users">
            <div className="admin-page-heading">
                <h1>Користувачі</h1>
                <p>Керування користувачами магазину</p>
            </div>

            <div className="admin-users-summary">
                Усього користувачів: {users.length}
            </div>

            <div className="admin-users-controls">
                <input
                    type="text"
                    placeholder="Пошук за ID, логіном, ім'ям, телефоном або Email..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                />
            </div>

            <div className="admin-users-table-wrapper">
                <table className="admin-users-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Логін</th>
                            <th>Ім'я</th>
                            <th>Телефон</th>
                            <th>Email</th>
                            <th>Статус</th>
                            <th className="admin-user-card-hint">
                                Натисніть, щоб переглянути →
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredUsers.map((user) => (
                            <tr
                                key={user.id}
                                onClick={() => handleSelectUser(user)}
                            >
                                <td data-label="ID">#{user.id}</td>
                                <td data-label="Логін">{user.username}</td>
                                <td data-label="Ім'я">
                                    {user.customer?.name ?? "—"}
                                </td>
                                <td data-label="Телефон">
                                    {user.customer?.phone ?? "—"}
                                </td>
                                <td data-label="Email">
                                    {user.customer?.email ?? "—"}
                                </td>
                                <td data-label="Статус">
                                    {user.is_active ? "Активний" : "Заблокований"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {selectedUser && (
                <div
                    className="admin-user-overlay"
                    onClick={() => handleSelectUser(null)}
                >
                    <div
                        className="admin-user-panel"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="admin-user-panel-header">
                            <div>
                                <h2>Користувач #{selectedUser.id}</h2>
                                <p>Інформація про користувача</p>
                            </div>

                            <button
                                type="button"
                                onClick={() => handleSelectUser(null)}
                            >
                                Закрити
                            </button>
                        </div>

                        <div className="admin-user-details">
                            <p>ID: #{selectedUser.id}</p>
                            <p>Логін: {selectedUser.username}</p>
                            <p>Ім'я: {selectedUser.customer?.name ?? "—"}</p>
                            <p>Телефон: {selectedUser.customer?.phone ?? "—"}</p>
                            <p>Email: {selectedUser.customer?.email ?? "—"}</p>
                            <p>Місто: {selectedUser.customer?.city ?? "—"}</p>
                            <p>
                                Статус: {selectedUser.is_active ? "Активний" : "Заблокований"}
                            </p>
                            {selectedUser.role === "user" && (
                                <>
                                    <button
                                        type="button"
                                        className={
                                            selectedUser.is_active
                                                ? "admin-user-block-button"
                                                : "admin-user-unblock-button"
                                        }
                                        onClick={() => setShowStatusConfirm(true)}
                                    >
                                        {selectedUser.is_active
                                            ? "Заблокувати користувача"
                                            : "Розблокувати користувача"}
                                    </button>

                                    <button
                                        type="button"
                                        className="admin-user-reset-button"
                                        onClick={handlePasswordResetLink}
                                        disabled={resetLinkLoading}
                                    >
                                        {resetLinkLoading
                                            ? "Створення посилання..."
                                            : "Створити посилання для скидання пароля"}
                                    </button>
                                    {resetLinkError && (
                                        <p className="admin-user-reset-error">
                                            {resetLinkError}
                                        </p>
                                    )}
                                </>
                            )}

                            {resetLink && (
                                <div className="admin-user-reset-link">
                                    <p>Посилання для скидання пароля:</p>

                                    <a href={resetLink} target="_blank" rel="noopener noreferrer">
                                        {resetLink}
                                    </a>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard.writeText(resetLink)
                                                .then(() => alert("Посилання скопійовано!"))
                                                .catch(() => alert("Не вдалося скопіювати посилання"))
                                        }}
                                    >
                                        Скопіювати посилання
                                    </button>
                                </div>
                            )}
                            <div className="admin-user-orders">
                                <h3>Історія замовлень</h3>

                                {!selectedUser.customer_id ? (
                                    <p>Профіль покупця не прив'язаний</p>
                                ) : ordersLoading ? (
                                    <p>Завантаження замовлень...</p>
                                ) : ordersError ? (
                                    <p>{ordersError}</p>
                                ) : userOrders.length === 0 ? (
                                    <p>Замовлень поки немає</p>
                                ) : (
                                    <div className="admin-user-orders-list">
                                        {userOrders.map((order) => (
                                            <div key={order.id} className="admin-user-order">
                                                <span>Замовлення №{order.id}</span>

                                                <span>
                                                    {new Date(order.order_date).toLocaleDateString("uk-UA")}
                                                </span>

                                                <span>
                                                    Статус: {orderStatusLabels[order.status] ?? order.status}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {showStatusConfirm && selectedUser && (
                <div
                    className="admin-user-confirm-overlay"
                    onClick={() => setShowStatusConfirm(false)}
                >
                    <div
                        className="admin-user-confirm-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h3>
                            {selectedUser.is_active
                                ? "Заблокувати користувача?"
                                : "Розблокувати користувача?"}
                        </h3>

                        <p>
                            {selectedUser.is_active
                                ? "Користувач втратить доступ до свого облікового запису."
                                : "Користувач знову отримає доступ до свого облікового запису."}
                        </p>

                        <div className="admin-user-confirm-actions">
                            <button
                                type="button"
                                className="admin-user-confirm-cancel"
                                onClick={() => setShowStatusConfirm(false)}
                            >
                                Скасувати
                            </button>

                            <button
                                type="button"
                                className={
                                    selectedUser.is_active
                                        ? "admin-user-confirm-block"
                                        : "admin-user-confirm-unblock"
                                }
                                onClick={handleUserStatusChange}
                            >
                                Підтвердити
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {filteredUsers.length === 0 && (
                <p className="admin-users-empty">
                    Користувачів не знайдено
                </p>
            )}
        </section>
    )

}
