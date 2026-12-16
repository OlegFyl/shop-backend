
import { useEffect, useState, type ChangeEvent } from "react"
import { API_URL, type Category } from "../services/api"
import {
    getAdminCategories,
    createCategory,
    updateCategory,
    deactivateCategory,
    uploadCategoryImage,
} from "../services/adminCategoriesApi"



export default function AdminCategories() {
    const [categories, setCategories] = useState<Category[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [isFormOpen, setIsFormOpen] = useState(false)
    const [editingCategory, setEditingCategory] = useState<Category | null>(null)

    const [name, setName] = useState("")
    const [isActive, setIsActive] = useState(true)

    // Фото категорії
    const [selectedImage, setSelectedImage] = useState<File | null>(null)
    const [imagePreview, setImagePreview] = useState<string | null>(null)
    const [previewImage, setPreviewImage] = useState<string | null>(null)

    const [isSaving, setIsSaving] = useState(false)
    const [actionError, setActionError] = useState<string | null>(null)


    const [categoryToDeactivate, setCategoryToDeactivate] = useState<Category | null>(null)
    const [isDeactivating, setIsDeactivating] = useState(false)
    const [pendingActivationIds, setPendingActivationIds] = useState<Set<number>>(new Set())
    const [pendingSortIds, setPendingSortIds] = useState<Set<number>>(new Set())
    const [sortError, setSortError] = useState<string | null>(null)

    function getCategoryImageUrl(image: string | null): string | null {
        if (!image) return null

        if (image.startsWith("http://") || image.startsWith("https://")) {
            return image
        }

        return `${API_URL.replace(/\/$/, "")}/${image.replace(/^\//, "")}`
    }

    async function loadCategories() {
        try {
            const data = await getAdminCategories()
            setError(null)
            setCategories(data)
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося завантажити категорії"
            )
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        let cancelled = false

        getAdminCategories()
            .then(data => {
                if (cancelled) return
                setError(null)
                setCategories(data)
            })
            .catch(err => {
                if (cancelled) return
                setError(
                    err instanceof Error
                        ? err.message
                        : "Не вдалося завантажити категорії"
                )
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [])

    function retryLoadCategories() {
        setIsLoading(true)
        setError(null)
        void loadCategories()
    }

    // Вибір фото
    function handleImageSelect(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]

        if (!file) return

        if (!file.type.startsWith("image/")) {
            if (imagePreview?.startsWith("blob:")) {
                URL.revokeObjectURL(imagePreview)
            }

            setSelectedImage(null)
            setImagePreview(
                editingCategory
                    ? getCategoryImageUrl(editingCategory.image)
                    : null
            )

            setActionError("Оберіть файл зображення")
            event.target.value = ""
            return
        }

        if (imagePreview?.startsWith("blob:")) {
            URL.revokeObjectURL(imagePreview)
        }

        setSelectedImage(file)
        setImagePreview(URL.createObjectURL(file))
        setActionError(null)

        event.target.value = ""
    }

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


    // Видалення вибраного фото
    function removeSelectedImage() {
        if (imagePreview?.startsWith("blob:")) {
            URL.revokeObjectURL(imagePreview)
        }

        setSelectedImage(null)
        setImagePreview(
            editingCategory
                ? getCategoryImageUrl(editingCategory.image)
                : null
        )
    }

    function openCreateForm() {
        if (imagePreview?.startsWith("blob:")) {
            URL.revokeObjectURL(imagePreview)
        }

        setEditingCategory(null)
        setName("")
        setIsActive(true)
        setSelectedImage(null)
        setImagePreview(null)
        setActionError(null)
        setIsFormOpen(true)
    }

    function openEditForm(category: Category) {
        if (imagePreview?.startsWith("blob:")) {
            URL.revokeObjectURL(imagePreview)
        }

        setEditingCategory(category)
        setName(category.name)
        setIsActive(category.is_active)
        setSelectedImage(null)
        setImagePreview(getCategoryImageUrl(category.image))
        setActionError(null)
        setIsFormOpen(true)
    }

    function closeForm() {
        if (isSaving) return

        if (imagePreview?.startsWith("blob:")) {
            URL.revokeObjectURL(imagePreview)
        }

        setIsFormOpen(false)
        setEditingCategory(null)
        setSelectedImage(null)
        setImagePreview(null)
        setActionError(null)
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isSaving) return

        setIsSaving(true)
        setActionError(null)

        try {
            const data = {
                name: name.trim(),
                sort_order: editingCategory
                    ? editingCategory.sort_order
                    : categories.length,
                is_active: isActive,
            }

            let savedCategory: Category

            if (editingCategory) {
                savedCategory = await updateCategory(editingCategory.id, data)
            } else {
                savedCategory = await createCategory(data)
                setEditingCategory(savedCategory)
            }

            // Завантажуємо фото, якщо користувач вибрав нове
            if (selectedImage) {
                await uploadCategoryImage(savedCategory.id, selectedImage)
            }
            removeSelectedImage()
            setIsFormOpen(false)
            setEditingCategory(null)
            setImagePreview(null)

            await loadCategories()
        } catch (err) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося зберегти категорію"
            )
        } finally {
            setIsSaving(false)
        }
    }

    async function handleDeactivate() {
        if (!categoryToDeactivate || isDeactivating) return

        setIsDeactivating(true)
        setError(null)

        try {
            await deactivateCategory(categoryToDeactivate.id)
            setCategoryToDeactivate(null)
            await loadCategories()
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося деактивувати категорію"
            )
        } finally {
            setIsDeactivating(false)
        }
    }

    async function handleActivate(category: Category) {
        if (category.is_active || pendingActivationIds.has(category.id)) {
            return
        }

        setPendingActivationIds(prev => new Set(prev).add(category.id))
        setError(null)

        try {
            const updatedCategory = await updateCategory(category.id, {
                is_active: true,
            })

            setCategories(prev =>
                prev.map(item =>
                    item.id === category.id ? updatedCategory : item
                )
            )
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося активувати категорію"
            )
        } finally {
            setPendingActivationIds(prev => {
                const next = new Set(prev)
                next.delete(category.id)
                return next
            })
        }
    }
    async function handleSortOrderChange(
        category: Category,
        delta: number
    ) {
        if (pendingSortIds.size > 0) return

        const sortedCategories = [...categories].sort(
            (a, b) => a.sort_order - b.sort_order || a.id - b.id
        )

        const currentIndex = sortedCategories.findIndex(
            item => item.id === category.id
        )

        const targetIndex = currentIndex + delta

        if (
            currentIndex === -1 ||
            targetIndex < 0 ||
            targetIndex >= sortedCategories.length
        ) {
            return
        }

        const reorderedCategories = [...sortedCategories]

        const [movedCategory] = reorderedCategories.splice(currentIndex, 1)

        reorderedCategories.splice(targetIndex, 0, movedCategory)

        setPendingSortIds(new Set(reorderedCategories.map(item => item.id)))
        setSortError(null)

        try {
            for (let index = 0; index < reorderedCategories.length; index++) {
                const item = reorderedCategories[index]

                if (item.sort_order !== index) {
                    await updateCategory(item.id, {
                        sort_order: index,
                    })
                }
            }

            await loadCategories()
        } catch (err) {
            setSortError(
                err instanceof Error
                    ? err.message
                    : "Не вдалося змінити порядок категорій"
            )

            await loadCategories()
        } finally {
            setPendingSortIds(new Set())
        }
    }

    if (isLoading) {
        return <div className="admin-loading">Завантаження категорій...</div>
    }

    if (error) {
        return (
            <div className="admin-error">
                <p>{error}</p>
                <button onClick={retryLoadCategories}>Повторити</button>
            </div>
        )
    }

    return (
        <section className="admin-categories">
            <div className="admin-page-heading">
                <h1>Категорії</h1>
                <p>Керування категоріями товарів</p>
            </div>

            <div className="admin-categories-toolbar">
                <span>Усього категорій: {categories.length}</span>

                <button
                    className="admin-primary-button"
                    onClick={openCreateForm}
                >
                    + Додати категорію
                </button>
            </div>

            {isFormOpen && (
                <div className="admin-category-form-card">
                    <h2>
                        {editingCategory
                            ? "Редагування категорії"
                            : "Нова категорія"}
                    </h2>

                    <form onSubmit={handleSubmit}>
                        <label htmlFor="category-name">
                            Назва категорії
                        </label>

                        <input
                            id="category-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            maxLength={100}
                            required
                            disabled={isSaving}
                        />
                        <div className="admin-product-form-field full-width">
                            <label htmlFor="category-image">
                                Фото категорії
                            </label>

                            <input
                                id="category-image"
                                type="file"
                                accept="image/*"
                                onChange={handleImageSelect}
                                disabled={isSaving}
                            />

                            {selectedImage && (
                                <button
                                    type="button"
                                    className="admin-product-image-remove"
                                    onClick={removeSelectedImage}
                                    disabled={isSaving}
                                    aria-label="Видалити вибране фото"
                                    title="Видалити вибране фото"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        {imagePreview && (
                            <div className="admin-product-image-preview">
                                <div className="admin-product-image-preview-item">
                                    <div className="admin-product-image-preview-wrapper">
                                        <img
                                            src={imagePreview}
                                            alt="Фото категорії"
                                            onClick={() => setPreviewImage(imagePreview)}
                                        />

                                    </div>
                                </div>
                            </div>
                        )}
                        <label htmlFor="category-sort">
                            Позиція категорії
                        </label>


                        <label className="admin-category-checkbox">
                            <input
                                type="checkbox"
                                checked={isActive}
                                onChange={(event) =>
                                    setIsActive(event.target.checked)
                                }
                                disabled={isSaving}
                            />
                            Активна категорія
                        </label>

                        {actionError && (
                            <p className="admin-form-error" role="alert">
                                {actionError}
                            </p>
                        )}

                        <div className="admin-form-actions">
                            <button
                                type="submit"
                                className="admin-primary-button"
                                disabled={isSaving}
                            >
                                {isSaving ? "Збереження..." : "Зберегти"}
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
            {sortError && (
                <p className="admin-form-error" role="alert">
                    {sortError}
                </p>
            )}
            <div className="admin-categories-list">
                {categories.length === 0 ? (
                    <p className="admin-empty">
                        Категорій поки немає
                    </p>
                ) : (
                    categories
                        .slice()
                        .sort((a, b) =>
                            a.sort_order - b.sort_order || a.id - b.id
                        )
                        .map((category) => (
                            <div
                                className="admin-category-row"
                                key={category.id}
                            >
                                <div className="admin-category-image">
                                    {getCategoryImageUrl(category.image) ? (
                                        <img
                                            src={getCategoryImageUrl(category.image)!}
                                            alt={category.name}
                                            onClick={() =>
                                                setPreviewImage(getCategoryImageUrl(category.image))
                                            }
                                        />
                                    ) : (
                                        <span>Немає фото</span>
                                    )}
                                </div>
                                <div className="admin-category-info">
                                    <strong>{category.name}</strong>

                                    <div className="admin-category-sort">
                                        <span>Позиція:</span>

                                        <button
                                            type="button"
                                            className="admin-category-sort-button"
                                            onClick={() => handleSortOrderChange(category, -1)}
                                            disabled={
                                                pendingSortIds.has(category.id) ||
                                                category.sort_order <= 0
                                            }
                                            aria-label="Зменшити позицію"
                                        >
                                            −
                                        </button>

                                        <strong>{category.sort_order}</strong>

                                        <button
                                            type="button"
                                            className="admin-category-sort-button"
                                            onClick={() => handleSortOrderChange(category, 1)}
                                            disabled={pendingSortIds.has(category.id)}
                                            aria-label="Збільшити позицію"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>

                                <span
                                    className={
                                        category.is_active
                                            ? "admin-status active"
                                            : "admin-status inactive"
                                    }
                                >
                                    {category.is_active
                                        ? "Активна"
                                        : "Неактивна"}
                                </span>

                                <div className="admin-category-actions">
                                    <button
                                        onClick={() => openEditForm(category)}
                                    >
                                        Редагувати
                                    </button>

                                    {category.is_active ? (
                                        <button onClick={() => setCategoryToDeactivate(category)}>
                                            Деактивувати
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => handleActivate(category)}
                                            disabled={pendingActivationIds.has(category.id)}
                                        >
                                            {pendingActivationIds.has(category.id)
                                                ? "Активація..."
                                                : "Активувати"}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))
                )}
            </div>
            {previewImage && (
                <div
                    className="admin-image-lightbox"
                    onClick={() => setPreviewImage(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Перегляд фото"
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
                        alt="Перегляд фото у повному розмірі"
                        onClick={event => event.stopPropagation()}
                    />
                </div>
            )}
            {categoryToDeactivate && (
                <div className="admin-modal-overlay">
                    <div
                        className="admin-confirm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="deactivate-title"
                    >
                        <h2 id="deactivate-title">Деактивація категорії</h2>

                        <p>
                            Ви справді хочете деактивувати категорію
                            <strong> «{categoryToDeactivate.name}»</strong>?
                        </p>

                        <p className="admin-modal-description">
                            Категорія перестане відображатися у публічному каталозі.
                            Її можна буде активувати повторно.
                        </p>

                        <div className="admin-form-actions">
                            <button
                                className="admin-primary-button"
                                onClick={handleDeactivate}
                                disabled={isDeactivating}
                            >
                                {isDeactivating ? "Деактивація..." : "Деактивувати"}
                            </button>

                            <button
                                className="admin-secondary-button"
                                onClick={() => setCategoryToDeactivate(null)}
                                disabled={isDeactivating}
                            >
                                Скасувати
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    )
}

