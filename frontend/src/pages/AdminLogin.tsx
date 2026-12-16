import { useState, type FormEvent } from "react"
import { adminLogin } from "../services/adminApi"
import type { AdminUser } from "../services/adminApi"
import "../styles/admin.css"
import TurnstileCaptcha from "../components/TurnstileCaptcha"

interface AdminLoginProps {
    onLoginSuccess: (user: AdminUser) => void
}

export default function AdminLogin({ onLoginSuccess }: AdminLoginProps) {
    const [login, setLogin] = useState("")
    const [password, setPassword] = useState("")
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [captchaToken, setCaptchaToken] = useState<string | null>(null)
    const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0)

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isLoading) return
        if (!captchaToken) {
            setError("Спочатку пройдіть перевірку CAPTCHA.")
            return
        }
        setIsLoading(true)
        setError(null)

        try {
            const user = await adminLogin(login.trim(), password, captchaToken)
            onLoginSuccess(user)
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося увійти. Спробуйте ще раз."
            )
        } finally {
            setIsLoading(false)
            setCaptchaToken(null)
            setCaptchaWidgetKey(key => key + 1)
        }
    }

    return (
        <main className="admin-login-page">
            <form className="admin-login-form" onSubmit={handleSubmit}>
                <h1>NAYA.WEDD</h1>
                <p>Вхід до панелі керування</p>

                <label htmlFor="admin-login">Логін або телефон</label>
                <input
                    id="admin-login"
                    type="text"
                    value={login}
                    onChange={(event) => setLogin(event.target.value)}
                    autoComplete="username"
                    required
                    disabled={isLoading}
                />

                <label htmlFor="admin-password">Пароль</label>
                <input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                    disabled={isLoading}
                />
                <TurnstileCaptcha
                    key={captchaWidgetKey}
                    onToken={token => {
                        setCaptchaToken(token)
                        if (token) setError(null)
                    }}
                />
                {error && (
                    <p className="admin-login-error" role="alert">
                        {error}
                    </p>
                )}

                <button type="submit" disabled={isLoading}>
                    {isLoading ? "Вхід..." : "Увійти"}
                </button>
            </form>
        </main>
    )
}