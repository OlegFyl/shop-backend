
import ProductCard from "../components/ProductCard"
import ProductSkeleton from "../ProductSkeleton"
import type { Product } from "../services/api"
import { useNavigate } from "react-router-dom"
import { ChevronLeft, ChevronRight } from "lucide-react"
import Header from "../components/Header"


interface HomePageProps {
    products: Product[]
    isLoading: boolean
    error: string | null
    hasNextPage: boolean
    currentPage: number
    onRetry: () => void
    onAdd: (product: Product) => void
    onNextPage: () => void
    onPreviousPage: () => void
    searchValue: string
    showAllProducts: boolean
    onToggleProducts: (showAll: boolean) => void
    cartCount: number
    onCartClick: () => void
    onSearchChange: (value: string) => void
}

export default function HomePage({
    products,
    isLoading,
    error,
    searchValue,
    hasNextPage,
    currentPage,
    onRetry,
    onAdd,
    onNextPage,
    onPreviousPage,
    showAllProducts,
    onToggleProducts,
    cartCount,
    onCartClick,
    onSearchChange
}: HomePageProps) {

    const displayedProducts = showAllProducts
        ? products
        : products.slice(0, 8)
    const navigate = useNavigate()

    return (
        <>
            <section className="hero">
                <Header
                    variant="hero"
                    cartCount={cartCount}
                    onCartClick={onCartClick}
                    searchValue={searchValue}
                    onSearchChange={onSearchChange}
                />

                <div className="hero-content">
                    <h2>Прикраси ручної роботи для ваших особливих моментів</h2>

                    <div className="hero-actions">
                        <button
                            className="hero-button hero-button-primary"
                            onClick={() => {
                                document.getElementById("featured")?.scrollIntoView({
                                    behavior: "smooth"
                                })
                            }}
                        >
                            Топові пропозиції
                        </button>

                        <button
                            className="hero-button hero-button-secondary"
                            onClick={() => navigate("/catalog")}
                        >
                            Обрати категорію
                        </button>
                    </div>

                    <div className="hero-divider"></div>


                </div>
            </section>

            <section className="catalog" id="featured">

                <div className="catalog-header">
                    <div className="product-mode-switch">
                        <button
                            type="button"
                            className={!showAllProducts ? "active" : ""}
                            onClick={() => onToggleProducts(false)}
                            disabled={isLoading}
                        >
                            Рекомендовані
                        </button>

                        <button
                            type="button"
                            className={showAllProducts ? "active" : ""}
                            onClick={() => onToggleProducts(true)}
                            disabled={isLoading}
                        >
                            Усі прикраси
                        </button>
                    </div>
                </div>

                <div className="product-grid">
                    {isLoading ? (
                        Array.from({ length: 8 }).map((_, index) => (
                            <ProductSkeleton key={index} />
                        ))
                    ) : error ? (
                        <div className="catalog-error">
                            <p className="catalog-message">{error}</p>

                            <button
                                className="retry-button"
                                onClick={onRetry}
                            >
                                Спробувати ще раз
                            </button>
                        </div>
                    ) : displayedProducts.length === 0 ? (
                        <p className="catalog-message">
                            Товари поки відсутні.
                        </p>
                    ) : (
                        displayedProducts.map((product) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                onAdd={onAdd}
                            />
                        ))
                    )}
                </div>
                {showAllProducts && !isLoading && !error && products.length > 0 && (
                    <div className="pagination">
                        <button
                            onClick={onPreviousPage}
                            disabled={currentPage === 0 || isLoading}
                            aria-label="Попередня сторінка"
                        >
                            <ChevronLeft size={20} />
                        </button>

                        <span>
                            Сторінка {currentPage + 1}
                        </span>

                        <button
                            onClick={onNextPage}
                            disabled={!hasNextPage || isLoading}
                            aria-label="Наступна сторінка"
                        >
                            <ChevronRight size={20} />
                        </button>
                    </div>
                )}
            </section>
        </>
    )
}
