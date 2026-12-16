
import { API_URL } from "./api"

export interface UserRegisterData {
    name: string
    email: string | null
    phone: string
    username: string
    password: string
    captcha_token: string
    city: string | null
}

export interface UserRegisterResponse {
    message: string
    username: string
    access_token: string
    refresh_token: string
    token_type: string
}

export interface UserTokenResponse {
    access_token: string
    refresh_token: string
    token_type: string
}

export interface CurrentUser {
    id: number
    username: string
    role: string
    customer_id: number | null
    customer: {
        name: string
        phone: string
        email: string | null
        city: string | null
    } | null
}

const ACCESS_TOKEN_KEY = "user_access_token"
const REFRESH_TOKEN_KEY = "user_refresh_token"

let refreshPromise: Promise<void> | null = null

function getAccessToken(): string | null {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY)
}

function getRefreshToken(): string | null {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY)
}

function saveTokens(data: UserTokenResponse): void {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, data.access_token)
    sessionStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token)
}

function clearTokens(): void {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY)
    sessionStorage.removeItem(REFRESH_TOKEN_KEY)
}

function translateValidationError(item: {
    msg?: string
    loc?: (string | number)[]
}): string {
    const message = item.msg ?? ""
    const customMessages: Record<string, string> = {
        "Неверный логин или пароль": "Невірний логін або пароль",
        "Имя не может быть пустым": "Ім'я не може бути порожнім.",
        "Имя содержит недопустимые символы": "Ім'я містить недопустимі символи.",
        "Имя должно содержать хотя бы одну букву": "Ім'я має містити хоча б одну літеру.",
        "Номер телефона указан не верно": "Введіть коректний номер телефону.",
        "Номер телефона имеет недопустимые символы": "Номер телефону містить недопустимі символи.",
        "Логин не может быть пустым": "Логін не може бути порожнім.",
        "Логин содержит недопустимые символы": "Логін містить недопустимі символи.",
        "Пароль не может быть пустым": "Пароль не може бути порожнім.",
        "Пароль должен содержать латинские буквы": "Пароль має містити латинські літери.",
        "Пароль должен содержать цифры": "Пароль має містити цифри.",
        "email содержит недопустимые символы": "Електронна пошта містить недопустимі символи.",
    }
    const field = item.loc?.at(-1)
    if (customMessages[message]) {
        return customMessages[message]
    }

    const fieldLabels: Record<string, string> = {
        name: "Ім'я",
        phone: "Номер телефону",
        email: "Електронна пошта",
        username: "Логін",
        password: "Пароль",
        city: "Місто",
    }

    const fieldName =
        typeof field === "string"
            ? fieldLabels[field] ?? "Поле"
            : "Поле"

    if (message.includes("Field required")) {
        return `${fieldName}: обов'язкове поле.`
    }

    if (message.includes("at least")) {
        const match = message.match(/at least (\d+) characters/)
        if (match) {
            return `${fieldName}: має містити щонайменше ${match[1]} символів.`
        }
    }

    if (message.includes("at most")) {
        const match = message.match(/at most (\d+) characters/)
        if (match) {
            return `${fieldName}: має містити не більше ${match[1]} символів.`
        }
    }

    if (message.includes("valid email address")) {
        return "Введіть коректну електронну пошту."
    }

    if (message.includes("valid integer")) {
        return `${fieldName}: введіть ціле число.`
    }

    if (message.includes("valid number")) {
        return `${fieldName}: введіть коректне число.`
    }

    return `${fieldName}: перевірте правильність введених даних.`
}

async function getErrorMessage(response: Response): Promise<string> {
    try {
        const data = await response.json()

        if (typeof data.detail === "string") {
            const messages: Record<string, string> = {
                "Неверный логин или пароль": "Невірний логін або пароль.",
                "Имя пользователя занято": "Цей логін уже використовується.",
                "email уже зарегистрирован": "Ця електронна пошта вже зареєстрована.",
                "Номер телефона уже используется!": "Цей номер телефону вже використовується.",
                "Пользователь с такими данными уже существует": "Користувач із такими даними вже існує.",
            }

            return messages[data.detail] ?? data.detail
        }

        if (Array.isArray(data.detail)) {
            return data.detail
                .map(translateValidationError)
                .join(" ")
        }

        return "Сталася помилка. Спробуйте ще раз."
    } catch {
        return "Не вдалося обробити відповідь сервера."
    }
}

// Регистрация покупателя
export async function registerUser(
    data: UserRegisterData
): Promise<UserRegisterResponse> {
    const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    const result: UserRegisterResponse = await response.json()

    if (!result.access_token || !result.refresh_token) {
        throw new Error("Сервер вернул некорректные токены")
    }

    saveTokens(result)
    return result
}
// Восстановление пароля
export async function resetPassword(
    token: string,
    newPassword: string
): Promise<{ message: string }> {
    const response = await fetch(`${API_URL}/auth/password-reset/confirm`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            token,
            new_password: newPassword,
        }),
    })

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    return response.json()
}

// Вход покупателя
export async function loginUser(
    login: string,
    password: string,
    captchaToken: string
): Promise<UserTokenResponse> {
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

    const tokens: UserTokenResponse = await response.json()

    if (!tokens.access_token || !tokens.refresh_token) {
        throw new Error("Сервер вернул некорректные токены")
    }

    saveTokens(tokens)

    return tokens
}

// Обновление токенов
export async function refreshUserToken(): Promise<void> {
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
            body: JSON.stringify({
                refresh_token: refreshToken,
            }),
        })

        if (!response.ok) {
            clearTokens()
            throw new Error("Не удалось обновить сессию. Войдите повторно.")
        }

        const tokens: UserTokenResponse = await response.json()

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

// Защищённые запросы покупателя
export async function userFetch(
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

    if (response.status === 401) {
        await refreshUserToken()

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

        if (response.status === 401) {
            clearTokens()
        }
    }

    return response
}

// Получение текущего покупателя
export async function getCurrentUser(): Promise<CurrentUser> {
    const response = await userFetch(`${API_URL}/auth/me`)

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    return response.json()
}

// Данные для обновления профиля покупателя
export interface UserProfileUpdateData {
    name?: string
    phone?: string
    email?: string | null
    city?: string | null
}

// Обновление профиля покупателя
export async function updateUserProfile(
    data: UserProfileUpdateData
): Promise<CurrentUser> {
    const response = await userFetch(`${API_URL}/auth/me/update`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    // Получаем актуальные данные после обновления
    return getCurrentUser()
}

export async function changeUserPassword(data: {
    current_password: string
    new_password: string
    confirm_password: string
}): Promise<void> {
    const response = await userFetch(`${API_URL}/auth/change-password`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        throw new Error(await getErrorMessage(response))
    }

    const tokens: UserTokenResponse = await response.json()

    if (!tokens.access_token || !tokens.refresh_token) {
        throw new Error("Сервер вернул некорректные токены")
    }

    saveTokens(tokens)
}

// Выход покупателя
export async function logoutUser(): Promise<void> {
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

// Проверка наличия локальной сессии
export function isUserAuthenticated(): boolean {
    return Boolean(getAccessToken() && getRefreshToken())
}
