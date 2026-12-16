import {
  getCurrentUser,
  isUserAuthenticated,
  type CurrentUser,
} from "./services/authApi"

import { useState, useEffect, useLayoutEffect, useRef } from "react"
import { CheckCircle, Search, X } from "lucide-react"

import Header from "./components/Header"
import CartDrawer from "./components/CartDrawer"
import Footer from "./components/Footer"
import GuestOnlyRoute from "./components/GuestOnlyRoute"
import {
  Routes,
  Route,
  useLocation,
  useNavigate,
  useNavigationType
} from "react-router-dom"
import HomePage from "./pages/HomePage"
import CatalogPage from "./pages/CatalogPage"
import ProductPage from "./pages/ProductPage"
import AdminLogin from "./pages/AdminLogin"
import AdminProtectedRoute from "./components/AdminProtectedRoute"
import AdminLayout from "./components/AdminLayout"
import AdminDashboard from "./pages/AdminDashboard"
import AdminCategories from "./pages/AdminCategories"
import AdminProducts from "./pages/AdminProducts"
import MobileBottomNav from "./components/MobileBottomNav"
import LoginPage from "./pages/LoginPage"
import RegisterPage from "./pages/RegisterPage"
import ResetPasswordPage from "./pages/ResetPasswordPage"
import UserProtectedRoute from "./components/UserProtectedRoute"
import ProfilePage from "./pages/ProfilePage"
import CheckoutPage from "./pages/CheckoutPage"
import AdminOrders from "./pages/AdminOrders"
import AdminUsers from "./pages/AdminUsers"
import InformationPage from "./pages/InformationPage"
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage"


import { type CartItem, getFinalPrice } from "./utils/productPricing"

import {
  getProducts,
  getFeaturedProducts,
  getProductById,
  type Product
} from "./services/api"

const PRODUCTS_PER_PAGE = 8


function AdminLoginRoute() {
  const navigate = useNavigate()

  return (
    <AdminLogin
      onLoginSuccess={() => navigate("/admin")}
    />
  )
}



