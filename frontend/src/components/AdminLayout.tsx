import { useEffect, useRef, useState } from "react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import "../styles/admin.css"

import {
    adminLogout,
    getCurrentUser,
    type AdminUser,
} from "../services/adminApi"

export default function AdminLayout() {
    const [user, setUser] = useState<AdminUser | null>(null)
    const [isLoading, setIsLoading] = useState(true)

    const navigate = useNavigate()
    const touchStart = useRef<{ x: number; y: number } | null>(null)

    function handleTouchStart(e: React.TouchEvent) {
        const touch = e.touches[0]

        touchStart.current = {
            x: touch.clientX,
            y: touch.clientY,
        }
    }

    function handleTouchEnd(e: React.TouchEvent) {
        if (!touchStart.current) return

        const touch = e.changedTouches[0]

        const deltaX = touch.clientX - touchStart.current.x
        const deltaY = Math.abs(touch.clientY - touchStart.current.y)

        // Свайп тільки від лівого краю екрана
        const startedFromEdge = touchStart.current.x <= 35

        touchStart.current = null

        if (
            startedFromEdge &&
            deltaX > 90 &&
            deltaY < 70
        ) {
            navigate(-1)
        }
    }

    useEffect(() => {
        let cancelled = false

        async function loadUser() {
            try {
                const currentUser = await getCurrentUser()

                if (!cancelled) {
                    setUser(currentUser)
                }
            } catch {
                if (!cancelled) {
                    navigate("/admin/login", { replace: true })
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false)
                }
            }
        }

        loadUser()

        return () => {
            cancelled = true
        }
    }, [navigate])

    async function handleLogout() {
        try {
            await adminLogout()
        } catch {
            // Локальні токени вже очищаються в adminLogout()
        }

        navigate("/admin/login", { replace: true })
    }

    if (isLoading) {
        return <div>Завантаження панелі керування...</div>
    }

    if (!user) {
        return null
    }

    return (
        <div
            className="admin-layout"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            <aside className="admin-sidebar">
                <div className="admin-logo">
                    NAYA.WEDD
                </div>

                <nav className="admin-navigation">
                    <NavLink to="/admin" end>
                        Головна
                    </NavLink>

                    <NavLink to="/admin/categories">
                        Категорії
                    </NavLink>

                    <NavLink to="/admin/products">
                        Товари
                    </NavLink>

                    <NavLink to="/admin/orders">
                        Замовлення
                    </NavLink>

                    <NavLink to="/admin/users">
                        Користувачі
                    </NavLink>
                </nav>
            </aside>

            <div className="admin-main">
                <header className="admin-header">
                    <div>
                        Панель керування
                    </div>

                    <div className="admin-user">
                        <span>{user.username}</span>

                        <button onClick={handleLogout}>
                            Вийти
                        </button>
                    </div>
                </header>

                <main className="admin-content">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}