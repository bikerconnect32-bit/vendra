import { useEffect, useState } from 'react'
import { backend } from './backend'
import './SellerDashboard.css'
import ProductManager from './ProductManager'

export default function SellerDashboard({ store, onBack, onStoreUpdated }) {
  const [description, setDescription] = useState(store?.description || '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [showProducts, setShowProducts] = useState(false)

  useEffect(() => {
    setDescription(store?.description || '')
  }, [store])

  if (!store) {
    return (
      <section className="seller-dashboard">
        <p>Loading your seller account...</p>
      </section>
    )
  }

  const status = (store.status || 'pending').toLowerCase()
  const canEdit = status === 'active'

  if (showProducts) {
    return (
      <ProductManager
        store={store}
        onBack={() => setShowProducts(false)}
      />
    )
  }

  async function saveDescription(event) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')

    const { data, error: updateError } = await backend
      .from('seller_stores')
      .update({ description: description.trim() || null })
      .eq('id', store.id)
      .select('id, store_name, seller_code, slug, description, city, state, pincode, status')

    setSaving(false)

    if (updateError) {
      setError(updateError.message || 'Unable to update store description.')
      return
    }

    if (!data || data.length === 0) {
      setError('No store was updated. Please check your seller permissions.')
      return
    }

    setMessage('Store description updated successfully.')
    onStoreUpdated?.(data[0])
  }

  async function copySellerCode() {
    try {
      await navigator.clipboard.writeText(store.seller_code || '')
      setMessage('Seller code copied.')
      setError('')
    } catch {
      setError('Unable to copy seller code. Please copy it manually.')
    }
  }

  return (
    <section className="seller-dashboard">
      <div className="seller-dashboard-header">
        <div>
          <p className="seller-eyebrow">VENDRA SELLER CENTRE</p>
          <h1>Seller Dashboard</h1>
          <p>Manage your clothing store on VENDRA.</p>
        </div>

        <button type="button" className="seller-back-button" onClick={onBack}>
          Back to Marketplace
        </button>
      </div>

      <div className="seller-welcome-card">
        <div>
          <span className="seller-card-label">YOUR STORE</span>
          <h2>{store.store_name}</h2>
          <p>
            {[store.city, store.state, store.pincode].filter(Boolean).join(', ') ||
              'Location not provided'}
          </p>
        </div>

        <span className={`seller-status seller-status-${status}`}>
          {status.toUpperCase()}
        </span>
      </div>

      <div className="seller-dashboard-grid">
        <article className="seller-info-card">
          <span className="seller-card-label">SELLER CODE</span>
          <div className="seller-code-row">
            <strong>{store.seller_code || 'Not available'}</strong>
            <button type="button" onClick={copySellerCode}>
              Copy
            </button>
          </div>
          <p>Your unique VENDRA seller identification code.</p>
        </article>

        <article className="seller-info-card">
          <span className="seller-card-label">APPLICATION STATUS</span>
          <h3>{status.charAt(0).toUpperCase() + status.slice(1)}</h3>
          <p>
            {status === 'pending' &&
              'Your seller application is waiting for admin approval.'}
            {status === 'active' &&
              'Your seller account is approved. You can manage your store.'}
            {status === 'rejected' &&
              'Your seller application was not approved. Please contact support.'}
            {status === 'suspended' &&
              'Your seller account is currently suspended. Please contact support.'}
          </p>
        </article>
      </div>

      <article className="seller-section-card">
        <h2>Store Information</h2>

        <div className="seller-detail-list">
          <div>
            <span>Store name</span>
            <strong>{store.store_name}</strong>
          </div>
          <div>
            <span>Store slug</span>
            <strong>{store.slug}</strong>
          </div>
          <div>
            <span>City</span>
            <strong>{store.city || 'Not provided'}</strong>
          </div>
          <div>
            <span>State</span>
            <strong>{store.state || 'Not provided'}</strong>
          </div>
          <div>
            <span>PIN code</span>
            <strong>{store.pincode || 'Not provided'}</strong>
          </div>
        </div>

        <form className="seller-description-form" onSubmit={saveDescription}>
          <label htmlFor="seller-description">Store description</label>
          <textarea
            id="seller-description"
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="Tell customers about your clothing store..."
            rows={4}
            maxLength={1000}
            disabled={!canEdit || saving}
          />

          {canEdit ? (
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Description'}
            </button>
          ) : (
            <p className="seller-edit-notice">
              Store editing will be available after your account is approved.
            </p>
          )}
        </form>

        {message && <p className="seller-success-message">{message}</p>}
        {error && <p className="seller-error-message">{error}</p>}
      </article>

      <h2 className="seller-coming-title">Seller Tools</h2>

      <div className="seller-dashboard-grid">
        <article
          className="seller-tool-card"
          role="button"
          tabIndex={0}
          onClick={() => setShowProducts(true)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setShowProducts(true)
            }
          }}
          style={{ cursor: canEdit ? 'pointer' : 'not-allowed' }}
        >
          <h3>Products</h3>
          <p>Add and manage your clothing products.</p>
          <span>{canEdit ? 'Open Product Management' : 'Available after approval'}</span>
        </article>

        <article className="seller-tool-card">
          <h3>Orders</h3>
          <p>View and manage customer orders.</p>
          <span>Coming next</span>
        </article>

        <article className="seller-tool-card">
          <h3>Subscription</h3>
          <p>Manage your VENDRA seller subscription.</p>
          <span>Coming next</span>
        </article>

        <article className="seller-tool-card">
          <h3>Storefront</h3>
          <p>Your public store page on VENDRA.</p>
          <span>Coming next</span>
        </article>
      </div>
    </section>
  )
}

