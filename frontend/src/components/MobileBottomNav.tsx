import { useEffect, useState } from "react"
import { NavLink } from "react-router-dom"
import {
    Home,
    Grid,
    Search,
    User,
    ShoppingBag,
} from "react-feather"

import "./MobileBottomNav.css"

interface MobileBottomNavProps {
    cartCount: number
    onCartClick: () => void
    onSearchClick: () => void
}

export default function MobileBottomNav({
    cartCount,
    onCartClick,
    onSearchClick,
}: MobileBottomNavProps) {

    const [isVisible, setIsVisible] = useState(true)

    useEffect(() => {
        let lastScrollY = window.scrollY

        const handleScroll = () => {
            const currentScrollY = window.scrollY
            const difference = currentScrollY - lastScrollY

            if (currentScrollY < 20) {
                setIsVisible(true)
            } else if (difference > 6) {
                setIsVisible(false)
            } else if (difference < -6) {
                setIsVisible(true)
            }

            lastScrollY = currentScrollY
        }

        window.addEventListener("scroll", handleScroll, { passive: true })

        return () => {
            window.removeEventListener("scroll", handleScroll)
        }
    }, [])

    return (
        <nav className={`mobile-bottom-nav ${isVisible ? "" : "is-hidden"}`}>
            <NavLink to="/" className="mobile-nav-item">
                <Home size={21} />
                <span>Головна</span>
            </NavLink>

            <NavLink to="/catalog" className="mobile-nav-item">
                <Grid size={21} />
                <span>Каталог</span>
            </NavLink>

            <button
                type="button"
                className="mobile-nav-item"
                onClick={onSearchClick}
            >
                <Search size={21} />
                <span>Пошук</span>
            </button>

            <NavLink to="/profile" className="mobile-nav-item">
                <User size={21} />
                <span>Профіль</span>
            </NavLink>

            <button
                type="button"
                className="mobile-nav-item"
                onClick={onCartClick}
                aria-label={`Кошик, товарів: ${cartCount}`}
            >
                <span className="mobile-nav-icon">
                    <ShoppingBag size={21} />
                    {cartCount > 0 && (
                        <span className="mobile-nav-cart-count">
                            {cartCount}
                        </span>
                    )}
                </span>
                <span>Кошик</span>
            </button>
        </nav>
    )
}