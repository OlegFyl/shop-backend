
import { Navigate, useLocation } from "react-router-dom"
import type { ReactNode } from "react"
import type { CurrentUser } from "../services/authApi"

interface UserProtectedRouteProps {
    children: ReactNode
    currentUser: CurrentUser | null
    isAuthLoading: boolean
}

export default function UserProtectedRoute({
    children,
    currentUser,
    isAuthLoading,
}: UserProtectedRouteProps) {
    const location = useLocation()

    // Пока проверяется авторизация, ничего не перенаправляем
    if (isAuthLoading) {
        return (
            <div className="auth-loading">
                Перевірка авторизації...
            </div>
        )
    }

    // Если пользователь не авторизован — отправляем на вход
    if (!currentUser) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: location }}
            />
        )
    }

    return <>{children}</>
}
