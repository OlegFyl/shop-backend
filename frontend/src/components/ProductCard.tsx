import "./ProductCard.css"
import { ShoppingCart, Plus } from "lucide-react"
import { API_URL, type Product } from "../services/api"
import { getFinalPrice, hasActiveDiscount } from "../utils/productPricing"
import { Link } from "react-router-dom"

function formatPrice(price: string): string {
  return Number(price).toLocaleString("uk-UA", {
    maximumFractionDigits: 0
  })
}

interface ProductCardProps {
  product: Product
  onAdd: (item: Product) => void
}

export default function ProductCard({ product, onAdd }: ProductCardProps) {
  const hasDiscount = hasActiveDiscount(product)
  const finalPrice = getFinalPrice(product)
  const isOutOfStock = product.stock <= 0
  const mainImage = product.images.find((image) => image.is_main)

  const imageUrl = mainImage?.image_url
    ? `${API_URL}/${mainImage.image_url.replace(/^\/+/, "")}`
    : null

  return (
    <div className="product-card">

      <div className="product-image-wrapper">
        <Link to={`/product/${product.id}`}>
          {imageUrl && (
            <img
              src={imageUrl}
              alt={product.name}
              className={`product-image ${isOutOfStock ? "product-image--out" : ""}`}
            />
          )}
        </Link>

        {hasDiscount && (
          <span className="product-badge">
            −{Number(product.discount_percent).toLocaleString("uk-UA", {
              maximumFractionDigits: 0
            })}%
          </span>
        )}
      </div>

      {isOutOfStock && (
        <div className="product-stock-message">
          Немає в наявності
        </div>
      )}

      <div className="product-info">

        <div className="product-details-row">
          <h2>
            <Link to={`/product/${product.id}`}>
              {product.name}
            </Link>
          </h2>
        </div>

        <div className="product-bottom">
          <div className="product-price">
            <span
              className={`current-price ${hasDiscount ? "current-price--sale" : ""}`}
            >
              {formatPrice(finalPrice)} грн
            </span>

            {hasDiscount && (
              <del className="old-price">
                {formatPrice(product.price)} грн
              </del>
            )}
          </div>

          <div className="product-actions">
            <button
              type="button"
              className="product-button"
              onClick={() => onAdd(product)}
              aria-label="Додати до кошика"
              title="Додати до кошика"
            >
              <ShoppingCart size={19} strokeWidth={1.5} />
              <Plus
                size={12}
                strokeWidth={2}
                className="product-button-plus"
              />
            </button>
          </div>
        </div>

      </div>

    </div>
  )
}
