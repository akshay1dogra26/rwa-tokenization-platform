import { useEffect, useState } from 'react'
import { useAurum } from '../state/store'
import { navigate } from '../lib/router'
import { EntryChrome } from './Entry'
import { Notice } from '../components/Panels'

export function KycReturn() {
  const { refresh, user } = useAurum()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true

    async function reload() {
      setLoading(true)
      setError(null)
      try {
        await refresh()
      } catch (problem) {
        if (active) setError(problem.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    reload()
    return () => {
      active = false
    }
  }, [refresh])

  return (
    <EntryChrome>
      <div className="centered">
        <div className="entry">
          <span className="mark-lg" />
          <h1 style={{ marginTop: 0 }}>KYC verification complete</h1>
          <p style={{ fontSize: 16, lineHeight: 1.7, color: 'var(--text-2)' }}>
            Didit has returned your session to the app. The page has refreshed your account state; please wait while we confirm your verification result.
          </p>

          {loading && <Notice title="Refreshing status…" />}
          {error && <Notice title={error} />}

          {!loading && !error && (
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
                Back to home
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
                Reload page
              </button>
            </div>
          )}

          {user?.isVerified === true && (
            <p style={{ marginTop: 20, color: 'var(--text)' }}>
              Your account is now verified. You can continue once your wallet is approved.
            </p>
          )}
          {user?.isVerified === false && (
            <p style={{ marginTop: 20, color: 'var(--text-2)' }}>
              Verification is still pending or declined. Please check Didit or try again from the approvals page.
            </p>
          )}
        </div>
      </div>
    </EntryChrome>
  )
}
