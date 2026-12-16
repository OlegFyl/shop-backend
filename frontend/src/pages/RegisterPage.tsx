import { Eye, EyeOff } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { registerUser } from "../services/authApi"
import TurnstileCaptcha from "../components/TurnstileCaptcha"
import "../styles/auth.css"

interface RegisterPageProps {
    onLoginSuccess: () => Promise<void>
}

export default function RegisterPage({
    onLoginSuccess,
}: RegisterPageProps) {
    const navigate = useNavigate()

    const [name, setName] = useState("")
    const [phone, setPhone] = useState("")
    const [email, setEmail] = useState("")
    const [username, setUsername] = useState("")
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [city, setCity] = useState("")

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
            await registerUser({
                name: name.trim(),
                phone: phone.trim(),
                email: email.trim() || null,
                username: username.trim(),
                password,
                captcha_token: captchaToken,
                city: city.trim() || null,
            })


            // Получаем данные авторизованного покупателя
            await onLoginSuccess()

            // Перенаправляем на главную
            navigate("/", { replace: true })

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося зареєструватися"
            )
        } finally {
            setIsLoading(false)
            setCaptchaToken(null)
            setCaptchaWidgetKey(key => key + 1)
        }
    }
    const isFormReady =
        name.trim().length >= 3 &&
        phone.trim().length > 0 &&
        username.trim().length >= 3 &&
        password.length >= 8
    return (
        <main className="auth-page">
            <form className="auth-form" onSubmit={handleSubmit}>
                <div className="auth-heading">
                    <h1>NAYA.WEDD</h1>
                    <p>Створення акаунта</p>
                </div>

                <label htmlFor="register-name">Ваше ім'я</label>
                <input
                    id="register-name"
                    type="text"
                    value={name}
                    onChange={event => setName(event.target.value)}
                    placeholder="Наприклад, Анна"
                    autoComplete="name"
                    minLength={3}
                    maxLength={100}
                    required
                    disabled={isLoading}
                />

                <label htmlFor="register-phone">Номер телефону</label>
                <input
                    id="register-phone"
                    type="tel"
                    value={phone}
                    onChange={event => setPhone(event.target.value)}
                    placeholder="+380 67 123 45 67"
                    autoComplete="tel"
                    required
                    disabled={isLoading}
                />

                <label htmlFor="register-email">
                    Електронна пошта{" "}
                    <span className="auth-optional">(необов'язково)</span>
                </label>
                <input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    placeholder="example@gmail.com"
                    autoComplete="email"
                    disabled={isLoading}
                />

                <label htmlFor="register-username">Логін</label>
                <input
                    id="register-username"
                    type="text"
                    value={username}
                    onChange={event => setUsername(event.target.value)}
                    placeholder="Придумайте логін"
                    autoComplete="username"
                    minLength={3}
                    maxLength={30}
                    required
                    disabled={isLoading}
                />

                <label htmlFor="register-password">Пароль</label>

                <div className="auth-password-wrapper">
                    <input
                        id="register-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                        placeholder="Мінімум 8 символів"
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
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

                <label htmlFor="register-city">
                    Місто{" "}
                    <span className="auth-optional">(необов'язково)</span>
                </label>
                <input
                    id="register-city"
                    type="text"
                    value={city}
                    onChange={event => setCity(event.target.value)}
                    placeholder="Наприклад, Київ"
                    autoComplete="address-level2"
                    maxLength={100}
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
                    <p className="auth-error" role="alert">
                        {error}
                    </p>
                )}

                <p className="auth-privacy-notice">
                    Створюючи акаунт, ви ознайомлюєтеся з{" "}
                    <Link to="/information/privacy-policy">
                        Політикою конфіденційності
                    </Link>.
                </p>

                <button
                    type="submit"
                    className={isFormReady ? "is-ready" : ""}
                    disabled={isLoading}
                >
                    {isLoading ? "Реєстрація..." : "Зареєструватися"}
                </button>

                <p className="auth-footer">
                    Вже маєте акаунт?{" "}
                    <Link to="/login">Увійти</Link>
                </p>
            </form>
        </main>
    )
}
