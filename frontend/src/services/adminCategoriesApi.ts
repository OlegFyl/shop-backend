
import { API_URL, type Category } from "./api"
import { adminFetch } from "./adminApi"

export interface CategoryCreateData {
    name: string
    sort_order: number
    is_active: boolean
}

export interface CategoryUpdateData {
    name?: string
    sort_order?: number
    is_active?: boolean
    image?: string | null
}

// Получить все категории
export async function getAdminCategories(): Promise<Category[]> {
    const response = await adminFetch(
        `${API_URL}/categories/admin`
    )

    if (!response.ok) {
        throw new Error("Не удалось получить категории")
    }

    return response.json()
}

// Создать категорию
export async function createCategory(
    data: CategoryCreateData
): Promise<Category> {
    const response = await adminFetch(
        `${API_URL}/categories`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        }
    )

    if (!response.ok) {
        throw new Error("Не удалось создать категорию")
    }

    return response.json()
}

// Обновить категорию
export async function updateCategory(
    id: number,
    data: CategoryUpdateData
): Promise<Category> {
    const response = await adminFetch(
        `${API_URL}/categories/${id}`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        }
    )

    if (!response.ok) {
        throw new Error("Не удалось обновить категорию")
    }

    return response.json()
}

// Деактивировать категорию
export async function deactivateCategory(
    id: number
): Promise<Category> {
    const response = await adminFetch(
        `${API_URL}/categories/${id}/deactivate`,
        {
            method: "PATCH",
        }
    )

    if (!response.ok) {
        throw new Error("Не удалось деактивировать категорию")
    }

    return response.json()
}

// Загрузить изображение категории
export async function uploadCategoryImage(
    id: number,
    file: File
): Promise<void> {
    const formData = new FormData()
    formData.append("file", file)

    const response = await adminFetch(
        `${API_URL}/categories/${id}/upload-image`,
        {
            method: "PATCH",
            body: formData,
        }
    )

    if (!response.ok) {
        throw new Error("Не удалось загрузить изображение категории")
    }
}
