
import { useMemo, useState } from 'react'
import './App.css'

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

// Demonstration seller profiles.
const shops = [
  { name: 'Style Studio', type: "Women's Clothing", image: 'photo-1490481651871-ab68de25d43d' },
  { name: 'Urban Threads', type: "Men's Clothing", image: 'photo-1515886657613-9f3515b0c78f' },
  { name: 'Desi Collection', type: 'Ethnic Clothing', image: 'photo-1610030469983-98e550d6193c' },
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
    <div className="site">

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
          {menuOpen ? '✕' : '☰'}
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
          <button
            className="cart-button"
            onClick={() => alert(`You have ${cart.length} item(s) in your bag.`)}
          >
            Bag ({cart.length})
          </button>
          <a href="#seller" className="seller-link">Start Selling</a>
        </div>
      </header>

      <main>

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
                <b>↗</b>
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

          <div className="shop-grid">
            {shops.map(shop => (
              <article className="shop-card" key={shop.name}>
                <img
                  src={photo(shop.image, 700)}
                  alt={shop.name}
                  loading="lazy"
                />

                <div>
                  <h3>{shop.name}</h3>
                  <p>{shop.type}</p>
                  <span>Explore store ↗</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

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
    </div>
  )
}

export default App
