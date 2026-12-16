import {
  Search,
  ShoppingBasket,
  UserRound,
  X,
} from "lucide-react"
import { Link } from "react-router-dom"

import "./Header.css"

interface HeaderProps {
  cartCount: number
  onCartClick: () => void
  searchValue: string
  onSearchChange: (value: string) => void
  variant?: "default" | "hero"
}

export default function Header({
  cartCount,
  onCartClick,
  searchValue,
  onSearchChange,
  variant = "default"
}: HeaderProps) {
  return (
    <header className={`header ${variant === "hero" ? "header-hero" : ""}`}>
      {variant !== "hero" && (
        <>
          <img
            className="header-decoration-left"
            src="/images/header-left.png"
            alt=""
            aria-hidden="true"
          />

          <img
            className="header-decoration-right"
            src="/images/header-right.png"
            alt=""
            aria-hidden="true"
          />
        </>
      )}
      <div className="header-top">
        <div className="header-brand">
          <Link to="/" className="logo-link">
            <h1 className="logo">Naya.wedd</h1>
          </Link>

          <p className="header-subtitle">
            Handmade wedding jewelry
          </p>
        </div>

        <div className="header-actions">
          <div className="header-search">

            <Search size={20} strokeWidth={1.5} />

            <input
              type="text"
              aria-label="Пошук товарів"
              placeholder="Пошук товарів"
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
            />
            {searchValue && (
              <button
                type="button"
                className="search-clear"
                onClick={() => onSearchChange("")}
                aria-label="Очистити пошук"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <Link
            to="/profile"
            className="header-profile"
            aria-label="Особистий кабінет"
            title="Особистий кабінет"
          >
            <UserRound size={22} strokeWidth={1.5} />
          </Link>

          <button
            type="button"
            className="header-cart"
            onClick={onCartClick}
          >
            <ShoppingBasket size={21} strokeWidth={1.5} />
            <span className="cart-count">{cartCount}</span>
          </button>
        </div>
      </div>

      <nav className="header-nav">
        <Link to="/">ГОЛОВНА</Link>
        <Link to="/catalog">КАТАЛОГ</Link>
        <Link to="/information">ІНФОРМАЦІЯ</Link>
      </nav>
    </header>
  )
}
