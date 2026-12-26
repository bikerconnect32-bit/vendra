
import { useState } from 'react'
import { backend } from './backend'
import './AuthPanel.css'

const PENDING_SELLER_PREFIX = 'vendra_pending_seller_'

export default function AuthPanel({ onClose, onAuthenticated, existingUser, initialMode }) {
  const [mode, setMode] = useState(existingUser ? 'seller' : (initialMode || 'login'))
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    storeName: '',
    city: '',
    state: '',
    pincode: '',
  })

  function update(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function makeSlug(value) {
    const base = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    return `${base || 'store'}-${crypto.randomUUID().slice(0, 8)}`
  }

  function savePendingSeller(email, details) {
    localStorage.setItem(
      PENDING_SELLER_PREFIX + email,
      JSON.stringify(details)
    )
  }

  function getPendingSeller(email) {
    const value = localStorage.getItem(PENDING_SELLER_PREFIX + email)
    return value ? JSON.parse(value) : null
  }

  function clearPendingSeller(email) {
    localStorage.removeItem(PENDING_SELLER_PREFIX + email)
  }

  async function ensureProfile(user, name, phone) {
    const profileCheck = await backend
      .from('profiles')
      .select('id')
      .eq('id', user.id)

    if (profileCheck?.error) {
      console.error('VENDRA PROFILE CHECK FAILURE', {
        error: profileCheck.error,
      })
      throw profileCheck.error
    }

    if (!profileCheck?.data?.length) {
      const profilePayload = {
        id: user.id,
        full_name: name || user.name || user.email?.split('@')[0] || '',
        phone: phone || null,
      }

      const profileResult = await backend
        .from('profiles')
        .insert(profilePayload)

      if (profileResult?.error) {
        console.error(
          'VENDRA PROFILE INSERT FAILURE DETAILS:',
          JSON.stringify(profileResult.error, null, 2)
        )

        throw new Error(
          'Account authenticated, but profile creation failed: ' +
          profileResult.error.message
        )
      }
    } else if (name || phone) {
      const updates = {}

      if (name) updates.full_name = name
      if (phone) updates.phone = phone

      const profileUpdate = await backend
        .from('profiles')
        .update(updates)
        .eq('id', user.id)

      if (profileUpdate?.error) {
        console.error('VENDRA PROFILE UPDATE FAILURE', {
          error: profileUpdate.error,
        })
        throw profileUpdate.error
      }
    }
  }

  async function createSellerStore(user, details) {
    const existingStore = await backend
      .from('seller_stores')
      .select('id, store_name, seller_code, status')
      .eq('owner_id', user.id)

    if (existingStore?.error) throw existingStore.error

    if (existingStore?.data?.length) {
      return {
        created: false,
        store: existingStore.data[0],
      }
    }

    const storeResult = await backend
      .from('seller_stores')
      .insert({
        owner_id: user.id,
        store_name: details.storeName.trim(),
        slug: makeSlug(details.storeName),
        city: details.city?.trim() || null,
        state: details.state?.trim() || null,
        pincode: details.pincode?.trim() || null,
      })

    if (storeResult?.error) {
      const retryCheck = await backend
        .from('seller_stores')
        .select('id, store_name, seller_code, status')
        .eq('owner_id', user.id)

      if (retryCheck?.error) throw storeResult.error

      if (retryCheck?.data?.length) {
        return {
          created: false,
          store: retryCheck.data[0],
        }
      }

      throw storeResult.error
    }

    return { created: true, store: null }
  }

  async function finishSellerRegistration(user, details) {
    if (!details?.storeName?.trim()) {
      throw new Error('Seller store details are missing. Please register your store again.')
    }

    await ensureProfile(
      user,
      details.name || '',
      details.phone || ''
    )

    const result = await createSellerStore(user, details)

    clearPendingSeller(user.email.toLowerCase())

    return result
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const email = form.email.trim().toLowerCase()

      if (!email) {
        throw new Error('Please enter your email address.')
      }

      if (mode === 'login') {
        const loginResult = await backend.auth.signIn.email({
          email,
          password: form.password,
        })

        if (loginResult?.error) throw loginResult.error

        let user = loginResult?.data?.user || null

        if (!user?.id) {
          const sessionResult = await backend.auth.getSession()
          if (sessionResult?.error) throw sessionResult.error
          user = sessionResult?.data?.session?.user || null
        }

        if (!user?.id) {
          throw new Error('Login succeeded, but no active user session was found.')
        }

        await ensureProfile(user, '', '')

        const pendingSeller = getPendingSeller(email)

        if (pendingSeller) {
          const result = await finishSellerRegistration(user, pendingSeller)

          onAuthenticated?.(user)

          if (result.created) {
            setMessage('Your seller account is created. Your store is submitted for approval.')
          } else {
            setMessage('You already have a seller store. No duplicate store was created.')
          }

          onClose?.()
          return
        }

        onAuthenticated?.(user)
        onClose?.()
        return
      }

      if (!form.name.trim() || !form.phone.trim()) {
        throw new Error('Please enter your name and phone number.')
      }

      if (mode === 'seller' && !form.storeName.trim()) {
        throw new Error('Please enter your store name.')
      }

      let user = existingUser || null
      let newAccount = false

      if (!user?.id) {
        const currentSession = await backend.auth.getSession()

        if (currentSession?.error) throw currentSession.error

        user = currentSession?.data?.session?.user || null
      }

      if (!user?.id) {
        const signup = await backend.auth.signUp.email({
          email,
          password: form.password,
          name: form.name.trim(),
        })

        if (signup?.error) throw signup.error

        user = signup?.data?.user || signup?.data?.session?.user || null
        newAccount = true

        if (!user?.id) {
          const sessionResult = await backend.auth.getSession()

          if (sessionResult?.error) throw sessionResult.error

          user = sessionResult?.data?.session?.user || null
        }

        if (!user?.id) {
          if (mode === 'seller') {
            savePendingSeller(email, {
              name: form.name.trim(),
              phone: form.phone.trim(),
              storeName: form.storeName.trim(),
              city: form.city.trim(),
              state: form.state.trim(),
              pincode: form.pincode.trim(),
            })
          }

          setMessage(
            mode === 'seller'
              ? 'Your account was created. Please log in with your email and password to complete your seller registration. Your store details have been saved on this device.'
              : 'Your account was created. Please log in to continue.'
          )

          setMode('login')
          return
        }
      }

      await ensureProfile(
        user,
        form.name.trim(),
        form.phone.trim()
      )

      if (mode === 'seller') {
        const result = await finishSellerRegistration(user, {
          name: form.name.trim(),
          phone: form.phone.trim(),
          storeName: form.storeName.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
        })

        setMessage(
          result.created
            ? 'Seller account created. Your store is submitted for approval.'
            : 'You already have a seller store. No duplicate store was created.'
        )
      } else {
        setMessage('Customer account created successfully.')
      }

      onAuthenticated?.(user)
    } catch (err) {
      console.error('VENDRA AUTH FLOW FAILURE', err)
      setError(err?.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-overlay" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose?.()
    }}>
      <section className="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" type="button" onClick={onClose} aria-label="Close">×</button>

        <div className="auth-brand">VENDRA<span>.</span></div>
        <p className="auth-eyebrow">EVERY SELLER. ONE MARKETPLACE.</p>

        <h2 id="auth-title">
          {mode === 'login' ? 'Welcome back' : mode === 'seller' ? 'Open your store' : 'Create your account'}
        </h2>

        <p className="auth-subtitle">
          {mode === 'seller'
            ? 'Start your clothing business journey with VENDRA.'
            : 'Discover clothing from independent sellers across India.'}
        </p>

        <div className="auth-tabs">
          <button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode('login'); setError(''); setMessage('') }}>Login</button>
          <button type="button" className={mode === 'customer' ? 'selected' : ''} onClick={() => { setMode('customer'); setError(''); setMessage('') }}>Customer</button>
          <button type="button" className={mode === 'seller' ? 'selected' : ''} onClick={() => { setMode('seller'); setError(''); setMessage('') }}>Seller</button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode !== 'login' && (
            <>
              <label>Full name</label>
              <input required value={form.name} onChange={e => update('name', e.target.value)} placeholder="Your full name" />

              <label>Phone number</label>
              <input required type="tel" value={form.phone} onChange={e => update('phone', e.target.value)} placeholder="Your mobile number" />

              {mode === 'seller' && (
                <>
                  <div className="auth-divider">STORE DETAILS</div>

                  <label>Store name</label>
                  <input required value={form.storeName} onChange={e => update('storeName', e.target.value)} placeholder="Your clothing store name" />

                  <label>City</label>
                  <input value={form.city} onChange={e => update('city', e.target.value)} placeholder="City" />

                  <label>State</label>
                  <input value={form.state} onChange={e => update('state', e.target.value)} placeholder="State" />

                  <label>PIN code</label>
                  <input inputMode="numeric" maxLength={6} value={form.pincode} onChange={e => update('pincode', e.target.value.replace(/\D/g, ''))} placeholder="6-digit PIN code" />
                </>
              )}
            </>
          )}

          <label>Email address</label>
          <input required type="email" autoComplete="email" value={form.email} onChange={e => update('email', e.target.value)} placeholder="you@example.com" />

          <label>Password</label>
          <input required type="password" minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={e => update('password', e.target.value)} placeholder="At least 8 characters" />

          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Login to VENDRA' : mode === 'seller' ? 'Create seller account' : 'Create customer account'}
          </button>
        </form>

        <p className="auth-terms">
          By continuing, you agree to VENDRA's Terms of Service and Privacy Policy.
        </p>
      </section>
    </div>
  )
}

