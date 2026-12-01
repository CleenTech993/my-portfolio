import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import { useAdminSession } from '../../lib/auth'

export function AdminLogin() {
  const navigate = useNavigate()
  const { authorized, loading } = useAdminSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.title = 'Admin Sign In | Portfolio CMS'
  }, [])

  useEffect(() => {
    if (!loading && authorized) navigate('/admin', { replace: true })
  }, [authorized, loading, navigate])

  const signIn = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!supabase) return

    setSubmitting(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setSubmitting(false)

    if (signInError) {
      setError(signInError.message)
    }
  }

  return (
    <main className="login-page">
      <div className="login-backdrop" />
      <section className="login-card">
        <Link className="login-brand" to="/">
          <span className="brand-mark">CO</span>
          <span>Clinton Portfolio</span>
        </Link>
        <div className="login-icon"><LockKeyhole size={21} /></div>
        <p className="eyebrow">Administrator access</p>
        <h1>Welcome back</h1>
        <p className="login-description">Sign in to manage portfolio content, analytics, and messages.</p>
        <form onSubmit={signIn}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="admin@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={!isSupabaseConfigured || submitting}
            required
          />
          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={!isSupabaseConfigured || submitting}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              disabled={!isSupabaseConfigured || submitting}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <button className="button button-primary login-submit" type="submit" disabled={!isSupabaseConfigured || submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        {!isSupabaseConfigured && (
          <p className="login-warning">Configure Supabase environment variables to enable authentication.</p>
        )}
        {error && <p className="form-error login-error" role="alert">{error}</p>}
        <Link className="back-link" to="/"><ArrowLeft size={15} /> Back to website</Link>
      </section>
    </main>
  )
}
