import { API_URL } from "./api"

export interface AdminUser {
    id: number
    username: string
    role: string
}

interface TokenResponse {
    access_token: string
    refresh_token: string
    token_type: string
}

const ACCESS_TOKEN_KEY = "admin_access_token"
const REFRESH_TOKEN_KEY = "admin_refresh_token"
let refreshPromise: Promise<void> | null = null

// Получение токенов из текущей вкладки
function getAccessToken(): string | null {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY)
}

function getRefreshToken(): string | null {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY)
}

// Сохранение новой пары токенов
function saveTokens(data: TokenResponse): void {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, data.access_token)
    sessionStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token)
}

// Удаление токенов
function clearTokens(): void {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY)
    sessionStorage.removeItem(REFRESH_TOKEN_KEY)
}

// Чтение ошибки backend
async function getErrorMessage(response: Response): Promise<string> {
    try {
        const data = await response.json()
        return data.detail || "Произошла ошибка"
    } catch {
        return "Произошла ошибка"
    }
}

// Вход администратора
export async function adminLogin(
    login: string,
    password: string,
    captchaToken: string
): Promise<AdminUser> {
    clearTokens()

    const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ login, password, captcha_token: captchaToken }),
    })

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    const tokens: TokenResponse = await response.json()

    if (!tokens.access_token || !tokens.refresh_token) {
        throw new Error("Сервер вернул некорректные токены")
    }

    saveTokens(tokens)

    try {
        const user = await getCurrentUser()

        if (user.role !== "admin") {
            await adminLogout()
            throw new Error("У вас нет доступа к панели администратора")
        }

        return user
    } catch (error) {
        clearTokens()
        throw error
    }
}

// Получение текущего пользователя
export async function getCurrentUser(): Promise<AdminUser> {
    const response = await adminFetch(`${API_URL}/auth/me`)

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    return await response.json()
}

// Обновление пары токенов с защитой от параллельных запросов
export async function refreshAdminToken(): Promise<void> {
    if (refreshPromise) {
        return refreshPromise
    }

    refreshPromise = (async () => {
        const refreshToken = getRefreshToken()

        if (!refreshToken) {
            clearTokens()
            throw new Error("Сессия завершена. Войдите повторно.")
        }

        const response = await fetch(`${API_URL}/auth/refresh`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ refresh_token: refreshToken }),
        })

        if (!response.ok) {
            clearTokens()
            throw new Error("Не удалось обновить сессию. Войдите повторно.")
        }

        const tokens: TokenResponse = await response.json()

        if (!tokens.access_token || !tokens.refresh_token) {
            clearTokens()
            throw new Error("Сервер вернул некорректные токены")
        }

        saveTokens(tokens)
    })()

    try {
        await refreshPromise
    } finally {
        refreshPromise = null
    }
}
// Общий запрос к защищённым административным API
export async function adminFetch(
    url: string,
    options: RequestInit = {}
): Promise<Response> {
    const token = getAccessToken()

    if (!token) {
        throw new Error("Необходима авторизация")
    }

    const headers = new Headers(options.headers)
    headers.set("Authorization", `Bearer ${token}`)

    let response = await fetch(url, {
        ...options,
        headers,
    })

    // Если access-токен истёк — обновляем пару токенов
    if (response.status === 401) {
        await refreshAdminToken()

        const newToken = getAccessToken()

        if (!newToken) {
            throw new Error("Сессия завершена. Войдите повторно.")
        }

        const retryHeaders = new Headers(options.headers)
        retryHeaders.set("Authorization", `Bearer ${newToken}`)

        response = await fetch(url, {
            ...options,
            headers: retryHeaders,
        })

        // Повторный отказ — завершаем локальную сессию
        if (response.status === 401) {
            clearTokens()
        }
    }

    return response
}
// Выход из аккаунта
export async function adminLogout(): Promise<void> {
    const refreshToken = getRefreshToken()

    try {
        if (refreshToken) {
            await fetch(`${API_URL}/auth/logout`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    refresh_token: refreshToken,
                }),
            })
        }
    } finally {
        clearTokens()
    }
}
