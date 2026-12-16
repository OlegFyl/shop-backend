
import "./CheckoutPage.css"
import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { API_URL } from "../services/api"
import AdminSelect from "../components/AdminSelect"

import {
    type CartItem,
    getFinalPrice,
    hasActiveDiscount
} from "../utils/productPricing"

import {
    searchCities,
    searchWarehouses,
    type CitySearchResult,
    type WarehouseSearchResult
} from "../services/deliveryApi"

import {
    createOrder,
    type CreateOrderData
} from "../services/ordersApi"



interface CheckoutPageProps {
    totalPrice: number
    cartCount: number
    cart: CartItem[]
    onRemove: (item: CartItem["product"]) => void
    onClearCart: () => void
}


type ContactMethod =
    | "telegram"
    | "instagram"
    | "viber"
    | "phone"
    | "other"


type DeliveryProvider = "nova_poshta" | "ukrposhta"

type DeliveryType = "warehouse" | "postomat"


export default function CheckoutPage({
    totalPrice,
    cartCount,
    cart,
    onRemove,
    onClearCart
}: CheckoutPageProps) {

    const [contactMethod, setContactMethod] =
        useState<ContactMethod>("telegram")
    const [contactValue, setContactValue] = useState("")
    const contactLabels: Record<ContactMethod, string> = {
        telegram: "Ваш Telegram",
        instagram: "Ваш Instagram",
        viber: "Номер Viber",
        phone: "Номер телефону",
        other: "Ваші контактні дані"
    }

    const contactPlaceholders: Record<ContactMethod, string> = {
        telegram: "@username",
        instagram: "@username або посилання на профіль",
        viber: "+380...",
        phone: "+380...",
        other: "Вкажіть зручний спосіб зв'язку"
    }

    const [recipientName, setRecipientName] = useState("")
    const [recipientPhone, setRecipientPhone] = useState("")
    const [deliveryProvider, setDeliveryProvider] =
        useState<DeliveryProvider>("nova_poshta")
    const [comment, setComment] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitError, setSubmitError] = useState("")
    const [submitSuccess, setSubmitSuccess] = useState(false)
    const [ukrposhtaAddress, setUkrposhtaAddress] = useState("")
    const [ukrposhtaPostalCode, setUkrposhtaPostalCode] = useState("")
    const [deliveryType, setDeliveryType] =
        useState<DeliveryType>("warehouse")

    const [citySearch, setCitySearch] = useState("")
    const [cities, setCities] = useState<CitySearchResult[]>([])
    const [selectedCity, setSelectedCity] =
        useState<CitySearchResult | null>(null)

    const [isCitiesLoading, setIsCitiesLoading] = useState(false)
    const [cityError, setCityError] = useState("")
    const [warehouseSearch, setWarehouseSearch] = useState("")
    const [warehouses, setWarehouses] = useState<WarehouseSearchResult[]>([])
    const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseSearchResult | null>(null)
    const [isWarehousesLoading, setIsWarehousesLoading] = useState(false)
    const [warehouseError, setWarehouseError] = useState("")

    useEffect(() => {
        const value = citySearch.trim()
        if (selectedCity?.name_uk === value) {
            return
        }
        let cancelled = false

        if (value.length < 2) {
            return
        }

        const timer = setTimeout(async () => {
            setIsCitiesLoading(true)
            setCityError("")

            try {
                const result = await searchCities(value)

                if (!cancelled) {
                    setCities(result)
                }
            } catch {
                if (!cancelled) {
                    setCityError("Не вдалося знайти населені пункти")
                    setCities([])
                }
            } finally {
                if (!cancelled) {
                    setIsCitiesLoading(false)
                }
            }
        }, 500)

        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [citySearch, selectedCity])

    useEffect(() => {
        const value = warehouseSearch.trim()

        if (
            deliveryProvider !== "nova_poshta" ||
            !selectedCity ||
            value.length < 1
        ) {
            return
        }

        let cancelled = false

        const timer = setTimeout(async () => {
            setIsWarehousesLoading(true)
            setWarehouseError("")

            try {
                const result = await searchWarehouses(
                    selectedCity.ref,
                    value,
                    1,
                    15
                )

                if (!cancelled) {
                    setWarehouses(result)
                }
            } catch {
                if (!cancelled) {
                    setWarehouseError("Не вдалося знайти відділення")
                    setWarehouses([])
                }
            } finally {
                if (!cancelled) {
                    setIsWarehousesLoading(false)
                }
            }
        }, 500)

        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [warehouseSearch, selectedCity, deliveryProvider])

    const buildOrderData = (): CreateOrderData | null => {
        if (!selectedCity || cart.length === 0) {
            return null
        }

        if (
            deliveryProvider === "nova_poshta" &&
            !selectedWarehouse
        ) {
            return null
        }

        if (
            deliveryProvider === "ukrposhta" &&
            (!ukrposhtaAddress.trim() || !ukrposhtaPostalCode.trim())
        ) {
            return null
        }

        return {
            items: cart.map((item) => ({
                product_id: item.product.id,
                quantity: item.quantity,
            })),
            delivery: {
                delivery_provider: deliveryProvider,
                delivery_type: deliveryType,
                city_ref: selectedCity.ref,
                city_name: selectedCity.name_uk,
                warehouse_ref:
                    deliveryProvider === "nova_poshta"
                        ? selectedWarehouse!.ref
                        : null,
                warehouse_name:
                    deliveryProvider === "nova_poshta"
                        ? selectedWarehouse!.description
                        : ukrposhtaAddress.trim(),
                postal_code:
                    deliveryProvider === "ukrposhta"
                        ? ukrposhtaPostalCode.trim()
                        : null,
                recipient_name: recipientName.trim(),
                recipient_phone: recipientPhone.trim(),
            },
            comment: comment.trim() || null,
            contact_method: contactMethod,
            contact_value: contactValue.trim(),
        }
    }
    const handleSubmit = async () => {
        setSubmitError("")
        setSubmitSuccess(false)

        if (isSubmitting) return

        if (cart.length === 0) {
            setSubmitError("Ваш кошик порожній")
            return
        }

        if (!contactValue.trim()) {
            setSubmitError("Вкажіть контактні дані")
            return
        }

        if (!recipientName.trim() || !recipientPhone.trim()) {
            setSubmitError("Заповніть дані отримувача")
            return
        }

        if (!selectedCity) {
            setSubmitError("Оберіть населений пункт")
            return
        }

        if (
            deliveryProvider === "nova_poshta" &&
            !selectedWarehouse
        ) {
            setSubmitError("Оберіть відділення або поштомат")
            return
        }

        if (
            deliveryProvider === "ukrposhta" &&
            (!ukrposhtaAddress.trim() || !ukrposhtaPostalCode.trim())
        ) {
            setSubmitError("Вкажіть адресу та поштовий індекс Укрпошти")
            return
        }

        const orderData = buildOrderData()

        if (!orderData) {
            setSubmitError("Не вдалося підготувати дані замовлення")
            return
        }

        setIsSubmitting(true)

        try {
            await createOrder(orderData)
            onClearCart()
            setSubmitSuccess(true)
        } catch (error) {
            setSubmitError(
                error instanceof Error
                    ? error.message
                    : "Не вдалося оформити замовлення"
            )
        } finally {
            setIsSubmitting(false)
        }
    }


    const getProductImage = (item: CartItem) => {
        const mainImage = item.product.images.find(
            (image) => image.is_main
        )

        return mainImage?.image_url
            ? `${API_URL}/${mainImage.image_url.replace(/^\/+/, "")}`
            : null
    }


    return (
        <main className="checkout-page">
            <div className="checkout-container">
                <h1>Оформлення замовлення</h1>

                <p className="checkout-subtitle">
                    Заповніть дані для оформлення вашого замовлення
                </p>

                <p className="checkout-payment-notice">
                    Після оформлення замовлення адміністратор зв’яжеться з вами,
                    щоб узгодити деталі та спосіб оплати.
                </p>

                <div className="checkout-content">
                    <section className="checkout-form-section">
                        <h2>Контактні дані</h2>

                        <div className="checkout-field">
                            <label htmlFor="contact-method">
                                Спосіб зв'язку
                            </label>

                            <AdminSelect
                                id="contact-method"
                                value={contactMethod}
                                onChange={(value) => setContactMethod(value as ContactMethod)}
                                options={[
                                    { value: "telegram", label: "Telegram" },
                                    { value: "instagram", label: "Instagram" },
                                    { value: "viber", label: "Viber" },
                                    { value: "phone", label: "Телефон" },
                                    { value: "other", label: "Інший спосіб" },
                                ]}
                            />
                        </div>

                        <div className="checkout-field">
                            <label htmlFor="contact-value">
                                {contactLabels[contactMethod]}
                            </label>

                            <input
                                id="contact-value"
                                type="text"
                                value={contactValue}
                                onChange={(event) => setContactValue(event.target.value)}
                                placeholder={contactPlaceholders[contactMethod]}
                                required
                            />
                        </div>


                        <h2>Дані отримувача</h2>

                        <div className="checkout-field">
                            <label htmlFor="recipient-name">
                                Ім'я та прізвище отримувача
                            </label>

                            <input
                                id="recipient-name"
                                type="text"
                                value={recipientName}
                                onChange={(event) => setRecipientName(event.target.value)}
                                placeholder="Введіть ім'я та прізвище"
                                required
                            />
                        </div>

                        <div className="checkout-field">
                            <label htmlFor="recipient-phone">
                                Номер телефону отримувача
                            </label>

                            <input
                                id="recipient-phone"
                                type="tel"
                                value={recipientPhone}
                                onChange={(event) => setRecipientPhone(event.target.value)}
                                placeholder="+380..."
                                required
                            />
                        </div>


                        <h2>Спосіб доставки</h2>

                        {/* Служба доставки */}

                        <div className="checkout-field">
                            <label htmlFor="delivery-provider">
                                Служба доставки
                            </label>

                            <AdminSelect
                                id="delivery-provider"
                                value={deliveryProvider}
                                onChange={(value) => {
                                    setDeliveryProvider(value as DeliveryProvider)
                                    setDeliveryType("warehouse")
                                    setSelectedWarehouse(null)
                                    setWarehouseSearch("")
                                    setWarehouses([])
                                    setWarehouseError("")
                                    setIsWarehousesLoading(false)
                                }}
                                options={[
                                    { value: "nova_poshta", label: "Нова пошта" },
                                    { value: "ukrposhta", label: "Укрпошта" },
                                ]}
                            />
                        </div>

                        {/* Тип доставки */}

                        {deliveryProvider === "nova_poshta" && (
                            <div className="checkout-field">
                                <label htmlFor="delivery-type">
                                    Тип доставки
                                </label>

                                <AdminSelect
                                    id="delivery-type"
                                    value={deliveryType}
                                    onChange={(value) =>
                                        setDeliveryType(value as DeliveryType)
                                    }
                                    options={[
                                        { value: "warehouse", label: "Відділення" },
                                        { value: "postomat", label: "Поштомат" },
                                    ]}
                                />
                            </div>
                        )}

                        {/* Населённый пункт */}

                        <div className="checkout-field">
                            <label htmlFor="city-search">
                                Населений пункт
                            </label>

                            <input
                                id="city-search"
                                type="text"
                                value={citySearch}
                                onChange={(event) => {
                                    const value = event.target.value
                                    setCitySearch(value)
                                    setCities([])
                                    setCityError("")
                                    setIsCitiesLoading(false)
                                    setSelectedCity(null)
                                    setSelectedWarehouse(null)
                                    setWarehouseSearch("")
                                    setWarehouses([])
                                    setWarehouseError("")
                                    setIsWarehousesLoading(false)
                                    setUkrposhtaAddress("")
                                    setUkrposhtaPostalCode("")
                                }}
                                placeholder="Введіть назву міста або населеного пункту"
                                autoComplete="off"
                            />

                            {isCitiesLoading && (
                                <p className="checkout-hint">
                                    Пошук населених пунктів...
                                </p>
                            )}

                            {cityError && (
                                <p className="checkout-error">
                                    {cityError}
                                </p>
                            )}

                            {!isCitiesLoading &&
                                cities.length > 0 &&
                                !selectedCity && (
                                    <div className="city-search-results">
                                        {cities.map((city) => (
                                            <button
                                                type="button"
                                                key={city.ref}
                                                className="city-search-option"
                                                onClick={() => {
                                                    setSelectedCity(city)
                                                    setCitySearch(city.name_uk)
                                                    setCities([])
                                                    setCityError("")
                                                    setSelectedWarehouse(null)
                                                    setWarehouseSearch("")
                                                    setWarehouses([])
                                                    setWarehouseError("")
                                                    setIsWarehousesLoading(false)
                                                }}
                                            >
                                                <span>{city.name_uk}</span>
                                                <small>
                                                    {city.settlement_type_uk}, {city.area_uk}
                                                </small>
                                            </button>
                                        ))}
                                    </div>
                                )}

                            {selectedCity && (
                                <p className="checkout-hint">
                                    Обрано: {selectedCity.name_uk}, {selectedCity.area_uk}
                                </p>
                            )}
                        </div>

                        {/* Відділення Нової пошти */}

                        {deliveryProvider === "nova_poshta" && selectedCity && (
                            <div className="checkout-field">
                                <label htmlFor="warehouse-search">
                                    Номер або назва відділення
                                </label>

                                <input
                                    id="warehouse-search"
                                    type="text"
                                    value={warehouseSearch}
                                    onChange={(event) => {
                                        setWarehouseSearch(event.target.value)
                                        setSelectedWarehouse(null)
                                        setWarehouses([])
                                        setWarehouseError("")
                                        setIsWarehousesLoading(false)
                                    }}
                                    placeholder="Наприклад, 15 або Центральна"
                                    autoComplete="off"
                                />

                                {isWarehousesLoading && (
                                    <p className="checkout-hint">
                                        Пошук відділень...
                                    </p>
                                )}

                                {warehouseError && (
                                    <p className="checkout-error">
                                        {warehouseError}
                                    </p>
                                )}

                                {!isWarehousesLoading &&
                                    warehouses.length > 0 &&
                                    !selectedWarehouse && (
                                        <div className="warehouse-search-results">
                                            {warehouses.map((warehouse) => (
                                                <button
                                                    type="button"
                                                    key={warehouse.ref}
                                                    className="warehouse-search-option"
                                                    onClick={() => {
                                                        setSelectedWarehouse(warehouse)
                                                        setWarehouseSearch(warehouse.description)
                                                        setWarehouses([])
                                                    }}
                                                >
                                                    <span>{warehouse.description}</span>
                                                    <small>{warehouse.short_address}</small>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                {selectedWarehouse && (
                                    <p className="checkout-hint">
                                        Обрано: {selectedWarehouse.description}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Адреса Укрпошти */}

                        {deliveryProvider === "ukrposhta" && selectedCity && (
                            <>
                                <div className="checkout-field">
                                    <label htmlFor="ukrposhta-address">
                                        Адреса відділення Укрпошти
                                    </label>

                                    <input
                                        id="ukrposhta-address"
                                        type="text"
                                        value={ukrposhtaAddress}
                                        onChange={(event) =>
                                            setUkrposhtaAddress(event.target.value)
                                        }
                                        placeholder="Введіть адресу відділення"
                                        required
                                    />
                                </div>

                                <div className="checkout-field">
                                    <label htmlFor="ukrposhta-postal-code">
                                        Поштовий індекс
                                    </label>

                                    <input
                                        id="ukrposhta-postal-code"
                                        type="text"
                                        value={ukrposhtaPostalCode}
                                        onChange={(event) =>
                                            setUkrposhtaPostalCode(event.target.value)
                                        }
                                        placeholder="Наприклад, 01001"
                                        required
                                    />
                                </div>
                            </>
                        )}

                        <div className="checkout-comment-section">
                            <h2>Коментар до замовлення</h2>

                            <div className="checkout-field checkout-comment-field">
                                <label htmlFor="order-comment">
                                    Коментар (необов'язково)
                                </label>

                                <textarea
                                    id="order-comment"
                                    value={comment}
                                    onChange={(event) => setComment(event.target.value)}
                                    placeholder="Додаткова інформація до замовлення..."
                                    maxLength={1000}
                                    rows={3}
                                />
                            </div>

                        </div>
                    </section>

                    <div className="checkout-order-column">
                        <aside className="checkout-summary">
                            <h2>Ваше замовлення</h2>

                            <p>Кількість товарів: {cartCount}</p>

                            {cart.map((item) => (
                                <div
                                    className="checkout-summary-item"
                                    key={item.product.id}
                                >
                                    <div className="checkout-summary-image">
                                        {getProductImage(item) ? (
                                            <img
                                                src={getProductImage(item)!}
                                                alt={item.product.name}
                                            />
                                        ) : (
                                            <div className="checkout-image-placeholder">
                                                Фото відсутнє
                                            </div>
                                        )}
                                    </div>

                                    <div className="checkout-summary-info">
                                        <h3>{item.product.name}</h3>
                                        <p>Кількість: {item.quantity}</p>
                                        <div className="checkout-item-prices">
                                            {hasActiveDiscount(item.product) && (
                                                <>
                                                    <del className="checkout-item-old-price">
                                                        {(
                                                            Number(item.product.price) * item.quantity
                                                        ).toLocaleString("uk-UA")} грн
                                                    </del>

                                                    <span className="checkout-item-discount">
                                                        −{Number(item.product.discount_percent)}%
                                                    </span>
                                                </>
                                            )}

                                            <strong className="checkout-item-current-price">
                                                {(
                                                    Number(getFinalPrice(item.product)) * item.quantity
                                                ).toLocaleString("uk-UA")} грн
                                            </strong>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="checkout-remove-button"
                                        onClick={() => onRemove(item.product)}
                                        aria-label={`Видалити ${item.product.name}`}
                                        title="Видалити товар"
                                    >
                                        ×
                                    </button>
                                </div>
                            ))}

                            <div className="checkout-summary-total">
                                <span>Разом:</span>

                                <strong>
                                    {totalPrice.toLocaleString("uk-UA")} грн
                                </strong>
                            </div>
                            {submitError && (
                                <p className="checkout-error">
                                    {submitError}
                                </p>
                            )}

                            {submitSuccess && (
                                <p className="checkout-success">
                                    Замовлення успішно оформлено!
                                </p>
                            )}

                        </aside>
                        <button
                            type="button"
                            className="checkout-submit-button"
                            onClick={handleSubmit}
                            disabled={isSubmitting || submitSuccess}
                        >
                            {isSubmitting
                                ? "Оформлення..."
                                : submitSuccess
                                    ? "Замовлення оформлено"
                                    : "Підтвердити замовлення"}
                        </button>
                        <p className="checkout-privacy-notice">
                            Дані використовуються для оформлення та доставки замовлення.
                            Деталі — у{" "}
                            <Link to="/information/privacy-policy">
                                Політиці конфіденційності
                            </Link>.
                        </p>
                    </div>
                </div>
            </div>
        </main >
    )
}
