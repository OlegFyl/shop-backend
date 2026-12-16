
import { API_URL } from "./api"
import { userFetch } from "./authApi"

export interface CitySearchResult {
    name_uk: string
    name_ru: string
    ref: string
    settlement_type_uk: string
    settlement_type_ru: string
    area_uk: string
    area_ru: string
}

export interface WarehouseSearchResult {
    ref: string
    description: string
    description_ru: string
    number: string
    short_address: string
    short_address_ru: string
    category: string
}

// Пошук міст
export async function searchCities(
    city: string
): Promise<CitySearchResult[]> {
    const params = new URLSearchParams({ city })

    const response = await userFetch(
        `${API_URL}/delivery/novaposhta/cities?${params.toString()}`
    )

    if (!response.ok) {
        throw new Error("Не вдалося знайти населені пункти")
    }

    return response.json()
}

// Пошук відділень
export async function searchWarehouses(
    cityRef: string,
    search: string,
    page: number = 1,
    limit: number = 15
): Promise<WarehouseSearchResult[]> {
    const params = new URLSearchParams({
        city_ref: cityRef,
        search,
        page: String(page),
        limit: String(limit)
    })

    const response = await userFetch(
        `${API_URL}/delivery/novaposhta/warehouses?${params.toString()}`
    )

    if (!response.ok) {
        throw new Error("Не вдалося знайти відділення")
    }

    return response.json()
}
