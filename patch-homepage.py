from pathlib import Path

path = Path("src/App.jsx")
source = path.read_text(encoding="utf-8")

# 1. Remove the hardcoded demonstration products.
start = source.find("// Demonstration products.")
end = source.find("function photo(", start)

if start == -1 or end == -1:
    raise SystemExit("STOP: Demo product section not found. No changes saved.")

source = source[:start] + source[end:]

# 2. Add homepage product states.
old = "  const [cart, setCart] = useState([])"
new = """  const [cart, setCart] = useState([])
  const [homepageProducts, setHomepageProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')"""

if old not in source:
    raise SystemExit("STOP: Cart state not found.")

source = source.replace(old, new, 1)

# 3. Load actual products and their related database records.
anchor = "  // Track storefront URL changes."

effect = """  // Load real products for the public homepage.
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

"""

if anchor not in source:
    raise SystemExit("STOP: Storefront effect anchor not found.")

source = source.replace(anchor, effect + anchor, 1)

# 4. Replace demo-based filtering with database-based filtering.
old_start = source.find("  const filteredProducts = useMemo(() => {")
old_end = source.find("\n\n  function addToCart", old_start)

if old_start == -1 or old_end == -1:
    raise SystemExit("STOP: Existing product filter not found.")

filter_code = """  const filteredProducts = useMemo(() => {
    const categoryAliases = {
      "Women's Clothing": 'Women',
      "Men's Clothing": 'Men',
      "Kids' Clothing": 'Kids',
      'Ethnic Wear': 'Ethnic Wear',
      'Western Wear': 'Western Wear',
      'Unisex Clothing': 'Unisex',
    }

    return homepageProducts.filter(product => {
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

      const matchesSearch = searchText.includes(search.toLowerCase())

      return matchesCategory && matchesBrand && matchesSearch
    })
  }, [homepageProducts, category, brandFilter, search])"""

source = source[:old_start] + filter_code + source[old_end:]

# 5. Replace the homepage product cards.
old_start = source.find('          <div className="product-grid">', source.find('Discover the latest trends'))
old_end = source.find('\n        </section>', old_start)

if old_start == -1 or old_end == -1:
    raise SystemExit("STOP: Homepage product grid not found.")

grid_code = """          {productsLoading && (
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
                    <p className="product-shop">
                      {product.brand || 'Non-Branded'}
                    </p>

                    <div className="price">
                      ₹{Number(product.price).toLocaleString('en-IN')}
                      {Number(product.compare_at_price) > Number(product.price) && (
                        <del>
                          ₹{Number(product.compare_at_price).toLocaleString('en-IN')}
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
"""

source = source[:old_start] + grid_code + source[old_end:]

path.write_text(source, encoding="utf-8")
print("SUCCESS: Homepage now uses real database products.")
