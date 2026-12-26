import { useEffect, useState } from 'react'
import { backend } from './backend'
import './ProductManager.css'

const emptyVariant = () => ({
  sku: '',
  size: '',
  color: '',
  price: '',
  stock_quantity: '0',
})

const emptyForm = () => ({
  name: '',
  description: '',
  brand: '',
  category_id: '',
  base_price: '',
  compare_at_price: '',
  images: '',
  variants: [emptyVariant()],
})

function makeSlug(value) {
  const base = value.toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${base || 'product'}-${Math.random().toString(36).slice(2, 8)}`
}

function validImageUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export default function ProductManager({ store, onBack }) {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [images, setImages] = useState([])
  const [variants, setVariants] = useState([])
  const [form, setForm] = useState(emptyForm())
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [changingId, setChangingId] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    loadProductData()
  }, [store?.id])

  async function loadProductData() {
    if (!store?.id) return
    setLoading(true)
    setError('')

    try {
      const [categoryResult, productResult] = await Promise.all([
        backend.from('categories').select('id, name')
          .eq('is_active', true).order('name', { ascending: true }),
        backend.from('products')
          .select('id, category_id, name, slug, description, brand, base_price, compare_at_price, is_active, created_at')
          .eq('seller_store_id', store.id)
          .order('created_at', { ascending: false }),
      ])

      if (categoryResult.error) throw categoryResult.error
      if (productResult.error) throw productResult.error

      const productRows = productResult.data || []
      const productIds = productRows.map(item => item.id)
      let imageRows = []
      let variantRows = []

      if (productIds.length > 0) {
        const [imageResult, variantResult] = await Promise.all([
          backend.from('product_images')
            .select('id, product_id, image_url, display_order')
            .in('product_id', productIds)
            .order('display_order', { ascending: true }),
          backend.from('product_variants')
            .select('id, product_id, sku, size, color, price, stock_quantity')
            .in('product_id', productIds),
        ])

        if (imageResult.error) throw imageResult.error
        if (variantResult.error) throw variantResult.error
        imageRows = imageResult.data || []
        variantRows = variantResult.data || []
      }

      setCategories(categoryResult.data || [])
      setProducts(productRows)
      setImages(imageRows)
      setVariants(variantRows)
    } catch (err) {
      setError(err.message || 'Unable to load product information.')
    } finally {
      setLoading(false)
    }
  }

  function updateField(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function updateVariant(index, field, value) {
    setForm(current => ({
      ...current,
      variants: current.variants.map((variant, i) =>
        i === index ? { ...variant, [field]: value } : variant
      ),
    }))
  }

  function addVariant() {
    setForm(current => ({
      ...current,
      variants: [...current.variants, emptyVariant()],
    }))
  }

  function removeVariant(index) {
    setForm(current => ({
      ...current,
      variants: current.variants.length === 1
        ? current.variants
        : current.variants.filter((_, i) => i !== index),
    }))
  }

  function startNewProduct() {
    setForm(emptyForm())
    setEditingId(null)
    setShowForm(true)
    setMessage('')
    setError('')
  }

  function startEdit(product) {
    setForm({
      name: product.name || '',
      description: product.description || '',
      brand: product.brand || '',
      category_id: product.category_id || '',
      base_price: String(product.base_price ?? ''),
      compare_at_price: product.compare_at_price == null
        ? '' : String(product.compare_at_price),
      images: '',
      variants: [emptyVariant()],
    })
    setEditingId(product.id)
    setShowForm(true)
    setMessage('')
    setError('')
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm())
    setError('')
  }

  async function saveProduct(event) {
    event.preventDefault()
    setMessage('')
    setError('')

    if (!store?.id || store.status !== 'active') {
      setError('Only approved active sellers can manage products.')
      return
    }

    const name = form.name.trim()
    const basePrice = Number(form.base_price)
    const comparePrice = form.compare_at_price.trim() === ''
      ? null : Number(form.compare_at_price)

    if (!name) return setError('Enter a product name.')
    if (form.base_price.trim() === '' || !Number.isFinite(basePrice) || basePrice < 0) {
      return setError('Enter a valid product price.')
    }
    if (comparePrice !== null &&
      (!Number.isFinite(comparePrice) || comparePrice < 0)) {
      return setError('Enter a valid compare-at price.')
    }
    if (comparePrice !== null && comparePrice <= basePrice) {
      return setError('Compare-at price must be greater than the selling price.')
    }

    const preparedVariants = form.variants.map(variant => ({
      sku: variant.sku.trim() || null,
      size: variant.size.trim() || null,
      color: variant.color.trim() || null,
      price: variant.price.trim() === '' ? null : Number(variant.price),
      stock_quantity: Number(variant.stock_quantity),
    }))

    if (preparedVariants.length === 0) {
      return setError('Add at least one inventory variant.')
    }

    for (const variant of preparedVariants) {
      if (variant.price !== null &&
        (!Number.isFinite(variant.price) || variant.price < 0)) {
        return setError('Variant prices must be valid non-negative amounts.')
      }
      if (!Number.isInteger(variant.stock_quantity) || variant.stock_quantity < 0) {
        return setError('Stock quantity must be a whole number of zero or more.')
      }
    }

    const skuValues = preparedVariants.map(v => v.sku).filter(Boolean)
    if (new Set(skuValues).size !== skuValues.length) {
      return setError('Each variant must have a unique SKU.')
    }

    const imageUrls = form.images.split(/\r?\n/)
      .map(value => value.trim()).filter(Boolean)

    if (imageUrls.some(url => !validImageUrl(url))) {
      return setError('Every image must have a valid HTTP or HTTPS URL.')
    }

    setSaving(true)

    try {
      const productPayload = {
        category_id: form.category_id || null,
        name,
        description: form.description.trim() || null,
        brand: form.brand.trim() || null,
        base_price: basePrice,
        compare_at_price: comparePrice,
      }

      if (editingId) {
        const updateResult = await backend.from('products')
          .update(productPayload)
          .eq('id', editingId)
          .eq('seller_store_id', store.id)
          .select('id')

        if (updateResult.error) throw updateResult.error
        if (!updateResult.data || updateResult.data.length === 0) {
          throw new Error('Product was not updated. Check seller permissions.')
        }
        setMessage('Product details updated. Existing variants and images were preserved.')
      } else {
        const insertResult = await backend.from('products')
          .insert({
            seller_store_id: store.id,
            ...productPayload,
            slug: makeSlug(name),
            is_active: false,
          })
          .select('id')
          .single()

        if (insertResult.error) throw insertResult.error
        if (!insertResult.data?.id) {
          throw new Error('Product was created but its ID was not returned. Reload your products.')
        }

        const newProductId = insertResult.data.id

        const variantResult = await backend.from('product_variants')
          .insert(preparedVariants.map(variant => ({
            product_id: newProductId,
            ...variant,
          })))

        if (variantResult.error) {
          throw new Error(`Product saved as a draft, but inventory could not be saved: ${variantResult.error.message}. Reload and try again.`)
        }

        if (imageUrls.length > 0) {
          const imageResult = await backend.from('product_images')
            .insert(imageUrls.map((image_url, index) => ({
              product_id: newProductId,
              image_url,
              display_order: index,
            })))

          if (imageResult.error) {
            throw new Error(`Product and inventory saved as a draft, but images could not be saved: ${imageResult.error.message}. You can add images later.`)
          }
        }

        setMessage('Product created successfully as a draft.')
      }

      cancelForm()
      await loadProductData()
    } catch (err) {
      setError(err.message || 'Unable to save product.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleProduct(product) {
    const action = product.is_active ? 'deactivate' : 'publish'

    if (!window.confirm(
      product.is_active
        ? 'Deactivate this product? It will no longer appear in your public store.'
        : 'Publish this product? It will become visible in your public store.'
    )) return

    setChangingId(product.id)
    setError('')
    setMessage('')

    try {
      const result = await backend.from('products')
        .update({ is_active: !product.is_active })
        .eq('id', product.id)
        .eq('seller_store_id', store.id)
        .select('id')

      if (result.error) throw result.error
      if (!result.data || result.data.length === 0) {
        throw new Error(`Unable to ${action} this product. Check seller permissions.`)
      }

      setMessage(product.is_active ? 'Product deactivated.' : 'Product published successfully.')
      await loadProductData()
    } catch (err) {
      setError(err.message || `Unable to ${action} product.`)
    } finally {
      setChangingId(null)
    }
  }

  function getProductImages(productId) {
    return images.filter(image => image.product_id === productId)
  }

  function getProductVariants(productId) {
    return variants.filter(variant => variant.product_id === productId)
  }

  if (!store) {
    return <section className="product-manager"><p>Loading seller information...</p></section>
  }

  return (
    <section className="product-manager">
      <div className="product-manager-header">
        <div>
          <p className="product-eyebrow">VENDRA SELLER CENTRE</p>
          <h2>Product Management</h2>
          <p>Add clothing products and manage your inventory.</p>
        </div>
        <button type="button" className="product-secondary-button" onClick={onBack}>
          Back to Seller Dashboard
        </button>
      </div>

      <div className="product-summary-grid">
        <article><span>Total products</span><strong>{products.length}</strong></article>
        <article><span>Published</span><strong>{products.filter(p => p.is_active).length}</strong></article>
        <article><span>Drafts</span><strong>{products.filter(p => !p.is_active).length}</strong></article>
      </div>

      {message && <p className="product-success">{message}</p>}
      {error && <p className="product-error">{error}</p>}

      {!showForm ? (
        <>
          <div className="product-list-heading">
            <h3>My Products</h3>
            <button type="button" className="product-primary-button"
              onClick={startNewProduct} disabled={store.status !== 'active'}>
              + Add Product
            </button>
          </div>

          {store.status !== 'active' && (
            <p className="product-notice">Product management is available after your seller account is approved.</p>
          )}

          {loading ? <p className="product-empty">Loading products...</p> :
            products.length === 0 ? (
              <div className="product-empty">
                <h3>No products yet</h3>
                <p>Add your first clothing product to start building your store.</p>
              </div>
            ) : (
              <div className="product-table-wrap">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>Product</th><th>Price</th><th>Variants</th>
                      <th>Stock</th><th>Status</th><th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map(product => {
                      const productVariants = getProductVariants(product.id)
                      const productImages = getProductImages(product.id)
                      const totalStock = productVariants.reduce(
                        (sum, variant) => sum + Number(variant.stock_quantity || 0), 0
                      )

                      return (
                        <tr key={product.id}>
                          <td>
                            <div className="product-name-cell">
                              {productImages[0] && (
                                <img src={productImages[0].image_url}
                                  alt={product.name} loading="lazy" />
                              )}
                              <div>
                                <strong>{product.name}</strong>
                                <small>{product.brand || 'No brand'}</small>
                              </div>
                            </div>
                          </td>
                          <td>₹{Number(product.base_price).toFixed(2)}</td>
                          <td>{productVariants.length}</td>
                          <td>{totalStock}</td>
                          <td>
                            <span className={`product-status ${product.is_active ? 'published' : 'draft'}`}>
                              {product.is_active ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td>
                            <div className="product-actions">
                              <button type="button" onClick={() => startEdit(product)}
                                disabled={changingId === product.id}>Edit details</button>
                              <button type="button" onClick={() => toggleProduct(product)}
                                disabled={changingId === product.id || store.status !== 'active'}>
                                {changingId === product.id ? 'Please wait...' :
                                  product.is_active ? 'Deactivate' : 'Publish'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )
          }
        </>
      ) : (
        <form className="product-form" onSubmit={saveProduct}>
          <div className="product-form-heading">
            <div>
              <h3>{editingId ? 'Edit Product Details' : 'Add New Product'}</h3>
              <p>{editingId
                ? 'Update product information. Existing inventory and images will remain unchanged.'
                : 'New products are saved as drafts. You can publish them after checking the details.'}</p>
            </div>
          </div>

          <div className="product-form-grid">
            <label>
              Product name *
              <input value={form.name}
                onChange={e => updateField('name', e.target.value)}
                placeholder="Example: Men's Cotton T-Shirt" maxLength={150} required />
            </label>

            <label>
              Category
              <select value={form.category_id}
                onChange={e => updateField('category_id', e.target.value)}>
                <option value="">Select category</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>

            <label>
              Brand
              <input value={form.brand}
                onChange={e => updateField('brand', e.target.value)}
                placeholder="Brand name (optional)" maxLength={100} />
            </label>

            <label>
              Selling price (₹) *
              <input type="number" min="0" step="0.01"
                value={form.base_price}
                onChange={e => updateField('base_price', e.target.value)}
                placeholder="499" required />
            </label>

            <label>
              Compare-at price (₹)
              <input type="number" min="0" step="0.01"
                value={form.compare_at_price}
                onChange={e => updateField('compare_at_price', e.target.value)}
                placeholder="599 (optional)" />
            </label>
          </div>

          <label className="product-full-field">
            Description
            <textarea rows={4} maxLength={3000}
              value={form.description}
              onChange={e => updateField('description', e.target.value)}
              placeholder="Describe the material, fit, style and other product details." />
          </label>

          {!editingId && (
            <>
              <div className="product-subsection-heading">
                <h4>Product Images</h4><span>Optional · One URL per line</span>
              </div>

              <label className="product-full-field">
                Image URLs
                <textarea rows={4} value={form.images}
                  onChange={e => updateField('images', e.target.value)}
                  placeholder={'https://example.com/front.jpg\nhttps://example.com/back.jpg'} />
              </label>

              <div className="product-subsection-heading">
                <h4>Inventory Variants</h4><span>At least one variant is required</span>
              </div>

              <p className="product-helper">
                For a one-size product, leave size and colour blank. Stock is still tracked through its default variant.
              </p>

              {form.variants.map((variant, index) => (
                <div className="product-variant-row" key={index}>
                  <div className="product-variant-title">
                    <strong>Variant {index + 1}</strong>
                    {form.variants.length > 1 && (
                      <button type="button" onClick={() => removeVariant(index)}>Remove</button>
                    )}
                  </div>

                  <div className="product-form-grid">
                    <label>Size
                      <input value={variant.size}
                        onChange={e => updateVariant(index, 'size', e.target.value)}
                        placeholder="S, M, L, XL or one size" maxLength={50} />
                    </label>
                    <label>Colour
                      <input value={variant.color}
                        onChange={e => updateVariant(index, 'color', e.target.value)}
                        placeholder="Black, Blue..." maxLength={50} />
                    </label>
                    <label>SKU
                      <input value={variant.sku}
                        onChange={e => updateVariant(index, 'sku', e.target.value)}
                        placeholder="Optional unique SKU" maxLength={100} />
                    </label>
                    <label>Variant price (₹)
                      <input type="number" min="0" step="0.01"
                        value={variant.price}
                        onChange={e => updateVariant(index, 'price', e.target.value)}
                        placeholder="Leave blank to use product price" />
                    </label>
                    <label>Stock quantity *
                      <input type="number" min="0" step="1"
                        value={variant.stock_quantity}
                        onChange={e => updateVariant(index, 'stock_quantity', e.target.value)}
                        required />
                    </label>
                  </div>
                </div>
              ))}

              <button type="button" className="product-add-variant-button" onClick={addVariant}>
                + Add another size or colour
              </button>
            </>
          )}

          {editingId && (
            <p className="product-notice">
              Variant and image editing will be handled separately so existing stock records and product images are not accidentally removed.
            </p>
          )}

          <div className="product-form-actions">
            <button type="button" className="product-secondary-button"
              onClick={cancelForm} disabled={saving}>Cancel</button>
            <button type="submit" className="product-primary-button" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Product Details' : 'Save as Draft'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