function App() {

  // Состояния товаров
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  // Свайп вправо от левого края для возврата назад на мобильных
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    function handleTouchStart(event: TouchEvent) {
      if (window.innerWidth > 600) return
      if (document.body.classList.contains("image-view-open")) return

      const touch = event.touches[0]

      // Начало жеста только у левого края экрана
      if (touch.clientX <= 25) {
        touchStart.current = {
          x: touch.clientX,
          y: touch.clientY,
        }
      } else {
        touchStart.current = null
      }
    }

    function handleTouchEnd(event: TouchEvent) {
      if (!touchStart.current) return

      const touch = event.changedTouches[0]
      const deltaX = touch.clientX - touchStart.current.x
      const deltaY = Math.abs(touch.clientY - touchStart.current.y)

      touchStart.current = null

      // Достаточное горизонтальное движение без заметной вертикальной прокрутки
      if (deltaX < 70 || deltaY > 80) return

      // Не вмешиваемся в свайпы галереи товара
      const target = event.target
      if (
        target instanceof Element &&
        target.closest(".product-main-wrapper, .image-modal")
      ) {
        return
      }

      // Возвращаемся только при наличии предыдущей записи внутри приложения
      const historyIndex = window.history.state?.idx

      if (typeof historyIndex === "number" && historyIndex > 0) {
        navigate(-1)
      }
    }

    function handleTouchCancel() {
      touchStart.current = null
    }

    window.addEventListener("touchstart", handleTouchStart, { passive: true })
    window.addEventListener("touchend", handleTouchEnd, { passive: true })
    window.addEventListener("touchcancel", handleTouchCancel, { passive: true })

    return () => {
      window.removeEventListener("touchstart", handleTouchStart)
      window.removeEventListener("touchend", handleTouchEnd)
      window.removeEventListener("touchcancel", handleTouchCancel)
    }
  }, [navigate])

  const scrollPositions = useRef<Map<string, number>>(new Map())

  useLayoutEffect(() => {
    const positions = scrollPositions.current

    // На компьютере ничего не меняем
    if (window.innerWidth > 600) return

    if (navigationType === "POP") {
      // Возвращаем сохранённую позицию при переходе назад/вперёд
      const savedPosition = positions.get(location.key)

      window.scrollTo(0, savedPosition ?? 0)
    } else {
      // При обычном переходе открываем страницу сверху
      window.scrollTo(0, 0)
    }

    return () => {
      // Сохраняем позицию текущей страницы перед уходом
      positions.set(location.key, window.scrollY)
    }
  }, [location.key, navigationType])

  // Авторизация покупателя
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true)

  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false)
  const isAdminRoute = location.pathname.startsWith("/admin")
  const [products, setProducts] = useState<Product[]>([])
  const [showAllProducts, setShowAllProducts] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadProductsVersion, setReloadProductsVersion] = useState(0)
  const [searchValue, setSearchValue] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  function handleSearchChange(value: string) {
    setSearchValue(value)
    setCurrentPage(0)
    setIsLoading(true)
    setError(null)
  }

  const [error, setError] = useState<string | null>(null)

  //Пагинация товаров
  const [currentPage, setCurrentPage] = useState(0)
  const [hasNextPage, setHasNextPage] = useState(false)

  // Состояния корзины
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const savedCart = localStorage.getItem("naya_cart")

      return savedCart ? JSON.parse(savedCart) as CartItem[] : []
    } catch {
      return []
    }
  })
  const initialCartRef = useRef(cart)

  useEffect(() => {
    localStorage.setItem("naya_cart", JSON.stringify(cart))
  }, [cart])

  // Синхронизация корзины с актуальными остатками на сервере
  useEffect(() => {
    let isCancelled = false
    const cartAtStartup = initialCartRef.current

    async function syncCartStock() {
      if (cartAtStartup.length === 0) return

      const stockResults = await Promise.all(
        cartAtStartup.map(async (cartItem) => {
          try {
            const freshProduct = await getProductById(
              cartItem.product.id
            )

            return {
              productId: cartItem.product.id,
              stock: freshProduct.stock
            }
          } catch {
            // При ошибке запроса оставляем товар без изменений
            return null
          }
        })
      )

      if (isCancelled) return

      const stockMap = new Map(
        stockResults
          .filter((item) => item !== null)
          .map((item) => [item.productId, item.stock])
      )

      setCart((prevCart) =>
        prevCart.flatMap((cartItem) => {
          const actualStock = stockMap.get(cartItem.product.id)

          // Если не удалось получить остаток — оставляем товар
          if (actualStock === undefined) {
            return [cartItem]
          }

          // Если товара больше нет — убираем его
          if (actualStock <= 0) {
            return []
          }

          return [{
            ...cartItem,
            product: {
              ...cartItem.product,
              stock: actualStock
            },
            quantity: Math.min(
              cartItem.quantity,
              actualStock
            )
          }]
        })
      )
    }

    syncCartStock()

    return () => {
      isCancelled = true
    }
  }, [])


  const [isCartOpen, setIsCartOpen] = useState(false)

  // Состояние уведомления
  const [notification, setNotification] = useState<{
    message: string
    id: number
  } | null>(null)


  // Загрузка товаров
  function retryLoadProducts() {
    setIsLoading(true)
    setError(null)
    setReloadProductsVersion(version => version + 1)
  }


  // Первоначальная загрузка товаров
  useEffect(() => {
    if (isAdminRoute) return

    let cancelled = false

    const request = showAllProducts
      ? getProducts(
          PRODUCTS_PER_PAGE + 1,
          currentPage * PRODUCTS_PER_PAGE,
          debouncedSearch
        ).then(data => ({
          products: data.slice(0, PRODUCTS_PER_PAGE),
          hasNextPage: data.length > PRODUCTS_PER_PAGE,
        }))
      : getFeaturedProducts(PRODUCTS_PER_PAGE).then(data => ({
          products: data,
          hasNextPage: false,
        }))

    request
      .then(({ products: nextProducts, hasNextPage: nextHasNextPage }) => {
        if (cancelled) return
        setError(null)
        setProducts(nextProducts)
        setHasNextPage(nextHasNextPage)
      })
      .catch(error => {
        if (cancelled) return
        console.error("Помилка:", error)
        setError("Не вдалося завантажити товари. Спробуйте пізніше.")
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [currentPage, debouncedSearch, isAdminRoute, reloadProductsVersion, showAllProducts])

  async function handleUserLogin() {
    try {
      const user = await getCurrentUser()
      setCurrentUser(user)
    } catch (error) {
      console.error("Не вдалося отримати дані користувача:", error)
      setCurrentUser(null)
    }
  }

  function handleProfileUpdate(user: CurrentUser) {
    setCurrentUser(user)
  }

  function handleUserLogout() {
    setCurrentUser(null)
  }

  // Добавление товара в корзину
  function addToCart(item: Product) {
    if (item.stock <= 0) {
      setNotification({
        message: "Товару немає в наявності",
        id: Date.now()
      })
      return
    }

    setCart((prevCart) => {
      console.log("Товар:", item.name)
      console.log("Залишок stock:", item.stock)
      console.log("Тип stock:", typeof item.stock)
      const foundItem = prevCart.find(
        (cartItem) => cartItem.product.id === item.id
      )

      if (foundItem) {
        if (foundItem.quantity >= item.stock) {
          setNotification({
            message: "Доступна кількість товару вже в кошику",
            id: Date.now()
          })
          return prevCart
        }

        return prevCart.map((cartItem) =>
          cartItem.product.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem
        )
      }

      return [...prevCart, { product: item, quantity: 1 }]
    })

    setNotification({
      message: `${item.name} додано до кошика`,
      id: Date.now()
    })
  }


  // Восстановление сессии покупателя при запуске приложения
  useEffect(() => {
    let isCancelled = false

    async function restoreUserSession() {
      // Административную авторизацию не затрагиваем
      if (isAdminRoute) {
        setIsAuthLoading(false)
        return
      }
      setIsAuthLoading(true)

      // Если токенов нет, пользователь не авторизован
      if (!isUserAuthenticated()) {
        setCurrentUser(null)
        setIsAuthLoading(false)
        return
      }

      try {
        // Получаем актуальные данные покупателя
        const user = await getCurrentUser()

        if (!isCancelled) {
          setCurrentUser(user)
        }
      } catch (error) {
        console.error("Помилка відновлення сесії:", error)

        if (!isCancelled) {
          setCurrentUser(null)
        }
      } finally {
        if (!isCancelled) {
          setIsAuthLoading(false)
        }
      }
    }

    restoreUserSession()

    return () => {
      isCancelled = true
    }
  }, [isAdminRoute])

  // Удаление товара из корзины
  function removeFromCart(item: Product) {
    setCart((prevCart) =>
      prevCart.filter(
        (cartItem) => cartItem.product.id !== item.id
      )
    )
  }


  function clearCart() {
    setCart([])
  }



  // Уменьшение количества товара
  function decreaseQuantity(item: Product) {
    const foundItem = cart.find(
      (cartItem) => cartItem.product.id === item.id
    )

    if (foundItem && foundItem.quantity > 1) {
      setCart(cart.map((cartItem) =>
        cartItem.product.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity - 1 }
          : cartItem
      ))
    } else {
      setCart(cart.filter(
        (cartItem) => cartItem.product.id !== item.id
      ))
    }
  }



  function increaseQuantity(item: Product) {
    const foundItem = cart.find(
      (cartItem) => cartItem.product.id === item.id
    )

    if (!foundItem) return

    if (foundItem.quantity >= foundItem.product.stock) {
      setNotification({
        message: "Доступна кількість товару вже в кошику",
        id: Date.now()
      })
      return
    }

    setCart((prevCart) =>
      prevCart.map((cartItem) =>
        cartItem.product.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      )
    )
  }


  // Общая стоимость корзины
  const totalPrice = cart.reduce(
    (total, item) => {
      const finalPrice = Number(getFinalPrice(item.product))

      return total + (finalPrice * item.quantity)
    },
    0
  )


  // Управление уведомлениями
  useEffect(() => {
    if (!notification) return

    const timer = setTimeout(() => {
      setNotification(null)
    }, 2800)

    return () => clearTimeout(timer)

  }, [notification])
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchValue.trim())
    }, 500)

    return () => clearTimeout(timer)
  }, [searchValue])


  return (
    <>
      {!isAdminRoute && location.pathname !== "/" && (
        <Header
          cartCount={cart.reduce(
            (total, item) => total + item.quantity,
            0
          )}
          onCartClick={() => setIsCartOpen(true)}
          searchValue={searchValue}
          onSearchChange={handleSearchChange}
        />
      )}
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              products={products}
              isLoading={isLoading}
              error={error}
              searchValue={searchValue}
              hasNextPage={hasNextPage}
              currentPage={currentPage}
              onRetry={retryLoadProducts}
              onAdd={addToCart}
              onNextPage={() => {
                setIsLoading(true)
                setError(null)
                setCurrentPage(page => page + 1)
              }}
              onPreviousPage={() => {
                setIsLoading(true)
                setError(null)
                setCurrentPage(page => page - 1)
              }}
              showAllProducts={showAllProducts}
              onToggleProducts={(showAll) => {
                setIsLoading(true)
                setError(null)
                setCurrentPage(0)
                setShowAllProducts(showAll)
              }}
              cartCount={cart.reduce(
                (total, item) => total + item.quantity,
                0
              )}
              onCartClick={() => setIsCartOpen(true)}
              onSearchChange={handleSearchChange}
            />
          }
        />
        <Route
          path="/catalog"
          element={
            <CatalogPage
              onAdd={addToCart}
              searchValue={searchValue}
              onSearchChange={handleSearchChange}
            />
          }
        />
        <Route
          path="/information"
          element={<InformationPage />}
        />
        <Route
          path="/information/privacy-policy"
          element={<PrivacyPolicyPage />}
        />

        <Route
          path="/admin/login"
          element={<AdminLoginRoute />}
        />

        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminLayout />
            </AdminProtectedRoute>
          }
        >
          <Route
            index
            element={<AdminDashboard />}
          />
          <Route
            path="categories"
            element={<AdminCategories />}
          />

          <Route
            path="products"
            element={<AdminProducts />}
          />

          <Route path="orders" element={<AdminOrders />} />

          <Route path="users" element={<AdminUsers />} />



        </Route>


        <Route
          path="/product/:productId"
          element={<ProductPage onAdd={addToCart} />}
        />
        <Route
          path="/profile"
          element={
            <UserProtectedRoute
              currentUser={currentUser}
              isAuthLoading={isAuthLoading}
            >
              <ProfilePage
                currentUser={currentUser!}
                onProfileUpdate={handleProfileUpdate}
                onLogout={handleUserLogout}
              />
            </UserProtectedRoute>
          }
        />

        <Route
          path="/login"
          element={
            <GuestOnlyRoute
              currentUser={currentUser}
              isAuthLoading={isAuthLoading}
            >
              <LoginPage onLoginSuccess={handleUserLogin} />
            </GuestOnlyRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestOnlyRoute
              currentUser={currentUser}
              isAuthLoading={isAuthLoading}
            >
              <RegisterPage onLoginSuccess={handleUserLogin} />
            </GuestOnlyRoute>
          }
        />

        <Route
          path="/reset-password"
          element={<ResetPasswordPage />}
        />

        <Route
          path="/checkout"
          element={
            <UserProtectedRoute
              currentUser={currentUser}
              isAuthLoading={isAuthLoading}
            >
              <CheckoutPage
                totalPrice={totalPrice}
                cartCount={cart.reduce(
                  (total, item) => total + item.quantity,
                  0
                )}
                cart={cart}
                onRemove={removeFromCart}
                onClearCart={clearCart}
              />
            </UserProtectedRoute>
          }
        />

      </Routes>



      {!isAdminRoute && <Footer />}
      {!isAdminRoute && isMobileSearchOpen && (
        <div className="mobile-search-panel">
          <Search size={20} />

          <input
            type="text"
            placeholder="Пошук товарів"
            value={searchValue}
            onChange={event => handleSearchChange(event.target.value)}
            autoFocus
          />

          <button
            type="button"
            onClick={() => setIsMobileSearchOpen(false)}
            aria-label="Закрити пошук"
          >
            <X size={20} />
          </button>
        </div>
      )}
      {!isAdminRoute && (
        <MobileBottomNav
          cartCount={cart.reduce(
            (total, item) => total + item.quantity,
            0
          )}
          onCartClick={() => setIsCartOpen(true)}
          onSearchClick={() => {
            setIsMobileSearchOpen(true)
            navigate("/catalog")
          }}
        />
      )}

      {!isAdminRoute && (
        <CartDrawer
          cart={cart}
          totalPrice={totalPrice}
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          onRemove={removeFromCart}
          onDecrease={decreaseQuantity}
          onIncrease={increaseQuantity}
          onCheckout={() => {
            setIsCartOpen(false)
            navigate("/checkout")
          }}
        />
      )}

      {!isAdminRoute && notification && (
        <div
          className="toast-notification"
          key={notification.id}
        >
          <CheckCircle size={20} />
          <span>{notification.message}</span>
        </div>
      )}
    </>
  )
}

export default App
