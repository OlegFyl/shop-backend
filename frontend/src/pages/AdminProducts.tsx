
import { useEffect, useState, type FormEvent } from "react"
import type { AdminProduct } from "../services/adminProductsApi"
import AdminSelect from "../components/AdminSelect"
import {
    getAdminProducts,
    updateAdminProduct,
    createAdminProduct,
    uploadProductImages,
    setMainProductImage,
    setProductDiscount,
    deleteProductDiscount,
    deleteProductImage,
    deleteAdminProduct,
} from "../services/adminProductsApi"

import { API_URL, type Category } from "../services/api"
import { getAdminCategories } from "../services/adminCategoriesApi"

const MAX_IMAGE_SIZE = 20 * 1024 * 1024 // 20 MB
export default function AdminProducts() {
    // Дані сторінки
    const [products, setProducts] = useState<AdminProduct[]>([])
    const [categories, setCategories] = useState<Category[]>([])

    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Пошук і фільтрація
    const [searchQuery, setSearchQuery] = useState("")
    const [selectedCategory, setSelectedCategory] = useState("all")
    const [sortBy, setSortBy] = useState<
        "newest" | "price_asc" | "price_desc"
    >("newest")

    // Керування рекомендованими товарами
    const [pendingIds, setPendingIds] = useState<Set<number>>(new Set())

    const [deletingProductId, setDeletingProductId] = useState<number | null>(null)
    const [productToDelete, setProductToDelete] =
        useState<AdminProduct | null>(null)

    // Форма створення та редагування
    const [isFormOpen, setIsFormOpen] = useState(false)
    const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)

    const [name, setName] = useState("")
    const [price, setPrice] = useState("")
    const [categoryId, setCategoryId] = useState("")
    const [stock, setStock] = useState("0")
    const [description, setDescription] = useState("")

    // Керування знижкою
    const [discountActive, setDiscountActive] = useState(false)
    const [discountPercent, setDiscountPercent] = useState("")

    // Вибрані фотографії для завантаження
    const [selectedImages, setSelectedImages] = useState<
        { file: File; previewUrl: string }[]
    >([])
    const [selectedMainImageIndex, setSelectedMainImageIndex] =
        useState<number | null>(0)
    const [existingImages, setExistingImages] = useState<
        AdminProduct["images"]
    >([])

    const [deletedImageIds, setDeletedImageIds] = useState<number[]>([])
    const [mainImageId, setMainImageId] = useState<number | null>(null)
    const [previewImage, setPreviewImage] = useState<string | null>(null)

    // Завантаження товарів і категорій
    async function loadProducts() {
        setIsLoading(true)
        setError(null)

        try {
            const [productsData, categoriesData] = await Promise.all([
                getAdminProducts(),
                getAdminCategories(),
            ])

            setProducts(productsData)
            setCategories(categoriesData)
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося завантажити товари та категорії"
            )
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        let isMounted = true

        async function loadInitialData() {
            try {
                const [productsData, categoriesData] = await Promise.all([
                    getAdminProducts(),
                    getAdminCategories(),
                ])

                if (isMounted) {
                    setProducts(productsData)
                    setCategories(categoriesData)
                }
            } catch (err) {
                if (isMounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Не вдалося завантажити товари та категорії"
                    )
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false)
                }
            }
        }

        loadInitialData()

        return () => {
            isMounted = false
        }
    }, [])
    useEffect(() => {
        if (!previewImage) return

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setPreviewImage(null)
            }
        }

        window.addEventListener("keydown", handleEscape)

        return () => {
            window.removeEventListener("keydown", handleEscape)
        }
    }, [previewImage])

    // Зміна статусу рекомендованого товару
    async function handleFeaturedChange(
        product: AdminProduct,
        checked: boolean
    ) {
        if (pendingIds.has(product.id)) return

        setPendingIds(prev => new Set(prev).add(product.id))
        setError(null)

        try {
            await updateAdminProduct(product.id, {
                is_featured: checked,
            })

            setProducts(prev =>
                prev.map(item =>
                    item.id === product.id
                        ? { ...item, is_featured: checked }
                        : item
                )
            )
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося змінити статус рекомендованого товару"
            )
        } finally {
            setPendingIds(prev => {
                const next = new Set(prev)
                next.delete(product.id)
                return next
            })
        }
    }
    function handleDeleteProduct(product: AdminProduct) {
        if (deletingProductId !== null) return

        setError(null)
        setProductToDelete(product)
    }

    async function confirmDeleteProduct() {
        const product = productToDelete

        if (!product || deletingProductId !== null) return

        setDeletingProductId(product.id)
        setError(null)

        try {
            await deleteAdminProduct(product.id)
            setProducts(prev => prev.filter(item => item.id !== product.id))
            setProductToDelete(null)
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося видалити товар."
            )
            setProductToDelete(null)
        } finally {
            setDeletingProductId(null)
        }
    }

    // Скидання полів форми
    function resetForm() {
        setName("")
        setPrice("")
        setCategoryId("")
        setStock("0")
        setDiscountActive(false)
        setDiscountPercent("")
        setSelectedMainImageIndex(0)
        setDescription("")
        setFormError(null)
        setSelectedImages(prev => {
            prev.forEach(image => URL.revokeObjectURL(image.previewUrl))
            return []
        })
        setExistingImages([])
        setDeletedImageIds([])
        setMainImageId(null)
    }

    // Вибір фотографій
    function handleImageSelect(event: React.ChangeEvent<HTMLInputElement>) {
        const files = Array.from(event.target.files ?? []);

        const validFiles = files.filter(file => {
            return (
                file.type.startsWith("image/") &&
                file.size <= MAX_IMAGE_SIZE
            );
        });

        if (validFiles.length !== files.length) {
            setFormError(
                "Можна завантажувати лише зображення розміром до 20 МБ."
            );
        }

        const availableSlots = Math.max(
            0,
            10 - existingImages.length - selectedImages.length
        );

        const filesToAdd = validFiles.slice(0, availableSlots);

        if (filesToAdd.length < validFiles.length) {
            setFormError("Можна завантажити не більше 10 фотографій товару.");
        }

        const newImages = filesToAdd.map(file => ({
            file,
            previewUrl: URL.createObjectURL(file),
        }));

        setSelectedImages(prev => [...prev, ...newImages]);

        event.target.value = "";
    }

    // Видалення фотографії зі списку вибраних
    function removeSelectedImage(index: number) {
        setSelectedImages(prev => {
            const image = prev[index]

            if (image) {
                URL.revokeObjectURL(image.previewUrl)
            }

            const updatedImages = prev.filter((_, i) => i !== index)

            setSelectedMainImageIndex(currentIndex => {
                if (currentIndex === null) return null

                // Якщо видалили вибране головне фото
                if (currentIndex === index) {
                    // Якщо є попереднє головне фото — повертаємо його
                    if (mainImageId !== null) {
                        return null
                    }

                    // Інакше вибираємо інше нове фото
                    return updatedImages.length > 0
                        ? Math.min(index, updatedImages.length - 1)
                        : null
                }

                // Коригуємо індекс після видалення
                if (currentIndex > index) {
                    return currentIndex - 1
                }

                return currentIndex
            })

            return updatedImages
        })
    }

    // Видалення наявної фотографії
    function removeExistingImage(imageId: number) {
        if (isSaving) return;

        setDeletedImageIds(prev => [...prev, imageId]);

        const remainingImages = existingImages.filter(
            image => image.id !== imageId
        );

        setExistingImages(remainingImages);

        if (mainImageId === imageId) {
            const nextMainImage = remainingImages.find(
                image => !deletedImageIds.includes(image.id)
            );

            if (nextMainImage) {
                setMainImageId(nextMainImage.id);
            } else {
                setMainImageId(null);

                if (selectedImages.length > 0) {
                    setSelectedMainImageIndex(0);
                }
            }
        }
    }

    // Відкриття форми створення
    function openCreateForm() {
        setEditingProduct(null)
        resetForm()
        setIsFormOpen(true)
    }

    // Відкриття форми редагування
    function openEditForm(product: AdminProduct) {
        setSelectedImages(prev => {
            prev.forEach(image => URL.revokeObjectURL(image.previewUrl))
            return []
        })
        setSelectedMainImageIndex(
            product.images.some(image => image.is_main) ? null : 0
        )
        setEditingProduct(product)

        setName(product.name)
        setPrice(String(product.price))
        setCategoryId(String(product.category_id))
        setStock(String(product.stock))
        setDescription(product.description ?? "")
        setDiscountActive(product.discount_active)
        setDiscountPercent(
            product.discount_percent !== null
                ? String(product.discount_percent)
                : ""
        )
        setExistingImages(product.images)
        setDeletedImageIds([])
        setMainImageId(
            product.images.find(image => image.is_main)?.id ?? null
        )
        setFormError(null)
        setIsFormOpen(true)
    }

    // Закриття форми
    function closeForm() {
        if (isSaving) return

        setIsFormOpen(false)
        setEditingProduct(null)
        resetForm()
    }

    // Створення або редагування товару
    async function handleSubmitProduct(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault()

        if (isSaving) return

        if (!name.trim() || !price || !categoryId || stock === "") {
            setFormError("Заповніть усі обов’язкові поля")
            return
        }

        const numericPrice = Number(price)
        const numericStock = Number(stock)
        const numericCategoryId = Number(categoryId)

        if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
            setFormError("Ціна має бути більшою за нуль")
            return
        }

        if (!Number.isInteger(numericStock) || numericStock < 0) {
            setFormError("Залишок має бути цілим невід’ємним числом")
            return
        }

        if (!Number.isInteger(numericCategoryId) || numericCategoryId <= 0) {
            setFormError("Виберіть коректну категорію")
            return
        }
        if (discountActive) {
            const discountValue = discountPercent.trim()
            const discountNumber = Number(discountValue)

            if (
                !Number.isInteger(discountNumber) ||
                discountNumber < 1 ||
                discountNumber > 99
            ) {
                setFormError("Знижка має бути цілим числом від 1 до 99%")
                return
            }
        }

        setIsSaving(true)
        setFormError(null)

        try {
            let savedProduct: AdminProduct

            if (editingProduct) {
                const updateData = {
                    name: name.trim(),
                    price: numericPrice,
                    stock: numericStock,
                    description: description.trim() || null,
                    ...(numericCategoryId !== editingProduct.category_id
                        ? { category_id: numericCategoryId }
                        : {}),
                }

                savedProduct = await updateAdminProduct(
                    editingProduct.id,
                    updateData
                )
            } else {
                const createdProduct = await createAdminProduct({
                    name: name.trim(),
                    price: numericPrice,
                    category_id: numericCategoryId,
                    stock: numericStock,
                    description: description.trim() || null,
                })

                const adminProducts = await getAdminProducts()

                const fullProduct = adminProducts.find(
                    product => product.id === createdProduct.id
                )

                if (!fullProduct) {
                    throw new Error("Не вдалося отримати створений товар")
                }

                savedProduct = fullProduct

                // Повна інформація потрібна для повторного редагування,
                // якщо завантаження фотографій завершиться помилкою.
                setEditingProduct(savedProduct)
            }
            // Видалення фотографій після підтвердження збереження
            for (const imageId of deletedImageIds) {
                await deleteProductImage(savedProduct.id, imageId);

                setDeletedImageIds(prev =>
                    prev.filter(id => id !== imageId)
                );
            }

            // Якщо головне фото було видалене
            if (
                mainImageId !== null &&
                deletedImageIds.includes(mainImageId)
            ) {
                setMainImageId(null);
            }
            // Збереження або видалення знижки
            if (discountActive) {
                await setProductDiscount(savedProduct.id, {
                    discount_percent: Number(discountPercent),
                })
            } else if (editingProduct?.discount_active) {
                await deleteProductDiscount(savedProduct.id)
            }
            let uploadedImages: AdminProduct["images"] = []

            if (selectedImages.length > 0) {
                uploadedImages = await uploadProductImages(
                    savedProduct.id,
                    selectedImages.map(image => image.file)
                )
            }

            if (selectedImages.length > 0) {
                // Якщо вибрали нове головне фото
                if (selectedMainImageIndex !== null) {
                    const selectedMainImage =
                        uploadedImages[selectedMainImageIndex]

                    if (selectedMainImage) {
                        await setMainProductImage(
                            savedProduct.id,
                            selectedMainImage.id
                        )
                    }
                }
                // Якщо нове головне не вибирали — зберігаємо попереднє
                else if (
                    mainImageId !== null &&
                    !deletedImageIds.includes(mainImageId)
                ) {
                    await setMainProductImage(
                        savedProduct.id,
                        mainImageId
                    )
                }
            } else if (
                mainImageId !== null &&
                !deletedImageIds.includes(mainImageId)
            ) {
                await setMainProductImage(
                    savedProduct.id,
                    mainImageId
                )
            }

            // Звільняємо пам’ять від тимчасових URL фотографій.
            selectedImages.forEach(image => {
                URL.revokeObjectURL(image.previewUrl)
            })

            setSelectedImages([])
            setExistingImages([])
            setMainImageId(null)
            setIsFormOpen(false)
            setEditingProduct(null)

            await loadProducts()

        } catch (error) {
            console.error("Помилка збереження товару:", error)

            setFormError(
                error instanceof Error
                    ? error.message
                    : "Не вдалося зберегти товар"
            )

        } finally {
            setIsSaving(false)
        }
    }

    // Пошук, фільтрація та сортування
    const filteredProducts = products
        .filter(product => {
            const matchesSearch = product.name
                .toLowerCase()
                .includes(searchQuery.trim().toLowerCase())

            const matchesCategory =
                selectedCategory === "all" ||
                product.category_id === Number(selectedCategory)

            return matchesSearch && matchesCategory
        })
        .sort((a, b) => {
            if (sortBy === "price_asc") {
                return Number(a.price) - Number(b.price)
            }

            if (sortBy === "price_desc") {
                return Number(b.price) - Number(a.price)
            }

            return (
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
            )
        })

    // Завантаження
    if (isLoading) {
        return (
            <div className="admin-loading">
                Завантаження товарів...
            </div>
        )
    }

    // Помилка початкового завантаження
    if (error && products.length === 0) {
        return (
            <div className="admin-error">
                <p>{error}</p>
                <button onClick={loadProducts}>
                    Спробувати ще раз
                </button>
            </div>
        )
    }

    return (
        <section className="admin-products">

            <div className="admin-page-heading">
                <h1>Товари</h1>
                <p>Керування товарами магазину</p>
            </div>

            {/* Статистика, пошук і фільтри */}
            <div className="admin-products-toolbar">

                <div className="admin-products-stats">
                    <span>Усього товарів: {products.length}</span>

                    <span>
                        На головній:{" "}
                        {products.filter(product => product.is_featured).length}
                    </span>

                    <span>Знайдено: {filteredProducts.length}</span>
                </div>

                <div className="admin-products-filters">

                    <input
                        type="search"
                        placeholder="Пошук за назвою..."
                        value={searchQuery}
                        onChange={event => setSearchQuery(event.target.value)}
                    />

                    <AdminSelect
                        value={selectedCategory}
                        onChange={setSelectedCategory}
                        options={[
                            {
                                value: "all",
                                label: "Усі категорії",
                            },
                            ...categories.map(category => ({
                                value: String(category.id),
                                label: `${category.name}${!category.is_active ? " (неактивна)" : ""}`,
                            })),
                        ]}
                    />

                    <AdminSelect
                        value={sortBy}
                        onChange={value =>
                            setSortBy(value as typeof sortBy)
                        }
                        options={[
                            {
                                value: "newest",
                                label: "Спочатку нові",
                            },
                            {
                                value: "price_asc",
                                label: "Спочатку дешевші",
                            },
                            {
                                value: "price_desc",
                                label: "Спочатку дорожчі",
                            },
                        ]}
                    />

                    <button
                        className="admin-primary-button"
                        onClick={openCreateForm}
                    >
                        + Додати товар
                    </button>

                </div>
            </div>

            {/* Загальна помилка сторінки */}
            {error && (
                <p className="admin-form-error" role="alert">
                    {error}
                </p>
            )}

            {/* Загальна форма створення та редагування */}
            {isFormOpen && (
                <div className="admin-product-form-card">

                    <h2>
                        {editingProduct ? "Редагування товару" : "Новий товар"}
                    </h2>


                    <form onSubmit={handleSubmitProduct}>

                        <div className="admin-product-form-layout">

                            {/* Ліва колонка — фотографії */}
                            <div className="admin-product-form-section">

                                <h3>Фотографії товару</h3>

                                <div className="admin-product-form-field">
                                    <label htmlFor="product-images">
                                        Виберіть фотографії
                                    </label>

                                    <input
                                        id="product-images"
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={handleImageSelect}
                                        disabled={isSaving}
                                    />
                                </div>
                                {/* Уже завантажені фотографії */}
                                {existingImages.length > 0 && (
                                    <div className="admin-product-image-preview">
                                        {existingImages.map(image => (
                                            <div
                                                className={`admin-product-image-preview-item ${selectedMainImageIndex === null && mainImageId === image.id
                                                    ? "is-main-image"
                                                    : ""
                                                    }`}
                                                key={image.id}
                                            >
                                                <div className="admin-product-image-preview-wrapper">
                                                    <img
                                                        src={`${API_URL.replace(/\/$/, "")}/${image.image_url.replace(/^\//, "")}`}
                                                        alt="Фотографія товару"
                                                        onClick={() =>
                                                            setPreviewImage(
                                                                `${API_URL.replace(/\/$/, "")}/${image.image_url.replace(/^\//, "")}`
                                                            )
                                                        }
                                                    />

                                                    {selectedMainImageIndex === null && mainImageId === image.id && (
                                                        <span className="admin-product-main-badge">
                                                            Головне фото
                                                        </span>
                                                    )}

                                                    <button
                                                        type="button"
                                                        className="admin-product-image-remove"
                                                        onClick={() => removeExistingImage(image.id)}
                                                        disabled={isSaving}
                                                        aria-label="Видалити фотографію"
                                                    >
                                                        ×
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="admin-product-main-select"
                                                    onClick={() => {
                                                        setMainImageId(image.id)
                                                        setSelectedMainImageIndex(null)
                                                    }}
                                                    disabled={isSaving || (selectedMainImageIndex === null && mainImageId === image.id)}
                                                >
                                                    {selectedMainImageIndex === null && mainImageId === image.id
                                                        ? "Головне фото"
                                                        : "Зробити головним"}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {selectedImages.length > 0 ? (
                                    <div className="admin-product-image-preview">
                                        {selectedImages.map((image, index) => (
                                            <div
                                                className={`admin-product-image-preview-item ${selectedMainImageIndex === index
                                                    ? "is-main-image"
                                                    : ""
                                                    }`}
                                                key={`${image.file.name}-${index}`}
                                            >
                                                <div className="admin-product-image-preview-wrapper">
                                                    <img
                                                        src={image.previewUrl}
                                                        alt={`Попередній перегляд ${index + 1}`}
                                                        onClick={() => setPreviewImage(image.previewUrl)}
                                                    />

                                                    {selectedMainImageIndex === index && (
                                                        <span className="admin-product-main-badge">
                                                            Головне фото
                                                        </span>
                                                    )}

                                                    <button
                                                        type="button"
                                                        className="admin-product-image-remove"
                                                        onClick={() => removeSelectedImage(index)}
                                                        disabled={isSaving}
                                                        aria-label="Видалити фотографію"
                                                        title="Видалити фотографію"
                                                    >
                                                        ×
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="admin-product-main-select"
                                                    onClick={() => {
                                                        setSelectedMainImageIndex(index)

                                                    }}
                                                    disabled={isSaving || selectedMainImageIndex === index}
                                                >
                                                    {selectedMainImageIndex === index
                                                        ? "Головне фото"
                                                        : "Зробити головним"}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : existingImages.length === 0 ? (
                                    <div className="admin-product-no-images">
                                        <span>Фотографії ще не вибрано</span>
                                    </div>
                                ) : null}

                                <p className="admin-product-image-hint">
                                    Можна вибрати кілька фотографій товару.
                                </p>

                            </div>

                            {/* Права колонка — інформація */}
                            <div className="admin-product-form-section">

                                <h3>Інформація про товар</h3>

                                <div className="admin-product-form-field">
                                    <label htmlFor="product-name">
                                        Назва товару
                                    </label>

                                    <input
                                        id="product-name"
                                        value={name}
                                        onChange={event => setName(event.target.value)}
                                        maxLength={200}
                                        required
                                        disabled={isSaving}
                                        placeholder="Введіть назву"
                                    />
                                </div>
                                {/* Керування знижкою */}
                                <div className="admin-product-form-field">

                                    <div className="admin-discount-toggle">
                                        <span className="admin-discount-toggle-label">
                                            Знижка
                                        </span>

                                        <button
                                            type="button"
                                            className={`admin-toggle ${discountActive ? "is-active" : ""}`}
                                            onClick={() => setDiscountActive(prev => !prev)}
                                            disabled={isSaving}
                                            role="switch"
                                            aria-checked={discountActive}
                                            aria-label="Увімкнути знижку"
                                        >
                                            <span className="admin-toggle-slider" />
                                        </button>

                                        <span className={`admin-discount-status ${discountActive ? "is-active" : ""}`}>
                                            {discountActive ? "Увімкнена" : "Вимкнена"}
                                        </span>
                                    </div>

                                    {discountActive && (
                                        <>
                                            <label htmlFor="product-discount">
                                                Розмір знижки, %
                                            </label>

                                            <input
                                                id="product-discount"
                                                type="number"
                                                min="1"
                                                max="99"
                                                step="1"
                                                value={discountPercent}
                                                onChange={event => setDiscountPercent(event.target.value)}
                                                required
                                                disabled={isSaving}
                                                placeholder="Наприклад, 15"
                                            />

                                            {Number(price) > 0 &&
                                                Number(discountPercent) > 0 &&
                                                Number(discountPercent) <= 100 && (
                                                    <p>
                                                        Ціна зі знижкою:{" "}
                                                        <strong>
                                                            {(Number(price) * (1 - Number(discountPercent) / 100)).toFixed(2)} грн
                                                        </strong>
                                                    </p>
                                                )}
                                        </>
                                    )}

                                </div>
                                <div className="admin-product-form-field">
                                    <label htmlFor="product-price">
                                        Ціна, грн
                                    </label>

                                    <input
                                        id="product-price"
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        value={price}
                                        onChange={event => setPrice(event.target.value)}
                                        required
                                        disabled={isSaving}
                                        placeholder="Наприклад, 500"
                                    />
                                </div>

                                <div className="admin-product-form-field">
                                    <label htmlFor="product-category">
                                        Категорія
                                    </label>

                                    <AdminSelect
                                        id="product-category"
                                        value={categoryId}
                                        onChange={setCategoryId}
                                        placeholder="Виберіть категорію"
                                        disabled={isSaving}
                                        options={categories
                                            .filter(category =>
                                                category.is_active ||
                                                (
                                                    editingProduct &&
                                                    category.id === editingProduct.category_id
                                                )
                                            )
                                            .map(category => ({
                                                value: String(category.id),
                                                label: `${category.name}${!category.is_active ? " (неактивна)" : ""}`,
                                            }))}
                                    />
                                </div>

                                <div className="admin-product-form-field">
                                    <label htmlFor="product-stock">
                                        Кількість на складі
                                    </label>

                                    <input
                                        id="product-stock"
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={stock}
                                        onChange={event => setStock(event.target.value)}
                                        required
                                        disabled={isSaving}
                                        placeholder="0"
                                    />
                                </div>

                            </div>

                        </div>

                        {/* Опис — на всю ширину */}
                        <div className="admin-product-form-section admin-product-description-section">

                            <h3>Опис товару</h3>

                            <div className="admin-product-form-field">
                                <textarea
                                    id="product-description"
                                    value={description}
                                    onChange={event => setDescription(event.target.value)}
                                    rows={4}
                                    disabled={isSaving}
                                    placeholder="Розкажіть про товар..."
                                />
                            </div>

                        </div>

                        {formError && (
                            <p className="admin-form-error" role="alert">
                                {formError}
                            </p>
                        )}

                        <div className="admin-form-actions">

                            <button
                                type="submit"
                                className="admin-primary-button"
                                disabled={isSaving}
                            >
                                {isSaving
                                    ? "Збереження..."
                                    : editingProduct
                                        ? "Зберегти зміни"
                                        : "Створити товар"}
                            </button>

                            <button
                                type="button"
                                className="admin-secondary-button"
                                onClick={closeForm}
                                disabled={isSaving}
                            >
                                Скасувати
                            </button>

                        </div>

                    </form>

                </div>
            )}
            {previewImage && (
                <div
                    className="admin-image-lightbox"
                    onClick={() => setPreviewImage(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Перегляд фотографії"
                >
                    <button
                        type="button"
                        className="admin-image-lightbox-close"
                        onClick={() => setPreviewImage(null)}
                        aria-label="Закрити перегляд"
                    >
                        ×
                    </button>

                    <img
                        src={previewImage}
                        alt="Перегляд у повному розмірі"
                        onClick={event => event.stopPropagation()}
                    />
                </div>
            )}
            {/* Список товарів */}
            {products.length === 0 ? (
                <p className="admin-empty">
                    Товарів поки немає
                </p>
            ) : filteredProducts.length === 0 ? (
                <p className="admin-empty">
                    За вашим запитом товарів не знайдено
                </p>
            ) : (
                <>
                    {/* Таблиця для комп’ютерів */}
                    <div className="admin-products-table-wrapper">
                        <table className="admin-products-table">
                            <thead>
                                <tr>
                                    <th>Фото</th>
                                    <th>Назва</th>
                                    <th>Категорія</th>
                                    <th>Ціна</th>
                                    <th>Залишок</th>
                                    <th>Знижка</th>
                                    <th>На головній</th>
                                    <th>Дії</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProducts.map(product => {
                                    const mainImage = product.images.find(
                                        image => image.is_main
                                    )
                                    const imageUrl = mainImage
                                        ? `${API_URL.replace(/\/$/, "")}/${mainImage.image_url.replace(/^\//, "")}`
                                        : null

                                    return (
                                        <tr key={product.id}>
                                            <td>
                                                <div className="admin-product-image">
                                                    {imageUrl ? (
                                                        <img src={imageUrl} alt={product.name} />
                                                    ) : (
                                                        <span>Немає фото</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <strong>{product.name}</strong>
                                            </td>
                                            <td>
                                                <div>{product.category.name}</div>
                                                {!product.category.is_active && (
                                                    <span className="admin-product-muted">
                                                        Категорія неактивна
                                                    </span>
                                                )}
                                            </td>
                                            <td>{Number(product.price).toFixed(2)} ₴</td>
                                            <td>{product.stock}</td>
                                            <td>
                                                {product.discount_active
                                                    ? `${product.discount_percent}%`
                                                    : "—"}
                                            </td>
                                            <td>
                                                <label className="admin-featured-toggle">
                                                    <input
                                                        type="checkbox"
                                                        checked={product.is_featured}
                                                        disabled={pendingIds.has(product.id)}
                                                        onChange={event =>
                                                            handleFeaturedChange(
                                                                product,
                                                                event.target.checked
                                                            )
                                                        }
                                                    />
                                                    <span>
                                                        {pendingIds.has(product.id)
                                                            ? "Збереження..."
                                                            : product.is_featured
                                                                ? "Так"
                                                                : "Ні"}
                                                    </span>
                                                </label>
                                            </td>
                                            <td>

                                                <div className="admin-product-actions">
                                                    <button
                                                        type="button"
                                                        className="admin-secondary-button"
                                                        onClick={() => openEditForm(product)}
                                                    >
                                                        Змінити
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="admin-secondary-button admin-delete-product-button"
                                                        onClick={() => handleDeleteProduct(product)}
                                                        disabled={deletingProductId !== null}
                                                    >
                                                        {deletingProductId === product.id ? "Видаляємо..." : "Видалити"}
                                                    </button>
                                                </div>
                                            </td>

                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Картки для мобільних пристроїв */}
                    <div className="admin-products-mobile-list">
                        {filteredProducts.map(product => {
                            const mainImage = product.images.find(
                                image => image.is_main
                            )

                            const imageUrl = mainImage
                                ? `${API_URL.replace(/\/$/, "")}/${mainImage.image_url.replace(/^\//, "")}`
                                : null

                            return (
                                <article
                                    className="admin-product-mobile-card"
                                    key={product.id}
                                >
                                    <div className="admin-product-mobile-header">
                                        <div className="admin-product-mobile-image">
                                            {imageUrl ? (
                                                <img
                                                    src={imageUrl}
                                                    alt={product.name}
                                                />
                                            ) : (
                                                <span>Немає фото</span>
                                            )}
                                        </div>

                                        <div className="admin-product-mobile-title">
                                            <strong>{product.name}</strong>

                                            <span>{product.category.name}</span>

                                            {!product.category.is_active && (
                                                <small>Категорія неактивна</small>
                                            )}
                                        </div>
                                    </div>

                                    <div className="admin-product-mobile-info">
                                        <div>
                                            <span>Ціна</span>
                                            <strong>
                                                {Number(product.price).toFixed(2)} ₴
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Залишок</span>
                                            <strong>{product.stock} шт.</strong>
                                        </div>

                                        <div>
                                            <span>Знижка</span>
                                            <strong>
                                                {product.discount_active
                                                    ? `${product.discount_percent}%`
                                                    : "Немає"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-product-mobile-footer">
                                        <label className="admin-featured-toggle">
                                            <input
                                                type="checkbox"
                                                checked={product.is_featured}
                                                disabled={pendingIds.has(product.id)}
                                                onChange={event =>
                                                    handleFeaturedChange(
                                                        product,
                                                        event.target.checked
                                                    )
                                                }
                                            />


                                            <span>
                                                {pendingIds.has(product.id)
                                                    ? "Збереження..."
                                                    : "На головній"}
                                            </span>
                                        </label>

                                        <button
                                            type="button"
                                            className="admin-secondary-button"
                                            onClick={() => openEditForm(product)}
                                        >
                                            Змінити товар
                                        </button>
                                        <button
                                            type="button"
                                            className="admin-secondary-button admin-delete-product-button"
                                            onClick={() => handleDeleteProduct(product)}
                                            disabled={deletingProductId !== null}
                                        >
                                            {deletingProductId === product.id ? "Видаляємо..." : "Видалити"}
                                        </button>
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                </>
            )}
            {productToDelete && (
                <div className="admin-modal-overlay">
                    <div
                        className="admin-confirm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-product-title"
                    >
                        <h2 id="delete-product-title">Видалити товар?</h2>

                        <p>
                            Ви справді хочете видалити
                            <strong> «{productToDelete.name}»</strong>?
                        </p>

                        <p className="admin-modal-description">
                            Якщо товар уже є в замовленнях, сервер не дозволить його видалити.
                        </p>

                        <div className="admin-form-actions">
                            <button
                                type="button"
                                className="admin-secondary-button"
                                onClick={() => setProductToDelete(null)}
                                disabled={deletingProductId !== null}
                            >
                                Скасувати
                            </button>

                            <button
                                type="button"
                                className="admin-secondary-button admin-delete-product-button"
                                onClick={confirmDeleteProduct}
                                disabled={deletingProductId !== null}
                            >
                                {deletingProductId === productToDelete.id
                                    ? "Видаляємо..."
                                    : "Видалити"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    )
}
