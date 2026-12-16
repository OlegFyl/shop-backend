import "./CartDrawer.css"

import {
  ShoppingBag,
  X,
  Trash2,
  Minus,
  Plus
} from "lucide-react"

import {
  type CartItem,
  getFinalPrice,
  hasActiveDiscount
} from "../utils/productPricing"
import { API_URL, type Product } from "../services/api"

interface CartDrawerProps {
  cart: CartItem[]
  totalPrice: number
  onClose: () => void
  onRemove: (product: Product) => void
  onDecrease: (product: Product) => void
  onIncrease: (product: Product) => void
  onCheckout: () => void
  isOpen: boolean
}

export default function CartDrawer({
  cart,
  totalPrice,
  onClose,
  onCheckout,
  isOpen,
  onRemove,
  onDecrease,
  onIncrease
}: CartDrawerProps) {

  function getMainImageUrl(product: Product) {
    const mainImage = product.images.find((image) => image.is_main)

    return mainImage?.image_url
      ? `${API_URL}/${mainImage.image_url}`
      : ""
  }
  function formatPrice(price: number | string): string {
    return Number(price).toLocaleString("uk-UA", {
      maximumFractionDigits: 2
    })
  }
  return (
    <div
      className={`cart-overlay ${isOpen ? "open" : ""}`}
      onClick={onClose}
    >
      <div
        className="cart-drawer"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cart-header">
          <h2>Ваш кошик</h2>

          <button className="cart-close" onClick={onClose}>
            <X size={22} strokeWidth={1.5} />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="cart-empty">
            <ShoppingBag size={38} strokeWidth={1} />
            <p>Ваш кошик поки що порожній</p>
            <span>Додайте прикраси, які вам сподобалися</span>
          </div>
        ) : (
          cart.map((item) => (
            <div className="cart-item" key={item.product.id}>
              <img
                src={getMainImageUrl(item.product)}
                alt={item.product.name}
              />

              <div className="cart-item-info">
                <h3>{item.product.name}</h3>

                <div className="cart-item-prices">
                  {hasActiveDiscount(item.product) && (
                    <>
                      <del className="cart-item-old-price">
                        {formatPrice(item.product.price)} грн
                      </del>

                      <span className="cart-item-discount">
                        −{Number(item.product.discount_percent)}%
                      </span>
                    </>
                  )}

                  <strong className="cart-item-current-price">
                    {formatPrice(getFinalPrice(item.product))} грн
                  </strong>
                </div>

                <div className="cart-quantity">
                  <button onClick={() => onDecrease(item.product)}>
                    <Minus size={14} />
                  </button>

                  <span>{item.quantity}</span>

                  <button onClick={() => onIncrease(item.product)}>
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <button
                className="cart-remove"
                onClick={() => onRemove(item.product)}
                aria-label="Видалити товар"
              >
                <Trash2 size={18} strokeWidth={1.5} />
              </button>
            </div>
          ))
        )}

        <div className="cart-footer">
          <p>Разом: {formatPrice(totalPrice)} грн</p>
          <button
            onClick={onCheckout}
            disabled={cart.length === 0}
          >
            Оформити замовлення
          </button>
        </div>
      </div>
    </div>
  )
}
