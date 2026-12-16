
import { API_URL } from "./api"
import { adminFetch } from "./adminApi"

export interface AdminProductCreateResponse {
    id: number
    name: string
    price: string
    stock: number
    category: {
        id: number
        name: string
    }
    description: string | null
}

export interface AdminProductCategory {
    id: number
    name: string
    image: string | null
    sort_order: number
    is_active: boolean
}

export interface AdminProductImage {
    id: number
    image_url: string
    is_main: boolean
    product_id: number
}

export interface AdminProduct {
    id: number
    name: string
    price: number
    stock: number
    description: string | null

    category_id: number
    category: AdminProductCategory

    discount_active: boolean
    discount_percent: number | null

    is_featured: boolean
    created_at: string

    images: AdminProductImage[]
}

export interface AdminProductCreateData {
    name: string
    price: number
    category_id: number
    stock: number
    description: string | null
}

export interface AdminProductUpdateData {
    name?: string
    price?: number
    category_id?: number
    stock?: number
    description?: string | null
    is_featured?: boolean
}

// Получение всех товаров для админки
export async function getAdminProducts(): Promise<AdminProduct[]> {
    const response = await adminFetch(`${API_URL}/products/admin`)

    if (!response.ok) {
        throw new Error("Не удалось получить товары")
    }

    return response.json()
}

// Создание товара
export async function createAdminProduct(
    data: AdminProductCreateData
): Promise<AdminProductCreateResponse> {
    const response = await adminFetch(`${API_URL}/products`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        throw new Error("Не удалось создать товар")
    }

    return response.json()
}

// Обновление товара
export async function updateAdminProduct(
    productId: number,
    data: AdminProductUpdateData
): Promise<AdminProduct> {
    const response = await adminFetch(`${API_URL}/products/${productId}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        throw new Error("Не удалось обновить товар")
    }

    return response.json()
}

export async function deleteAdminProduct(productId: number): Promise<void> {
    const response = await adminFetch(`${API_URL}/products/${productId}`, {
        method: "DELETE",
    })

    if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || "Не удалось удалить товар")
    }
}


// Загрузка фотографий товара
export async function uploadProductImages(
    productId: number,
    files: File[]
): Promise<AdminProductImage[]> {
    const formData = new FormData()

    files.forEach(file => {
        formData.append("files", file)
    })

    const response = await adminFetch(
        `${API_URL}/products/${productId}/images`,
        {
            method: "POST",
            body: formData,
        }
    )

    if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || "Не удалось загрузить фотографии")
    }

    return await response.json()
}


// Выбор главной фотографии
export async function setMainProductImage(
    productId: number,
    imageId: number
): Promise<AdminProductImage> {
    const response = await adminFetch(
        `${API_URL}/products/${productId}/images/${imageId}/main`,
        {
            method: "PATCH",
        }
    )

    if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || "Не удалось изменить главное фото")
    }

    return await response.json()
}


// Удаление фотографии
export async function deleteProductImage(
    productId: number,
    imageId: number
): Promise<void> {
    const response = await adminFetch(
        `${API_URL}/products/${productId}/images/${imageId}`,
        {
            method: "DELETE",
        }
    )

    if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.detail || "Не удалось удалить фотографию")
    }
}

export interface ProductDiscountData {
    discount_percent: number
}

// Установка или изменение скидки
export async function setProductDiscount(
    productId: number,
    data: ProductDiscountData
): Promise<void> {
    const response = await adminFetch(
        `${API_URL}/products/${productId}/discount`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        }
    )

    if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(
            error?.detail || "Не удалось установить скидку"
        )
    }
}

// Удаление скидки
export async function deleteProductDiscount(
    productId: number
): Promise<void> {
    const response = await adminFetch(
        `${API_URL}/products/${productId}/discount`,
        {
            method: "DELETE",
        }
    )

    if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(
            error?.detail || "Не удалось удалить скидку"
        )
    }
}
