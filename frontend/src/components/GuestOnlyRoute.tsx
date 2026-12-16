import { Navigate } from "react-router-dom"
import type { ReactNode } from "react"
import type { CurrentUser } from "../services/authApi"

interface GuestOnlyRouteProps {
    currentUser: CurrentUser | null
    isAuthLoading: boolean
    children: ReactNode
}

export default function GuestOnlyRoute({
    currentUser,
    isAuthLoading,
    children,
}: GuestOnlyRouteProps) {
    if (isAuthLoading) {
        return null
    }

    if (currentUser) {
        return <Navigate to="/" replace />
    }

    return <>{children}</>
}