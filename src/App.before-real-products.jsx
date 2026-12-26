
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

// Demonstration products. Replace with real seller listings later.
const products = [
  { id: 1, name: 'Elegant Summer Dress', category: "Women's Clothing", price: 899, oldPrice: 1299, shop: 'Style Studio', brand: 'Non-Branded', image: 'photo-1539008835657-9e8e9680c956', tag: 'BESTSELLER' },
  { id: 2, name: 'Classic Casual Shirt', category: "Men's Clothing", price: 699, oldPrice: 999, shop: 'Urban Threads', brand: 'Branded', image: 'photo-1603252110481-7ba873bf42ab', tag: 'TRENDING' },
  { id: 3, name: 'Traditional Ethnic Suit', category: 'Ethnic Wear', price: 1499, oldPrice: 1999, shop: 'Desi Collection', brand: 'Non-Branded', image: 'photo-1610030469983-98e550d6193c', tag: 'NEW' },
  { id: 4, name: 'Printed Cotton Kurti', category: "Women's Clothing", price: 799, oldPrice: 1099, shop: 'Fashion House', brand: 'Non-Branded', image: 'photo-1583391733981-849840c3e8c6', tag: 'POPULAR' },
  { id: 5, name: 'Premium Casual T-Shirt', category: "Men's Clothing", price: 599, oldPrice: 899, shop: 'Urban Threads', brand: 'Branded', image: 'photo-1521572163474-6864f9cf17ab', tag: 'TRENDING' },
  { id: 6, name: 'Modern Streetwear', category: 'Unisex Clothing', price: 999, oldPrice: 1399, shop: 'Urban Threads', brand: 'Non-Branded', image: 'photo-1523398002811-999ca8dec234', tag: 'NEW' },
  { id: 7, name: 'Chic Fashion Outfit', category: "Women's Clothing", price: 1099, oldPrice: 1499, shop: 'Style Studio', brand: 'Branded', image: 'photo-1483985988355-763728e1935b', tag: 'POPULAR' },
  { id: 8, name: 'Designer Ethnic Wear', category: 'Ethnic Wear', price: 1799, oldPrice: 2299, shop: 'Desi Collection', brand: 'Non-Branded', image: 'photo-1583391733956-6c78276477e8', tag: 'NEW' },
  { id: 9, name: 'Kids Casual Outfit', category: "Kids' Clothing", price: 499, oldPrice: 699, shop: 'Little Stars', brand: 'Non-Branded', image: 'photo-1503919005314-30d93d07d823', tag: 'NEW' },
  { id: 10, name: 'Western Party Dress', category: 'Western Wear', price: 1299, oldPrice: 1699, shop: 'Style Studio', brand: 'Branded', image: 'photo-1566174053879-31528523f8ae', tag: 'POPULAR' },
]



function photo(id, width = 700) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`
}

function App() {
  const [category, setCategory] = useState('All')
  const [brandFilter, setBrandFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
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
  const [storefrontLoading, setStorefrontLoading] = useState(false)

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
    return products.filter(product => {
      const matchesCategory =
        category === 'All' || product.category === category

      const matchesBrand =
        brandFilter === 'All' || product.brand === brandFilter

      const matchesSearch =
        `${product.name} ${product.shop} ${product.category} ${product.brand}`
          .toLowerCase()
          .includes(search.toLowerCase())

      return matchesCategory && matchesBrand && matchesSearch
    })
  }, [category, brandFilter, search])

  function addToCart(product) {
    setCart(current => [...current, product])
  }

  function selectCategory(name) {
    setCategory(name)
    document.getElementById('products')?.scrollIntoView({
      behavior: 'smooth',
    })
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
          {menuOpen ? '×' : '☰'}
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
          <span>⌕</span>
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
            onClick={() => alert(`You have ${cart.length} item(s) in your bag.`)}
          >
            Bag ({cart.length})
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
        {storefrontCode ? (
          storefrontLoading ? (
            <section className="storefront-page section">
              <p>Loading seller storefront...</p>
            </section>
          ) : storefront ? (
            <section className="storefront-page section">
              <a href="#shops" className="storefront-back">← Back to marketplace</a>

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
                  <p>{storefrontProducts.length} products</p>
                </div>

                {storefrontProducts.length > 0 ? (
                  <div className="product-grid">
                    {storefrontProducts.map(product => (
                      <article className="product-card" key={product.id}>
                        <img
                          src={product.images?.[0]?.image_url || photo('photo-1529139574466-a303027c1d8b', 700)}
                          alt={product.name}
                          loading="lazy"
                        />
                        <div className="product-info">
                          {product.brand && <p className="product-brand">{product.brand}</p>}
                          <h3>{product.name}</h3>
                          <p>₹{Number(product.base_price || 0).toLocaleString('en-IN')}</p>
                          {product.compare_at_price && (
                            <del>₹{Number(product.compare_at_price).toLocaleString('en-IN')}</del>
                          )}
                          {product.description && <p>{product.description}</p>}

                          {product.variants?.length > 0 && (
                            <div className="store-product-variants">
                              {product.variants.map(variant => (
                                <span key={variant.id}>
                                  {[variant.size, variant.color].filter(Boolean).join(' / ')}
                                  {variant.price != null && ` • ₹${Number(variant.price).toLocaleString('en-IN')}`}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="storefront-empty">This seller has not listed any products yet. Please check back soon.</p>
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
              Explore Collection <span>→</span>
            </a>

            <div className="hero-note">
              Clothing only &nbsp; • &nbsp; 0% marketplace commission
              &nbsp; • &nbsp; ₹199/month seller subscription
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
              CLOTHING EDIT — 2026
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
                <b>→</b>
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

          <div className="product-grid">
            {filteredProducts.map(product => (
              <article className="product-card" key={product.id}>
                <div className="product-image">
                  <img
                    src={photo(product.image, 650)}
                    alt={product.name}
                    loading="lazy"
                  />

                  <span className="product-tag">{product.tag}</span>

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
                  <p className="product-shop">{product.brand}</p>

                  <div className="price">
                    ₹{product.price.toLocaleString('en-IN')}
                    {' '}
                    <del>
                      ₹{product.oldPrice.toLocaleString('en-IN')}
                    </del>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {filteredProducts.length === 0 && (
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
              Become a Seller <span>→</span>
            </a>
          </div>

          <div className="seller-highlight">
            <span>SELL ON VENDRA</span>
            <strong>₹199</strong>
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
                    <span>Approved seller • {shop.seller_code}</span>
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

        <div>© 2026 Vendra. All rights reserved.</div>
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







