import Cart from './Cart'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import AuthPanel from './AuthPanel'
import AdminDashboard from './AdminDashboard'
import SellerDashboard from './SellerDashboard'
import { backend } from './backend'

const categories = [
  'All',
  "Women's Clothing",
  "Men's Clothing",
  "Kids' Clothing",
  'Ethnic Wear',
  'Western Wear',
  'Unisex Clothing',
]

const categoryItems = [
  { name: "Women's Clothing", image: 'photo-1483985988355-763728e1935b' },
  { name: "Men's Clothing", image: 'photo-1515886657613-9f3515b0c78f' },
  { name: "Kids' Clothing", image: 'photo-1503919005314-30d93d07d823' },
  { name: 'Ethnic Wear', image: 'photo-1610030469983-98e550d6193c' },
  { name: 'Western Wear', image: 'photo-1566174053879-31528523f8ae' },
  { name: 'Unisex Clothing', image: 'photo-1523398002811-999ca8dec234' },
]

function photo(id, width = 700) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`
}

function App() {
  const [category, setCategory] = useState('All')
  const [categoryPage, setCategoryPage] = useState('')
  const [brandFilter, setBrandFilter] = useState('All')
  const [sortOrder, setSortOrder] = useState('newest')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [search, setSearch] = useState('')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [detailQuantity, setDetailQuantity] = useState(1)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [cart, setCart] = useState(() => {
    try {
      const savedCart = localStorage.getItem('vendra_cart')
      const parsedCart = savedCart ? JSON.parse(savedCart) : []
      return Array.isArray(parsedCart) ? parsedCart : []
    } catch {
      return []
    }
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [homepageProducts, setHomepageProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authInitialMode, setAuthInitialMode] = useState('login')
  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)
  const [sellerStore, setSellerStore] = useState(null)
  const [sellerStoreLoading, setSellerStoreLoading] = useState(false)
  const [showSeller, setShowSeller] = useState(false)
  const [publicShops, setPublicShops] = useState([])
  const [shopsLoading, setShopsLoading] = useState(true)
  const [storefrontCode, setStorefrontCode] = useState('')
  const [storefront, setStorefront] = useState(null)
  const [storefrontProducts, setStorefrontProducts] = useState([])
  const [storefrontSearch, setStorefrontSearch] = useState('')
  const [storefrontCategory, setStorefrontCategory] = useState('All')
  const [storefrontLoading, setStorefrontLoading] = useState(false)
  useEffect(() => {
    try {
      localStorage.setItem('vendra_cart', JSON.stringify(cart))
    } catch (error) {
      console.error('Unable to save cart:', error)
    }
  }, [cart])

  // Load publicly approved seller stores.
  useEffect(() => {
    let active = true

    async function loadPublicShops() {
      setShopsLoading(true)

      try {
        const result = await backend
          .from('seller_stores')
          .select('store_name, slug, city, state, seller_code, description, logo_url, banner_url')
          .eq('status', 'active')

        if (result?.error) throw result.error

        if (active) {
          setPublicShops(result?.data || [])
        }
      } catch (error) {
        console.error('Unable to load public seller stores:', error)
        if (active) setPublicShops([])
      } finally {
        if (active) setShopsLoading(false)
      }
    }

    loadPublicShops()

    return () => {
      active = false
    }
  }, [])

  // Load real products for the public homepage.
  useEffect(() => {
    let active = true

    async function loadHomepageProducts() {
      setProductsLoading(true)
      setProductsError('')

      try {
        const [productResult, categoryResult] = await Promise.all([
          backend.from('products')
            .select('id, seller_store_id, category_id, name, description, brand, base_price, compare_at_price, created_at')
            .eq('is_active', true)
            .order('created_at', { ascending: false }),
          backend.from('categories')
            .select('id, name')
            .eq('is_active', true),
        ])

        if (productResult?.error) throw productResult.error
        if (categoryResult?.error) throw categoryResult.error

        const rows = productResult?.data || []
        const categories = categoryResult?.data || []

        if (rows.length === 0) {
          if (active) setHomepageProducts([])
          return
        }

        const productIds = rows.map(product => product.id)
        const storeIds = [...new Set(rows.map(product => product.seller_store_id))]
        const categoryIds = [...new Set(
          rows.map(product => product.category_id).filter(Boolean)
        )]

        const [storeResult, imageResult, variantResult] = await Promise.all([
          backend.from('seller_stores')
            .select('id, store_name, status')
            .in('id', storeIds)
            .eq('status', 'active'),
          backend.from('product_images')
            .select('id, product_id, image_url, display_order')
            .in('product_id', productIds)
            .order('display_order', { ascending: true }),
          backend.from('product_variants')
            .select('id, product_id, sku, size, color, price, stock_quantity')
            .in('product_id', productIds),
        ])

        if (storeResult?.error) throw storeResult.error
        if (imageResult?.error) throw imageResult.error
        if (variantResult?.error) throw variantResult.error

        const stores = storeResult?.data || []
        const images = imageResult?.data || []
        const variants = variantResult?.data || []

        const storeMap = new Map(stores.map(store => [store.id, store]))
        const categoryMap = new Map(categories.map(item => [item.id, item.name]))

        const mappedProducts = rows
          .filter(product => storeMap.has(product.seller_store_id))
          .map(product => {
            const productVariants = variants.filter(
              item => item.product_id === product.id
            )
            const productImages = images.filter(
              item => item.product_id === product.id
            )
            const variantPrices = productVariants
              .map(item => Number(item.price))
              .filter(price => Number.isFinite(price) && price > 0)

            const price = variantPrices.length
              ? Math.min(...variantPrices)
              : Number(product.base_price)

            return {
              ...product,
              shop: storeMap.get(product.seller_store_id).store_name,
              category: categoryMap.get(product.category_id) || '',
              images: productImages,
              image: productImages[0]?.image_url || '',
              variants: productVariants,
              price,
              brand: product.brand?.trim() || '',
            }
          })

        if (active) setHomepageProducts(mappedProducts)
      } catch (error) {
        console.error('Unable to load homepage products:', error)
        if (active) {
          setHomepageProducts([])
          setProductsError(error?.message || 'Unable to load products.')
        }
      } finally {
        if (active) setProductsLoading(false)
      }
    }

    loadHomepageProducts()

    return () => {
      active = false
    }
  }, [])

  // Track storefront URL changes.
  useEffect(() => {
    const syncStorefrontRoute = () => {
      const code = window.location.hash.startsWith('#shop/')
        ? decodeURIComponent(window.location.hash.slice(6)).trim().toUpperCase()
        : ''

      setStorefrontCode(code)
    }

    syncStorefrontRoute()
    window.addEventListener('hashchange', syncStorefrontRoute)

    return () => window.removeEventListener('hashchange', syncStorefrontRoute)
  }, [])

  // Load a public seller storefront and its active products.
  useEffect(() => {
    const code = storefrontCode

    if (!code) {
      setStorefront(null)
      setStorefrontProducts([])
      setStorefrontLoading(false)
      return
    }

    let active = true

    async function loadStorefront() {
      setStorefrontLoading(true)
      setStorefront(null)
      setStorefrontProducts([])

      try {
        const storeResult = await backend
          .from('seller_stores')
          .select('id, store_name, seller_code, slug, description, logo_url, banner_url, city, state')
          .eq('seller_code', code)
          .eq('status', 'active')
          .maybeSingle()

        if (storeResult?.error) throw storeResult.error

        if (!storeResult?.data) {
          if (active) setStorefront(null)
          return
        }

        const store = storeResult.data

        const productResult = await backend
          .from('products')
          .select('id, name, slug, description, brand, base_price, compare_at_price, created_at')
          .eq('seller_store_id', store.id)
          .eq('is_active', true)
          .order('created_at', { ascending: false })

        if (productResult?.error) throw productResult.error

        const productRows = productResult?.data || []
        const productIds = productRows.map(product => product.id)

        let images = []
        let variants = []

        if (productIds.length > 0) {
          const [imageResult, variantResult] = await Promise.all([
            backend
              .from('product_images')
              .select('id, product_id, image_url, display_order')
              .in('product_id', productIds)
              .order('display_order', { ascending: true }),
            backend
              .from('product_variants')
              .select('id, product_id, sku, size, color, price, stock_quantity')
              .in('product_id', productIds),
          ])

          if (imageResult?.error) throw imageResult.error
          if (variantResult?.error) throw variantResult.error

          images = imageResult?.data || []
          variants = variantResult?.data || []
        }

        if (active) {
          setStorefront(store)
          setStorefrontProducts(productRows.map(product => ({
            ...product,
            images: images.filter(image => image.product_id === product.id),
            variants: variants.filter(variant => variant.product_id === product.id),
          })))
        }
      } catch (error) {
        console.error('Unable to load seller storefront:', error)
        if (active) {
          setStorefront(null)
          setStorefrontProducts([])
        }
      } finally {
        if (active) setStorefrontLoading(false)
      }
    }

    loadStorefront()

    return () => {
      active = false
    }
  }, [storefrontCode])

  // Restore the existing login session.
  useEffect(() => {
    let active = true

    backend.auth.getSession()
      .then(result => {
        if (active && !result?.error) {
          setUser(result?.data?.session?.user || null)
        }
      })
      .catch(error => {
        console.error('Unable to restore VENDRA session:', error)
      })

    return () => {
      active = false
    }
  }, [])

  // Check whether the logged-in user has admin access.
  useEffect(() => {
    if (!user?.id) {
      setIsAdmin(false)
      setShowAdmin(false)
      return
    }

    let active = true

    backend.rpc('get_admin_pending_seller_stores')
      .then(result => {
        if (active) setIsAdmin(!result?.error)
      })
      .catch(() => {
        if (active) setIsAdmin(false)
      })

    return () => {
      active = false
    }
  }, [user?.id])

  // Load the logged-in user's seller store.
  useEffect(() => {
    if (!user?.id) {
      setSellerStore(null)
      setSellerStoreLoading(false)
      setShowSeller(false)
      return
    }
    let active = true
    setSellerStore(null)
    setSellerStoreLoading(true)
    setShowSeller(false)
    async function loadSellerStore() {
      try {
        const result = await backend
          .from('seller_stores')
          .select('id, store_name, seller_code, slug, description, city, state, pincode, status')
          .eq('owner_id', user.id)
        if (!active) return
        if (result?.error) {
          console.error('Unable to load seller store:', result.error)
          setSellerStore(null)
          return
        }
        setSellerStore(result?.data?.[0] || null)
      } catch (error) {
        if (active) {
          console.error('Unable to load seller store:', error)
          setSellerStore(null)
        }
      } finally {
        if (active) setSellerStoreLoading(false)
      }
    }
    loadSellerStore()
    return () => {
      active = false
    }
  }, [user?.id])

  async function handleLogout() {
    try {
      const result = await backend.auth.signOut()
      if (result?.error) throw result.error
      setUser(null)
      setIsAdmin(false)
      setShowAdmin(false)
      setSellerStore(null)
      setShowSeller(false)
    } catch (error) {
      alert(error?.message || 'Unable to log out. Please try again.')
    }
  }

  const filteredProducts = useMemo(() => {
    const categoryAliases = {
      "Women's Clothing": 'Women',
      "Men's Clothing": 'Men',
      "Kids' Clothing": 'Kids',
      'Ethnic Wear': 'Ethnic Wear',
      'Western Wear': 'Western Wear',
      'Unisex Clothing': 'Unisex',
    }

    const filtered = homepageProducts.filter(product => {
      const matchesCategory =
        category === 'All' ||
        product.category === categoryAliases[category]

      const normalizedBrand = product.brand.toLowerCase()
      const isBranded = Boolean(
        normalizedBrand &&
        !['non-branded', 'unbranded', 'no brand'].includes(normalizedBrand)
      )

      const matchesBrand =
        brandFilter === 'All' ||
        (brandFilter === 'Branded' && isBranded) ||
        (brandFilter === 'Non-Branded' && !isBranded)

      const searchText = [
        product.name,
        product.shop,
        product.category,
        product.brand,
        product.description,
      ].join(' ').toLowerCase()

      const matchesSearch = searchText.includes(search.trim().toLowerCase())
      const price = Number(product.price) || 0
      const matchesMin = minPrice === '' || price >= Number(minPrice)
      const matchesMax = maxPrice === '' || price <= Number(maxPrice)

      return matchesCategory && matchesBrand && matchesSearch && matchesMin && matchesMax
    })

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'price-low') return a.price - b.price
      if (sortOrder === 'price-high') return b.price - a.price
      return new Date(b.created_at || 0) - new Date(a.created_at || 0)
    })
  }, [homepageProducts, category, brandFilter, search, minPrice, maxPrice, sortOrder])

  const filteredStorefrontProducts = useMemo(() => {
    const aliases = {
      "Women's Clothing": 'Women',
      "Men's Clothing": 'Men',
      "Kids' Clothing": 'Kids',
      'Unisex Clothing': 'Unisex',
    }
    const query = storefrontSearch.trim().toLowerCase()

    return storefrontProducts.filter(product => {
      const matchesCategory =
        storefrontCategory === 'All' ||
        product.category === storefrontCategory ||
        product.category === aliases[storefrontCategory]

      const text = [
        product.name,
        product.brand,
        product.category,
        product.description,
      ].join(' ').toLowerCase()

      return matchesCategory && text.includes(query)
    })
  }, [storefrontProducts, storefrontSearch, storefrontCategory])
  function addToCart(product, quantity = 1) {
    const price = Number(product.price ?? product.base_price ?? 0)
    const amount = Math.floor(Number(quantity))

    if (!product.id || !Number.isFinite(price) || price <= 0 || !Number.isFinite(amount) || amount < 1) {
      alert('This product cannot be added to the bag. Please check its price and quantity.')
      return
    }

    setCart(current => {
      const existing = current.find(item => item.cartKey === product.id)

      if (existing) {
        return current.map(item =>
          item.cartKey === product.id
            ? { ...item, quantity: item.quantity + amount, price }
            : item
        )
      }

      return [...current, { ...product, price, cartKey: product.id, quantity: amount }]
    })
  }

  function updateCart(cartKey, change) {
    setCart(current => current
      .map(item => item.cartKey === cartKey
        ? { ...item, quantity: item.quantity + change }
        : item)
      .filter(item => item.quantity > 0)
    )
  }

  function removeFromCart(cartKey) {
    setCart(current => current.filter(item => item.cartKey !== cartKey))
  }

  function handleCheckout() {
    alert('Secure checkout is being prepared. Please check back soon.')
  }
  function selectCategory(name) {
    setCategory(name)
    setCategoryPage(name)
    setBrandFilter('All')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={showAdmin && isAdmin ? "site admin-view" : showSeller && sellerStore ? "site seller-view" : "site"}>

      {/* Announcement bar */}
      <div className="announcement">
        <span>INDIA'S CLOTHING MARKETPLACE</span>
        <span>Discover independent fashion stores across India</span>
      </div>

      {/* Main navigation */}
      <header className="header">
        <a className="brand" href="#home" aria-label="Vendra home">
          VENDRA<span>.</span>
        </a>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          {menuOpen ? 'Ã—' : 'â˜°'}
        </button>

        <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
          <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
          <a href="#products" onClick={() => setMenuOpen(false)}>Shop</a>
          <a href="#categories" onClick={() => setMenuOpen(false)}>Categories</a>
          <a href="#shops" onClick={() => setMenuOpen(false)}>Our Sellers</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About Us</a>
        </nav>

        <div className="header-search">
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                document.getElementById('products')?.scrollIntoView({
                  behavior: 'smooth',
                })
              }
            }}
            placeholder="Search clothing..."
            aria-label="Search clothing"
          />
          {search && <button type="button" className="clear-search" onClick={() => setSearch('')} aria-label="Clear search">Clear</button>}
        </div>

        <div className="header-actions">
          {isAdmin && (
            <button
              type="button"
              className="cart-button"
              onClick={() => { setShowSeller(false); setShowAdmin(value => !value) }}
            >
              {showAdmin ? 'Marketplace' : 'Admin Dashboard'}
            </button>
          )}

          {user ? (
            <button className="cart-button" onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <button
              className="cart-button"
              onClick={() => {
                setAuthInitialMode('login')
                setAuthOpen(true)
              }}
            >
              Login / Account
            </button>
          )}

          <button
            className="cart-button"
            onClick={() => { setCartOpen(true); setShowAdmin(false); setShowSeller(false) }}
          >
            Bag ({cart.reduce((sum, item) => sum + item.quantity, 0)})
          </button>

          <button
            type="button"
            className="seller-link"
            disabled={sellerStoreLoading}
            onClick={() => {
              if (sellerStoreLoading) return
              if (sellerStore) {
                setShowAdmin(false)
                setShowSeller(value => !value)
              } else {
                setAuthInitialMode('seller')
                setAuthOpen(true)
              }
            }}
          >
            {sellerStoreLoading
              ? 'Loading Seller...'
              : sellerStore
                ? (showSeller ? 'Marketplace' : 'Seller Dashboard')
                : (user ? 'Seller Registration' : 'Start Selling')}
          </button>
        </div>
      </header>

      {showAdmin && isAdmin && (
        <AdminDashboard onBack={() => setShowAdmin(false)} />
      )}

      {showSeller && sellerStore && (
        <SellerDashboard
          store={sellerStore}
          onBack={() => setShowSeller(false)}
          onStoreUpdated={updatedStore => setSellerStore(updatedStore)}
        />
      )}

      <main>
        {cartOpen ? (
          <Cart
            items={cart}
            onUpdate={updateCart}
            onRemove={removeFromCart}
            onCheckout={handleCheckout}
            onContinue={() => setCartOpen(false)}
          />
        ) : selectedProduct ? (
          <section className="product-details-page section">
            <button className="storefront-back" onClick={() => setSelectedProduct(null)}>
              ? Back to marketplace
            </button>
            <div className="product-details-layout">
              <div className="product-details-image">
                <img
                  className="product-gallery-main"
                  src={selectedProduct.images?.filter(image => image.image_url)?.[selectedImageIndex]?.image_url || selectedProduct.image || selectedProduct.images?.[0]?.image_url || photo('photo-1529139574466-a303027c1d8b', 900)}
                  alt={selectedProduct.name}
                />
                {selectedProduct.images?.filter(image => image.image_url).length > 1 && (
                  <div className="product-gallery-thumbnails">
                    {selectedProduct.images.filter(image => image.image_url).map((image, index) => (
                      <button
                        type="button"
                        key={image.id || index}
                        className={selectedImageIndex === index ? 'product-gallery-thumb active' : 'product-gallery-thumb'}
                        onClick={() => setSelectedImageIndex(index)}
                        aria-label={`View product image ${index + 1}`}
                      >
                        <img src={image.image_url} alt={`${selectedProduct.name} view ${index + 1}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="product-details-info">
                <p className="eyebrow">{selectedProduct.shop || 'VENDRA COLLECTION'}</p>
                <h1>{selectedProduct.name}</h1>
                <p>{selectedProduct.brand || 'Non-Branded'}</p>
                <div className="price">
                  ?{Number(selectedProduct.price ?? selectedProduct.base_price ?? 0).toLocaleString('en-IN')}
                </div>
                {selectedProduct.description && <p>{selectedProduct.description}</p>}
                {selectedProduct.category && <p>Category: {selectedProduct.category}</p>}
                {selectedProduct.variants?.length > 0 && (
                  <div className="product-detail-variants">
                    <h3>Available options</h3>
                    {selectedProduct.variants.map(variant => (
                      <p key={variant.id}>
                        {[variant.size, variant.color].filter(Boolean).join(' / ')}
                        {variant.price != null && ` · ?${Number(variant.price).toLocaleString('en-IN')}`}
                      </p>
                    ))}
                  </div>
                )}
                <div className="detail-quantity">
                  <button onClick={() => setDetailQuantity(value => Math.max(1, value - 1))}>-</button>
                  <span>{detailQuantity}</span>
                  <button onClick={() => setDetailQuantity(value => value + 1)}>+</button>
                </div>
                <button
                  className="primary-button"
                  onClick={() => {
                    const price = Number(selectedProduct.price ?? selectedProduct.base_price ?? selectedProduct.variants?.[0]?.price ?? 0)
                    addToCart({ ...selectedProduct, price }, detailQuantity)
                    setSelectedProduct(null)
                    setCartOpen(true)
                  }}
                >
                  Add to bag
                </button>
              </div>
            </div>
          </section>
        ) : storefrontCode ? (
          storefrontLoading ? (
            <section className="storefront-page section">
              <p>Loading seller storefront...</p>
            </section>
          ) : storefront ? (
            <section className="storefront-page section">
              <a href="#shops" className="storefront-back">â† Back to marketplace</a>

              <div className="storefront-banner">
                <img
                  src={storefront.banner_url || storefront.logo_url || photo('photo-1483985988355-763728e1935b', 1400)}
                  alt={`${storefront.store_name} banner`}
                />
              </div>

              <div className="storefront-profile">
                {storefront.logo_url && (
                  <img src={storefront.logo_url} alt={`${storefront.store_name} logo`} />
                )}

                <div>
                  <p className="eyebrow">VENDRA SELLER STORE</p>
                  <h1>{storefront.store_name}</h1>
                  <p>{[storefront.city, storefront.state].filter(Boolean).join(', ')}</p>
                  <span>Seller code: {storefront.seller_code}</span>
                  {storefront.description && <p>{storefront.description}</p>}
                </div>
              </div>

              <div className="storefront-products">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">SHOP THIS STORE</p>
                    <h2>Clothing collection</h2>
                  </div>
                  <p>{filteredStorefrontProducts.length} of {storefrontProducts.length} products</p>
                </div>

                <div className="storefront-controls">
                  <input type="search" value={storefrontSearch} onChange={event => setStorefrontSearch(event.target.value)} placeholder="Search this store..." aria-label="Search this store" />
                  <div className="filter-list">
                    {categories.map(item => (
                      <button key={item} className={storefrontCategory === item ? 'filter active' : 'filter'} onClick={() => setStorefrontCategory(item)}>{item}</button>
                    ))}
                  </div>
                </div>
                {filteredStorefrontProducts.length > 0 ? (
                  <div className="product-grid">
                    {filteredStorefrontProducts.map(product => (
                      <article className="product-card" key={product.id}>
                        <img
                          src={product.images?.[0]?.image_url || photo('photo-1529139574466-a303027c1d8b', 700)}
                          alt={product.name}
                          loading="lazy"
                        />
                        <div className="product-info">
                          {product.brand && <p className="product-brand">{product.brand}</p>}
                          <h3>{product.name}</h3>
                          <button className="view-details-button" onClick={() => openProductDetails(product)}>View details</button>
                          <p>â‚¹{Number(product.base_price || 0).toLocaleString('en-IN')}</p>
                          {product.compare_at_price && (
                            <del>â‚¹{Number(product.compare_at_price).toLocaleString('en-IN')}</del>
                          )}
                          {product.description && <p>{product.description}</p>}

                          {product.variants?.length > 0 && (
                            <div className="store-product-variants">
                              {product.variants.map(variant => (
                                <span key={variant.id}>
                                  {[variant.size, variant.color].filter(Boolean).join(' / ')}
                                  {variant.price != null && ` â€¢ â‚¹${Number(variant.price).toLocaleString('en-IN')}`}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="storefront-empty">{storefrontProducts.length > 0 ? "No products match your search or selected category." : "This seller has not listed any products yet. Please check back soon."}</p>
                )}
              </div>
            </section>
          ) : (
            <section className="storefront-page section">
              <h1>Storefront unavailable</h1>
              <p>This seller store could not be found or is not currently active.</p>
              <a href="#shops" className="primary-button">Back to marketplace</a>
            </section>
          )
        ) : categoryPage ? (
          <section className="category-page section">
            <button className="storefront-back" onClick={() => { setCategoryPage(''); setCategory('All'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
              â† Back to marketplace
            </button>

            <div className="section-heading">
              <div>
                <p className="eyebrow">EXPLORE VENDRA</p>
                <h1>{categoryPage}</h1>
              </div>
              <p>Discover clothing from independent sellers across India.</p>
            </div>

            <div className="shop-controls">
              <div className="filter-list">
                {categories.map(item => (
                  <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => selectCategory(item)}>
                    {item}
                  </button>
                ))}
              </div>
              <select className="search-input" value={brandFilter} onChange={event => setBrandFilter(event.target.value)}>
                <option value="All">All clothing brands</option>
                <option value="Branded">Branded</option>
                <option value="Non-Branded">Non-branded</option>
              </select>
            </div>


            <div className="advanced-filters">
              <input className="price-filter-input" type="number" min="0" placeholder="Min price ?" value={minPrice} onChange={event => setMinPrice(event.target.value)} />
              <input className="price-filter-input" type="number" min="0" placeholder="Max price ?" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} />
              <select className="search-input" value={sortOrder} onChange={event => setSortOrder(event.target.value)} aria-label="Sort products">
                <option value="newest">Newest first</option>
                <option value="price-low">Price: Low to high</option>
                <option value="price-high">Price: High to low</option>
              </select>
            </div>
            {productsLoading ? (
              <p className="empty-state">Loading available clothing...</p>
            ) : productsError ? (
              <p className="empty-state">Unable to load products: {productsError}</p>
            ) : filteredProducts.length > 0 ? (
              <div className="product-grid">
                {filteredProducts.map(product => (
                  <article className="product-card" key={product.id}>
                    <div className="product-image">
                      <img src={product.image || photo('photo-1529139574466-a303027c1d8b', 650)} alt={product.name} loading="lazy" />
                      <button className="quick-add" onClick={() => addToCart(product)}>+ Add to bag</button>
                    </div>
                    <div className="product-info">
                      <p className="product-shop">{product.shop}</p>
                      <h3>{product.name}</h3>
                          <button className="view-details-button" onClick={() => openProductDetails(product)}>View details</button>
                      <p className="product-shop">{product.brand || 'Non-Branded'}</p>
                      <div className="price">â‚¹{Number(product.price).toLocaleString('en-IN')}</div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="empty-state">No clothing found in this category yet.</p>
            )}
          </section>
        ) : (
          <>
        {/* Hero */}
        <section className="hero" id="home">
          <div className="hero-content">
            <p className="eyebrow">FASHION FOR EVERYONE</p>

            <h1>
              Wear your style.
              <br />
              <em>Own your story.</em>
            </h1>

            <p className="hero-description">
              Discover branded and independent clothing from boutiques,
              local shops, manufacturers and individual sellers across India.
            </p>

            <a href="#products" className="primary-button">
              Explore Collection <span>â†’</span>
            </a>

            <div className="hero-note">
              Clothing only &nbsp; â€¢ &nbsp; 0% marketplace commission
              &nbsp; â€¢ &nbsp; â‚¹199/month seller subscription
            </div>
          </div>

          <div className="hero-image">
            <img
              src={photo('photo-1539109136881-3be0616acf4b', 1200)}
              alt="Fashion collection"
            />
            <div className="image-label">
              THE NEW
              <br />
              CLOTHING EDIT â€” 2026
            </div>
          </div>
        </section>

        {/* Marketplace benefits */}
        <section className="benefit-strip" id="about">
          <div>
            <span>01</span>
            <strong>Branded & Independent</strong>
            <small>Explore different clothing labels</small>
          </div>
          <div>
            <span>02</span>
            <strong>One Clothing Marketplace</strong>
            <small>Discover sellers across India</small>
          </div>
          <div>
            <span>03</span>
            <strong>Independent Sellers</strong>
            <small>Support growing clothing businesses</small>
          </div>
        </section>

        {/* Categories */}
        <section className="categories section" id="categories">
          <div className="section-heading">
            <div>
              <p className="eyebrow">FIND YOUR STYLE</p>
              <h2>Shop by category</h2>
            </div>
            <p>Clothing for every style and every story.</p>
          </div>

          <div className="category-list">
            {categoryItems.map(item => (
              <button
                className="category-card"
                key={item.name}
                onClick={() => selectCategory(item.name)}
              >
                <img
                  src={photo(item.image, 500)}
                  alt={item.name}
                  loading="lazy"
                />
                <span>{item.name}</span>
                <b>â†’</b>
              </button>
            ))}
          </div>
        </section>

        {/* Products */}
        <section className="products-section section" id="products">
          <div className="section-heading">
            <div>
              <p className="eyebrow">HANDPICKED FOR YOU</p>
              <h2>Discover the latest trends</h2>
            </div>
            <p>Premium fashion. Independent sellers. Better choices.</p>
          </div>
          {search.trim() && <p className="search-results-count">{filteredProducts.length} result(s) for "{search.trim()}"</p>}
          {search.trim() && <p className="search-results-count">{filteredProducts.length} result(s) for "{search.trim()}"</p>}

          <div className="shop-controls">
            <div className="filter-list">
              {categories.map(item => (
                <button
                  key={item}
                  className={category === item ? 'filter active' : 'filter'}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <select
              className="search-input"
              value={brandFilter}
              onChange={event => setBrandFilter(event.target.value)}
              aria-label="Filter by brand type"
            >
              <option value="All">All clothing brands</option>
              <option value="Branded">Branded</option>
              <option value="Non-Branded">Non-branded</option>
            </select>
          </div>

          <div className="advanced-filters">
            <input className="price-filter-input" type="number" min="0" placeholder="Min price ?" value={minPrice} onChange={event => setMinPrice(event.target.value)} />
            <input className="price-filter-input" type="number" min="0" placeholder="Max price ?" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} />
            <select className="search-input" value={sortOrder} onChange={event => setSortOrder(event.target.value)} aria-label="Sort products">
              <option value="newest">Newest first</option>
              <option value="price-low">Price: Low to high</option>
              <option value="price-high">Price: High to low</option>
            </select>
          </div>

          {productsLoading && (
            <p className="empty-state">Loading available clothing...</p>
          )}

          {productsError && (
            <p className="empty-state">
              Unable to load products: {productsError}
            </p>
          )}

          {!productsLoading && !productsError && (
            <div className="product-grid">
              {filteredProducts.map(product => (
                <article className="product-card" key={product.id}>
                  <div className="product-image">
                    <img
                      src={product.image || photo('photo-1529139574466-a303027c1d8b', 650)}
                      alt={product.name}
                      loading="lazy"
                    />

                    <button
                      className="quick-add"
                      onClick={() => addToCart(product)}
                    >
                      + Add to bag
                    </button>
                  </div>

                  <div className="product-info">
                    <p className="product-shop">{product.shop}</p>
                    <h3>{product.name}</h3>
                          <button className="view-details-button" onClick={() => openProductDetails(product)}>View details</button>
                    <p className="product-shop">
                      {product.brand || 'Non-Branded'}
                    </p>

                    <div className="price">
                      â‚¹{Number(product.price).toLocaleString('en-IN')}
                      {Number(product.compare_at_price) > Number(product.price) && (
                        <del>
                          â‚¹{Number(product.compare_at_price).toLocaleString('en-IN')}
                        </del>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!productsLoading && !productsError && filteredProducts.length === 0 && (
            <p className="empty-state">
              No clothing found. Try another search or category.
            </p>
          )}

        </section>

        {/* Seller subscription */}
        <section className="seller-section" id="seller">
          <div>
            <p className="eyebrow">YOUR STORE. YOUR STORY.</p>

            <h2>
              Sell clothing.
              <br />
              <em>Grow your business.</em>
            </h2>

            <p>
              Are you a boutique owner, clothing manufacturer, independent
              brand, small shop or home-based seller? Bring your clothing
              business to VENDRA and reach customers across India.
            </p>

            <a
              href="mailto:sellers@vendra.in?subject=Vendra%20Seller%20Registration"
              className="light-button"
            >
              Become a Seller <span>â†’</span>
            </a>
          </div>

          <div className="seller-highlight">
            <span>SELL ON VENDRA</span>
            <strong>â‚¹199</strong>
            <p>Seller subscription / month</p>
            <div>0% marketplace commission</div>
          </div>
        </section>

        {/* Seller storefronts */}
        <section className="shops-section section" id="shops">
          <div className="section-heading">
            <div>
              <p className="eyebrow">MEET OUR SELLERS</p>
              <h2>Independent fashion stores</h2>
            </div>
            <p>Every seller deserves a place to grow.</p>
          </div>

          {shopsLoading ? (
            <p>Loading approved sellers...</p>
          ) : publicShops.length > 0 ? (
            <div className="shop-grid">
              {publicShops.map(shop => (
                <a
                  className="shop-card"
                  key={shop.seller_code}
                  href={`#shop/${encodeURIComponent(shop.seller_code)}`}
                  aria-label={`Visit ${shop.store_name} storefront`}
                >
                  <img
                    src={shop.banner_url || shop.logo_url || photo('photo-1483985988355-763728e1935b', 700)}
                    alt={shop.store_name}
                    loading="lazy"
                  />

                  <div>
                    <h3>{shop.store_name}</h3>
                    <p>{[shop.city, shop.state].filter(Boolean).join(', ')}</p>
                    <span>Approved seller â€¢ {shop.seller_code}</span>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p>No approved sellers are available right now.</p>
          )}
        </section>
          </>
        )}      </main>

      {/* Footer */}
      <footer className="footer">
        <a className="brand footer-brand" href="#home">
          VENDRA<span>.</span>
        </a>

        <p>Every clothing seller. One marketplace.</p>

        <div className="footer-links">
          <a href="#products">Shop</a>
          <a href="#categories">Categories</a>
          <a href="#shops">Our Sellers</a>
          <a href="#about">About Us</a>
        </div>

        <div>Â© 2026 Vendra. All rights reserved.</div>
      </footer>

      {authOpen && (
        <AuthPanel
          onClose={() => setAuthOpen(false)}
          onAuthenticated={authenticatedUser => setUser(authenticatedUser)}
          existingUser={user}
          initialMode={authInitialMode}
        />
      )}
    </div>
  )
}

export default App





















