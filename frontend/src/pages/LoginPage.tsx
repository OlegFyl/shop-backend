import { Eye, EyeOff } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { loginUser } from "../services/authApi"
import "../styles/auth.css"
import TurnstileCaptcha from "../components/TurnstileCaptcha"


interface LoginPageState {
    message?: string
    username?: string
}

interface LoginPageProps {
    onLoginSuccess: () => Promise<void>
}

export default function LoginPage({
    onLoginSuccess,
}: LoginPageProps) {
    const navigate = useNavigate()
    const location = useLocation()

    const registrationState = location.state as LoginPageState | null

    const [login, setLogin] = useState(
        registrationState?.username ?? ""
    )
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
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
        setError(null)
        setIsLoading(true)

        try {
            await loginUser(login.trim(), password, captchaToken)

            // Получаем данные авторизованного покупателя
            await onLoginSuccess()

            // Переходим на главную
            navigate("/", { replace: true })

        } catch (err) {
            console.error("Помилка входу:", err)

            if (err instanceof Error) {
                setError(err.message)
            } else {
                setError("Не вдалося увійти. Спробуйте ще раз.")
            }
        } finally {
            setIsLoading(false)
            setCaptchaToken(null)
            setCaptchaWidgetKey(key => key + 1)
        }

    }
    const isFormReady = login.trim().length > 0 && password.length > 0

    return (
        <main className="auth-page">
            <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-heading">
                    <h1>NAYA.WEDD</h1>
                    <p>Вхід до акаунта</p>
                </div>

                {registrationState?.message && (
                    <p className="auth-success" role="status">
                        {registrationState.message}
                    </p>
                )}

                <label htmlFor="login">Логін або номер телефону</label>
                <input
                    id="login"
                    type="text"
                    value={login}
                    onChange={event => setLogin(event.target.value)}
                    placeholder="Введіть логін або телефон"
                    autoComplete="username"
                    required
                    disabled={isLoading}
                />

                <div className="auth-password-wrapper">
                    <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                        placeholder="Введіть пароль"
                        autoComplete="current-password"
                        required
                        disabled={isLoading}
                    />

                    <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() => setShowPassword(prev => !prev)}
                        disabled={isLoading}
                        aria-label={showPassword ? "Приховати пароль" : "Показати пароль"}
                    >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                </div>

                <TurnstileCaptcha
                    key={captchaWidgetKey}
                    onToken={token => {
                        setCaptchaToken(token)
                        if (token) setError(null)
                    }}
                />

                {error && (
                    <p className="auth-error" role="alert">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    className={isFormReady ? "is-ready" : ""}
                    disabled={isLoading}
                >
                    {isLoading ? "Вхід..." : "Увійти"}
                </button>

                <p className="auth-footer">
                    Ще не маєте акаунта?{" "}
                    <Link to="/register">Зареєструватися</Link>
                </p>
            </form>
        </main>
    )
}
