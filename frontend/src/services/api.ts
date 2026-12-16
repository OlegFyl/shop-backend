export const API_URL = import.meta.env.VITE_API_URL

export interface Category {
    id: number
    name: string
    image: string | null
    sort_order: number
    is_active: boolean
}

export interface ProductCategory {
    id: number
    name: string
}

export interface ProductImage {
    id: number
    image_url: string
    is_main: boolean
}

export interface Product {
    id: number
    name: string
    description: string | null
    price: string
    price_usd: string | null
    stock: number
    discount_active: boolean
    discount_percent: string | null
    discounted_price: string | null
    category: ProductCategory
    images: ProductImage[]
}


export async function getProducts(
    limit: number = 6,
    offset: number = 0,
    search: string = "",
    categoryId: number | null = null,
    discountOnly: boolean = false,
    sortBy: "newest" | "price_asc" | "price_desc" = "newest",
    minPrice: number | null = null,
    maxPrice: number | null = null
): Promise<Product[]> {

    const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
    })

    if (search.trim()) {
        params.set("search", search.trim())
    }

    if (categoryId !== null) {
        params.set("category_id", String(categoryId))
    }
    if (discountOnly) {
        params.set("discount_only", "true")
    }

    params.set("sort_by", sortBy)
    if (minPrice !== null) {
        params.set("min_price", String(minPrice))
    }

    if (maxPrice !== null) {
        params.set("max_price", String(maxPrice))
    }
    const response = await fetch(
        `${API_URL}/products?${params.toString()}`
    )


    if (!response.ok) {
        throw new Error("Не удалось получить товары")
    }

    const data: Product[] = await response.json()

    return data
}
// Получение рекомендуемых товаров
export async function getFeaturedProducts(
    limit: number = 8
): Promise<Product[]> {

    const params = new URLSearchParams({
        limit: String(limit),
    })

    const response = await fetch(
        `${API_URL}/products/featured?${params.toString()}`
    )

    if (!response.ok) {
        throw new Error("Не удалось получить рекомендуемые товары")
    }

    const data: Product[] = await response.json()

    return data
}
export async function getProductById(id: number): Promise<Product> {
    const response = await fetch(`${API_URL}/products/${id}`)

    if (response.status === 404) {
        throw new Error("PRODUCT_NOT_FOUND")
    }

    if (!response.ok) {
        throw new Error("Не удалось получить товар")
    }

    const data: Product = await response.json()

    return data
}

export async function getCategories(): Promise<Category[]> {
    const response = await fetch(`${API_URL}/categories`)

    if (!response.ok) {
        throw new Error("Не удалось получить категории")
    }

    const data: Category[] = await response.json()

    return data
}
