
import { useEffect, useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { Eye, EyeOff } from "lucide-react"
import {
    User,
    Package,
    Lock,
    LogOut,
    Edit2,
    X,
} from "react-feather"

import {
    updateUserProfile,
    changeUserPassword,
    logoutUser,
    type CurrentUser,
} from "../services/authApi"

import {
    getMyOrders,
    cancelMyOrder,
    type MyOrder,
} from "../services/ordersApi"

import "../styles/profile.css"

interface ProfilePageProps {
    currentUser: CurrentUser
    onProfileUpdate: (user: CurrentUser) => void
    onLogout: () => void
}

type ProfileSection = "profile" | "orders" | "security"

const orderStatus: Record<string, string> = {
    pending: "Очікує підтвердження",
    confirmed: "Підтверджено",
    completed: "Виконано",
    cancelled: "Скасовано",
}

export default function ProfilePage({
    currentUser,
    onProfileUpdate,
    onLogout,
}: ProfilePageProps) {
    const navigate = useNavigate()
    const customer = currentUser.customer

    const [activeSection, setActiveSection] =
        useState<ProfileSection>("profile")

    const [isEditing, setIsEditing] = useState(false)
    const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null)
    const [name, setName] = useState(() => customer?.name ?? "")
    const [phone, setPhone] = useState(() => customer?.phone ?? "")
    const [email, setEmail] = useState(() => customer?.email ?? "")
    const [city, setCity] = useState(() => customer?.city ?? "")

    const [orders, setOrders] = useState<MyOrder[]>([])
    const [isOrdersLoading, setIsOrdersLoading] = useState(false)
    const [ordersError, setOrdersError] = useState<string | null>(null)
    const [cancelOrderId, setCancelOrderId] = useState<number | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const [isLoggingOut, setIsLoggingOut] = useState(false)

    const [currentPassword, setCurrentPassword] = useState("")
    const [newPassword, setNewPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [isChangingPassword, setIsChangingPassword] = useState(false)
    const [passwordError, setPasswordError] = useState<string | null>(null)
    const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState<string | null>(null)
    const [showCurrentPassword, setShowCurrentPassword] = useState(false)
    const [showNewPassword, setShowNewPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)

    useEffect(() => {
        if (activeSection !== "orders") return

        let cancelled = false

        async function loadOrders() {
            setIsOrdersLoading(true)
            setOrdersError(null)

            try {
                const data = await getMyOrders()

                if (!cancelled) {
                    setOrders(data)
                }
            } catch (err) {
                if (!cancelled) {
                    setOrdersError(
                        err instanceof Error
                            ? err.message
                            : "Не вдалося завантажити замовлення."
                    )
                }
            } finally {
                if (!cancelled) {
                    setIsOrdersLoading(false)
                }
            }
        }

        loadOrders()

        return () => {
            cancelled = true
        }
    }, [activeSection])

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isSaving) return

        setError(null)
        setSuccess(null)
        setIsSaving(true)

        try {
            const updatedUser = await updateUserProfile({
                name: name.trim(),
                phone: phone.trim(),
                email: email.trim() || null,
                city: city.trim() || null,
            })

            onProfileUpdate(updatedUser)
            setName(updatedUser.customer?.name ?? "")
            setPhone(updatedUser.customer?.phone ?? "")
            setEmail(updatedUser.customer?.email ?? "")
            setCity(updatedUser.customer?.city ?? "")
            setIsEditing(false)
            setSuccess("Ваші дані успішно оновлено.")
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося оновити профіль."
            )
        } finally {
            setIsSaving(false)
        }
    }

    async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isChangingPassword) return

        setPasswordError(null)
        setPasswordSuccess(null)

        if (newPassword !== confirmPassword) {
            setPasswordError("Нові паролі не збігаються.")
            return
        }

        if (newPassword === currentPassword) {
            setPasswordError("Новий пароль має відрізнятися від поточного.")
            return
        }

        setIsChangingPassword(true)

        try {
            await changeUserPassword({
                current_password: currentPassword,
                new_password: newPassword,
                confirm_password: confirmPassword,
            })

            setCurrentPassword("")
            setNewPassword("")
            setConfirmPassword("")
            setPasswordSuccess("Пароль успішно змінено.")
        } catch (err) {
            setPasswordError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося змінити пароль."
            )
        } finally {
            setIsChangingPassword(false)
        }
    }

    async function handleLogout() {
        if (isLoggingOut) return

        setIsLoggingOut(true)
        setError(null)

        try {
            await logoutUser()
            onLogout()
            navigate("/login", { replace: true })
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося вийти з акаунта."
            )
        } finally {
            setIsLoggingOut(false)
        }
    }


    async function handleCancelOrder(orderId: number) {
        if (cancellingOrderId !== null) return
        setCancelOrderId(null)

        setCancellingOrderId(orderId)
        setOrdersError(null)

        try {
            await cancelMyOrder(orderId)

            setOrders(prev =>
                prev.map(order =>
                    order.id === orderId
                        ? { ...order, status: "cancelled" }
                        : order
                )
            )
        } catch (err) {
            setOrdersError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося скасувати замовлення."
            )
        } finally {
            setCancellingOrderId(null)
        }
    }

    function openCancelOrderModal(orderId: number) {
        setCancelOrderId(orderId)
    }



    function formatDate(date: string) {
        return new Date(date).toLocaleDateString("uk-UA", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        })
    }

    function formatPrice(price: string | number) {
        return `${Number(price).toLocaleString("uk-UA")} ₴`
    }

    return (
        <main className="profile-page">
            <div className="profile-layout">
                <aside className="profile-sidebar">
                    <div className="profile-sidebar-heading">
                        <h1>Особистий кабінет</h1>
                        <p>{currentUser.username}</p>
                    </div>

                    <nav className="profile-navigation">
                        <button
                            type="button"
                            className={
                                activeSection === "profile"
                                    ? "profile-nav-item active"
                                    : "profile-nav-item"
                            }
                            onClick={() => {
                                setActiveSection("profile")
                                setError(null)
                                setSuccess(null)
                            }}
                        >
                            <User size={19} />
                            <span>Особисті дані</span>
                        </button>

                        <button
                            type="button"
                            className={
                                activeSection === "orders"
                                    ? "profile-nav-item active"
                                    : "profile-nav-item"
                            }
                            onClick={() => {
                                setActiveSection("orders")
                                setError(null)
                                setSuccess(null)
                            }}
                        >
                            <Package size={19} />
                            <span>Мої замовлення</span>
                        </button>

                        <button
                            type="button"
                            className={
                                activeSection === "security"
                                    ? "profile-nav-item active"
                                    : "profile-nav-item"
                            }
                            onClick={() => {
                                setActiveSection("security")
                                setPasswordError(null)
                                setPasswordSuccess(null)
                                setError(null)
                                setSuccess(null)
                            }}
                        >
                            <Lock size={19} />
                            <span>Безпека</span>
                        </button>

                        <button
                            type="button"
                            className="profile-nav-item profile-logout"
                            onClick={handleLogout}
                            disabled={isLoggingOut}
                        >
                            <LogOut size={19} />
                            <span>
                                {isLoggingOut ? "Вихід..." : "Вийти"}
                            </span>
                        </button>
                    </nav>
                </aside>

                <section
                    className={
                        activeSection === "security"
                            ? "profile-content profile-content-security"
                            : "profile-content"
                    }
                >
                    {activeSection === "profile" && (
                        <>
                            <div className="profile-content-heading">
                                <div>
                                    <h2>Особисті дані</h2>
                                    <p>Інформація вашого облікового запису</p>
                                </div>

                                <button
                                    type="button"
                                    className="profile-edit-button"
                                    onClick={() => {
                                        setIsEditing(!isEditing)
                                        setError(null)
                                        setSuccess(null)
                                    }}
                                    aria-label={
                                        isEditing
                                            ? "Скасувати редагування"
                                            : "Редагувати дані"
                                    }
                                >
                                    {isEditing ? (
                                        <X size={19} />
                                    ) : (
                                        <Edit2 size={19} />
                                    )}
                                </button>
                            </div>

                            {isEditing ? (
                                <form
                                    className="profile-form"
                                    onSubmit={handleSubmit}
                                >
                                    <label htmlFor="profile-name">
                                        Ваше ім'я
                                    </label>
                                    <input
                                        id="profile-name"
                                        type="text"
                                        value={name}
                                        onChange={e => setName(e.target.value)}
                                        minLength={3}
                                        maxLength={100}
                                        required
                                        disabled={isSaving}
                                    />

                                    <label htmlFor="profile-phone">
                                        Номер телефону
                                    </label>
                                    <input
                                        id="profile-phone"
                                        type="tel"
                                        value={phone}
                                        onChange={e => setPhone(e.target.value)}
                                        required
                                        disabled={isSaving}
                                    />

                                    <label htmlFor="profile-email">
                                        Електронна пошта
                                    </label>
                                    <input
                                        id="profile-email"
                                        type="email"
                                        value={email}
                                        onChange={e => setEmail(e.target.value)}
                                        disabled={isSaving}
                                    />

                                    <label htmlFor="profile-city">
                                        Місто
                                    </label>
                                    <input
                                        id="profile-city"
                                        type="text"
                                        value={city}
                                        onChange={e => setCity(e.target.value)}
                                        maxLength={100}
                                        disabled={isSaving}
                                    />

                                    {error && (
                                        <p className="profile-error" role="alert">
                                            {error}
                                        </p>
                                    )}

                                    <button
                                        type="submit"
                                        className="profile-save-button"
                                        disabled={isSaving}
                                    >
                                        {isSaving
                                            ? "Зберігаємо..."
                                            : "Зберегти зміни"}
                                    </button>
                                </form>
                            ) : (
                                <div className="profile-info-list">
                                    <div className="profile-info-item">
                                        <span>Ім'я</span>
                                        <strong>{customer?.name || "Не вказано"}</strong>
                                    </div>

                                    <div className="profile-info-item">
                                        <span>Номер телефону</span>
                                        <strong>{customer?.phone || "Не вказано"}</strong>
                                    </div>

                                    <div className="profile-info-item">
                                        <span>Електронна пошта</span>
                                        <strong>{customer?.email || "Не вказано"}</strong>
                                    </div>

                                    <div className="profile-info-item">
                                        <span>Місто</span>
                                        <strong>{customer?.city || "Не вказано"}</strong>
                                    </div>
                                </div>
                            )}

                            {success && (
                                <p className="profile-success" role="status">
                                    {success}
                                </p>
                            )}
                        </>
                    )}

                    {activeSection === "orders" && (
                        <>
                            <div className="profile-content-heading">
                                <div>
                                    <h2>Мої замовлення</h2>
                                    <p>Історія ваших покупок</p>
                                </div>
                            </div>

                            {isOrdersLoading && (
                                <p className="profile-message">
                                    Завантаження замовлень...
                                </p>
                            )}

                            {ordersError && (
                                <p className="profile-error" role="alert">
                                    {ordersError}
                                </p>
                            )}

                            {!isOrdersLoading &&
                                !ordersError &&
                                orders.length === 0 && (
                                    <div className="profile-empty">
                                        <Package size={32} />
                                        <h3>У вас ще немає замовлень</h3>
                                        <p>
                                            Ваші майбутні покупки з'являться тут.
                                        </p>
                                    </div>
                                )}

                            {!isOrdersLoading &&
                                orders.map(order => (
                                    <article
                                        className="profile-order-card"
                                        key={order.id}
                                    >
                                        <div className="profile-order-heading">
                                            <div>
                                                <h3>Замовлення №{order.id}</h3>
                                                <span>
                                                    {formatDate(order.order_date)}
                                                </span>
                                            </div>

                                            <span
                                                className={`profile-order-status status-${order.status}`}
                                            >
                                                {orderStatus[order.status] ??
                                                    order.status}
                                            </span>
                                        </div>

                                        <div className="profile-order-items">
                                            {order.items.map((item, index) => (
                                                <div
                                                    className="profile-order-item"
                                                    key={`${order.id}-${item.product.id}-${index}`}
                                                >
                                                    <span>
                                                        {item.product.name} × {item.quantity}
                                                    </span>
                                                    <strong>
                                                        {formatPrice(
                                                            Number(item.unit_price) *
                                                            item.quantity
                                                        )}
                                                    </strong>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="profile-order-total">
                                            <span>Разом</span>
                                            <strong>
                                                {formatPrice(order.total_price)}
                                            </strong>
                                        </div>
                                        {order.status === "pending" && (
                                            <button
                                                type="button"
                                                className="profile-order-cancel"
                                                onClick={() => openCancelOrderModal(order.id)}
                                                disabled={cancellingOrderId !== null}
                                            >
                                                {cancellingOrderId === order.id
                                                    ? "Скасовуємо..."
                                                    : "Скасувати замовлення"}
                                            </button>
                                        )}
                                    </article>
                                ))}
                        </>
                    )}
                    {activeSection === "security" && (
                        <>
                            <div className="profile-content-heading">
                                <div>
                                    <h2>Зміна пароля</h2>
                                    <p>Введіть поточний пароль і задайте новий</p>
                                </div>
                            </div>

                            <form
                                className="profile-form profile-password-form"
                                onSubmit={handleChangePassword}
                            >

                                <label htmlFor="current-password">Поточний пароль</label>
                                <div className="profile-password-input-wrapper">
                                    <input
                                        id="current-password"
                                        type={showCurrentPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        value={currentPassword}
                                        onChange={event => setCurrentPassword(event.target.value)}
                                        maxLength={128}
                                        required
                                        disabled={isChangingPassword}
                                    />
                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() => setShowCurrentPassword(value => !value)}
                                        disabled={isChangingPassword}
                                        aria-label={showCurrentPassword ? "Приховати пароль" : "Показати пароль"}
                                        aria-pressed={showCurrentPassword}
                                    >
                                        {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>

                                <label htmlFor="new-password">Новий пароль</label>
                                <div className="profile-password-input-wrapper">
                                    <input
                                        id="new-password"
                                        type={showNewPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        value={newPassword}
                                        onChange={event => setNewPassword(event.target.value)}
                                        minLength={8}
                                        maxLength={128}
                                        required
                                        disabled={isChangingPassword}
                                    />
                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() => setShowNewPassword(value => !value)}
                                        disabled={isChangingPassword}
                                        aria-label={showNewPassword ? "Приховати пароль" : "Показати пароль"}
                                        aria-pressed={showNewPassword}
                                    >
                                        {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>

                                <label htmlFor="confirm-password">Повторіть новий пароль</label>
                                <div className="profile-password-input-wrapper">
                                    <input
                                        id="confirm-password"
                                        type={showConfirmPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={event => setConfirmPassword(event.target.value)}
                                        minLength={8}
                                        maxLength={128}
                                        required
                                        disabled={isChangingPassword}
                                    />
                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() => setShowConfirmPassword(value => !value)}
                                        disabled={isChangingPassword}
                                        aria-label={showConfirmPassword ? "Приховати пароль" : "Показати пароль"}
                                        aria-pressed={showConfirmPassword}
                                    >
                                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>


                                {passwordError && (
                                    <p className="profile-error" role="alert">
                                        {passwordError}
                                    </p>
                                )}

                                {passwordSuccess && (
                                    <p className="profile-success" role="status">
                                        {passwordSuccess}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    className="profile-save-button"
                                    disabled={isChangingPassword}
                                >
                                    {isChangingPassword ? "Змінюємо..." : "Змінити пароль"}
                                </button>
                            </form>
                        </>
                    )}
                </section>

                {cancelOrderId !== null && (
                    <div className="cancel-modal-overlay">
                        <div className="cancel-modal">
                            <h3>Скасувати замовлення?</h3>

                            <p>
                                Ви впевнені, що хочете скасувати це замовлення?
                                Цю дію не можна буде скасувати.
                            </p>

                            <div className="cancel-modal-actions">
                                <button
                                    type="button"
                                    onClick={() => setCancelOrderId(null)}
                                >
                                    Ні, залишити
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleCancelOrder(cancelOrderId)}
                                >
                                    Так, скасувати
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </main>
    )
}
