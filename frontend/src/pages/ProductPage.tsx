import { useParams, Link } from "react-router-dom"
import { API_URL, getProductById, type Product } from "../services/api"
import { useState, useEffect, useRef } from "react"
import ProductSkeleton from "../ProductSkeleton"
import { hasActiveDiscount } from "../utils/productPricing"
import "./ProductPage.css"


function getImageUrl(imageUrl: string): string {
    return `${API_URL}/${imageUrl.replace(/^\/+/, "")}`
}

interface ProductPageProps {
    onAdd: (item: Product) => void
}

export default function ProductPage({ onAdd }: ProductPageProps) {
    const { productId } = useParams()

    const [product, setProduct] = useState<Product | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [activeImageIndex, setActiveImageIndex] = useState(0)
    const [isImageOpen, setIsImageOpen] = useState(false)

    const touchStartX = useRef<number | null>(null)
    const [retryCount, setRetryCount] = useState(0)

    // Закрытие модального окна изображения
    useEffect(() => {
        document.body.classList.toggle("image-view-open", isImageOpen)

        return () => {
            document.body.classList.remove("image-view-open")
        }
    }, [isImageOpen])

    // Загрузка товара
    useEffect(() => {
        let isCancelled = false

        async function loadProduct() {
            try {
                setIsLoading(true)
                setError(null)
                setProduct(null)
                setActiveImageIndex(0)

                const data = await getProductById(Number(productId))

                if (isCancelled) return

                setProduct(data)

                const mainIndex = data.images.findIndex(
                    image => image.is_main
                )

                setActiveImageIndex(mainIndex >= 0 ? mainIndex : 0)

            } catch (error) {
                if (isCancelled) return

                console.error("Помилка завантаження товару:", error)

                if (
                    error instanceof Error &&
                    error.message === "PRODUCT_NOT_FOUND"
                ) {
                    setProduct(null)
                    return
                }

                setError("Не вдалося завантажити товар")
            } finally {
                if (!isCancelled) {
                    setIsLoading(false)
                }
            }
        }

        loadProduct()

        return () => {
            isCancelled = true
        }
    }, [productId, retryCount])

    if (isLoading) {
        return <ProductSkeleton variant="page" />
    }

    if (error) {
        return (
            <div className="product-error">
                <h2>Не вдалося завантажити товар</h2>

                <p>
                    Перевірте підключення до інтернету та спробуйте ще раз.
                </p>

                <button
                    className="product-retry-button"
                    onClick={() => setRetryCount(prev => prev + 1)}
                >
                    Спробувати ще раз
                </button>


            </div>
        )
    }

    if (!product) {
        return (
            <div className="product-not-found">
                <h2>Товар не знайдено</h2>

                <p>
                    Можливо, товар видалено або посилання застаріло.
                </p>

                <Link to="/catalog" className="back-to-catalog">
                    Повернутися до каталогу
                </Link>
            </div>
        )
    }

    const images = product.images

    // Следующее изображение
    function showNextImage() {
        setActiveImageIndex(prev =>
            (prev + 1) % images.length
        )
    }

    // Предыдущее изображение
    function showPreviousImage() {
        setActiveImageIndex(prev =>
            (prev - 1 + images.length) % images.length
        )
    }

    // Начало касания
    function handleTouchStart(
        event: React.TouchEvent<HTMLDivElement>
    ) {
        touchStartX.current = event.touches[0].clientX
    }

    // Завершение касания
    function handleTouchEnd(
        event: React.TouchEvent<HTMLDivElement>
    ) {
        if (touchStartX.current === null) return

        const touchEndX = event.changedTouches[0].clientX
        const difference = touchStartX.current - touchEndX

        if (difference > 50) {
            showNextImage()
        } else if (difference < -50) {
            showPreviousImage()
        }

        touchStartX.current = null
    }

    return (
        <div className="product-page">


            {/* Галерея изображений */}
            <div className="product-gallery">

                <div
                    className="product-main-wrapper"
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                >
                    {images.length > 1 && (
                        <>
                            <button
                                className="gallery-arrow gallery-arrow-left"
                                onClick={showPreviousImage}
                                aria-label="Попереднє фото"
                            >
                                &#10094;
                            </button>

                            <button
                                className="gallery-arrow gallery-arrow-right"
                                onClick={showNextImage}
                                aria-label="Наступне фото"
                            >
                                &#10095;
                            </button>
                        </>
                    )}

                    {images.length > 0 ? (
                        <img
                            src={getImageUrl(
                                images[activeImageIndex].image_url
                            )}
                            alt={product.name}
                            className="product-main-image"
                            onClick={() => setIsImageOpen(true)}
                        />
                    ) : (
                        <div className="product-image-placeholder">
                            Зображення відсутнє
                        </div>
                    )}
                </div>

                {/* Миниатюры */}
                {images.length > 1 && (
                    <div className="product-thumbnails">
                        {images.map((image, index) => (
                            <button
                                key={image.id}
                                className={
                                    activeImageIndex === index
                                        ? "thumbnail-active"
                                        : ""
                                }
                                onClick={() =>
                                    setActiveImageIndex(index)
                                }
                            >
                                <img
                                    src={getImageUrl(image.image_url)}
                                    alt={product.name}
                                />
                            </button>
                        ))}
                    </div>
                )}

            </div>

            {/* Информация о товаре */}
            <div className="product-details">

                <div className="product-description">
                    <h1>{product.name}</h1>

                    {product.category && (
                        <p className="product-category">
                            {product.category.name}
                        </p>
                    )}

                    <p>{product.description}</p>
                </div>

                {/* Покупка */}
                <div className="product-purchase">

                    <p className="product-stock">
                        {product.stock > 0
                            ? `У наявності: ${product.stock}`
                            : "Немає в наявності"}
                    </p>

                    {hasActiveDiscount(product) ? (
                        <div className="product-price-discount">

                            <p className="product-old-price">
                                {Number(product.price).toLocaleString("uk-UA")} грн
                            </p>

                            <p className="product-page-price">
                                {Number(
                                    product.discounted_price
                                ).toLocaleString("uk-UA")} грн
                            </p>

                            <span className="product-discount-badge">
                                -{Math.round(
                                    Number(product.discount_percent)
                                )}%
                            </span>

                        </div>
                    ) : (
                        <p className="product-page-price">
                            {Number(product.price).toLocaleString("uk-UA")} грн
                        </p>
                    )}

                    <button
                        className="product-add-button"
                        onClick={() => onAdd(product)}
                        disabled={product.stock <= 0}
                    >
                        {product.stock > 0
                            ? "Додати до кошика"
                            : "Немає в наявності"}
                    </button>

                </div>

            </div>

            {/* Полноэкранный просмотр изображения */}
            {isImageOpen && (
                <div
                    className="image-modal"
                    onClick={() => setIsImageOpen(false)}
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                >
                    <button
                        className="image-modal-close"
                        onClick={() => setIsImageOpen(false)}
                        aria-label="Закрити"
                    >
                        &times;
                    </button>

                    {images.length > 1 && (
                        <>
                            <button
                                className="gallery-arrow gallery-arrow-left"
                                onClick={(event) => {
                                    event.stopPropagation()
                                    showPreviousImage()
                                }}
                                aria-label="Попереднє фото"
                            >
                                &#10094;
                            </button>

                            <button
                                className="gallery-arrow gallery-arrow-right"
                                onClick={(event) => {
                                    event.stopPropagation()
                                    showNextImage()
                                }}
                                aria-label="Наступне фото"
                            >
                                &#10095;
                            </button>
                        </>
                    )}

                    <img
                        src={getImageUrl(
                            images[activeImageIndex].image_url
                        )}
                        alt={product.name}
                        className="image-modal-content"
                        onClick={(event) =>
                            event.stopPropagation()
                        }
                    />
                </div>
            )}

        </div>
    )
}
