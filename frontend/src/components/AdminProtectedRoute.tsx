import { useEffect, useState, type ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { getCurrentUser } from "../services/adminApi"

interface AdminProtectedRouteProps {
    children: ReactNode
}

export default function AdminProtectedRoute({
    children,
}: AdminProtectedRouteProps) {
    const [isChecking, setIsChecking] = useState(true)
    const [isAdmin, setIsAdmin] = useState(false)

    useEffect(() => {
        let cancelled = false

        async function checkAdmin() {
            try {
                const user = await getCurrentUser()

                if (!cancelled) {
                    setIsAdmin(user.role === "admin")
                }
            } catch {
                if (!cancelled) {
                    setIsAdmin(false)
                }
            } finally {
                if (!cancelled) {
                    setIsChecking(false)
                }
            }
        }

        checkAdmin()

        return () => {
            cancelled = true
        }
    }, [])

    if (isChecking) {
        return <div>Перевірка доступу...</div>
    }

    if (!isAdmin) {
        return <Navigate to="/admin/login" replace />
    }

    return <>{children}</>
}
