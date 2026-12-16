import type { Product } from "../services/api"

export interface CartItem {
    product: Product
    quantity: number
}

export function hasActiveDiscount(product: Product): boolean {
    return (
        product.discount_active === true &&
        product.discounted_price != null &&
        Number(product.discount_percent) > 0 &&
        Number(product.discounted_price) < Number(product.price)
    )
}

export function getFinalPrice(product: Product): string {
    return hasActiveDiscount(product)
        ? (product.discounted_price as string)
        : product.price
}
