import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { resetPassword } from "../services/authApi"
import "../styles/auth.css"

export default function ResetPasswordPage() {
    const token = new URLSearchParams(
        window.location.hash.slice(1)
    ).get("token")

    const [password, setPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isLoading) return

        setError(null)

        if (!token) {
            setError("Посилання недійсне або застаріло.")
            return
        }

        if (password !== confirmPassword) {
            setError("Паролі не співпадають.")
            return
        }

        setIsLoading(true)

        try {
            await resetPassword(token, password)
            setSuccess(true)
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося змінити пароль."
            )
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <main className="auth-page">
            <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-heading">
                    <h1>NAYA.WEDD</h1>
                    <p>Відновлення пароля</p>
                </div>

                {success ? (
                    <>
                        <p className="auth-success" role="status">
                            Пароль успішно змінено!
                        </p>

                        <p className="auth-footer">
                            Тепер ви можете увійти до акаунта.
                        </p>

                        <Link to="/login" className="auth-button-link">
                            Перейти до входу
                        </Link>
                    </>
                ) : (
                    <>
                        <label htmlFor="new-password">
                            Новий пароль
                        </label>
                        <input
                            id="new-password"
                            type="password"
                            value={password}
                            onChange={event => setPassword(event.target.value)}
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={128}
                            required
                            disabled={isLoading}
                        />

                        <label htmlFor="confirm-password">
                            Повторіть новий пароль
                        </label>
                        <input
                            id="confirm-password"
                            type="password"
                            value={confirmPassword}
                            onChange={event => setConfirmPassword(event.target.value)}
                            autoComplete="new-password"
                            required
                            disabled={isLoading}
                        />

                        {error && (
                            <p className="auth-error" role="alert">
                                {error}
                            </p>
                        )}

                        <button type="submit" disabled={isLoading || !token}>
                            {isLoading ? "Збереження..." : "Змінити пароль"}
                        </button>
                    </>
                )}
            </form>
        </main>
    )
}