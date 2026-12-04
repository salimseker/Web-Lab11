import { useEffect, useState } from 'react'
import * as auth from './api/auth.js'
import { setToken, setUnauthorizedHandler } from './api/request.js'

import { AuthContext } from './useAuth.js'
const key = 'reading-list-session'

function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return typeof saved?.token === 'string' && saved.token ? saved : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession)
  const [checking, setChecking] = useState(Boolean(session))
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState(null)

  function save(next) {
    setToken(next.token)
    localStorage.setItem(key, JSON.stringify(next))
    setSession(next)
    setExpired(false)
  }

  function logout() {
    setToken(null)
    localStorage.removeItem(key)
    setSession(null)
    setExpired(false)
  }

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      setExpired(true)
    })
    const controller = new AbortController()
    const { signal } = controller
    const saved = readSession()
    if (saved) {
      setToken(saved.token)
      auth.me(signal)
        .then((user) => {
          if (!signal.aborted) save({ token: saved.token, user })
        })
        .catch((err) => {
          if (!signal.aborted && err.status !== 401) setError(err.message)
        })
        .finally(() => {
          if (!signal.aborted) setChecking(false)
        })
    }
    return () => {
      controller.abort()
      setUnauthorizedHandler(null)
    }
  }, [])

  async function login(credentials) {
    const { token, user } = await auth.login(credentials)
    save({ token, user })
  }

  async function register(credentials) {
    await auth.register(credentials)
    await login(credentials)
  }

  if (checking) return <p className="app" role="status">Checking your session…</p>
  if (error) return (
    <main className="app">
      <p role="alert">{error}</p>
      <button className="button" onClick={() => window.location.reload()}>Try again</button>
    </main>
  )

  const value = { user: session?.user, token: session?.token, login, register, logout, expired }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
