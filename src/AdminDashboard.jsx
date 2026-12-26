import { useCallback, useEffect, useState } from 'react'
import { backend } from './backend'
import './AdminDashboard.css'

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN')
}

export default function AdminDashboard({ onBack }) {
  const [pending, setPending] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [workingId, setWorkingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [pendingResult, historyResult] = await Promise.all([
        backend.rpc('get_admin_pending_seller_stores'),
        backend.rpc('get_admin_seller_approval_history'),
      ])

      if (pendingResult?.error) throw pendingResult.error
      if (historyResult?.error) throw historyResult.error

      setPending(pendingResult?.data ?? [])
      setHistory(historyResult?.data ?? [])
    } catch (err) {
      setError(err?.message || 'Unable to load administrator data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  async function approveStore(store) {
    const confirmed = window.confirm(
      `Approve "${store.store_name}"?`
    )
    if (!confirmed) return

    setWorkingId(store.id)
    setError('')
    setMessage('')

    try {
      const result = await backend.rpc('approve_seller_store', {
        p_store_id: store.id,
      })

      if (result?.error) throw result.error

      setMessage(`${store.store_name} has been approved.`)
      await loadDashboard()
    } catch (err) {
      setError(err?.message || 'Unable to approve this store.')
    } finally {
      setWorkingId(null)
    }
  }

  async function rejectStore(store) {
    const reason = window.prompt(
      `Enter the rejection reason for "${store.store_name}" (minimum 5 characters):`
    )

    if (reason === null) return

    if (reason.trim().length < 5) {
      setError('Please enter a rejection reason of at least 5 characters.')
      return
    }

    setWorkingId(store.id)
    setError('')
    setMessage('')

    try {
      const result = await backend.rpc('reject_seller_store', {
        p_store_id: store.id,
        p_reason: reason.trim(),
      })

      if (result?.error) throw result.error

      setMessage(`${store.store_name} has been rejected.`)
      await loadDashboard()
    } catch (err) {
      setError(err?.message || 'Unable to reject this store.')
    } finally {
      setWorkingId(null)
    }
  }

  return (
    <section className="admin-dashboard">
      <div className="admin-topbar">
        <div>
          <p className="admin-eyebrow">VENDRA MANAGEMENT</p>
          <h1>Admin Dashboard</h1>
          <p>Manage seller applications and approval history.</p>
        </div>

        <button className="admin-back" onClick={onBack}>
          Back to Marketplace
        </button>
      </div>

      <div className="admin-summary">
        <div className="admin-stat">
          <span>Pending applications</span>
          <strong>{pending.length}</strong>
        </div>
        <div className="admin-stat">
          <span>Approval records</span>
          <strong>{history.length}</strong>
        </div>
      </div>

      {message && <div className="admin-success">{message}</div>}
      {error && <div className="admin-error" role="alert">{error}</div>}

      <div className="admin-section-heading">
        <div>
          <p className="admin-eyebrow">REVIEW REQUESTS</p>
          <h2>Pending seller applications</h2>
        </div>
        <button
          className="admin-refresh"
          onClick={loadDashboard}
          disabled={loading || workingId !== null}
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="admin-empty">Loading applications...</p>
      ) : pending.length === 0 ? (
        <p className="admin-empty">No pending seller applications.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Store</th>
                <th>Location</th>
                <th>Submitted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pending.map(store => (
                <tr key={store.id}>
                  <td>
                    <strong>{store.store_name}</strong>
                    <small>{store.description || 'No description provided'}</small>
                    <small>Owner ID: {store.owner_id}</small>
                  </td>
                  <td>
                    {[store.city, store.state, store.pincode]
                      .filter(Boolean)
                      .join(', ') || 'Not provided'}
                  </td>
                  <td>{formatDate(store.created_at)}</td>
                  <td>
                    <div className="admin-actions">
                      <button
                        className="admin-approve"
                        disabled={workingId !== null}
                        onClick={() => approveStore(store)}
                      >
                        {workingId === store.id ? 'Please wait...' : 'Approve'}
                      </button>
                      <button
                        className="admin-reject"
                        disabled={workingId !== null}
                        onClick={() => rejectStore(store)}
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="admin-section-heading admin-history-heading">
        <div>
          <p className="admin-eyebrow">AUDIT RECORDS</p>
          <h2>Seller approval history</h2>
        </div>
      </div>

      {loading ? (
        <p className="admin-empty">Loading history...</p>
      ) : history.length === 0 ? (
        <p className="admin-empty">No approval history available.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Store</th>
                <th>Previous status</th>
                <th>New status</th>
                <th>Reason</th>
                <th>Admin</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {history.map(record => (
                <tr key={record.log_id}>
                  <td>{record.store_name}</td>
                  <td>{record.previous_status || '—'}</td>
                  <td>
                    <span className={`admin-status ${record.new_status}`}>
                      {record.new_status}
                    </span>
                  </td>
                  <td>{record.reason || '—'}</td>
                  <td>{record.admin_name || record.admin_user_id}</td>
                  <td>{formatDate(record.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
