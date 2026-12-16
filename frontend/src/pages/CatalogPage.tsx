import { useState, useEffect, useRef } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import CategoryCard from "../components/CategoryCard/CategoryCard"
import ProductCard from "../components/ProductCard"
import ProductSkeleton from "../ProductSkeleton"
import AdminSelect from "../components/AdminSelect"

import {
    getProducts,
    getCategories,
    type Product,
    type Category
} from "../services/api"

import "./CatalogPage.css"

interface CatalogPageProps {
    onAdd: (product: Product) => void
    searchValue: string
    onSearchChange: (value: string) => void
}

export default function CatalogPage({
    onAdd,
    searchValue

}: CatalogPageProps) {
    const [categories, setCategories] = useState<Category[]>([])

    const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)
    const [discountOnly, setDiscountOnly] = useState(false)
    const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc">("newest")
    // Фильтр цены
    const [minPriceInput, setMinPriceInput] = useState("")
    const [maxPriceInput, setMaxPriceInput] = useState("")
    const [priceError, setPriceError] = useState("")
    const [minPrice, setMinPrice] = useState<number | null>(null)
    const [maxPrice, setMaxPrice] = useState<number | null>(null)
    const priceFilterRef = useRef<HTMLDivElement>(null)
    const categoryProductsRef = useRef<HTMLElement>(null)
    const [isPriceFilterOpen, setIsPriceFilterOpen] = useState(false)
    const handleSortChange = (value: "newest" | "price_asc" | "price_desc") => {
        setSortBy(value)
        setCurrentPage(0)
    }

    const handlePriceApply = () => {
        const min = minPriceInput.trim() === "" ? null : Number(minPriceInput)
        const max = maxPriceInput.trim() === "" ? null : Number(maxPriceInput)

        if (
            (min !== null && (!Number.isFinite(min) || min < 0)) ||
            (max !== null && (!Number.isFinite(max) || max < 0))
        ) {
            setPriceError("Введіть коректну ціну.")
            return
        }

        if (min !== null && max !== null && min > max) {
            setPriceError("Мінімальна ціна не може бути більшою за максимальну.")
            return
        }

        setPriceError("")
        setMinPrice(min)
        setMaxPrice(max)
        setCurrentPage(0)
        setIsPriceFilterOpen(false)
    }
    const handlePriceReset = () => {
        setMinPriceInput("")
        setMaxPriceInput("")
        setMinPrice(null)
        setMaxPrice(null)
        setPriceError("")
        setCurrentPage(0)
        setIsPriceFilterOpen(false)
    }
    const [products, setProducts] = useState<Product[]>([])
    const [debouncedSearch, setDebouncedSearch] = useState(searchValue)

    const [isLoading, setIsLoading] = useState(false)
    const [isCategoriesLoading, setIsCategoriesLoading] = useState(true)

    const [categoriesError, setCategoriesError] = useState<string | null>(null)
    const [productsError, setProductsError] = useState<string | null>(null)
    const [currentPage, setCurrentPage] = useState(0)
    const [hasNextPage, setHasNextPage] = useState(false)

    const PRODUCTS_PER_PAGE = 8

    // Задержка поиска
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchValue.trim())
            setCurrentPage(0)
        }, 500)

        return () => clearTimeout(timer)
    }, [searchValue])


    // Загрузка категорий
    useEffect(() => {
        let ignore = false

        const loadCategories = async () => {
            try {
                setIsCategoriesLoading(true)
                setCategoriesError(null)

                const data = await getCategories()

                if (ignore) return

                setCategories(data.filter(category => category.is_active))

            } catch (error) {
                if (ignore) return

                console.error("Ошибка загрузки категорий:", error)
                setCategoriesError("Не вдалося завантажити категорії")

            } finally {
                if (!ignore) {
                    setIsCategoriesLoading(false)
                }
            }
        }

        loadCategories()

        return () => {
            ignore = true
        }
    }, [])
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                priceFilterRef.current &&
                !priceFilterRef.current.contains(event.target as Node)
            ) {
                setIsPriceFilterOpen(false)
            }
        }

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsPriceFilterOpen(false)
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        document.addEventListener("keydown", handleEscape)

        return () => {
            document.removeEventListener("mousedown", handleClickOutside)
            document.removeEventListener("keydown", handleEscape)
        }
    }, [])

    // Загрузка товаров выбранной категории
    useEffect(() => {
        let ignore = false

        if (!selectedCategory && !debouncedSearch && !discountOnly) {
            return
        }

        const loadProducts = async () => {
            try {
                setProductsError(null)
                setIsLoading(true)

                const offset = currentPage * PRODUCTS_PER_PAGE

                const data = await getProducts(
                    PRODUCTS_PER_PAGE + 1,
                    offset,
                    debouncedSearch,
                    selectedCategory?.id,
                    discountOnly,
                    sortBy,
                    minPrice,
                    maxPrice
                )

                if (ignore) return

                setHasNextPage(data.length > PRODUCTS_PER_PAGE)
                setProducts(data.slice(0, PRODUCTS_PER_PAGE))

            } catch (error) {
                if (ignore) return

                console.error("Ошибка загрузки товаров:", error)
                setProducts([])
                setHasNextPage(false)
                setProductsError("Не вдалося завантажити товари. Спробуйте ще раз.")

            } finally {
                if (!ignore) {
                    setIsLoading(false)
                }
            }
        }

        loadProducts()

        return () => {
            ignore = true
        }

    }, [selectedCategory, currentPage, debouncedSearch, discountOnly, sortBy, minPrice, maxPrice])
    return (
        <main className="catalog-page">
            <div className="catalog-heading">
                <span>NAYA.WEDD COLLECTION</span>
                <h1>Каталог прикрас</h1>
            </div>


            <div className="categories-grid">
                {isCategoriesLoading ? (
                    <p className="catalog-message">
                        Завантаження категорій...
                    </p>
                ) : categoriesError ? (
                    <p className="catalog-message">
                        {categoriesError}
                    </p>
                ) : (
                    <>
                        {categories.map((category) => (
                            <CategoryCard
                                key={category.id}
                                name={category.name}
                                image={category.image}
                                isActive={selectedCategory?.id === category.id}
                                onClick={() => {
                                    setSelectedCategory(category)
                                    setDiscountOnly(false)
                                    setCurrentPage(0)

                                    setTimeout(() => {
                                        categoryProductsRef.current?.scrollIntoView({
                                            behavior: "smooth",
                                            block: "start"
                                        })
                                    }, 100)
                                }}
                            />
                        ))}
                        <CategoryCard
                            name="Зі знижкою"
                            image="/images/discount-category.PNG"
                            isActive={discountOnly}
                            onClick={() => {
                                setSelectedCategory(null)
                                setDiscountOnly(true)
                                setCurrentPage(0)

                                setTimeout(() => {
                                    categoryProductsRef.current?.scrollIntoView({
                                        behavior: "smooth",
                                        block: "start"
                                    })
                                }, 100)
                            }}
                        />
                    </>
                )}
            </div>

            {(selectedCategory || debouncedSearch || discountOnly) && (
                <section ref={categoryProductsRef} className="category-products">
                    <div className="category-products-header">

                        {selectedCategory && (
                            <div
                                ref={priceFilterRef}
                                className={`price-filter ${isPriceFilterOpen ? "is-open" : ""}`}
                            >                                <button
                                type="button"
                                className="price-filter-trigger"
                                onClick={() => setIsPriceFilterOpen(prev => !prev)}
                            >
                                    Ціна
                                    <span className="price-filter-arrow" />
                                </button>

                                {isPriceFilterOpen && (
                                    <div className="price-filter-dropdown">
                                        <label>
                                            Мінімальна ціна
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Від ₴"
                                                value={minPriceInput}
                                                onChange={(e) => setMinPriceInput(e.target.value)}
                                            />
                                        </label>

                                        <label>
                                            Максимальна ціна
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="До ₴"
                                                value={maxPriceInput}
                                                onChange={(e) => setMaxPriceInput(e.target.value)}
                                            />
                                        </label>

                                        <button
                                            type="button"
                                            className="price-filter-apply"
                                            onClick={handlePriceApply}
                                        >
                                            Застосувати
                                        </button>
                                        <button
                                            type="button"
                                            className="price-filter-reset"
                                            onClick={handlePriceReset}
                                        >
                                            Скинути
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        <h2>
                            {discountOnly
                                ? "Товари зі знижкою"
                                : selectedCategory
                                    ? selectedCategory.name
                                    : `Результати пошуку: ${debouncedSearch}`}
                        </h2>

                        {selectedCategory && (
                            <AdminSelect
                                value={sortBy}
                                onChange={(value) => handleSortChange(
                                    value as "newest" | "price_asc" | "price_desc"
                                )}
                                options={[
                                    { value: "newest", label: "Спочатку нові" },
                                    { value: "price_asc", label: "Від дешевих до дорогих" },
                                    { value: "price_desc", label: "Від дорогих до дешевих" },
                                ]}
                            />
                        )}
                    </div>

                    {priceError && selectedCategory && (
                        <p className="price-filter-error">{priceError}</p>
                    )}

                    {isLoading ? (
                        <div className="products-grid">
                            {Array.from({ length: 8 }).map((_, index) => (
                                <ProductSkeleton key={index} />
                            ))}
                        </div>
                    ) : productsError ? (
                        <p className="catalog-message" role="alert">
                            {productsError}
                        </p>
                    ) : products.length > 0 ? (
                        <div className="products-grid">
                            {products.map((product) => (
                                <ProductCard
                                    key={product.id}
                                    product={product}
                                    onAdd={onAdd}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="catalog-message">
                            У цій категорії поки немає товарів.
                        </p>
                    )}

                    {!isLoading && products.length > 0 && (
                        <div className="pagination">
                            <button
                                onClick={() => setCurrentPage(page => page - 1)}
                                disabled={currentPage === 0}
                                aria-label="Попередня сторінка"
                            >
                                <ChevronLeft size={20} />
                            </button>

                            <span>
                                Сторінка {currentPage + 1}
                            </span>

                            <button
                                onClick={() => setCurrentPage(page => page + 1)}
                                disabled={!hasNextPage}
                                aria-label="Наступна сторінка"
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    )}
                </section>
            )}
        </main>
    )
}
