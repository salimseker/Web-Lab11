import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../useAuth.js'
import ErrorMessage from '../components/ErrorMessage.jsx'

export default function LoginPage() {
  const { user, login, register, expired } = useAuth()
  const location = useLocation()
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  if (user) return <Navigate to={location.state?.from ?? '/books'} replace />

  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const credentials = { email: fields.get('email'), password: fields.get('password') }
    setBusy(true)
    setError(null)
    try {
      if (creating) await register(credentials)
      else await login(credentials)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="app login">
      <h1>Reading List</h1>
      <form className="panel" onSubmit={submit} method="post" noValidate>
        <h2>{creating ? 'Create an account' : 'Log in'}</h2>
        {expired && <p role="status">Your session has expired. Please log in again.</p>}
        <label className="field">Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label className="field">Password
          <input type="password" name="password" autoComplete={creating ? 'new-password' : 'current-password'} required />
        </label>
        {creating && <p className="hint">Use at least 8 characters and at most 72 bytes.</p>}
        <ErrorMessage error={error} />
        <button className="button button--primary" disabled={busy}>
          {busy ? 'Please wait…' : creating ? 'Register' : 'Log in'}
        </button>
        <button type="button" className="button button--quiet" disabled={busy}
          onClick={() => { setCreating(!creating); setError(null) }}>
          {creating ? 'Already registered? Log in' : 'Create an account'}
        </button>
      </form>
    </main>
  )
}
